"""An organization's own documents: upload, list, remove
(app/api/v1/document_library.py)."""

import io
import uuid

import pytest
from pypdf import PdfWriter
from sqlalchemy import func, select

from app.core.config import settings
from app.embeddings.provider import EmbeddingProviderUnavailableError, HashingEmbeddingProvider
from app.ingestion.storage import LocalFilesystemStorageProvider
from app.models.audit_log import AuditLog
from app.models.embedding import KnowledgeChunkEmbedding
from app.models.ingested_file import IngestedFile
from app.models.ingestion_job import IngestionJob
from app.models.knowledge_chunk import KnowledgeChunk
from app.models.knowledge_document import KnowledgeDocument
from app.models.knowledge_document_version import KnowledgeDocumentVersion
from app.services import document_library_service as library
from app.services.ingestion_service import ingestion_service
from tests.conftest import dev_auth_headers, load_fixture
from tests.test_ingestion_api import create_org, make_membership, make_user

TEXT = load_fixture("sample_ppe_policy.txt")


@pytest.fixture(autouse=True)
def storage(tmp_path, monkeypatch):
    provider = LocalFilesystemStorageProvider(tmp_path)
    monkeypatch.setattr(ingestion_service, "_storage", provider)
    monkeypatch.setattr(library, "get_storage_provider", lambda: provider)
    return tmp_path


def _member(client, db_session, role="HSE_MANAGER", name="Acme Industrial"):
    org = create_org(client, name)
    user = make_user(db_session, f"{uuid.uuid4().hex}@example.com")
    make_membership(db_session, user_id=user.id, organization_id=uuid.UUID(org["id"]), role=role)
    return org, user, dev_auth_headers(user.id)


def _upload(client, org, headers, *, content=TEXT, filename="ppe.txt", title="PPE policy", **data):
    return client.post(
        f"/api/v1/organizations/{org['id']}/documents",
        files={"file": (filename, content)},
        data={"title": title, **data},
        headers=headers,
    )


def _list(client, org, headers):
    return client.get(f"/api/v1/organizations/{org['id']}/documents", headers=headers)


def _stored(storage):
    return [p for p in storage.rglob("*") if p.is_file()]


def _assert_nothing_kept(db_session, storage):
    db_session.expire_all()
    for model in (KnowledgeDocument, KnowledgeDocumentVersion, KnowledgeChunk, KnowledgeChunkEmbedding, IngestedFile, IngestionJob):
        assert db_session.execute(select(func.count()).select_from(model)).scalar_one() == 0, model.__name__
    assert _stored(storage) == []


def test_an_uploaded_document_is_indexed_and_listed(client, db_session):
    org, user, headers = _member(client, db_session)

    response = _upload(client, org, headers, title="  PPE policy ")

    assert response.status_code == 201, response.text
    body = response.json()
    assert (body["title"], body["publisher"], body["searchable"]) == ("PPE policy", org["name"], True)
    chunks = db_session.execute(select(func.count()).select_from(KnowledgeChunk)).scalar_one()
    indexed = db_session.execute(select(KnowledgeChunkEmbedding)).scalars().all()
    assert len(indexed) == chunks > 0
    assert {row.organization_id for row in indexed} == {uuid.UUID(org["id"])}
    listed = _list(client, org, headers).json()
    assert listed["total"] == 1
    assert listed["items"][0] | {"created_at": None} == body | {"created_at": None}
    created = db_session.execute(select(AuditLog).where(AuditLog.action == "DOCUMENT_CREATED")).scalar_one()
    assert created.user_id == user.id


def test_a_blank_title_is_refused(client, db_session, storage):
    org, _, headers = _member(client, db_session)
    assert _upload(client, org, headers, title="   ").status_code == 422
    _assert_nothing_kept(db_session, storage)


def test_documents_from_one_publisher_share_a_source(client, db_session):
    org, _, headers = _member(client, db_session)
    for n, publisher in enumerate(["HSE", "hse", "OSHA"]):
        assert _upload(client, org, headers, content=TEXT + str(n).encode(), publisher=publisher).status_code == 201

    db_session.expire_all()
    assert len({d.source_id for d in db_session.execute(select(KnowledgeDocument)).scalars()}) == 2


def _blank_pdf():
    writer, out = PdfWriter(), io.BytesIO()
    writer.add_blank_page(width=200, height=200)
    writer.write(out)
    return out.getvalue()


@pytest.mark.parametrize(
    ("filename", "content", "status_code", "reason"),
    [
        ("empty.txt", b"", 422, "empty"),
        ("tool.exe", b"MZ\x90\x00", 415, "unsupported_type"),
        ("photo.png", b"\x89PNG\r\n\x1a\n" + b"0" * 40, 415, "unsupported_type"),
        ("broken.pdf", b"%PDF-1.7 this is not really a pdf", 422, "unreadable"),
        ("scan.pdf", _blank_pdf(), 422, "no_text"),
    ],
)
def test_a_file_sie_cannot_use_is_refused_and_not_kept(
    client, db_session, storage, filename, content, status_code, reason
):
    org, _, headers = _member(client, db_session)

    response = _upload(client, org, headers, filename=filename, content=content)

    assert response.status_code == status_code, response.text
    assert response.json()["error"]["code"] == "DOCUMENT_REJECTED"
    assert response.json()["error"]["details"]["reason"] == reason
    _assert_nothing_kept(db_session, storage)


def test_a_file_over_the_limit_is_refused(client, db_session, storage, monkeypatch):
    monkeypatch.setattr(settings, "MAX_UPLOAD_SIZE_BYTES", 10)
    org, _, headers = _member(client, db_session)
    assert _upload(client, org, headers).status_code == 413
    _assert_nothing_kept(db_session, storage)


def test_the_same_file_is_not_added_twice_but_another_organization_may_have_it(client, db_session):
    org, _, headers = _member(client, db_session)
    other, _, other_headers = _member(client, db_session, name="Other Org")
    assert _upload(client, org, headers, title="First").status_code == 201

    again = _upload(client, org, headers, title="Second")

    assert again.status_code == 409
    assert "First" in again.json()["detail"]
    assert _upload(client, other, other_headers).status_code == 201


class _FailingProvider(HashingEmbeddingProvider):
    def embed_texts(self, texts):
        raise EmbeddingProviderUnavailableError("secret provider detail")


def test_nothing_is_kept_when_indexing_fails(client, db_session, storage, monkeypatch):
    monkeypatch.setattr(library, "get_embedding_provider", lambda: _FailingProvider())
    org, _, headers = _member(client, db_session)

    response = _upload(client, org, headers)

    assert response.status_code == 503
    assert response.json()["error"]["details"]["reason"] == "indexing_failed"
    assert "secret" not in response.text
    _assert_nothing_kept(db_session, storage)


def test_nothing_is_stored_when_document_search_is_not_set_up(client, db_session, storage, monkeypatch):
    def _refuse():
        raise RuntimeError("no provider")

    monkeypatch.setattr(library, "get_embedding_provider", _refuse)
    org, _, headers = _member(client, db_session)
    response = _upload(client, org, headers)
    assert response.status_code == 503
    assert response.json()["error"]["details"]["reason"] == "not_configured"
    _assert_nothing_kept(db_session, storage)
    assert _list(client, org, headers).status_code == 200


def test_removing_a_document_removes_its_text_index_and_file(client, db_session, storage):
    org, user, headers = _member(client, db_session)
    document_id = _upload(client, org, headers).json()["id"]
    assert len(_stored(storage)) == 1

    url = f"/api/v1/organizations/{org['id']}/documents/{document_id}"
    assert client.delete(url, headers=headers).status_code == 204

    _assert_nothing_kept(db_session, storage)
    row = db_session.execute(select(AuditLog).where(AuditLog.action == "DOCUMENT_REMOVED")).scalar_one()
    assert row.user_id == user.id
    assert client.delete(url, headers=headers).status_code == 404


def test_removing_a_document_keeps_a_file_another_organization_uploaded_too(client, db_session, storage):
    org, _, headers = _member(client, db_session)
    other, _, other_headers = _member(client, db_session, name="Other Org")
    document_id = _upload(client, org, headers).json()["id"]
    assert _upload(client, other, other_headers).status_code == 201

    client.delete(f"/api/v1/organizations/{org['id']}/documents/{document_id}", headers=headers)

    assert len(_stored(storage)) == 1
    assert _list(client, other, other_headers).json()["items"][0]["searchable"] is True


def test_a_document_cited_by_a_risk_assessment_cannot_be_removed(client, db_session):
    from tests.intelligence_test_helpers import seed_risk_area_ontology_concepts

    org, _, headers = _member(client, db_session)
    concepts = seed_risk_area_ontology_concepts(db_session)
    document_id = _upload(client, org, headers).json()["id"]
    q = f"?organization_id={org['id']}"
    assessment = client.post(
        f"/api/v1/risk-assessments{q}",
        json={
            "scope": "ORGANIZATION", "title": "A", "assessment_type": "BASELINE",
            "assessment_date": "2026-12-01T00:00:00Z", "generate_candidates": False,
        },
        headers=headers,
    ).json()
    finding = client.post(
        f"/api/v1/risk-assessments/{assessment['id']}/findings{q}",
        json={
            "risk_area_concept_id": str(next(iter(concepts.values()))), "title": "F",
            "evidence": [{"evidence_type": "KNOWLEDGE_DOCUMENT", "reference_id": document_id}],
        },
        headers=headers,
    )
    assert finding.status_code == 201, finding.text

    response = client.delete(f"/api/v1/organizations/{org['id']}/documents/{document_id}", headers=headers)

    assert response.status_code == 409
    assert response.json()["error"]["details"]["reason"] == "in_use"
    assert _list(client, org, headers).json()["total"] == 1


@pytest.mark.parametrize("role", ["HSE_USER", "VIEWER"])
def test_readers_can_list_but_not_upload_or_remove(client, db_session, role):
    org, _, headers = _member(client, db_session, role=role)
    assert _list(client, org, headers).status_code == 200
    assert _upload(client, org, headers).status_code == 403
    assert client.delete(f"/api/v1/organizations/{org['id']}/documents/{uuid.uuid4()}", headers=headers).status_code == 403


def test_another_organizations_documents_are_out_of_reach(client, db_session):
    org, _, headers = _member(client, db_session)
    other, _, other_headers = _member(client, db_session, name="Other Org")
    document_id = _upload(client, org, headers).json()["id"]

    assert _list(client, org, other_headers).status_code == 403
    assert _upload(client, org, other_headers).status_code == 403
    assert _list(client, other, other_headers).json() == {"items": [], "total": 0}
    # The other organization's own path with this document's id.
    crossed = client.delete(f"/api/v1/organizations/{other['id']}/documents/{document_id}", headers=other_headers)
    assert crossed.status_code == 404
    assert _list(client, org, headers).json()["total"] == 1


def test_upload_needs_a_signed_in_person(client, db_session):
    org, _, _ = _member(client, db_session)
    assert _upload(client, org, {}).status_code == 401
