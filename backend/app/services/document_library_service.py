"""An organization's own document library: upload, list, remove.

    file -> ingestion_service.ingest()   (extract, version, chunk)
         -> embedding_service            (index for search)
         -> searchable, or not kept at all

Ingestion alone leaves a document that no question can ever be answered
from: retrieval only sees chunks that have an embedding. `upload()` does
both, and keeps the document only if every readable part was indexed.
Otherwise it removes what it stored and raises `DocumentUploadError` with a
reason a person can act on.

The original file is written to `StorageProvider` as for any ingestion, but
nothing here reads it back. The only provider today is the local disk, which
a deployment may not keep, so callers must not promise that SIE stores the
original.
"""

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.embeddings.embedding_service import embedding_service
from app.embeddings.provider import EmbeddingProvider, get_embedding_provider
from app.ingestion.hashing import sha256_hex
from app.ingestion.pipeline import UnsupportedFileTypeError, detect_supported_type
from app.ingestion.storage import StorageError, get_storage_provider
from app.models.embedding import KnowledgeChunkEmbedding
from app.models.enums import IngestionJobStatus, ScopeType
from app.models.ingested_file import IngestedFile
from app.models.ingestion_job import IngestionJob
from app.models.knowledge_chunk import KnowledgeChunk
from app.models.knowledge_document import KnowledgeDocument
from app.models.knowledge_document_version import KnowledgeDocumentVersion
from app.models.knowledge_source import KnowledgeSource
from app.models.organization import Organization
from app.models.risk_assessment import RiskAssessmentFindingEvidence
from app.models.risk_assessment_enums import RiskEvidenceType
from app.schemas.knowledge_source import KnowledgeSourceCreate
from app.services.audit_service import AuditAction, audit_service
from app.services.ingestion_service import ingestion_service
from app.services.knowledge_source_service import knowledge_source_service

logger = logging.getLogger(__name__)

#: The source every uploaded document from one publisher is filed under.
UPLOAD_SOURCE_NAME = "Uploaded documents"
UPLOAD_SOURCE_TYPE = "uploaded_document"


class DocumentUploadError(Exception):
    """An upload was refused and nothing was kept. `reason` is a stable code
    for clients; the message is safe to show."""

    def __init__(self, reason: str, message: str) -> None:
        super().__init__(message)
        self.reason = reason


class DocumentInUseError(Exception):
    """The document is cited as evidence, so it cannot be removed."""


@dataclass
class LibraryDocument:
    id: uuid.UUID
    title: str
    publisher: str
    created_at: datetime
    searchable: bool


class DocumentLibraryService:
    def upload(
        self,
        db: Session,
        *,
        organization: Organization,
        file_bytes: bytes,
        filename: str,
        title: str,
        publisher: str | None,
        actor_user_id: uuid.UUID,
    ) -> LibraryDocument:
        organization_id = organization.id
        self._require_acceptable_file(file_bytes, filename)
        self._refuse_duplicate(db, organization_id=organization_id, content_hash=sha256_hex(file_bytes))
        provider = self._provider()
        source = self._source(
            db, organization_id=organization_id, publisher=publisher or organization.name, actor_user_id=actor_user_id
        )

        document_id: uuid.UUID | None = None
        try:
            outcome = ingestion_service.ingest(
                db,
                file_bytes=file_bytes,
                filename=filename,
                source_id=source.id,
                organization_id=organization_id,
                title=title,
                actor_user_id=actor_user_id,
            )
            assert outcome.document is not None  # ingest() always resolves one
            document_id = outcome.document.id
            if outcome.job.status == IngestionJobStatus.FAILED:
                raise DocumentUploadError(
                    "unreadable", "SIE couldn’t open this file. It may be damaged or password-protected."
                )
            assert outcome.version_id is not None
            report = embedding_service.generate_embeddings_for_version(
                db, version_id=outcome.version_id, provider=provider
            )
            if report.failed:
                raise DocumentUploadError(
                    "indexing_failed", "SIE read this file but couldn’t index it. Please try again in a few minutes."
                )
            if not report.created:
                raise DocumentUploadError(
                    "no_text",
                    "SIE found no text it could use in this file. If it is a scan or a photo, upload a version with real text.",
                )
        except Exception as exc:
            db.rollback()
            if document_id is not None:
                self._delete(db, organization_id=organization_id, document_id=document_id)
            if isinstance(exc, DocumentUploadError):
                raise
            # Never the exception text: a provider error can quote its input.
            logger.error("document_upload_failed", extra={"error_type": type(exc).__name__})
            raise DocumentUploadError(
                "indexing_failed", "SIE couldn’t process this file. Please try again in a few minutes."
            ) from exc

        return LibraryDocument(
            id=outcome.document.id,
            title=outcome.document.title,
            publisher=source.publisher,
            created_at=outcome.document.created_at,
            searchable=True,
        )

    def list(self, db: Session, *, organization_id: uuid.UUID, skip: int, limit: int) -> tuple[list[LibraryDocument], int]:
        """The organization's documents, newest first. `searchable` means the
        current version has text indexed under the model in use now."""
        provider = self._provider_or_none()
        searchable = (
            select(KnowledgeChunk.id)
            .join(KnowledgeChunkEmbedding, KnowledgeChunkEmbedding.knowledge_chunk_id == KnowledgeChunk.id)
            .where(
                KnowledgeChunk.document_id == KnowledgeDocument.id,
                *(
                    [
                        KnowledgeChunkEmbedding.provider == provider.provider_name,
                        KnowledgeChunkEmbedding.model_name == provider.model_name,
                        KnowledgeChunkEmbedding.model_version == provider.model_version,
                    ]
                    if provider
                    else []
                ),
            )
            .exists()
        )
        rows = db.execute(
            select(KnowledgeDocument, KnowledgeSource.publisher, searchable)
            .join(KnowledgeSource, KnowledgeSource.id == KnowledgeDocument.source_id)
            .where(KnowledgeDocument.organization_id == organization_id)
            .order_by(KnowledgeDocument.created_at.desc(), KnowledgeDocument.id)
            .offset(skip)
            .limit(limit)
        ).all()
        total = db.execute(
            select(func.count()).select_from(KnowledgeDocument).where(KnowledgeDocument.organization_id == organization_id)
        ).scalar_one()
        return [
            LibraryDocument(
                id=document.id,
                title=document.title,
                publisher=publisher,
                created_at=document.created_at,
                searchable=bool(provider and is_searchable),
            )
            for document, publisher, is_searchable in rows
        ], total

    def remove(
        self, db: Session, *, organization_id: uuid.UUID, document_id: uuid.UUID, actor_user_id: uuid.UUID
    ) -> bool:
        """Removes the document, its text and its index. False when the
        organization has no such document."""
        document = self._get(db, organization_id=organization_id, document_id=document_id)
        if document is None:
            return False
        cited = db.execute(
            select(RiskAssessmentFindingEvidence.id)
            .where(
                RiskAssessmentFindingEvidence.organization_id == organization_id,
                RiskAssessmentFindingEvidence.evidence_type == RiskEvidenceType.KNOWLEDGE_DOCUMENT,
                RiskAssessmentFindingEvidence.reference_id == document_id,
            )
            .limit(1)
        ).scalar_one_or_none()
        if cited is not None:
            raise DocumentInUseError("This document is evidence in a risk assessment, so it can’t be removed.")
        audit_service.log(
            db,
            action=AuditAction.DOCUMENT_REMOVED,
            resource_type="KnowledgeDocument",
            resource_id=document_id,
            organization_id=organization_id,
            user_id=actor_user_id,
            metadata={"title": document.title},
            commit=False,
        )
        self._delete(db, organization_id=organization_id, document_id=document_id)
        return True

    # --- internals ---------------------------------------------------------------------

    def _require_acceptable_file(self, file_bytes: bytes, filename: str) -> None:
        if not file_bytes:
            raise DocumentUploadError("empty", "This file is empty.")
        if len(file_bytes) > settings.MAX_UPLOAD_SIZE_BYTES:
            raise DocumentUploadError(
                "too_large", f"This file is larger than {settings.MAX_UPLOAD_SIZE_BYTES // (1024 * 1024)} MB."
            )
        try:
            _, adapter = detect_supported_type(file_bytes, filename=filename)
        except UnsupportedFileTypeError as exc:
            raise DocumentUploadError(
                "unsupported_type", "SIE can’t read this kind of file. Use PDF, Word, PowerPoint, Excel or plain text."
            ) from exc
        if adapter.content_category == "image":
            raise DocumentUploadError("unsupported_type", "SIE can’t read text from pictures yet.")

    def _refuse_duplicate(self, db: Session, *, organization_id: uuid.UUID, content_hash: str) -> None:
        title = db.execute(
            select(KnowledgeDocument.title)
            .join(KnowledgeDocumentVersion, KnowledgeDocumentVersion.document_id == KnowledgeDocument.id)
            .where(
                KnowledgeDocument.organization_id == organization_id,
                KnowledgeDocumentVersion.content_hash == content_hash,
            )
            .limit(1)
        ).scalar_one_or_none()
        if title is not None:
            raise DocumentUploadError("duplicate", f"This file is already in your documents as “{title}”.")

    def _provider(self) -> EmbeddingProvider:
        provider = self._provider_or_none()
        if provider is None:
            raise DocumentUploadError("not_configured", "Document search isn’t set up on this deployment yet.")
        return provider

    def _provider_or_none(self) -> EmbeddingProvider | None:
        try:
            return get_embedding_provider()
        except Exception as exc:  # noqa: BLE001 - any construction failure means "not set up"
            logger.warning("embedding_provider_unavailable", extra={"error_type": type(exc).__name__})
            return None

    def _source(
        self, db: Session, *, organization_id: uuid.UUID, publisher: str, actor_user_id: uuid.UUID
    ) -> KnowledgeSource:
        existing = db.execute(
            select(KnowledgeSource)
            .where(
                KnowledgeSource.organization_id == organization_id,
                KnowledgeSource.source_type == UPLOAD_SOURCE_TYPE,
                func.lower(KnowledgeSource.publisher) == publisher.lower(),
            )
            .order_by(KnowledgeSource.created_at)
            .limit(1)
        ).scalar_one_or_none()
        return existing or knowledge_source_service.create(
            db,
            obj_in=KnowledgeSourceCreate(
                publisher=publisher,
                name=UPLOAD_SOURCE_NAME,
                source_type=UPLOAD_SOURCE_TYPE,
                scope_type=ScopeType.ORGANIZATION,
                organization_id=organization_id,
            ),
            actor_user_id=actor_user_id,
        )

    def _get(self, db: Session, *, organization_id: uuid.UUID, document_id: uuid.UUID) -> KnowledgeDocument | None:
        return db.execute(
            select(KnowledgeDocument).where(
                KnowledgeDocument.id == document_id, KnowledgeDocument.organization_id == organization_id
            )
        ).scalar_one_or_none()

    def _delete(self, db: Session, *, organization_id: uuid.UUID, document_id: uuid.UUID) -> None:
        document = self._get(db, organization_id=organization_id, document_id=document_id)
        if document is None:
            return
        files = list(
            db.execute(
                select(IngestedFile)
                .join(IngestionJob, IngestionJob.file_id == IngestedFile.id)
                .where(IngestionJob.document_id == document_id, IngestedFile.organization_id == organization_id)
            ).scalars()
        )
        references = {file.storage_reference for file in files}
        chunk_ids = select(KnowledgeChunk.id).where(KnowledgeChunk.document_id == document_id)
        # Explicit, not left to ON DELETE CASCADE alone.
        for model, clause in (
            (KnowledgeChunkEmbedding, KnowledgeChunkEmbedding.knowledge_chunk_id.in_(chunk_ids)),
            (KnowledgeChunk, KnowledgeChunk.document_id == document_id),
        ):
            db.query(model).filter(clause).delete(synchronize_session=False)
        db.query(IngestionJob).filter(
            and_(IngestionJob.document_id == document_id, IngestionJob.organization_id == organization_id)
        ).delete(synchronize_session=False)
        for file in files:
            db.delete(file)
        db.delete(document)
        db.commit()

        # Identical bytes are stored once for everyone, so keep them while any
        # other upload still points at them.
        for reference in references:
            in_use = db.execute(
                select(IngestedFile.id).where(IngestedFile.storage_reference == reference).limit(1)
            ).scalar_one_or_none()
            if in_use is None:
                try:
                    get_storage_provider().delete(storage_reference=reference)
                except (OSError, StorageError) as exc:
                    logger.warning("stored_file_not_deleted", extra={"error_type": type(exc).__name__})


document_library_service = DocumentLibraryService()
