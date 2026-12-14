# Trucker OS (`trucker-os`) -> Live Production (`https://trucker-ye.online`) Pull & Deployment Runbook

> **Scope**: End-to-end operational runbook to pull, verify, back up, configure, deploy, and smoke-test all Phases 1–6 of `trucker-os` onto the live production environment at **`https://trucker-ye.online`**.
> **Core Invariants**: Bilingual Arabic (RTL) & English (LTR) · 4-Currency Live FX (`USD`, `SAR`, `YER_ADEN`, `YER_SANAA`) · Integer USD-Cent (`BIGINT`) US GAAP Double-Entry Accounting · RBAC/ABAC + Single-Use WhatsApp 2FA · Confined Media Storage (`nosniff` + magic-byte checks).

---

## 1. Pre-Deployment Repository Sync & Git Reconciliation

Run on the target deployment host or CI/CD runner before touching the live runtime:

```bash
# 1. Inspect current working tree and branch state
cd /srv/trucker-os
git status
git fetch --all --tags --prune

# 2. Tag the currently running production commit for instant rollback
git tag -f prod-pre-phase6-$(date +%Y%m%d-%H%M%S) HEAD

# 3. Fast-forward or cleanly merge the verified trucker-os release branch
git checkout main
git pull --ff-only origin main

# 4. Inspect changed migrations, contracts, and env templates
git diff --stat prod-pre-phase6-* HEAD
```

If local server-only overrides exist (e.g., Nginx configs or `.env`), keep them outside git tracking (`/etc/trucker-os/.env` and `/etc/nginx/sites-available/trucker-ye.online`) so `git pull --ff-only` never conflicts.

---

## 2. Live Database & `trucker-ye` Runtime Backup (Mandatory Before Release)

Never deploy schema or application upgrades without a verified point-in-time backup:

```bash
export BACKUP_DIR="/var/backups/trucker-ye/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

# 1. PostgreSQL / PostGIS logical dump (compressed custom format)
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" \
  > "$BACKUP_DIR/trucker_ye_postgres.dump"

# 2. Verify dump integrity before proceeding
pg_restore --list "$BACKUP_DIR/trucker_ye_postgres.dump" | head -n 25

# 3. Archive confined media upload directories (avatars, eBOL/ePOD docs, chat/camera vault)
tar -czf "$BACKUP_DIR/trucker_ye_uploads.tar.gz" \
  /var/lib/trucker-ye/uploads/avatars \
  /var/lib/trucker-ye/uploads/documents \
  /var/lib/trucker-ye/uploads/chat-media

# 4. Snapshot active runtime configuration (permissions restricted to 0600)
install -m 600 /etc/trucker-os/.env "$BACKUP_DIR/env.backup"
ls -lh "$BACKUP_DIR"
```

---

## 3. Production Environment Variables (`/etc/trucker-os/.env`)

Ensure every variable from `/.env.example` is populated via your secret manager (never commit secrets to Git):

| Category | Required Variables | Production Notes |
| --- | --- | --- |
| **Core Runtime** | `NODE_ENV=production`, `APP_ENV=production`, `APP_URL=https://trucker-ye.online`, `NEXT_PUBLIC_API_BASE_URL=https://trucker-ye.online/api` | Ensures `Secure; HttpOnly; SameSite=None; Partitioned` session cookies |
| **Database & Redis** | `DATABASE_URL=postgresql+asyncpg://...`, `REDIS_URL=redis://...` | PostgreSQL 16 + PostGIS enabled for 0.5-mile geofence rings |
| **Auth & Sessions** | `AUTH_SECRET` (64+ random hex chars), `JWT_ISSUER=trucker-ye.online` | Rotate quarterly; stored in HSM/Secret Manager |
| **WhatsApp Cloud API (Primary)** | `WHATSAPP_PROVIDER=meta`, `WHATSAPP_META_ACCESS_TOKEN`, `WHATSAPP_META_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Required for live OTP 2FA, outbound alerts, and `X-Hub-Signature-256` inbound webhooks |
| **WhatsApp Twilio (Fallback)** | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM=whatsapp:+...` | Automatic failover if Meta Cloud API returns 5xx/timeout |
| **Bilingual Email (SMTP / Relay)** | `EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM=no-reply@trucker-ye.online`, `EMAIL_WEBHOOK_URL` | Sends HTML-escaped AR RTL + EN LTR transactional emails |
| **Confined Media Storage** | `AVATAR_UPLOAD_DIR=/var/lib/trucker-ye/uploads/avatars`, `DOC_UPLOAD_DIR=/var/lib/trucker-ye/uploads/documents`, `CHAT_MEDIA_UPLOAD_DIR=/var/lib/trucker-ye/uploads/chat-media` | Owned by `trucker:trucker`, mode `0750`, mounted on persistent SSD/block volume |

---

## 4. Build & Automated Verification Suite (Shared Contracts + Next.js + Python FastAPI)

Execute in staging or pre-cutover build slot:

```bash
# 1. Install dependencies & build shared-contracts + Next.js web-marketplace
npm ci
npm run build --workspace=@trucker-os/shared-contracts
npm run build --workspace=@trucker-os/web-marketplace
npm run lint --workspace=@trucker-os/web-marketplace

# 2. Verify Python FastAPI backend syntax & unit tests
python3 -m venv .venv && source .venv/bin/activate
pip install -r apps/api_python/requirements.txt
python3 -m py_compile \
  apps/api_python/main.py \
  apps/api_python/accounting_service.py \
  apps/api_python/admin_router.py \
  apps/api_python/communications_router.py
pytest -q
```

Verify zero TypeScript errors, zero ESLint errors, and 100% passing US GAAP accounting invariant tests (`SUM(debit_cents) == SUM(credit_cents)`, 40% fuel advance cap).

---

## 5. Reverse Proxy, TLS & Server-Sent Events (SSE) Configuration

Both `/api/v2/communications/stream` and `/api/v2/notifications/stream` use **Server-Sent Events (`text/event-stream`)**. Configure Nginx/Caddy to disable proxy buffering on SSE routes while enforcing TLS 1.3 and `X-Content-Type-Options: nosniff`:

```nginx
server {
    listen 443 ssl http2;
    server_name trucker-ye.online www.trucker-ye.online;

    ssl_certificate     /etc/letsencrypt/live/trucker-ye.online/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/trucker-ye.online/privkey.pem;
    client_max_body_size 12M;

    # Security headers
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Real-Time SSE Streams (disable buffering so chat & notifications push instantly)
    location ~ ^/api/v2/(communications|notifications)/stream$ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }

    # Main Next.js App & BFF API
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Reload Nginx safely after config validation:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## 6. Zero-Downtime Service Restart (systemd / PM2)

```bash
# 1. Apply any pending database migrations
# (Ensure PostgreSQL backup from Section 2 succeeded first)
alembic upgrade head

# 2. Reload Python FastAPI workers & Next.js production server gracefully
sudo systemctl restart trucker-api.service
sudo systemctl restart trucker-web.service

# 3. Verify service health
sudo systemctl status trucker-api.service trucker-web.service --no-pager
```

---

## 7. Meta WhatsApp Webhook Registration (`https://trucker-ye.online`)

In the **Meta Developer Console -> WhatsApp -> Configuration**:
1. **Callback URL**: `https://trucker-ye.online/api/v2/communications/whatsapp/webhook`
2. **Verify Token**: Must exactly match `WHATSAPP_WEBHOOK_VERIFY_TOKEN` in `/etc/trucker-os/.env`.
3. **Subscribed Fields**: Subscribe to `messages`.
4. Confirm `WHATSAPP_APP_SECRET` is configured so every inbound `POST` is strictly validated with constant-time HMAC-SHA256 against `X-Hub-Signature-256`.

---

## 8. Post-Release Production Smoke-Test Checklist

Run immediately after cutover against `https://trucker-ye.online`:

- [ ] **Public Home & Role Landings (AR RTL & EN LTR)**: `/`, `/for-truckers`, `/for-shippers`, `/enterprise`, `/market`, `/search` return `200 OK` with 4-currency FX conversion (`USD`, `SAR`, `YER_ADEN`, `YER_SANAA`).
- [ ] **Dynamic Slug Routing**: `/al-saeed-overland`, `/al-saeed-overland/fleet`, `/trk-2026-101`, `/aden-port`, and `/al-saeed-overland/login` render `200 OK`.
- [ ] **Auth, Registration & 2FA**: Sign-in works with `HttpOnly; Secure` cookies; WhatsApp OTP challenge dispatches via Meta Cloud API (with Twilio fallback).
- [ ] **Dual Portals & Live GPS**: `/shipper-portal`, `/truck-portal`, `/shipments/shp-101`, and `/track/TRK-2026-101` render live Yemen–GCC corridor maps with 0.5-mile geofence rings and digital ePOD studio.
- [ ] **Role-Enforced Admin Portals**: `/truck-admin`, `/shipper-admin`, `/platform-admin`, and `/super-admin` enforce strict RBAC (non-Super-Admin requests to `/api/v2/admin/super/*` return `403`, and Super Admin FX/pricing mutations require single-use WhatsApp 2FA).
- [ ] **Per-Operation Chat, PDF/Camera Upload & Media Vault**: Upload a PDF and live camera photo to `/api/v2/communications/threads/shp-101/messages`; verify `/api/v2/media/chat/<file>` serves with `X-Content-Type-Options: nosniff` and spoofed/corrupted signatures are rejected with `400`.
- [ ] **Real-Time SSE Streams**: Confirm `curl -N https://trucker-ye.online/api/v2/notifications/stream` emits `event: connected` immediately without proxy buffering.
- [ ] **WhatsApp Webhook Challenge**: Confirm `GET /api/v2/communications/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=<TOKEN>&hub.challenge=12345` returns `200` with `12345`, and wrong token returns `403`.

---

## 9. Instant Rollback Procedure

If any critical smoke test fails:

```bash
# 1. Revert repository to pre-release tag & rebuild
cd /srv/trucker-os
git checkout prod-pre-phase6-*
npm run build --workspace=@trucker-os/shared-contracts
npm run build --workspace=@trucker-os/web-marketplace
sudo systemctl restart trucker-api.service trucker-web.service

# 2. Restore PostgreSQL dump only if a destructive migration occurred
# pg_restore --clean --if-exists --dbname="$DATABASE_URL" "$BACKUP_DIR/trucker_ye_postgres.dump"
```
