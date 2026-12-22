# FastAPI configuration

[create_app](../../backend/app/main.py) configures logging, response headers, credentialed CORS and rate-limit handling. The [API router](../../backend/app/api/v1/router.py) is mounted under the configured prefix and at the root. Clients should use the versioned prefix, which defaults to `/api/v1`.

[Settings](../../backend/app/core/config.py) read environment variables and a working-directory `.env`. For native development, launch Uvicorn and Alembic from `backend/`. Compose reads the root configuration and supplies container variables separately.

If browser login fails, check that `FRONTEND_URL` exactly matches the browser origin and that both services use the same hostname. Restart the API after changing settings. A successful health response alone does not test login or database migrations.

See [setup](../../README.md) and [API routes](../api/api-list.md).
