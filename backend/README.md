# Sentinel Vault Backend

Follow the [setup guide](../README.md) to configure PostgreSQL, environment variables and migrations. See [account provisioning](../docs/architecture/authentication-system.md) before assigning roles.

## Local Development

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
python -m pip install -e .[dev]
uvicorn app.main:app --reload
```

## Health Checks

```text
GET /api/v1/health
GET /health
```

## Tests

```bash
cd backend
pytest
```
