# SupportAI architecture

## Proposed system architecture

```mermaid
flowchart LR
  Browser[Next.js web app and embeddable widget] -->|HTTPS REST| API[NestJS API]
  Browser <-->|Socket.IO| API
  API --> DB[(PostgreSQL + pgvector)]
  API --> Cache[(Redis: cache, queues, presence)]
  API --> Files[(S3-compatible object storage)]
  API --> OpenAI[OpenAI: optional RAG and classification]
  Worker[Background worker] --> DB
  Worker --> Cache
  Worker --> Mail[Resend: optional email]
```

## Folder structure

```text
apps/api/                 NestJS REST and realtime API
apps/web/                 Next.js App Router workspace and public portal
packages/database/        Shared Prisma schema and seed data
docs/                     Architecture, API and deployment notes
```

## Database ER diagram

```mermaid
erDiagram
  Organization ||--o{ OrganizationMember : has
  User ||--o{ OrganizationMember : joins
  Organization ||--o{ Team : owns
  Team ||--o{ TeamMember : includes
  Organization ||--o{ CustomerProfile : serves
  CustomerProfile ||--o{ Ticket : opens
  Organization ||--o{ Ticket : isolates
  User ||--o{ Ticket : assigned
  Ticket ||--o{ TicketComment : contains
  Ticket ||--o{ TicketActivity : records
  Organization ||--o{ Conversation : owns
  Conversation ||--o{ Message : contains
  Organization ||--o{ KnowledgeBase : owns
  KnowledgeBase ||--o{ KnowledgeArticle : publishes
  KnowledgeArticle ||--o{ KnowledgeChunk : indexes
  Organization ||--o{ SLAConfiguration : configures
```

The complete normalized model is in `packages/database/prisma/schema.prisma`. Organization IDs are explicit on tenant-owned aggregates and API queries must derive tenant scope from an authenticated membership, never accept it as authority from a client. Cross-tenant relations should use composite constraints or scoped service checks before writes.

## API module structure

`/api/v1`: Auth, Organizations, Users, Teams, Customers, Conversations, Messages, Tickets, TicketAssignments, KnowledgeBase, AI, Notifications, SLA, Analytics and Admin. Socket.IO uses authenticated organization rooms. DTO validation and guards are applied at the API boundary; OpenAPI is served from `/api/docs`.

## Development roadmap

1. Monorepo, local services, data model and app shells.
2. Authentication, refresh rotation, RBAC and tenant membership.
3. Organization/team management and scoped ticket workflows.
4. Inbox, assignment and customer portal.
5. Realtime chat, presence and widget.
6. Knowledge ingestion, pgvector RAG and approved agent suggestions.
7. SLA worker, notifications and analytics.
8. Integration/e2e coverage, hardening and deployment.

## Security considerations

- Hash passwords with Argon2id; store only hashed refresh tokens and rotate on use.
- Resolve organization scope from authenticated membership for every data access; test cross-tenant denial.
- Use DTO allowlists, rate limiting, secure cookies, strict CORS and upload MIME/size checks.
- Keep object storage private and issue short-lived signed URLs after tenant authorization.
- Treat retrieved text as untrusted prompt context; only retrieve approved content for that tenant and cite sources.
- Never log credentials, message contents, or sensitive customer details unnecessarily.
- AI, email and object storage integrations stay unavailable until configured; never claim they are active without credentials.
