import pytest

from app.core.config import Settings


def test_settings_defaults_are_development_safe(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("APP_ENV", raising=False)
    settings = Settings(_env_file=None)

    assert settings.app_name == "Sentinel Vault"
    assert settings.app_env == "development"
    assert settings.api_v1_prefix == "/api/v1"
    assert settings.is_production is False


def test_settings_can_be_overridden_for_tests() -> None:
    settings = Settings(APP_NAME="Sentinel Vault Test", APP_ENV="test", LOG_LEVEL="DEBUG")

    assert settings.app_name == "Sentinel Vault Test"
    assert settings.app_env == "test"
    assert settings.log_level == "DEBUG"


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_deployment_settings(environment):
    from secrets import token_hex

    from pydantic import ValidationError

    config = {
        "APP_ENV": environment,
        "FRONTEND_URL": "https://vault.example.org",
        "JWT_SECRET_KEY": token_hex(32),
        "MASTER_KEY_HEX": token_hex(32),
        "DATABASE_URL": "postgresql+psycopg://service:example-test-password@db/vault",
    }
    assert Settings(_env_file=None, **config).app_env == environment
    for field, value in [
        ("JWT_SECRET_KEY", "change-me-in-development"),
        ("JWT_SECRET_KEY", " " * 40),
        ("JWT_SECRET_KEY", config["MASTER_KEY_HEX"]),
        ("MASTER_KEY_HEX", "0" * 64),
        ("MASTER_KEY_HEX", "not-hex"),
        ("MASTER_KEY_HEX", "abcd"),
        ("DATABASE_URL", "postgresql+psycopg://sentinel:sentinel@postgres/vault"),
        ("DATABASE_URL", "postgresql://user@db/vault?password=sentinel"),
        ("DATABASE_URL", "malformed"),
        ("FRONTEND_URL", "http://example.org"),
    ]:
        with pytest.raises(ValidationError, match=field) as error:
            Settings(_env_file=None, **{**config, field: value})
        for secret in ("JWT_SECRET_KEY", "MASTER_KEY_HEX", "DATABASE_URL"):
            assert config[secret] not in str(error.value)


def test_registration_closed_in_production():
    import secrets

    from fastapi.testclient import TestClient

    from app.main import create_app

    settings = Settings(
        _env_file=None,
        APP_ENV="production",
        FRONTEND_URL="https://vault.example.org",
        MASTER_KEY_HEX=secrets.token_hex(32),
        JWT_SECRET_KEY=secrets.token_hex(32),
        DATABASE_URL="postgresql+psycopg://service:example-test-password@db/vault",
        ALLOW_REGISTRATION=None,
    )
    with TestClient(create_app(settings)) as client:
        response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "example@example.org",
                "password": secrets.token_urlsafe(32),
                "full_name": "Example",
            },
        )
        assert response.status_code == 403
