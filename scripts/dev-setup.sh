#!/usr/bin/env bash
# One-command recovery for the sandbox dev stack.
#   bash /home/z/my-project/scripts/dev-setup.sh
# - restores backend/.env from .env.dev when a recycle scrubbed it
# - starts embedded Postgres (:5433), the API (:4000) and the site (:3000)
# - pushes the schema and seeds demo data when the DB is empty
set -e
cd /home/z/my-project/backend
[ -f .env ] || cp .env.dev .env
node /home/z/my-project/scripts/pg/boot.js > /tmp/lw-pg.log 2>&1 &
sleep 12
npx prisma migrate deploy || true
npx tsx scripts/seed-admin.ts || true
npx tsx scripts/seed-agent.ts || true
npx tsx scripts/seed-listings.ts || true
npx tsx src/server.ts > /tmp/lw-api.log 2>&1 &
cd /home/z/my-project/frontend
node server.js > /tmp/lw-web.log 2>&1 &
sleep 6
curl -s http://localhost:3000/api/health && curl -s -o /dev/null -w " site:%{http_code}\n" http://localhost:3000/
