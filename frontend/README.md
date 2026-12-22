# Sentinel Vault frontend

Install dependencies with Node.js 24 and `npm ci`. Run `npm run dev` for local development at http://localhost:3000 with the API at http://localhost:8000/api/v1.

## Connected build

Run `npm run lint` and `npm run build`. Serve the resulting `dist` directory with an SPA fallback and proxy `/api/v1` to FastAPI. The repository root Compose configuration handles both. Set `VITE_API_URL` at build time only for a trusted alternative API. Never put secrets in Vite environment variables.

## Sample workspace

Set `VITE_DEMO=true` before building to use the in-memory sample adapter and hash routes. For GitHub Pages, run `npm run build -- --base=/sentinel-vault/`. Use fictional values only. The demo simulates operations without authentication or encryption. Reloading resets changes. CSV exports remain on your device.
