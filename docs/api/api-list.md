# API guide

Use `/api/v1` as the prefix for these routes. Open [Swagger UI](http://localhost:8000/docs) when running FastAPI directly for request bodies, status codes and response schemas. The [browser demo](../../frontend/src/demo/adapter.ts) simulates selected requests in memory.

| Task | Method and path |
| --- | --- |
| Check service status | GET /health |
| Register and sign in | POST /auth/register, POST /auth/login |
| Inspect, renew or end a session | GET /auth/me, POST /auth/refresh, POST /auth/logout |
| Create or list categories | POST or GET /secrets/categories |
| Create or list secrets | POST or GET /secrets |
| Inspect metadata, update or soft-delete | GET, PUT or DELETE /secrets/{secret_id} |
| Read the current value | GET /secrets/{secret_id}/value |
| List version metadata | GET /secrets/{secret_id}/versions |
| Read personal or broader audit records | GET /audit/me, GET /audit |
| Inspect roles | GET /roles/me, GET /roles, GET /roles/{role_name} |
| Manage users | GET /roles/users/all, POST /roles/users/{user_id}/role or /deactivate |
| Initialize roles | POST /roles/seed |
| Inspect key metadata | GET /keys/kek, /keys/kek/active, /keys/dek or /keys/dek/{dek_id} |
| Initialize or rotate wrapping keys | POST /keys/kek/bootstrap or /keys/kek/rotate |

## Try a secret lifecycle

Sign in and keep the session cookies between requests. Create a category with a name and use its returned UUID as `category_id` when posting a secret with `name` and a dummy `value`. Omit the category for an uncategorized entry.

Filter the list with `search`, `category_id`, `page` and `page_size`. PUT a different dummy value and compare the version list before and after. Only request the value when you intend to see plaintext. Avoid logging the response.

Administrative operations require appropriate access. See the [route handlers](../../backend/app/api/v1) for individual checks.
