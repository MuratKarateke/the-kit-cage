# Deployment and operations

## Existing local database

If the original Phase 1–3 setup has already applied migrations 001 and 002 manually, keep its database and existing secret files. This branch does not change the old migration files.

1. Stop neither the database nor its volume unnecessarily. Back up first from the original repo root:

       mkdir -p backups
       docker compose exec -T database pg_dump -U kitcage_user -d kitcage -Fc > "backups/kitcage-$(date +%F-%H%M%S).dump"

   Verify the dump is nonempty. Do not commit backups.
2. Confirm the database schema and migration history:

       docker compose exec -T database psql -U kitcage_user -d kitcage -c '\dt'
       docker compose exec -T database psql -U kitcage_user -d kitcage -c "SELECT to_regclass('public.idx_follow_up_open'), to_regclass('public.idx_reservation_active_end');"

3. If both new index names are NULL, apply only migration 003, once:

       docker compose exec -T database psql -X -U kitcage_user -d kitcage -v ON_ERROR_STOP=1 --single-transaction < database/migrations/003_workflow_indexes.sql

   If either index already exists, inspect its definition instead of blindly rerunning.
4. Reinstall dependencies and restart both servers. Do not reseed and do not run the mutating QA tests on your existing database.

The automatic migrator refuses an untracked legacy schema rather than guessing its history. For existing locally managed databases, continue to track and apply new SQL migrations explicitly. Do not use the fresh-database migrator on them without independently reconciling the schema history.

To review this branch without replacing your original local files, use a separate Git worktree. It can connect to the already-running local database after updating only its own backend .env and applying missing migration 003. Stop the original frontend and API before starting the new ones, since they use the same ports.

## Production prerequisites

- Linux host with Docker Engine and Docker Compose, Git, adequate storage.
- Domain with DNS pointing at the server and an issued TLS certificate: fullchain.pem and privkey.pem mounted read-only in a protected directory.
- Inbound HTTPS (443), HTTP only for HTTPS redirect (80), restricted SSH access. Do not expose PostgreSQL or Express publicly.
- Unique database password and session secret; never place them in Git.

No hosting provider or real domain is assumed. Follow the provider's firewall and certificate issuance procedure. The Compose file configures TLS termination but does not issue or renew certificates.

## First deployment (fresh PostgreSQL)

From the repository root on the server:

```bash
cp deployment/production.env.example .env.production
chmod 600 .env.production
openssl rand -hex 32
openssl rand -hex 48
```

Set DB_PASSWORD and SESSION_SECRET to the respective generated values in .env.production.
Set APP_ORIGIN to the exact HTTPS origin (no trailing slash) and TLS_DIR to the absolute certificate directory. The database password must not equal the development password.

```bash
docker compose -p kitcage-production --env-file .env.production -f compose.production.yml config --quiet
docker compose -p kitcage-production --env-file .env.production -f compose.production.yml up -d --build
docker compose -p kitcage-production --env-file .env.production -f compose.production.yml ps
docker compose -p kitcage-production --env-file .env.production -f compose.production.yml logs migrate
```

Migrations run before API startup and are recorded with SHA-256 checksums. The API refuses missing production secrets; Nginx connects to API exclusively through the private Compose network. The production database is empty after migration; **demo data is never loaded automatically**.

Create the first administrator (input is not stored in shell history):

```bash
read -r -p "Admin username: " ADMIN_USERNAME
read -r -s -p "Admin password (12+ characters): " ADMIN_PASSWORD; echo
export ADMIN_USERNAME ADMIN_PASSWORD
docker compose -p kitcage-production --env-file .env.production -f compose.production.yml run --rm --no-deps -e ADMIN_USERNAME -e ADMIN_PASSWORD api npm run bootstrap-admin
unset ADMIN_USERNAME ADMIN_PASSWORD
```

Then browse the HTTPS origin, sign in, create categories, locations, equipment and member/keeper accounts. Verify the health endpoint and login/logout, role permissions, reservations, return, reports, certificate validity, and that database and API ports are not reachable externally. Replace the example hostname with the actual hostname.

## Backup and updates

```bash
mkdir -p backups
chmod 700 backups
docker compose -p kitcage-production --env-file .env.production -f compose.production.yml exec -T database pg_dump -U kitcage_user -d kitcage -Fc > "backups/kitcage-$(date +%F-%H%M%S).dump"
```

Copy encrypted backups to separate restricted storage and test restoration to a separate database. Before each update, take a verified backup, review migrations and rebuild using the same Compose command. Migration checksums prevent silently editing applied migrations. Do not run `docker compose down -v` on a database you want to keep. After certificate renewal, reload Nginx using the Compose web service and verify HTTPS.

## Deployment validation status

The source code, database, local HTTP and build tests are separate from production deployment. The production containers, actual certificates, DNS, external networking and server backup/restore must be validated on the target host.
