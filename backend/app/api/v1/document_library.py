"""An organization's own documents: upload, list, remove.

See app/services/document_library_service.py for what an upload guarantees.
Uploading and removing are for signed-in people with `knowledge:manage`;
anyone with `knowledge:read` can list. Refused uploads are 4xx/503 errors
with `details.reason`.
"""

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_organization_or_404
from app.api.deps_auth import require_permission
from app.api.deps_rate_limit import RateLimitClass, require_rate_limit
from app.core.config import settings
from app.core.errors import ApiError, ErrorCode
from app.models.organization import Organization
from app.services.document_library_service import (
    DocumentInUseError,
    DocumentUploadError,
    LibraryDocument,
    document_library_service,
)
from app.services.permissions import Permission
from app.services.tenant_context import TenantContext

router = APIRouter(prefix="/organizations/{organization_id}/documents", tags=["documents"])

_STATUS_BY_REASON = {
    "duplicate": status.HTTP_409_CONFLICT,
    "too_large": status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
    "unsupported_type": status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
    "not_configured": status.HTTP_503_SERVICE_UNAVAILABLE,
    "indexing_failed": status.HTTP_503_SERVICE_UNAVAILABLE,
}


class LibraryDocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    publisher: str
    created_at: datetime
    searchable: bool


class LibraryDocumentListRead(BaseModel):
    items: list[LibraryDocumentRead]
    total: int


# A plain `def`, so reading and indexing a large file runs in a worker thread
# and never stalls other requests.
@router.post(
    "",
    response_model=LibraryDocumentRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_rate_limit(RateLimitClass.WRITE))],
)
def upload_document(
    file: UploadFile = File(...),
    title: str = Form(..., max_length=500),
    publisher: str | None = Form(default=None, max_length=255),
    context: TenantContext = Depends(require_permission(Permission.KNOWLEDGE_MANAGE)),
    organization: Organization = Depends(get_organization_or_404),
    db: Session = Depends(get_db),
) -> LibraryDocument:
    try:
        if not title.strip():
            raise DocumentUploadError("no_title", "Give the document a title.")
        return document_library_service.upload(
            db,
            organization=organization,
            # One byte over the limit is enough to refuse it.
            file_bytes=file.file.read(settings.MAX_UPLOAD_SIZE_BYTES + 1),
            filename=(file.filename or "upload")[-255:],
            title=title.strip(),
            publisher=(publisher or "").strip() or None,
            actor_user_id=context.user_id,
        )
    except DocumentUploadError as exc:
        raise ApiError(
            _STATUS_BY_REASON.get(exc.reason, status.HTTP_422_UNPROCESSABLE_ENTITY),
            ErrorCode.DOCUMENT_REJECTED,
            str(exc),
            details={"reason": exc.reason},
        ) from exc


@router.get("", response_model=LibraryDocumentListRead, dependencies=[Depends(require_rate_limit(RateLimitClass.READ))])
def list_documents(
    organization_id: uuid.UUID,
    context: TenantContext = Depends(require_permission(Permission.KNOWLEDGE_READ)),
    db: Session = Depends(get_db),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
) -> LibraryDocumentListRead:
    items, total = document_library_service.list(db, organization_id=organization_id, skip=skip, limit=limit)
    return LibraryDocumentListRead(items=[LibraryDocumentRead.model_validate(item) for item in items], total=total)


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_rate_limit(RateLimitClass.WRITE))],
)
def remove_document(
    organization_id: uuid.UUID,
    document_id: uuid.UUID,
    context: TenantContext = Depends(require_permission(Permission.KNOWLEDGE_MANAGE)),
    db: Session = Depends(get_db),
) -> Response:
    try:
        removed = document_library_service.remove(
            db, organization_id=organization_id, document_id=document_id, actor_user_id=context.user_id
        )
    except DocumentInUseError as exc:
        raise ApiError(409, ErrorCode.DOCUMENT_REJECTED, str(exc), details={"reason": "in_use"}) from exc
    if not removed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
