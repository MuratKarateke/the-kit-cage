#!/usr/bin/env bash

set -euo pipefail

ORIGIN="${KITCAGE_ORIGIN:-http://localhost:5173}"
BASE="$ORIGIN/api"

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

BODY="$TMP_DIR/response.json"

HEADERS=(
  -H "Origin: $ORIGIN"
  -H "X-Kit-Cage-Request: 1"
  -H "Content-Type: application/json"
)

expect() {
  local expected="$1"
  local label="$2"
  shift 2

  local actual

  actual=$(curl -sS \
    -o "$BODY" \
    -w '%{http_code}' \
    "$@")

  if [[ "$actual" != "$expected" ]]; then
    echo "FAILED: $label"
    echo "Expected: $expected"
    echo "Actual: $actual"
    cat "$BODY"
    exit 1
  fi

  echo "PASSED: $label ($actual)"
}

login() {
  local username="$1"
  local role="$2"

  expect 200 "Login: $username" \
    "${HEADERS[@]}" \
    -c "$TMP_DIR/$username.cookies" \
    -X POST \
    -d "{\"username\":\"$username\",\"password\":\"KitCageDemo2026!\"}" \
    "$BASE/auth/login"

  node -e '
    const assert = require("node:assert/strict");
    const fs = require("node:fs");
    const data = JSON.parse(fs.readFileSync(process.argv[1]));
    assert.equal(data.user.role, process.argv[2]);
    assert.ok(!("password_hash" in data.user));
  ' "$BODY" "$role"
}

expect 401 "Unauthenticated access blocked" \
  "$BASE/auth/me"

expect 403 "CSRF protection" \
  -H "Content-Type: application/json" \
  -X POST \
  -d '{}' \
  "$BASE/auth/login"

expect 401 "Incorrect password rejected" \
  "${HEADERS[@]}" \
  -X POST \
  -d '{"username":"can","password":"wrong-password"}' \
  "$BASE/auth/login"

login can member
login ece member
login deniz keeper
login admin admin
login selin member

expect 200 "Session restored" \
  -b "$TMP_DIR/can.cookies" \
  "$BASE/auth/me"

expect 200 "Member loan list" \
  -b "$TMP_DIR/can.cookies" \
  "$BASE/loans"

CAN_LOAN_ID=$(node -e '
  const assert = require("node:assert/strict");
  const fs = require("node:fs");
  const data = JSON.parse(fs.readFileSync(process.argv[1]));
  assert.ok(data.loans.length > 0);
  assert.ok(data.loans.every(l => l.borrower === "Can Erdem"));
  console.log(data.loans[0].id);
' "$BODY")

expect 200 "Member can access own loan" \
  -b "$TMP_DIR/can.cookies" \
  "$BASE/loans/$CAN_LOAN_ID"

expect 404 "TC-10: Other member loan access blocked" \
  -b "$TMP_DIR/ece.cookies" \
  "$BASE/loans/$CAN_LOAN_ID"

expect 403 "Member cannot access overdue list" \
  -b "$TMP_DIR/can.cookies" \
  "$BASE/loans/overdue"

expect 200 "Keeper can access overdue list" \
  -b "$TMP_DIR/deniz.cookies" \
  "$BASE/loans/overdue"

expect 403 "Keeper cannot access admin report" \
  -b "$TMP_DIR/deniz.cookies" \
  "$BASE/reports/currently-out"

expect 200 "Admin can access report" \
  -b "$TMP_DIR/admin.cookies" \
  "$BASE/reports/currently-out"

expect 200 "Logout successful" \
  "${HEADERS[@]}" \
  -b "$TMP_DIR/can.cookies" \
  -X POST \
  "$BASE/auth/logout"

expect 401 "Old session invalidated" \
  -b "$TMP_DIR/can.cookies" \
  "$BASE/auth/me"

for username in ece deniz admin selin; do
  expect 200 "Cleanup session: $username" \
    "${HEADERS[@]}" \
    -b "$TMP_DIR/$username.cookies" \
    -X POST \
    "$BASE/auth/logout"
done

echo
echo "ALL AUTHENTICATION SMOKE TESTS PASSED"
