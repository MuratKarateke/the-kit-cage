# Requirements and verification

| Requirement | Implementation / test |
|---|---|
| Equipment management and history | items/categories/locations API and pages; workflow smoke covers CRUD, retire checks, ownership |
| Booking windows and conflicts | reservation API, exclusion constraint, item transactions; SQL and concurrent confirmation tests |
| Cancel unfulfilled bookings | member-owned or keeper action; foreign-member access blocked |
| Waitlist (stretch) | maximum three active entries per item, FIFO by created_at and id; concurrency serialized by item lock |
| Checkout / checkin | keeper-only endpoints and scan/type code UI; concurrent checkout, open-loan conflict, return condition/time tests |
| Damage follow-up | atomic creation at damaged return; checkouts blocked; keeper-only clearance |
| Overdue/monthly/currently-out reports | SQL views, role-restricted APIs and reports page |
| Authentication and privacy | bcrypt, PostgreSQL sessions, role/ownership checks, exact-origin request validation, login limiter |
| Performance | 2,000 additional closed loans fixture; 5 HTTP timings per selected endpoint, threshold 2 seconds in local test |
| Browser support | responsive React UI; optional Chromium test for role navigation and mobile viewport |
| Deployment | production Compose, Dockerfiles, TLS Nginx, migrations, admin bootstrap; server-specific validation still required |

Run the full suite on an isolated, freshly seeded database. Never run workflow or performance fixtures on a real operational database. Loan history is deliberately immutable, so test loans remain in that test database.

The initial SQL suite covers TC-01, TC-02, TC-03, TC-05, TC-06, TC-07, TC-08 and TC-09; the workflow suite covers damage and concurrent checkout behavior; auth covers TC-10. The latency test measures localhost API requests including the same-origin Vite proxy, not remote network or browser rendering latency.

## CI

The workflow builds both applications, checks frontend lint, initializes PostgreSQL, runs migration twice, applies seed data, and runs SQL, auth, workflow, browser and performance checks. It additionally builds the production images and validates the production Compose configuration. A green run is required before merging changes into main; the source does not claim a green remote run before it has actually finished.

## Verified development run — 2026-12-20

Executed against a separate PostgreSQL 16.16 instance, Node.js 24, real Express/Vite HTTP servers and headless Chromium:

- TypeScript backend and frontend builds: passed.
- Frontend lint: passed without warnings.
- Fresh migration and repeated migration: passed.
- SQL constraints: eight checks passed (transaction rolled back).
- Authentication smoke: 22 HTTP checks passed.
- Workflow smoke: 80 HTTP checks passed, including concurrent requests, privacy, overdue checkout conflict, damage, FIFO and retired equipment.
- Chromium: all three role menus, 18 role-page navigation checks, mobile equipment viewport, and actual UI booking/confirmation/checkout/return passed.
- Local API latency with 2,004 loan records, five calls per endpoint: maximum observed 37.7 ms for reservations; all measured endpoints below the two-second threshold. This is not a production load test.
- Production Compose runtime, public HTTPS endpoint, and other browsers: not yet verified on the target infrastructure.
