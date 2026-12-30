import uuid

import pytest
from sqlalchemy import select

from app.models.audit_log import AuditLog
from app.models.organization_membership import OrganizationMembership
from app.models.user import User
from tests.conftest import dev_auth_headers, platform_admin_headers


def create_org(client, name="Acme Industrial"):
    return client.post(
        "/api/v1/organizations", json={"name": name}, headers=platform_admin_headers()
    ).json()


def test_create_site_belongs_to_organization(client):
    org = create_org(client)
    headers = platform_admin_headers()

    response = client.post(
        f"/api/v1/organizations/{org['id']}/sites",
        json={"name": "Plant 1", "location": "Houston", "country": "US"},
        headers=headers,
    )

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Plant 1"
    assert body["organization_id"] == org["id"]
    assert uuid.UUID(body["id"])


def test_list_sites_for_organization(client):
    org = create_org(client)
    headers = platform_admin_headers()
    client.post(f"/api/v1/organizations/{org['id']}/sites", json={"name": "Plant 1"}, headers=headers)
    client.post(f"/api/v1/organizations/{org['id']}/sites", json={"name": "Plant 2"}, headers=headers)

    response = client.get(f"/api/v1/organizations/{org['id']}/sites", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 2
    assert {s["name"] for s in body} == {"Plant 1", "Plant 2"}
    assert all(s["organization_id"] == org["id"] for s in body)


def test_create_site_under_missing_organization_returns_404(client):
    response = client.post(
        f"/api/v1/organizations/{uuid.uuid4()}/sites",
        json={"name": "Plant 1"},
        headers=platform_admin_headers(),
    )
    assert response.status_code == 404


def _member(db_session, org, role, email):
    user = _user(db_session, email=email)
    db_session.add(OrganizationMembership(user_id=user.id, organization_id=uuid.UUID(org["id"]), role=role))
    db_session.commit()
    return user


def _user(db_session, *, email):
    user = User(email=email, name="Site Person")
    db_session.add(user)
    db_session.commit()
    return user


def _url(org):
    return f"/api/v1/organizations/{org['id']}/sites"


def test_site_details_are_trimmed_and_blank_ones_dropped(client):
    org = create_org(client)
    response = client.post(
        _url(org),
        json={"name": "  Plant 1 ", "location": "   ", "country": " NG "},
        headers=platform_admin_headers(),
    )
    assert response.status_code == 201
    assert {k: response.json()[k] for k in ("name", "location", "country")} == {
        "name": "Plant 1",
        "location": None,
        "country": "NG",
    }


def test_blank_site_name_is_refused(client):
    org = create_org(client)
    assert client.post(_url(org), json={"name": "   "}, headers=platform_admin_headers()).status_code == 422


def test_duplicate_site_name_is_refused_ignoring_case_and_spaces(client):
    org = create_org(client)
    headers = platform_admin_headers()
    assert client.post(_url(org), json={"name": "Plant 1"}, headers=headers).status_code == 201

    response = client.post(_url(org), json={"name": " plant 1 "}, headers=headers)

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "SITE_NAME_TAKEN"
    assert len(client.get(_url(org), headers=headers).json()) == 1


def test_two_organizations_can_use_the_same_site_name(client):
    headers = platform_admin_headers()
    for name in ("Org A", "Org B"):
        org = create_org(client, name)
        assert client.post(_url(org), json={"name": "Plant 1"}, headers=headers).status_code == 201


def test_adding_a_site_records_who_did_it(client, db_session):
    org = create_org(client)
    manager = _member(db_session, org, "HSE_MANAGER", "manager@example.com")

    response = client.post(_url(org), json={"name": "Plant 1"}, headers=dev_auth_headers(manager.id))

    assert response.status_code == 201
    row = db_session.execute(select(AuditLog).where(AuditLog.action == "SITE_CREATED")).scalar_one()
    assert row.user_id == manager.id
    assert row.organization_id == uuid.UUID(org["id"])
    assert row.resource_id == uuid.UUID(response.json()["id"])


@pytest.mark.parametrize("role", ["HSE_ANALYST", "HSE_USER", "VIEWER"])
def test_roles_without_site_manage_cannot_add_a_site(client, db_session, role):
    org = create_org(client)
    user = _member(db_session, org, role, "someone@example.com")

    assert client.post(_url(org), json={"name": "Plant 1"}, headers=dev_auth_headers(user.id)).status_code == 403
