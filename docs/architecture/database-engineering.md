# Database setup and tests

Use PostgreSQL for the application. Follow the [native setup](../../README.md#run-from-source) to configure `DATABASE_URL`. From `backend/` with the Python environment active, run:

```sh
python -m alembic current
python -m alembic upgrade head
python -m alembic current
```

The [migration environment](../../backend/alembic/env.py) uses the API settings. Check the target database before upgrading. The Compose backend runs the upgrade on startup.

## Test coverage

[Migration tests](../../backend/tests/test_alembic.py) and the [PostgreSQL workflow](../../backend/tests/test_postgres_workflow.py) address different questions. The workflow creates tables from model metadata inside an isolated schema and rolls back its outer transaction. It needs a disposable PostgreSQL database with schema creation privileges and skips when `VAULT_TEST_POSTGRES` is unset. Run migrations against an empty development database separately to check the upgrade path.
