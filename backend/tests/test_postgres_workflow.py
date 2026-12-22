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
from app.services.audit import EVENT_KEY_KEK_ROTATED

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
            with Session(
                conn, join_transaction_mode="create_savepoint", expire_on_commit=False
            ) as db:
                yield db

        app.dependency_overrides[get_db] = session
        with TestClient(app) as client:
            yield client, session
        conn.rollback()
    engine.dispose()


def test_owner_isolation_and_rotation(postgres_vault, monkeypatch):
    client, session = postgres_vault

    def login(email):
        credentials = {"email": email, "password": secrets.token_urlsafe(65)}
        registration = client.post(API + "/auth/register", json={**credentials, "full_name": "QA"})
        assert registration.status_code == 201
        assert client.post(API + "/auth/login", json=credentials).status_code == 200

    login("owner@example.org")
    assert client.get(API + "/roles/me").json()["role"] == "developer"
    original = client.cookies["access_token"]
    assert client.post(API + "/auth/refresh").status_code == 200
    current = client.cookies["access_token"]
    saved_cookies = dict(client.cookies)
    client.cookies.clear()
    assert (
        client.get(API + "/auth/me", headers={"Authorization": f"Bearer {original}"}).status_code
        == 401
    )
    client.cookies.update(saved_cookies)
    created = client.post(API + "/secrets", json={"name": "sample", "value": "first"})
    assert created.status_code == 201
    path = API + "/secrets/" + created.json()["id"]
    assert client.put(path, json={"value": "second"}).status_code == 200
    assert client.get(API + "/secrets").json()["items"][0]["current_version"] == 2
    from app.api.deps import settings_provider
    from app.models.key import DataEncryptionKey, KeyEncryptionKey
    from app.models.secret import SecretVersion
    from app.security.crypto import EncryptedPayload, decrypt
    from app.services.key_management import decrypt_dek, decrypt_kek

    settings = client.app.dependency_overrides[settings_provider]()
    for db in session():
        versions = list(db.scalars(select(SecretVersion).order_by(SecretVersion.version)))
        assert len({v.dek_id for v in versions}) == 2
        wrapped = {}
        for version, expected in zip(versions, (b"first", b"second"), strict=True):
            dek = db.get(DataEncryptionKey, version.dek_id)
            kek = db.get(KeyEncryptionKey, dek.kek_id)
            assert decrypt_kek(kek, settings) != kek.encrypted_key_material
            raw = decrypt_dek(dek, db, settings)
            assert raw != dek.encrypted_key_material
            assert version.ciphertext != expected
            payload = EncryptedPayload(version.ciphertext, version.nonce, version.auth_tag)
            assert decrypt(payload, raw) == expected
            wrapped[version.id] = (version.ciphertext, dek.encrypted_key_material)

    rotate = API + "/keys/kek/rotate"
    assert client.post(rotate).status_code == 403
    import sys
    from contextlib import contextmanager

    from app import manage

    owner_id = client.get(API + "/auth/me").json()["id"]
    with monkeypatch.context() as patch:
        patch.setattr(manage, "SessionLocal", contextmanager(session))
        patch.setattr(sys, "argv", ["manage", "assign-role", owner_id, "admin"])
        manage.main()
    assert client.get(API + "/roles/me").json()["role"] == "admin"
    rotated = client.post(rotate)
    assert rotated.status_code == 200
    assert rotated.json()["deks_re_encrypted"] == 2
    for db in session():
        for version_id, (original_ciphertext, old_wrap) in wrapped.items():
            version = db.get(SecretVersion, version_id)
            assert version.ciphertext == original_ciphertext
            assert db.get(DataEncryptionKey, version.dek_id).encrypted_key_material != old_wrap
    assert client.get(path + "/value").json()["value"] == "second"
    assert EVENT_KEY_KEK_ROTATED in client.get(API + "/audit").text
    assert client.post(API + "/auth/logout").status_code == 204
    assert (
        client.get(API + "/auth/me", headers={"Authorization": f"Bearer {current}"}).status_code
        == 401
    )
    login("other@example.org")
    assert client.get(API + "/secrets").json()["total"] == 0
    for suffix in ("", "/value", "/versions"):
        assert client.get(path + suffix).status_code in {403, 404}
    assert client.delete(path).status_code in {403, 404}
