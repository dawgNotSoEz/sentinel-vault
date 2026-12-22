# Source map

| When changing | Start here |
| --- | --- |
| Private Windows runtime | [Launcher source and runtime boundaries](../../deploy/windows/README.md) |
| HTTP routes and validation | [Handlers](../../backend/app/api/v1) and [schemas](../../backend/app/schemas) |
| Ownership, sessions, audit events or keys | [Services](../../backend/app/services) and [security helpers](../../backend/app/security) |
| Persistence | [Models](../../backend/app/models) and [migrations](../../backend/alembic/versions) |
| Dashboard flows | [Pages](../../frontend/src/pages), [secret controls](../../frontend/src/components/secrets) and [hooks](../../frontend/src/hooks) |
| Native client requests or demo behavior | [Axios setup](../../frontend/src/lib/api.ts) and [demo adapter](../../frontend/src/demo/adapter.ts) |
| Regression checks and delivery | [Backend tests](../../backend/tests) and [workflows](../../.github/workflows) |
