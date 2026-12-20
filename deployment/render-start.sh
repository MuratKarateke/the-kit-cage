#!/bin/sh
set -eu
# Render supplies RENDER_EXTERNAL_URL; APP_ORIGIN can be set for a custom domain.
: "${DATABASE_URL:?Set the direct Neon DATABASE_URL in Render}"
: "${SESSION_SECRET:?Set SESSION_SECRET in Render}"
: "${APP_ORIGIN:=${RENDER_EXTERNAL_URL:?Render external URL is missing}}"
export APP_ORIGIN
node scripts/migrate.cjs
node scripts/cloud-bootstrap.cjs
# The application no longer needs the one-time bootstrap password.
unset BOOTSTRAP_ADMIN_PASSWORD
exec node dist/server.js
