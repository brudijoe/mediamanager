#!/usr/bin/env bash
# End-to-end smoke test: starts the whole stack (PostgreSQL, backend, nginx with
# the frontend) with an empty database and checks through nginx that the parts
# work together: migrations, the /api proxy, the SPA fallback and the database.
# It does not call YouTube, so it does not depend on YouTube or its quota.
#
# Usage: bash e2e/smoke-test.sh   (needs Docker and curl)
set -euo pipefail
cd "$(dirname "$0")"

BASE_URL="http://localhost:${E2E_PORT:-8090}"
COMPOSE=(docker compose --file compose.yml)
BODY_FILE=$(mktemp)
failures=0

cleanup() {
    local exit_code=$?
    # The backend log usually says why a check failed.
    if [ "$exit_code" -ne 0 ]; then
        echo "--- backend log ---"
        "${COMPOSE[@]}" logs --no-color mediamanager-backend | tail -40
    fi
    "${COMPOSE[@]}" down --volumes --remove-orphans >/dev/null 2>&1
    rm -f "$BODY_FILE"
}
trap cleanup EXIT

# Sends a request; afterwards $status_code and $body hold the answer.
request() {
    local method=$1 path=$2 data=${3:-}
    local args=(--silent --output "$BODY_FILE" --write-out '%{http_code}' --request "$method")
    if [ -n "$data" ]; then
        args+=(--header 'Content-Type: application/json' --data "$data")
    fi
    status_code=$(curl "${args[@]}" "$BASE_URL$path" || true)
    body=$(cat "$BODY_FILE")
}

# Usage: expect "description" <status> "text the body must contain"
expect() {
    local description=$1 expected_status=$2 expected_text=$3
    if [ "$status_code" = "$expected_status" ] && [[ "$body" == *"$expected_text"* ]]; then
        echo "ok   $description"
    else
        echo "FAIL $description: HTTP $status_code, body: ${body:0:200}"
        failures=$((failures + 1))
    fi
}

# Usage: expect_header "description" <path> "header line the answer must contain"
expect_header() {
    local description=$1 path=$2 expected_header=$3 headers
    headers=$(curl --silent --output /dev/null --dump-header - --header 'Accept-Encoding: gzip' "$BASE_URL$path" || true)
    if [[ "$headers" == *"$expected_header"* ]]; then
        echo "ok   $description"
    else
        echo "FAIL $description: $headers"
        failures=$((failures + 1))
    fi
}

echo "Building and starting the stack…"
"${COMPOSE[@]}" up --build --detach --quiet-pull

# The backend applies the migrations before it listens, so a healthy backend
# also means the migrations ran.
echo "Waiting for /health…"
for attempt in $(seq 1 60); do
    request GET /health
    if [ "$status_code" = "200" ]; then
        break
    fi
    if [ "$attempt" -eq 60 ]; then
        echo "FAIL the stack did not become healthy within 2 minutes"
        exit 1
    fi
    sleep 2
done

request GET /health
expect "health check reports the database as ok" 200 '"database":"ok"'

request GET /
expect "nginx serves the app" 200 '<div id="root">'

request GET /artists
expect "nginx falls back to index.html for app routes" 200 '<div id="root">'

script_path=$(printf '%s' "$body" | grep -o '/assets/[^"]*\.js' | head -1)
expect_header "the browser checks index.html for a new version" /artists 'Cache-Control: no-cache'
expect_header "the browser keeps the built files" "$script_path" 'Cache-Control: public, max-age=31536000, immutable'
expect_header "nginx compresses the built files" "$script_path" 'Content-Encoding: gzip'

request GET /assets/removed-by-a-deploy.js
expect "a missing built file is a 404, not index.html" 404 '404 Not Found'

request GET /api/videos
expect "/api is forwarded to the backend (empty database)" 200 '"videos":[]'

request GET /api/keywords
expect "startup created the default keywords" 200 '"name"'

request POST /api/artists '{"name":"E2E Artist"}'
expect "an artist can be created" 201 '"name":"E2E Artist"'

request POST /api/artists '{"name":"E2E Artist"}'
expect "the unique index from the migration rejects a duplicate" 409 'already exists'

request GET /api/artists
expect "the artist is read back from the database" 200 '"name":"E2E Artist"'

# The backend downloads the picture from nginx and keeps it in its volume.
artist_id=$(printf '%s' "$body" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)
request POST "/api/artists/$artist_id/members" '{"name":"E2E Member","imageSourceUrl":"http://frontend/e2e/member-picture.png"}'
expect "a member picture is downloaded and stored" 201 '"imageFile":"members/'
image_file=$(printf '%s' "$body" | grep -o '"imageFile":"[^"]*"' | cut -d'"' -f4)

request GET "/api/images/$image_file"
if [ "$status_code" = "200" ] && cmp --silent "$BODY_FILE" member-picture.png; then
    echo "ok   the stored picture is served through /api/images"
else
    echo "FAIL the stored picture is not served: HTTP $status_code"
    failures=$((failures + 1))
fi

# Reads the disk and the images volume from inside the container (ADR 0029).
request GET /api/system
expect "the System page counts the stored member picture" 200 '"members":{"count":1,'
# The images volume is a mount of its own, so the page can name its device.
expect "the System page names the disk of the images volume" 200 '"folder":"/app/data/images","device":"/dev/'

# What invoke-backup.ps1 sends once a backup is saved on the PC (ADR 0030).
request POST /api/system/backups
expect "a finished backup can be recorded" 201 '"finishedAt":"'
finished_at=$(printf '%s' "$body" | grep -o '"finishedAt":"[^"]*"' | cut -d'"' -f4)
request GET /health
expect "the health check returns the last backup for the header's dot" 200 "\"lastBackupAt\":\"$finished_at\""

# nginx leaves answers below 1000 bytes uncompressed, so the list needs more artists first.
for number in $(seq 1 10); do
    request POST /api/artists "{\"name\":\"E2E Artist $number\"}"
done
expect_header "nginx compresses the API's answers" /api/artists 'Content-Encoding: gzip'

# The connection stays open, so curl stops after 3 s; only the switch to the WebSocket counts.
status_code=$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 3 --http1.1 \
    --header 'Connection: Upgrade' --header 'Upgrade: websocket' \
    --header 'Sec-WebSocket-Version: 13' --header 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' \
    "$BASE_URL/api/events" || true)
if [ "$status_code" = "101" ]; then
    echo "ok   nginx passes the live updates (/api/events) on as a WebSocket"
else
    echo "FAIL /api/events did not switch to a WebSocket: HTTP $status_code"
    failures=$((failures + 1))
fi

expected_migrations=$(find ../mediamanager-backend/drizzle -name migration.sql | wc -l | tr -d ' ')
applied_migrations=$("${COMPOSE[@]}" exec -T db \
    psql -U mediamanager -d mediamanager -Atc 'select count(*) from drizzle.__drizzle_migrations')
if [ "$applied_migrations" = "$expected_migrations" ]; then
    echo "ok   all $expected_migrations migrations are recorded as applied"
else
    echo "FAIL $applied_migrations of $expected_migrations migrations are recorded as applied"
    failures=$((failures + 1))
fi

if [ "$failures" -gt 0 ]; then
    echo "$failures check(s) failed."
    exit 1
fi
echo "All checks passed."
