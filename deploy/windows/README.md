# Windows launcher

These files are the source for an existing private installation. For a fresh installation, use the [Docker Compose guide](../../README.md#run-locally-with-docker-compose).

The desktop shortcuts run Start.ps1 and Stop.ps1 from the Windows user's local application data directory. The launcher binds the app to 127.0.0.1:3217 and PostgreSQL to 127.0.0.1:55441. Start.ps1 loads the service password and application keys through Windows DPAPI under the installing user account.

The runtime directory also contains a provisioned PostgreSQL cluster, a connected frontend build under web, and backend.txt pointing to the backend directory with its Python environment. Keep these runtime files outside the repository. Never replace an existing data directory or regenerate keys during an update.

Build the connected frontend with VITE_DEMO=false and VITE_API_URL=/api/v1. Keep the static Pages build separate. The public site cannot access this instance.
