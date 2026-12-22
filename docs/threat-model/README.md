# Threat model

The local stack protects secret values across accounts and stores encrypted versions in PostgreSQL. The API process is trusted with plaintext and the master key. The [static demo](../../frontend/src/demo/adapter.ts) has no security boundary between its sample user and browser data.

| Scenario | Current control | Remaining exposure |
| --- | --- | --- |
| Another user requests an entry by ID | Owner checks on secret operations | Regression tests cover selected routes and roles. |
| Someone reads a database backup | Encrypted values and wrapped keys | Names, tags and other metadata remain readable. A copy of the master key changes the risk. |
| A browser session is compromised | HTTP-only cookies and refresh rotation | A script executing in the signed-in application can still make requests. |
| A value is accidentally revealed | A separate read is required and audited | A person, browser extension or screen recorder can capture the displayed value. |
| An entry is deleted | Normal queries exclude soft-deleted rows | Historical versions and backups can retain data. |
| The API host is compromised | Application-level checks and audit events | The host can access keys and plaintext. Database logs are not an independent tamper-proof record. |

Use dummy data for evaluation. A deployment review would need to address TLS, key custody, recovery, audit retention, session abuse and host access. See [authentication](../architecture/authentication-system.md) and [key handling](../architecture/cryptography.md).
