# Going live: deployment checklist

This is the step-by-step list for putting Car On Mechanic on a real server. It has two parts:

- **Backend:** the FastAPI app with MySQL.
- **Frontend:** a folder of static files.

Do the steps in order. The "After deploy" checks at the end tell you whether it worked.

## 0. Before you start

- [ ] **Domain** bought. You need two addresses:
  - `https://your-domain.com` for the website.
  - `https://api.your-domain.com` for the API (or any address that reaches the backend).
- [ ] **Server:** Python 3.11+, MySQL 8, HTTPS (for example nginx with Let's Encrypt, or a host that provides it).
- [ ] **Email account for sending** (SMTP). Password-reset codes and payment reminders need it.

## 1. Database (fresh, no demo data)

Use a **new, empty** database for the live site. Don't copy the development database: it has demo logins
(`*@torqx.com`, password `password123`, known to anyone who reads the code) and test bookings.

```sql
CREATE DATABASE caronmechanic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 2. Backend settings (`backend/.env` on the server)

Start from `backend/.env.example`. These values must be set for a live site:

| Setting | Value |
|---|---|
| `DEBUG` | `false` |
| `JWT_SECRET` | A long random value. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. The API refuses to start without one. |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` | The live database (or `DATABASE_URL`). Set `MYSQL_SSL=true` if the cloud database needs TLS. |
| `CORS_ORIGINS` | The website address, e.g. `https://your-domain.com,https://www.your-domain.com`. |
| `TRUST_PROXY_HEADERS` | `true` when nginx or the host's proxy sits in front of the API. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | The email account that sends codes and reminders. |
| `ONLINE_PAYMENTS` | `false`: customers pay at handover. Use `true` only with `RAZORPAY_*` keys set. |
| `DUE_REMINDER_JOB` | `true`: daily reminders at 10:00 IST. |
| `DUE_REMINDER_EMAILS` | Leave empty: emails are on when `DEBUG=false`. Set `false` to never email customers. |

Never commit `backend/.env`; it is git-ignored.

## 3. Install and prepare the backend (first time)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m scripts.setup_production --owner-email you@example.com --owner-name "Your Name" --owner-phone "+91 ..."
```

`setup_production` does the following:

- applies the database migrations;
- loads the service catalogue, prices, car brands, packages, workshop bays and garage settings;
- asks for the owner's password (at least 10 characters) and creates the owner login.

It adds **no** demo data, and running it twice is safe.

**Never run `python -m scripts.seed` on the live database.** It adds the public demo logins.

## 4. Run the backend

Run **one** process. The rate limits are kept in memory per process.

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --proxy-headers
```

- Keep it running with systemd, pm2 or the host's process manager, so it restarts after a crash or a reboot.
- Put nginx (HTTPS) in front of it, at `https://api.your-domain.com`.
- Read the start-up log. Lines starting with `PRODUCTION CHECK:` name settings that are still wrong. Fix them all.

## 5. Frontend

1. In `frontend/site.config.ts`, set `siteUrl` to the real address, e.g. `https://your-domain.com`. It is used in
   the sitemap, `robots.txt`, link previews and Google data. Check the phone, email, address and `upiId` too.
2. Create `frontend/.env.production`:
   ```
   VITE_API_URL=https://api.your-domain.com
   ```
   If this is missing, the build prints a `!! VITE_API_URL` warning. Without it, login, booking and the portals
   don't work on the live site.
3. Build the site:
   ```bash
   cd frontend
   npm ci
   npm run build          # creates frontend/dist/
   ```
4. Upload `frontend/dist/` and set up the page routing rules from **Deploying the frontend** in `README.md`.
   Pages must fall back to `app.html`, not `index.html`.
5. After changing `site.config.ts`, also update the backend copy of the garage details:
   ```bash
   cd frontend && npx tsx ../backend/scripts/export_seed_data.mts
   ```
   Then update the `brand_info` setting on the live database. On a brand-new database, `setup_production` already
   does this.

## 6. Every later deploy

```bash
git pull
cd backend && pip install -r requirements.txt && alembic upgrade head    # always, before restarting
# restart the backend process
cd ../frontend && npm ci && npm run build                               # then upload dist/ again
```

**Back up the database before every deploy** (`mysqldump`). Also take an automatic daily backup.

## 7. After deploy: check these

- [ ] The website opens on `https://` and the browser shows no warning.
- [ ] `https://api.your-domain.com/docs` shows **404**. API documentation is hidden when `DEBUG=false`.
- [ ] The backend start-up log has **no** `PRODUCTION CHECK` lines.
- [ ] Book a test service from the website. It appears in **Admin > Bookings**. Cancel it afterwards.
- [ ] You can log in as the owner. Add your staff, technicians and drivers in **Admin > Staff & access**.
- [ ] **Forgot password** emails a code. This proves SMTP works.
- [ ] The service pages, the area pages (`/car-service/...`) and `sitemap.xml` load and show your domain.

## Known limits

- The booking estimate can be ₹1 lower than the final GST invoice because of rounding. The bill is always the
  correct amount.
- Rate limits are counted per backend process. With several processes, use Redis (not built yet).
- WhatsApp reminders are sent by hand from the **Remind today** list. There is no automatic WhatsApp.
