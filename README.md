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
