# Authentication and authorization

Registration creates a user with an Argon2 password hash. Sign-in sets HTTP-only access and refresh cookies. The API uses a JWT for access and records refresh-token state in PostgreSQL.

When an eligible request receives a 401, the [Axios interceptor](../../frontend/src/lib/api.ts) shares one refresh request among concurrent callers and retries once. Refresh rotates the token. The API checks the session ID on every authenticated request. Rotation revokes the previous session. Logout revokes the session and clears both cookies.

[Role checks](../../backend/app/services/rbac.py) govern privileged operations such as key rotation. Secret lookups also check the owner. A dashboard control being visible or hidden is insufficient to grant or deny access. The [PostgreSQL test](../../backend/tests/test_postgres_workflow.py) exercises both administrator rotation and isolation between users.

The demo starts with a simulated identity. Use a local stack to exercise real sessions.

## Account provisioning

New registrations receive the developer role. Registration defaults to closed in staging and production. Legacy accounts without a role have no secret permissions. A trusted operator with access to the backend environment can assign a role from the `backend/` directory using the same database settings as the API.

```text
python -m app.manage assign-role <user-uuid> <admin|developer|viewer>
```

Replace the placeholders with the account UUID and one role name. Verify the identity before granting administrator access. Secret value reads and secret writes require successful audit recording.
