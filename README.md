# The Kit Cage

Equipment Loan and Reservation System

Advanced Web Programming - Course Project 13

## Technology Stack

- React, TypeScript, Vite, Tailwind CSS
- Node.js 24, Express.js
- PostgreSQL 16
- Docker Compose

## Local Development

### Database

    cp .env.example .env
    docker compose up -d --wait

### Backend

    cd backend
    cp .env.example .env
    npm ci
    npm run dev

### Frontend

    cd frontend
    npm ci
    npm run dev

## Local URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:5000/api
- Health: http://localhost:5000/api/health

## Project Status

Phase 1 - Infrastructure initialized.

## Database Initialization

For a new database, apply migrations in order:

    for migration in database/migrations/*.sql; do
      docker compose exec -T database \
        psql -X -U kitcage_user -d kitcage \
        -v ON_ERROR_STOP=1 --single-transaction \
        < "$migration" || break
    done

Load local demo data once:

    docker compose exec -T database \
      psql -X -U kitcage_user -d kitcage \
      -v ON_ERROR_STOP=1 --single-transaction \
      < database/seeds/001_demo_data.sql

Do not reapply existing migrations to an initialized database.

## Authentication

Configure SESSION_SECRET and APP_ORIGIN in backend/.env.

Features:

- PostgreSQL session storage
- Bcrypt password verification
- Role-based access control
- HTTP-only session cookies
- CSRF protection
- Login rate limiting

Run authentication tests with both servers running:

    bash backend/tests/auth-smoke.sh

Demo credentials are for local testing only.
