"""Operator-only role provisioning. Run from the backend directory."""

import argparse
from uuid import UUID

from app.db.session import SessionLocal
from app.models.user import User
from app.services.rbac import (
    ROLE_PERMISSIONS,
    assign_role_to_user,
    get_role_by_name,
    seed_roles_and_permissions,
)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["assign-role"])
    parser.add_argument("user_id", type=UUID)
    parser.add_argument("role", choices=sorted(ROLE_PERMISSIONS))
    args = parser.parse_args()
    with SessionLocal() as db:
        user = db.get(User, args.user_id)
        if not user or not user.is_active:
            parser.error("An active user with this UUID is required")
        if get_role_by_name(db, args.role) is None:
            seed_roles_and_permissions(db)
        assign_role_to_user(db, user, args.role)
        print(f"Assigned {args.role} to {user.id}")


if __name__ == "__main__":
    main()
