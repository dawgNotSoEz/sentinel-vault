# Sentinel Vault

[Explore the live frontend demo](https://dawgnotsoez.github.io/sentinel-vault/). It uses sample data in browser memory. Reloading resets it. Never enter real credentials.

Sentinel Vault is a work in progress for storing and versioning application secrets. A React dashboard talks to a FastAPI service backed by PostgreSQL. Use dummy values while evaluating it.

## Try the demo

Filter the sample entries, open a version history, then replace a sample value and inspect the updated version count. Refresh to restore the original data. The demo simulates an administrator and bypasses the backend. Run the local stack to test authentication, encryption and account isolation.

## How it works

- Register and sign in with a password. The API hashes passwords with Argon2 and rotates refresh tokens.
- Create a secret, choose an existing category or create one inline, then search, filter and inspect version history in the dashboard.
- The API returns metadata for listings and history. Reading a value requires a separate authorized request. In the dashboard, use Reveal to inspect the current value, Replace to add a version and Delete to hide the entry. Deletion retains historical data.
- The service encrypts secret values with AES-256-GCM. A wrapping key protects the data keys. An administrator can rotate the wrapping key and inspect audit events.

New accounts receive the developer role. Legacy accounts without a role cannot access secrets. See [account provisioning](docs/architecture/authentication-system.md#account-provisioning) for the trusted operator command. Secret value reads and secret writes require successful audit recording.

## Use a prebuilt container bundle

Open the [Actions runs](https://github.com/dawgNotSoEz/sentinel-vault/actions/workflows/ci.yml) and select a successful main branch push. Download and extract `sentinel-vault-linux-amd64` from Artifacts within 14 days. In the extracted folder, run `docker load -i images.tar.gz`. Copy `env.example` to `.env` and generate the three values described below. Start the stack with `docker compose up --no-build -d` and open [the dashboard](http://localhost:3000). The bundle contains Linux AMD64 images and an empty configuration template.

## Run locally with Docker Compose

From the repository root, copy `.env.example` to `.env`. Set `POSTGRES_PASSWORD`, `JWT_SECRET_KEY` and `MASTER_KEY_HEX` to **three independent values**. Run this command once per value with Python 3, or generate each as 32 random bytes encoded in hexadecimal using a password manager.

```sh
python -c "import secrets; print(secrets.token_hex(32))"
```

Keep these values private and stable across restarts. Changing the master key can prevent access to existing data. Changing the password in the file does not update an initialized PostgreSQL volume.

```sh
docker compose up --build -d
docker compose ps
```

Open [the dashboard](http://localhost:3000) and [the API health check](http://localhost:3000/api/v1/health). The web container proxies API requests. PostgreSQL and FastAPI stay on the Compose network. Use `docker compose down` to stop the stack and preserve the database volume.

## Run from source

Use Python 3.13+, Node.js 22.12+ with npm, and a running PostgreSQL server. Create an empty development database and an account that can create tables in it. Stop the Compose stack first to free port 3000.

From the repository root, create the backend environment.

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev]"
```

In PowerShell, replace the activation line with `.\.venv\Scripts\Activate.ps1`.

Create `backend/.env` with your local database credentials and two independent keys generated as above. Replace the angle-bracket placeholders before running migrations.

```dotenv
APP_ENV=development
DATABASE_URL=postgresql+psycopg://<user>:<password>@localhost:5432/<database>
JWT_SECRET_KEY=<random-hex>
MASTER_KEY_HEX=<different-random-hex>
FRONTEND_URL=http://localhost:3000
```

In the same backend terminal, run the migrations and start the API.

```sh
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000
```

In a second terminal from the repository root, start Vite.

```sh
cd frontend
npm ci
npm run dev
```

Use [localhost:3000](http://localhost:3000) consistently for cookie-based authentication. The native API exposes [interactive endpoint documentation](http://localhost:8000/docs).

## Deployment settings

For staging or production set `FRONTEND_URL` to the exact HTTPS origin served by your TLS proxy. Registration defaults to closed in both environments. To provision accounts, enable `ALLOW_REGISTRATION=true` only behind restricted access, then disable it and restart the API. Follow the [operator instructions](docs/architecture/authentication-system.md) for existing accounts and administrator assignments. Sessions created before the session-ID change require renewal.

## Verification

From `backend/` with the virtual environment active, run `python -m pytest tests` and `python -m ruff check .`. The suite covers authentication, permissions, encryption, key management, secrets and auditing.

The [PostgreSQL workflow](backend/tests/test_postgres_workflow.py) skips unless `VAULT_TEST_POSTGRES` is set to a SQLAlchemy URL for a **disposable** PostgreSQL database with schema creation privileges. It checks two secret versions, denial of unauthorized rotation, administrator rotation, retrieval after rotation, the audit event and isolation between accounts. It creates tables directly, so run Alembic separately to check migrations.

From `frontend/`, run `npm run lint` and `npm run build`. For a manual check, create a test account, save a dummy secret in a new category, filter by that category and open version history. Sign out and verify a second account cannot see the entry.

## Limitations

The API handles plaintext during creation and authorized reads. Treat names, categories and tags as visible metadata. The local setup uses environment-based key storage and HTTP. It does not establish a production deployment or an independent security review. Keep real credentials out of this project.

See the [architecture guide](docs/architecture/README.md), [API reference](docs/api/api-list.md) and [threat model](docs/threat-model/README.md) for design context. Check the running API documentation for current endpoints.
