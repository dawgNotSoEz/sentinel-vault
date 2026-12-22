"""Run with VAULT_TEST_POSTGRES set to a disposable PostgreSQL database."""

import os
import secrets
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.user import User
from app.services.audit import EVENT_KEY_KEK_ROTATED
from app.services.rbac import assign_role_to_user, seed_roles_and_permissions

API = "/api/v1"


@pytest.fixture
def postgres_vault():
    url = os.getenv("VAULT_TEST_POSTGRES")
    if not url:
        pytest.skip("Set VAULT_TEST_POSTGRES for the PostgreSQL workflow")
    engine = create_engine(url)
    settings = Settings(
        APP_ENV="test", MASTER_KEY_HEX=secrets.token_hex(32), JWT_SECRET_KEY=secrets.token_hex(32)
    )
    app = create_app(settings)
    # Keep DDL and service commits inside a disposable outer transaction.
    with engine.connect() as conn:
        schema = "vault_test_" + uuid4().hex
        conn.execute(text(f"CREATE SCHEMA {schema}"))
        conn.execute(text(f"SET LOCAL search_path TO {schema}"))
        Base.metadata.create_all(conn)

        def session():
            with Session(conn, join_transaction_mode="create_savepoint", expire_on_commit=False) as db:
                yield db

        app.dependency_overrides[get_db] = session
        with TestClient(app) as client:
            yield client, session
        conn.rollback()
    engine.dispose()


def test_owner_isolation_and_rotation(postgres_vault):
    client, session = postgres_vault

    def login(email):
        credentials = {"email": email, "password": secrets.token_urlsafe(24)}
        registration = client.post(API + "/auth/register", json={**credentials, "full_name": "QA"})
        assert registration.status_code == 201
        assert client.post(API + "/auth/login", json=credentials).status_code == 200

    login("owner@example.org")
    created = client.post(API + "/secrets", json={"name": "sample", "value": "first"})
    assert created.status_code == 201
    path = API + "/secrets/" + created.json()["id"]
    assert client.put(path, json={"value": "second"}).status_code == 200
    assert client.get(API + "/secrets").json()["items"][0]["current_version"] == 2
    rotate = API + "/keys/kek/rotate"
    assert client.post(rotate).status_code == 403
    for db in session():
        seed_roles_and_permissions(db)
        owner = db.scalar(select(User).where(User.email == "owner@example.org"))
        assign_role_to_user(db, owner, "admin")
    rotated = client.post(rotate)
    assert rotated.status_code == 200
    assert rotated.json()["deks_re_encrypted"] == 2
    assert client.get(path + "/value").json()["value"] == "second"
    assert EVENT_KEY_KEK_ROTATED in client.get(API + "/audit").text
    assert client.post(API + "/auth/logout").status_code == 204
    login("other@example.org")
    assert client.get(API + "/secrets").json()["total"] == 0
    for suffix in ("", "/value", "/versions"):
        assert client.get(path + suffix).status_code in {403, 404}
    assert client.delete(path).status_code in {403, 404}
