# SupportAI

Multi-tenant customer support and ticketing platform. This repository is a greenfield implementation in progress; see [delivery status](docs/ROADMAP.md) for implemented and remaining modules.

## Architecture

- `apps/web`: Next.js App Router support workspace and account screen.
- `apps/api`: NestJS REST API with JWT authentication and tenant-scoped ticket endpoints.
- `packages/database`: Prisma/PostgreSQL schema, including organization isolation and pgvector-ready knowledge chunks.
- PostgreSQL (pgvector) and Redis for local development via Docker Compose.

The architecture, ER diagram, API module plan and security decisions are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requirements

- Node.js 20.9+
- pnpm 10+
- Docker Desktop with Compose

## Local setup

```sh
corepack enable
pnpm install
Copy-Item .env.example .env
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm dev
```

Open `http://localhost:3000` for the workspace, `http://localhost:3000/login` to create an organization/admin account, `http://localhost:4000/api/docs` for OpenAPI, and `http://localhost:4000/api/v1/health` for the API health check.

Use long, unique values for both JWT secrets in `.env` (at least 32 characters). For shared development, set `WEB_ORIGIN` to the exact web origin. Never commit `.env`.

The current dashboard uses illustrative sample metrics when no API session exists. Ticket rows load from the authenticated API after registering/signing in. The API and database are real; AI, email and object-storage integrations remain disabled until their credentials and processing workers are implemented/configured.

## Deployment

Deploy `apps/web` to Vercel with `NEXT_PUBLIC_API_URL` pointing at the API. Deploy `apps/api` as a Node service with a private managed PostgreSQL database and Redis. Apply Prisma migrations before routing traffic. Configure HTTPS, strict `WEB_ORIGIN`, secret manager values, private S3-compatible storage, database backups, and worker processes before production use. `docker-compose.yml` is for local dependencies only; production deployment manifests and operational hardening remain on the roadmap.
