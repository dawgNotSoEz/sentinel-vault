from functools import lru_cache
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

Environment = Literal["development", "test", "staging", "production"]


class Settings(BaseSettings):
    """Application settings loaded from environment variables.

    The defaults are safe for local development only. Production deployments must
    override secrets and database URLs through environment variables.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
        env_ignore_empty=True,
    )

    app_name: str = Field(default="Sentinel Vault", validation_alias="APP_NAME")
    app_env: Environment = Field(default="development", validation_alias="APP_ENV")
    api_v1_prefix: str = Field(default="/api/v1", validation_alias="API_V1_PREFIX")
    frontend_url: str = Field(default="http://localhost:3000", validation_alias="FRONTEND_URL")
    database_url: str = Field(
        default="postgresql+psycopg://sentinel:sentinel@localhost:5432/sentinel_vault",
        validation_alias="DATABASE_URL",
    )
    jwt_secret_key: str = Field(
        default="change-me-in-development", validation_alias="JWT_SECRET_KEY"
    )
    allow_registration: bool | None = Field(default=None, validation_alias="ALLOW_REGISTRATION")
    jwt_algorithm: Literal["HS256"] = Field(default="HS256", validation_alias="JWT_ALGORITHM")
    access_token_ttl_minutes: int = Field(default=15, validation_alias="ACCESS_TOKEN_TTL_MINUTES")
    refresh_token_ttl_days: int = Field(default=30, validation_alias="REFRESH_TOKEN_TTL_DAYS")
    master_key_id: str = Field(default="local-dev-master-key", validation_alias="MASTER_KEY_ID")
    # 32-byte master key encoded as 64 hex characters.
    # NEVER commit a real value here. Generate one with:
    #   python -c "import secrets; print(secrets.token_hex(32))"
    master_key_hex: str = Field(
        default="0" * 64,
        validation_alias="MASTER_KEY_HEX",
    )
    log_level: str = Field(default="INFO", validation_alias="LOG_LEVEL")

    @property
    def master_key_bytes(self) -> bytes:
        """Return the 32-byte master key decoded from hex."""
        try:
            raw = bytes.fromhex(self.master_key_hex)
        except ValueError as exc:
            raise ValueError("MASTER_KEY_HEX must be a valid 64-character hex string") from exc
        if len(raw) != 32:
            raise ValueError("MASTER_KEY_HEX must decode to exactly 32 bytes (64 hex chars)")
        return raw

    @model_validator(mode="after")
    def validate_deployment(self) -> Self:
        """Reject local credentials before connecting to a deployed database."""
        if self.app_env not in {"staging", "production"}:
            return self

        origin = urlsplit(self.frontend_url)
        if (
            origin.scheme != "https"
            or not origin.hostname
            or origin.username is not None
            or origin.path not in {"", "/"}
            or origin.query
            or origin.fragment
        ):
            raise ValueError("FRONTEND_URL must be an HTTPS origin")
        signing_key = self.jwt_secret_key.strip()
        if len(signing_key.encode()) < 32 or len(set(signing_key)) == 1:
            raise ValueError("JWT_SECRET_KEY must be a random secret of at least 32 bytes")
        if len(set(self.master_key_bytes)) == 1 or len(self.master_key_hex) != 64:
            raise ValueError("MASTER_KEY_HEX must be a random 32-byte key encoded as hex")
        if signing_key.lower() == self.master_key_hex.lower():
            raise ValueError("JWT_SECRET_KEY and MASTER_KEY_HEX must be independent")

        try:
            url = make_url(self.database_url)
        except (ArgumentError, ValueError):
            raise ValueError("DATABASE_URL is invalid") from None
        if url.get_backend_name() != "postgresql":
            raise ValueError("DATABASE_URL must use PostgreSQL")
        passwords = url.normalized_query.get("password", ())
        if any(
            p.strip().lower() in {"", "sentinel"}
            for p in (url.password, *passwords)
            if p is not None
        ):
            raise ValueError("DATABASE_URL must not use a blank or development password")
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
