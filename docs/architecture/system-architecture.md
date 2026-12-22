# Request flow

The [React client](../../frontend/src/lib/api.ts) uses Axios with cookies. Native development sends requests to FastAPI on port 8000. In [Compose](../../docker-compose.yml), the web server on port 3000 proxies API requests over the internal network. The static demo substitutes a browser-only adapter, so it cannot demonstrate server-side access control or encryption.

## Saving a value

1. The dashboard sends a name, value and optional category and description. The create hook submits directly to Axios to keep plaintext out of React Query mutation variables.
2. The [secret routes](../../backend/app/api/v1/secrets.py) resolve the user and call the [service](../../backend/app/services/secrets.py). The service checks category ownership and encrypts the value.
3. PostgreSQL stores metadata, a version and wrapped key material. The API records the creation event and returns a summary.

## Reading and replacing

The list and history endpoints return metadata. Reveal makes a separate request for plaintext. Replacing the value adds a version. Deleting sets a timestamp, hiding the entry while retaining its versions.

See [encryption](cryptography.md) and the [threat model](../threat-model/README.md) for the limits of this design.
