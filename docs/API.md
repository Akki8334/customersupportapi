# API quick reference

Base path: `/api/v1`. OpenAPI UI: `/api/docs`.

- `GET /health` — liveness.
- `POST /auth/register` — `{ name, email, password (12+ chars), organization }`; creates the first organization administrator.
- `POST /auth/login` — `{ email, password }`; returns a short-lived bearer token.
- `POST /auth/logout` — authenticated acknowledgment (token expiry is currently the revocation mechanism).
- `GET /tickets?page=1&status=OPEN` — authenticated, organization-scoped, 25-item page.
- `POST /tickets` — authenticated `{ subject, description, customerEmail, customerName, priority? }`.
- `GET /tickets/:id` — authenticated ticket detail, scoped to the caller's organization.

Auth currently issues a 15-minute access token. Refresh-token rotation, invitations, fine-grained role guards, ticket mutations and membership selection are next-phase work.
