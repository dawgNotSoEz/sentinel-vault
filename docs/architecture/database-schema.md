# Database relationships

The [SQLAlchemy models](../../backend/app/models) define these groups of tables.

| Tables | Relationship |
| --- | --- |
| users, refresh_tokens | Each refresh record belongs to a user. |
| roles, permissions, role_permissions | Users can have a role. The join table assigns permissions to roles. |
| categories, secrets | Entries have an owner and an optional category. |
| secret_versions | A secret can have several encrypted versions. |
| deks, keks | A version uses a wrapped data key. Multiple data keys can share a wrapping key. |
| audit_logs | Event records describe operations and their actors. |

A soft-deleted secret retains its versions. Database backups can contain both historical ciphertext and readable metadata. See [key handling](cryptography.md) before restoring a database.
