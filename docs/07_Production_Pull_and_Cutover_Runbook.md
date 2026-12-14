# 07. Production #5 (`trucker-ye`) Pull, Cutover & Rollback Runbook

> **Scope**: Exact operational runbook for **Production #5 (`trucker-ye`)** at `/srv/trucker-ye/app` serving `https://trucker-ye.online` and `https://api.trucker-ye.online`.
> **Isolation Mandate**: Never modify, stop, restart, or touch files, DBs, ports, systemd units, or Nginx configs for `spareparts-ye`, `trading-ye`, `uas-qat`, or `eventledger`.

---

## 1. Confirmed Production #5 Runtime Topology

| Component | Value |
| :--- | :--- |
| **App WorkingDirectory** | `/srv/trucker-ye/app` (owner `trucker_prod:trucker_prod`, `ReadWritePaths=/srv/trucker-ye`) |
| **Upstream Git Origin** | `https://github.com/awadh1987/trucker-os.git` (`main`, reconciled from `legacy-trucker-ye`) |
| **Backend Env File** | `/srv/trucker-ye/app/.env` (`chmod 600`) |
| **Frontend Env File** | `/srv/trucker-ye/app/apps/web-marketplace/.env.production` (`NEXT_PUBLIC_API_URL=/api`) |
| **Database** | SQLite (`/srv/trucker-ye/data/trucker_prod.db`, `sqlite+aiosqlite`) |
| **Persistent Media Dirs** | `/srv/trucker-ye/data/uploads/{avatars,documents,chat-media}` + `apps/web-marketplace/public` |
| **Python Venv** | `/srv/trucker-ye/venv` (Python 3.12) |
| **Systemd API Unit** | `trucker-ye-api.service` → `127.0.0.1:18040` (`uvicorn apps.api_python.main:app --workers 2`) |
| **Systemd Web Unit** | `trucker-ye-web.service` → `127.0.0.1:13040` (`node .next/standalone/apps/web-marketplace/server.js`) |
| **Nginx Vhost** | `/etc/nginx/sites-available/trucker-ye.online` |

---

## 2. Pre-Pull Backup (Completed Before Sync)

Snapshot recorded at **`/srv/trucker-ye/backups/pre-pull-20261214-202555`**:
- `trucker_prod.db` + `trucker_prod.db.sha256` (hot-backed up via Python `sqlite3.Connection.backup`)
- `app.env.backup` (`0600`) & `web-marketplace.env.production.backup` (`0600`)
- `public_media.tar.gz` (`apps/web-marketplace/public`)
- `trucker-ye-app-src.tar.gz` (full pre-pull source & `.git`, excluding `node_modules`/`.next`)
- `local-dirty.patch` & `local-status.txt`
- `trucker-ye.online.nginx`, `trucker-ye-api.service`, `trucker-ye-web.service`
- Git rollback tag: `pre-trucker-os-20261214-202555`

For future updates, always run:
```bash
TS=$(date -u +%Y%m%d-%H%M%S)
BACKUP_DIR="/srv/trucker-ye/backups/pre-pull-${TS}"
mkdir -p "$BACKUP_DIR"
python3 -c "import sqlite3; s=sqlite3.connect('/srv/trucker-ye/data/trucker_prod.db'); d=sqlite3.connect('$BACKUP_DIR/trucker_prod.db'); s.backup(d); d.close(); s.close()"
install -m 600 /srv/trucker-ye/app/.env "$BACKUP_DIR/app.env.backup"
tar -czf "$BACKUP_DIR/public_media.tar.gz" -C /srv/trucker-ye/app/apps/web-marketplace public
tar -czf "$BACKUP_DIR/uploads_media.tar.gz" -C /srv/trucker-ye/data uploads
```

---

## 3. Repository Pull & Reconciliation

```bash
git -C /srv/trucker-ye/app tag -f "pre-trucker-os-${TS}" HEAD
git -C /srv/trucker-ye/app fetch origin main --tags
git -C /srv/trucker-ye/app checkout -B main origin/main
```

Preserved local overlays after checkout:
1. `/srv/trucker-ye/app/.env` (secrets & `DATABASE_URL` preserved; `APP_ENV=production`, `OTP_SANDBOX_PREVIEW=false`, upload directories pointing to `/srv/trucker-ye/data/uploads/*`).
2. `/srv/trucker-ye/app/apps/web-marketplace/.env.production` (`NEXT_PUBLIC_API_URL=/api`).
3. `/srv/trucker-ye/app/apps/web-marketplace/public/og-logo.png` preserved alongside upstream images & CMS assets.
4. Minimal SQLite dialect guards in `apps/api_python/models.py` and `apps/api_python/main.py` (`/health/ready`).

---

## 4. Build, Test & Security Gates

```bash
# Python backend & US GAAP accounting invariants
/srv/trucker-ye/venv/bin/python -m py_compile /srv/trucker-ye/app/apps/api_python/*.py
cd /srv/trucker-ye/app && /srv/trucker-ye/venv/bin/pytest -v

# Shared contracts & Next.js production build
cd /srv/trucker-ye/app && npm install
npm run typecheck --workspace=@trucker-os/shared-contracts
npm run typecheck --workspace=@trucker-os/web-marketplace
npm run lint --workspace=@trucker-os/web-marketplace
npm run build --workspace=@trucker-os/web-marketplace

# Standalone static & public asset symlinks
ln -sfn /srv/trucker-ye/app/apps/web-marketplace/.next/static \
  /srv/trucker-ye/app/apps/web-marketplace/.next/standalone/apps/web-marketplace/.next/static
ln -sfn /srv/trucker-ye/app/apps/web-marketplace/public \
  /srv/trucker-ye/app/apps/web-marketplace/.next/standalone/apps/web-marketplace/public

chown -R trucker_prod:trucker_prod /srv/trucker-ye
```

Security invariants verified prior to cutover:
- `APP_ENV=production` and `OTP_SANDBOX_PREVIEW=false` in `/srv/trucker-ye/app/.env`
- Constant-time HMAC-SHA256 webhook verification when `WHATSAPP_APP_SECRET` is configured
- Zero `NEXT_PUBLIC_*` AI/Gemini keys in client bundles
- `X-Content-Type-Options: nosniff` + magic-byte validation on avatar, eBOL/ePOD, chat-media, and CMS uploads
- No hardcoded/demo credentials in login UI; strict RBAC enforcement on admin consoles

---

## 5. Cutover Procedure (Nginx + Systemd)

1. Validate and reload Nginx (`/etc/nginx/sites-available/trucker-ye.online`):
   - `api.trucker-ye.online` → `127.0.0.1:18040`
   - `trucker-ye.online`, `www.trucker-ye.online`, `*.trucker-ye.online` (`market`, `driver`, `shipper`, `track`, `{slug}`) → `127.0.0.1:13040` with `X-Forwarded-Host $host`, `client_max_body_size 12M`, `X-Content-Type-Options: nosniff`, and unbuffered SSE (`proxy_buffering off`) on `/api/v2/(communications|notifications)/stream`.
   ```bash
   nginx -t && systemctl reload nginx
   ```
2. Reload systemd daemon and restart **ONLY** `trucker-ye-api.service` and `trucker-ye-web.service`:
   ```bash
   systemctl daemon-reload
   systemctl restart trucker-ye-api.service trucker-ye-web.service
   systemctl is-active trucker-ye-api.service trucker-ye-web.service
   ss -tlnp | grep -E '18040|13040'
   ```

---

## 6. Exact Rollback Procedure

If any smoke test or health check fails after cutover:

```bash
BACKUP_DIR="/srv/trucker-ye/backups/pre-pull-20261214-202555"

# 1. Stop trucker-ye services only
systemctl stop trucker-ye-web.service trucker-ye-api.service

# 2. Restore Nginx & systemd unit definitions
cp "$BACKUP_DIR/trucker-ye.online.nginx" /etc/nginx/sites-available/trucker-ye.online
cp "$BACKUP_DIR/trucker-ye-web.service" /etc/systemd/system/trucker-ye-web.service
cp "$BACKUP_DIR/trucker-ye-api.service" /etc/systemd/system/trucker-ye-api.service
nginx -t && systemctl reload nginx
systemctl daemon-reload

# 3. Restore application source, env, media, and SQLite DB
rm -rf /srv/trucker-ye/app
tar -xzf "$BACKUP_DIR/trucker-ye-app-src.tar.gz" -C /srv/trucker-ye
install -m 600 "$BACKUP_DIR/app.env.backup" /srv/trucker-ye/app/.env
install -m 600 "$BACKUP_DIR/web-marketplace.env.production.backup" /srv/trucker-ye/app/apps/web-marketplace/.env.production
cp "$BACKUP_DIR/trucker_prod.db" /srv/trucker-ye/data/trucker_prod.db

# 4. Reinstall deps & rebuild if needed, restore ownership, and restart
cd /srv/trucker-ye/app && npm install && npm run build --workspace=@trucker-os/web-marketplace
chown -R trucker_prod:trucker_prod /srv/trucker-ye
systemctl start trucker-ye-api.service trucker-ye-web.service
```
