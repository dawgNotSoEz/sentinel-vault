from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.core.config import Settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.services.audit import log_auth_login, log_permission_denied
from app.services.rbac import list_roles, seed_roles_and_permissions

URL = "/api/v1/audit"


@compiles(JSONB, "sqlite")
def sqlite_json(*args, **kwargs):
    return "JSON"


@pytest.fixture
def audit_client():
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    actor = SimpleNamespace(id=uuid4(), role=None)
    other = uuid4()
    app = create_app(Settings(APP_ENV="test"))
    with Session(engine) as db:
        seed_roles_and_permissions(db)
        actor.roles = {role.name: role for role in list_roles(db)}
        actor.role = actor.roles["developer"]
        log_auth_login(db, actor.id)
        log_auth_login(db, other)
        log_permission_denied(db, other, "secret.read", "secret")
        app.dependency_overrides[get_db] = lambda: db
        app.dependency_overrides[get_current_user] = lambda: actor
        with TestClient(app) as client:
            yield client, actor, other
    engine.dispose()


def test_user_scope(audit_client):
    client, actor, other = audit_client
    result = client.get(URL).json()
    assert result["total"] == 1
    assert result["items"][0]["resource_id"] == str(actor.id)
    assert client.get(URL, params={"user_id": other}).status_code == 403
    assert client.get(URL, params={"outcome": "denied"}).json()["total"] == 0


def test_admin_filters(audit_client):
    client, actor, other = audit_client
    actor.role = actor.roles["admin"]
    assert client.get(URL + "/me").json()["total"] == 1
    params = {"user_id": other, "page_size": 1}
    result = client.get(URL, params=params).json()
    assert result["total"] == 2
    assert len(result["items"]) == 1
    result = client.get(URL, params={**params, "outcome": "denied"}).json()
    assert result["total"] == 1
    assert result["items"][0]["action"] == "permission.denied"
    assert client.get(URL, params={"outcome": "unknown"}).status_code == 422


SECRETS = "/api/v1/secrets"


def test_secret_audit_lifecycle(audit_client):
    client, actor, _ = audit_client
    category = client.post(SECRETS + "/categories", json={"name": "personal"}).json()
    payload = {"name": "token", "value": "private-value", "category_id": category["id"]}
    created = client.post(SECRETS, json=payload)
    assert created.status_code == 201, created.text
    key = created.json()["id"]
    path = f"{SECRETS}/{key}"
    assert client.put(path, json={"value": "replacement-value"}).status_code == 200
    listing = client.get(SECRETS, params={"search": "tok", "category_id": category["id"]})
    assert listing.json()["items"][0]["current_version"] == 2
    assert "replacement-value" not in listing.text
    assert client.get(path + "/versions").json()[0]["version"] == 2
    value = client.get(path + "/value")
    assert value.headers["cache-control"] == "no-store"
    assert value.json()["value"] == "replacement-value"
    assert client.delete(path).status_code == 204
    assert client.delete(path).status_code == 404
    response = client.get(URL, params={"resource_type": "secret"})
    assert "private-value" not in response.text
    assert "replacement-value" not in response.text
    events = response.json()["items"]
    assert sorted(e["action"] for e in events) == [
        "secret.create",
        "secret.delete",
        "secret.read_value",
        "secret.update",
    ]
    assert all(e["resource_id"] == key and e["user_id"] == str(actor.id) for e in events)
    update = next(e for e in events if e["action"] == "secret.update")
    assert update["metadata_json"] == {"secret_name": "token", "new_version": 2}


def test_category_ownership(audit_client):
    client, actor, other = audit_client
    category = client.post(SECRETS + "/categories", json={"name": "personal"}).json()
    actor.id = other
    payload = {"name": "token", "value": "private-value"}
    key = client.post(SECRETS, json=payload).json()["id"]
    path = f"{SECRETS}/{key}"
    for invalid in [category["id"], str(uuid4())]:
        body = {**payload, "category_id": invalid, "name": "blocked"}
        assert client.post(SECRETS, json=body).status_code == 400
        assert client.put(path, json=body).status_code == 400
    assert client.get(path).json()["name"] == "token"
    assert client.get(path).json()["current_version"] == 1
    assert (
        client.get(URL, params={"resource_type": "secret", "outcome": "success"}).json()["total"]
        == 1
    )


@pytest.mark.parametrize("role", ["viewer", None])
def test_secret_permissions(audit_client, role):
    client, actor, other = audit_client
    payload = {"name": "token", "value": "private-value"}
    key = client.post(SECRETS, json=payload).json()["id"]
    path = f"{SECRETS}/{key}"
    actor.role = actor.roles.get(role)
    assert client.post(SECRETS, json=payload).status_code == 403
    assert client.post(SECRETS + "/categories", json={"name": "new"}).status_code == 403
    assert client.put(path, json={"name": "changed"}).status_code == 403
    assert client.delete(path).status_code == 403
    for endpoint in (SECRETS, SECRETS + "/categories", path, path + "/value", path + "/versions"):
        assert client.get(endpoint).status_code == (200 if role else 403)

    # Administrative permissions do not confer ownership.
    actor.role = actor.roles["admin"]
    actor.id = other
    assert client.get(path + "/value").status_code == 403
    assert client.put(path, json={"name": "changed"}).status_code == 403
    assert client.delete(path).status_code == 403


def test_audit_failure_withholds_value_and_rolls_back_changes(audit_client, monkeypatch):
    from sqlalchemy.exc import SQLAlchemyError

    client, _, _ = audit_client
    payload = {"name": "demo", "value": "only-in-test"}
    path = SECRETS + "/" + client.post(SECRETS, json=payload).json()["id"]

    def unavailable(self):
        raise SQLAlchemyError("test audit outage")

    with monkeypatch.context() as patch:
        patch.setattr(Session, "commit", unavailable)
        read = client.get(path + "/value")
        assert read.status_code == 503
        assert payload["value"] not in read.text
        assert client.put(path, json={"value": "should-not-persist"}).status_code == 503
        assert client.delete(path).status_code == 503
        assert client.post(SECRETS, json={**payload, "name": "second"}).status_code == 503
    assert client.get(SECRETS).json()["total"] == 1
    assert client.get(path + "/value").json()["value"] == payload["value"]
    assert len(client.get(path + "/versions").json()) == 1


def test_validation_does_not_echo_credentials(audit_client):
    client, _, _ = audit_client
    response = client.post(SECRETS, json={"name": "demo", "value": ["sensitive-example"]})
    assert response.status_code == 422
    assert "sensitive-example" not in response.text
