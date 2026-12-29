# Smart Hotel Hub

Smart Hotel Guest & Operations Hub — monorepo (1 backend pusat + web/PWA + mobile Flutter).

PRD: [`docs/PRD.md`](docs/PRD.md)

## Struktur

```text
.
├── docs/PRD.md
├── infra/docker-compose.yml
├── backend/   # Golang (Gin) + PostgreSQL + Redis + RabbitMQ
├── web/       # Next.js (PWA Guest, Admin, KDS)
└── mobile/    # Flutter (Staff app)
```

## Quick Start

```bash
cp .env.example .env
docker compose up --build
```

Services after startup:

| Service | URL |
| :--- | :--- |
| Backend API | http://localhost:8080/health |
| RabbitMQ Management | http://localhost:15673 |
| Mailpit (email inbox) | http://localhost:8026 |

## Local Dev (without Docker for app)

```bash
# infra only
docker compose -f infra/docker-compose.yml up -d postgres redis rabbitmq mailpit

# backend
cd backend && go run ./cmd/server
```
