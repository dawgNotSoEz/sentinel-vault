"""Persist audit events without recording passwords or decrypted secret values."""

from __future__ import annotations

import logging
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog, AuditOutcome

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Event name constants — use these everywhere, no magic strings
# ---------------------------------------------------------------------------

# Auth events
EVENT_AUTH_REGISTER = "auth.register"
EVENT_AUTH_LOGIN = "auth.login"
EVENT_AUTH_LOGIN_FAILED = "auth.login_failed"
EVENT_AUTH_LOGOUT = "auth.logout"
EVENT_AUTH_REFRESH = "auth.refresh"

# Secret events
EVENT_SECRET_CREATE = "secret.create"
EVENT_SECRET_READ_VALUE = "secret.read_value"
EVENT_SECRET_UPDATE = "secret.update"
EVENT_SECRET_DELETE = "secret.delete"

# Key management events
EVENT_KEY_KEK_BOOTSTRAPPED = "key.kek_bootstrapped"
EVENT_KEY_KEK_ROTATED = "key.kek_rotated"
EVENT_KEY_DEK_GENERATED = "key.dek_generated"

# RBAC events
EVENT_PERMISSION_DENIED = "permission.denied"


# ---------------------------------------------------------------------------
# Core log writer
# ---------------------------------------------------------------------------


class AuditUnavailable(RuntimeError):
    """The caller must withhold the result when the event cannot be saved."""


def log_event(
    db: Session,
    *,
    action: str,
    outcome: AuditOutcome,
    resource_type: str,
    user_id: UUID | None = None,
    resource_id: UUID | str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    metadata: dict | None = None,
) -> AuditLog:
    """Commit the event and any pending vault operation together."""
    entry = AuditLog(
        user_id=user_id,
        action=action,
        outcome=outcome,
        resource_type=resource_type,
        resource_id=UUID(str(resource_id)) if resource_id is not None else None,
        ip_address=ip_address[:45] if ip_address else None,
        user_agent=user_agent[:500] if user_agent else None,
        metadata_json=metadata or {},
    )
    db.add(entry)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        logger.error("Audit commit failed for %s", action)
        raise AuditUnavailable from None

    logger.debug(
        "AUDIT %s action=%s resource=%s/%s outcome=%s",
        user_id,
        action,
        resource_type,
        resource_id,
        outcome,
    )
    return entry


# ---------------------------------------------------------------------------
# Convenience wrappers — one per major event type
# ---------------------------------------------------------------------------


def log_auth_register(
    db: Session,
    user_id: UUID,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_AUTH_REGISTER,
        outcome=AuditOutcome.SUCCESS,
        resource_type="user",
        user_id=user_id,
        resource_id=user_id,
        ip_address=ip,
        user_agent=ua,
    )


def log_auth_login(
    db: Session,
    user_id: UUID,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_AUTH_LOGIN,
        outcome=AuditOutcome.SUCCESS,
        resource_type="user",
        user_id=user_id,
        resource_id=user_id,
        ip_address=ip,
        user_agent=ua,
    )


def log_auth_login_failed(
    db: Session,
    email: str,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_AUTH_LOGIN_FAILED,
        outcome=AuditOutcome.FAILURE,
        resource_type="user",
        user_id=None,
        resource_id=None,
        ip_address=ip,
        user_agent=ua,
        metadata={"attempted_email": email},
    )


def log_auth_logout(
    db: Session,
    user_id: UUID,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_AUTH_LOGOUT,
        outcome=AuditOutcome.SUCCESS,
        resource_type="user",
        user_id=user_id,
        resource_id=user_id,
        ip_address=ip,
        user_agent=ua,
    )


def log_secret_read(
    db: Session,
    user_id: UUID,
    secret_id: UUID,
    secret_name: str,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_SECRET_READ_VALUE,
        outcome=AuditOutcome.SUCCESS,
        resource_type="secret",
        user_id=user_id,
        resource_id=secret_id,
        ip_address=ip,
        user_agent=ua,
        metadata={"secret_name": secret_name},
    )


def log_secret_create(
    db: Session,
    user_id: UUID,
    secret_id: UUID,
    secret_name: str,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_SECRET_CREATE,
        outcome=AuditOutcome.SUCCESS,
        resource_type="secret",
        user_id=user_id,
        resource_id=secret_id,
        ip_address=ip,
        user_agent=ua,
        metadata={"secret_name": secret_name},
    )


def log_secret_update(
    db: Session,
    user_id: UUID,
    secret_id: UUID,
    secret_name: str,
    new_version: int,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_SECRET_UPDATE,
        outcome=AuditOutcome.SUCCESS,
        resource_type="secret",
        user_id=user_id,
        resource_id=secret_id,
        ip_address=ip,
        user_agent=ua,
        metadata={"secret_name": secret_name, "new_version": new_version},
    )


def log_secret_delete(
    db: Session,
    user_id: UUID,
    secret_id: UUID,
    secret_name: str,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_SECRET_DELETE,
        outcome=AuditOutcome.SUCCESS,
        resource_type="secret",
        user_id=user_id,
        resource_id=secret_id,
        ip_address=ip,
        user_agent=ua,
        metadata={"secret_name": secret_name},
    )


def log_kek_rotated(
    db: Session,
    user_id: UUID,
    new_version: int,
    deks_re_encrypted: int,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_KEY_KEK_ROTATED,
        outcome=AuditOutcome.SUCCESS,
        resource_type="kek",
        user_id=user_id,
        ip_address=ip,
        user_agent=ua,
        metadata={"new_version": new_version, "deks_re_encrypted": deks_re_encrypted},
    )


def log_permission_denied(
    db: Session,
    user_id: UUID | None,
    action: str,
    resource_type: str,
    resource_id: UUID | str | None = None,
    ip: str | None = None,
    ua: str | None = None,
) -> None:
    log_event(
        db,
        action=EVENT_PERMISSION_DENIED,
        outcome=AuditOutcome.DENIED,
        resource_type=resource_type,
        user_id=user_id,
        resource_id=resource_id,
        ip_address=ip,
        user_agent=ua,
        metadata={"attempted_action": action},
    )


# ---------------------------------------------------------------------------
# Audit query helpers (for the audit dashboard API)
# ---------------------------------------------------------------------------


def get_audit_logs(
    db: Session,
    user_id: UUID | None = None,
    action: str | None = None,
    resource_type: str | None = None,
    page: int = 1,
    page_size: int = 50,
    outcome: AuditOutcome | None = None,
) -> dict:
    """Query audit logs with optional filters. Returns paginated results."""
    from sqlalchemy import func

    query = select(AuditLog)

    if user_id is not None:
        query = query.where(AuditLog.user_id == user_id)
    if outcome is not None:
        query = query.where(AuditLog.outcome == outcome)
    if action is not None:
        query = query.where(AuditLog.action == action)
    if resource_type is not None:
        query = query.where(AuditLog.resource_type == resource_type)

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    query = query.order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
    offset = (page - 1) * page_size
    rows = list(db.scalars(query.offset(offset).limit(page_size)))

    return {
        "items": rows,
        "total": total,
        "page": page,
        "page_size": page_size,
    }
