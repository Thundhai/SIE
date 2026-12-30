"""`POST /api/v1/events` -- a signed-in person reports what happened."""

import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from starlette.testclient import TestClient

from app.main import app
from app.models.audit_log import AuditLog
from app.models.idempotency_key import IdempotencyKey
from app.models.safety_event import SafetyEvent
from app.schemas.events import REPORT_CATEGORIES
from app.services.api_client_service import api_client_service
from app.services.permissions import OrganizationRole, Permission
from tests.conftest import dev_auth_headers
from tests.intelligence_test_helpers import make_org, make_org_member, make_site

_URL = "/api/v1/events"


def _payload(**overrides) -> dict:
    payload = {
        "event_type": "NEAR_MISS",
        "event_time": "2026-06-01T09:30:00+01:00",
        "description": "A pallet slipped off the forks beside the walkway.",
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def reporter(db_session):
    org = make_org(db_session)
    return org, make_org_member(db_session, org.id, role=OrganizationRole.HSE_USER)


def _report(client, org, user, key=None, **overrides):
    headers = dev_auth_headers(user.id)
    if key is not None:
        headers["Idempotency-Key"] = key
    return client.post(f"{_URL}?organization_id={org.id}", json=_payload(**overrides), headers=headers)


def _events(db_session, org) -> list[SafetyEvent]:
    return list(db_session.execute(select(SafetyEvent).where(SafetyEvent.organization_id == org.id)).scalars())


def test_a_report_is_stored_as_an_open_valid_event_and_can_be_read_back(client, db_session, reporter):
    org, user = reporter
    site = make_site(db_session, org.id, name="North Yard")

    response = _report(
        client,
        org,
        user,
        category="DROPPED_OBJECT",
        site_id=str(site.id),
        location="  Loading   bay 2 ",
        potential_severity="HIGH",
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert (body["event_type"], body["event_subtype"], body["status"]) == ("NEAR_MISS", "DROPPED_OBJECT", "OPEN")
    assert (body["site_name"], body["location"]) == ("North Yard", "Loading bay 2")
    assert (body["severity"], body["potential_severity"]) == (None, "HIGH")
    assert body["data_quality_status"] == "VALID"
    assert body["provenance"]["source_system"] == "SIE"
    # Stored as UTC. (SQLite hands the value back without its offset.)
    assert body["event_time"].startswith("2026-06-01T08:30:00")
    assert body["reported_time"] is not None

    read = client.get(f"{_URL}/{body['id']}?organization_id={org.id}", headers=dev_auth_headers(user.id))
    assert read.status_code == 200
    assert read.json()["description"] == _payload()["description"]
    listed = client.get(f"{_URL}?organization_id={org.id}&status=OPEN", headers=dev_auth_headers(user.id)).json()
    assert [item["id"] for item in listed["items"]] == [body["id"]]


def test_the_audit_row_names_the_reporter_and_never_holds_the_description(client, db_session, reporter):
    org, user = reporter
    event_id = _report(client, org, user).json()["id"]

    entry = db_session.execute(select(AuditLog).where(AuditLog.action == "SAFETY_EVENT_REPORTED")).scalar_one()
    assert (entry.user_id, entry.organization_id, str(entry.resource_id)) == (user.id, org.id, event_id)
    assert "pallet" not in str(entry.__dict__)


@pytest.mark.parametrize(
    ("role", "expected"),
    [
        (OrganizationRole.ORG_ADMIN, 201),
        (OrganizationRole.HSE_MANAGER, 201),
        (OrganizationRole.HSE_ANALYST, 201),
        (OrganizationRole.HSE_USER, 201),
        (OrganizationRole.VIEWER, 403),
    ],
)
def test_every_role_but_viewer_can_report(client, db_session, role, expected):
    org = make_org(db_session)
    user = make_org_member(db_session, org.id, role=role)
    assert _report(client, org, user).status_code == expected
    assert len(_events(db_session, org)) == (1 if expected == 201 else 0)


def test_reporting_needs_a_signed_in_person(client, db_session, reporter):
    org, _ = reporter
    assert client.post(f"{_URL}?organization_id={org.id}", json=_payload()).status_code == 401


def test_an_integration_is_sent_to_the_ingestion_api(client, db_session, reporter):
    org, _ = reporter
    credential = api_client_service.create(
        db_session, organization_id=org.id, name="ERP", scopes=[Permission.SAFETY_DATA_WRITE.value]
    )
    response = client.post(
        f"{_URL}?organization_id={org.id}",
        json=_payload(),
        headers={"Authorization": f"Bearer {credential.client_id}:{credential.secret}"},
    )
    assert response.status_code == 403
    assert "/data/ingestion" in response.json()["error"]["message"]
    assert _events(db_session, org) == []


def test_a_person_cannot_report_into_another_organization(client, db_session, reporter):
    _, user = reporter
    other = make_org(db_session, name="Other")
    assert _report(client, other, user).status_code == 403
    assert _events(db_session, other) == []


def test_another_organizations_site_is_not_found(client, db_session, reporter):
    org, user = reporter
    foreign = make_site(db_session, make_org(db_session, name="Other").id)
    assert _report(client, org, user, site_id=str(foreign.id)).status_code == 404
    assert _events(db_session, org) == []


def _in(**delta) -> str:
    return (datetime.now(timezone.utc) + timedelta(**delta)).isoformat()


@pytest.mark.parametrize(
    "overrides",
    [
        {"event_type": "TRAINING"},
        {"category": "UNSAFE_ACT"},  # an observation category on a near miss
        {"category": "OTHER"},
        {"event_time": "2026-06-01T09:30:00"},  # no UTC offset: which 09:30?
        {"event_time": _in(hours=1)},
        {"description": "   "},
        {"description": "x" * 5001},
        {"severity": "Terrible"},
        {"site_id": "not-a-uuid"},
        {"source_system": "ERP"},
        {"status": "CLOSED"},
        {"organization_id": str(uuid.UUID(int=1))},
    ],
    ids=lambda value: next(iter(value.items()))[0],
)
def test_a_wrong_value_is_refused_and_nothing_is_stored(client, db_session, reporter, overrides):
    org, user = reporter
    assert _report(client, org, user, **overrides).status_code == 422
    assert _events(db_session, org) == []


@pytest.mark.parametrize(
    ("event_type", "category", "field", "accepted"),
    [
        ("INCIDENT", None, "severity", True),
        ("INCIDENT", None, "potential_severity", False),
        ("NEAR_MISS", None, "severity", False),
        ("NEAR_MISS", None, "potential_severity", True),
        ("OBSERVATION", "UNSAFE_ACT", "severity", False),
        ("OBSERVATION", "UNSAFE_ACT", "potential_severity", True),
        ("OBSERVATION", "POSITIVE_OBSERVATION", "potential_severity", False),
    ],
)
def test_only_the_severity_that_fits_the_type_is_accepted(
    client, db_session, reporter, event_type, category, field, accepted
):
    org, user = reporter
    response = _report(client, org, user, event_type=event_type, category=category, **{field: "HIGH"})
    assert response.status_code == (201 if accepted else 422), response.text
    assert len(_events(db_session, org)) == accepted


def test_a_clock_a_little_fast_is_tolerated(client, db_session, reporter):
    org, user = reporter
    assert _report(client, org, user, event_time=_in(minutes=2)).status_code == 201


@pytest.mark.parametrize(
    ("event_type", "category"),
    sorted((kind.value, category) for kind, categories in REPORT_CATEGORIES.items() for category in categories),
)
def test_every_offered_category_is_accepted(client, db_session, reporter, event_type, category):
    org, user = reporter
    response = _report(client, org, user, event_type=event_type, category=category)
    assert (response.status_code, response.json()["event_subtype"]) == (201, category)


def test_sending_the_same_report_again_does_not_create_a_second_event(client, db_session, reporter):
    org, user = reporter
    first = _report(client, org, user, key="attempt-1")
    again = _report(client, org, user, key="attempt-1")
    assert again.status_code == 201
    assert again.json() == first.json()
    assert len(_events(db_session, org)) == 1

    changed = _report(client, org, user, key="attempt-1", description="Something else entirely.")
    assert changed.status_code == 409
    assert len(_events(db_session, org)) == 1


def test_two_separate_reports_with_the_same_text_are_two_events(client, db_session, reporter):
    org, user = reporter
    assert _report(client, org, user).json()["id"] != _report(client, org, user).json()["id"]
    assert len(_events(db_session, org)) == 2


@pytest.mark.parametrize("failing", ["app.api.v1.events.audit_service.log", "app.api.v1.events.store_response"])
def test_a_failure_part_way_leaves_no_event_behind(client, db_session, reporter, monkeypatch, failing):
    org, user = reporter

    def _boom(*args, **kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(failing, _boom)
    response = _report(TestClient(app, raise_server_exceptions=False), org, user, key="attempt-1")

    assert response.status_code == 500
    assert _events(db_session, org) == []
    assert db_session.execute(select(IdempotencyKey)).scalars().all() == []
