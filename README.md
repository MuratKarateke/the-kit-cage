# The Kit Cage

Equipment Loan and Reservation System — Advanced Web Programming, Project 13.

A full-stack application for shared equipment: member reservations, keeper checkout and return, damage inspection, FIFO waiting lists, and administrator inventory and reporting.

## Stack and architecture

React + TypeScript + Vite + Tailwind → same-origin Express REST API → PostgreSQL 16.
PostgreSQL stores both application records and authenticated sessions. Database constraints and transactions prevent overlapping confirmed reservations and multiple open loans. Docker Compose supplies PostgreSQL locally and provides a production stack with an HTTPS Nginx reverse proxy.

## Local development (new empty database)

Requires Node.js 24, npm, Docker Compose, Python 3, Git.

```bash
cp .env.example .env
docker compose up -d --wait

cd backend
cp .env.example .env
# Replace the empty SESSION_SECRET with a unique random value.
sed -i "s/^SESSION_SECRET=$/SESSION_SECRET=$(node -e 'console.log(require("node:crypto").randomBytes(48).toString("hex"))')/" .env
npm ci
npm run migrate
cd ..
```

If using a database from the earlier project phases, **do not recreate it or run the demo seed again**. Follow [existing database instructions](docs/DEPLOYMENT.md#existing-local-database).

Optional local demo data (run once on a new database; never use on production):

```bash
docker compose exec -T database psql -X -U kitcage_user -d kitcage \
  -v ON_ERROR_STOP=1 --single-transaction < database/seeds/001_demo_data.sql
```

Start the two applications in separate terminals:

```bash
cd backend && npm run dev
```

```bash
cd frontend && npm ci && npm run dev
```

Open http://localhost:5173. API health: http://localhost:5000/api/health.

### Demo accounts (local only)

| Username | Role |
|---|---|
| can, ece, selin | Member |
| deniz | Keeper |
| admin | Administrator |

All demo accounts use `KitCageDemo2026!`. These credentials are public demonstration fixtures, **not production passwords**.

## Main workflows

| Role | Capabilities |
|---|---|
| Member | Search equipment, view own loans, request/cancel reservations, join/leave waiting list |
| Keeper | Confirm/cancel bookings, scan/type equipment code, check out and return items, clear damage follow-ups, promote the first waiting entry, see overdue loans |
| Admin | Manage inventory, categories, locations, user accounts; view reports, trace loan history |

The checkout due time equals the confirmed reservation end. Unreturned equipment prevents another checkout. Returning damaged equipment creates a follow-up which blocks further checkout until clearance. All dates in the UI use Europe/Istanbul.

## Verification

With an **isolated, newly seeded development database** and both servers running:

```bash
(cd backend && npm run build)
(cd frontend && npm run build && npm run lint)
docker compose exec -T database psql -X -U kitcage_user -d kitcage -v ON_ERROR_STOP=1 < database/tests/001_constraints_test.sql
bash backend/tests/auth-smoke.sh
python3 backend/tests/workflow_smoke.py
# Performance fixture intentionally adds 2,000 immutable historical loan records.
docker compose exec -T database psql -X -U kitcage_user -d kitcage -v ON_ERROR_STOP=1 < database/tests/002_performance_fixture.sql
python3 backend/tests/performance_smoke.py
```

The workflow and performance tests retain test loan history by design. Do not run them against your actual database. The optional browser smoke is `python3 backend/tests/browser_smoke.py` after installing Playwright and Chromium. See [test coverage](docs/TESTING.md) and [deployment](docs/DEPLOYMENT.md).

## Production

Production Compose includes a private PostgreSQL service, migration job, Express container, and TLS-terminating Nginx serving the built React application. The deployment requires a real Linux server, domain, certificate and distinct secrets. See [deployment instructions](docs/DEPLOYMENT.md). No real public deployment is claimed until those steps have been executed and verified.

## Free managed cloud deployment

For a course demo without an Azure/Oracle VM, see [Render + Neon setup](docs/RENDER.md). `render.yaml` deploys one free Docker web service with React and Express on the same origin; the separate Neon PostgreSQL database persists data across redeployments. The VPS deployment remains supported. Public cloud deployment requires provider accounts and configuration of secrets; never commit them.
