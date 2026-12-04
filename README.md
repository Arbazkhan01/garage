# Car On Mechanic

Website and workshop management platform for a car service center in Pune. It covers marketing pages, online booking, a live service tracker, and customer/admin/technician portals.

The repo has two independent parts:

| Folder | What | Stack |
|---|---|---|
| [`frontend/`](frontend) | The website + portals | React 19, Vite, Tailwind, TypeScript |
| [`backend/`](backend) | REST API ([README](backend/README.md)) | Python FastAPI, SQLAlchemy, MySQL |

> The frontend talks to the backend API (JWT login, bookings, job cards, invoices, inventory...). **Start the backend first**, otherwise login and the portals show a connection error. Set the API address with `VITE_API_URL` (default `http://127.0.0.1:8000`, see `frontend/.env.example`).

## Run the frontend

Requires Node.js 18+.

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

Other scripts: `npm run build` (production build + prerender, see below), `npm run preview` (serve the build like
production would), `npm run lint` (type check), `npm run images` (regenerate photos, see below).

### Photos

Marketing-site photos live in `frontend/images-src/` (large originals). `npm run images` (needs `pip install Pillow`)
turns them into responsive WebP files in `frontend/public/images/` plus `src/data/imageManifest.json`, and
`responsiveImage()` (`src/config/images.ts`) adds `srcset`/`sizes`/`width`/`height` to the `<img>`. To use your own
photo, save it over the matching file in `images-src/` (e.g. `hero.jpg`, `gallery-1.jpg`) and run `npm run images`.

### Deploying the frontend

`npm run build` makes `frontend/dist/` in three steps: the normal Vite build, a server build of the app, and
`scripts/prerender.mjs`, which writes real HTML for every public page (home, services, about, contact, one page per
service at `/services/<id>`, one per area at `/car-service/<area>`). Search engines and link previews then see each
page's content and its own title/description without running JavaScript.

The web server must:

1. serve `dist/<path>/index.html` when it exists (`/about` -> `dist/about/index.html`), and
2. serve `dist/app.html` for every other page URL (`/admin`, `/dashboard`, `/service/TORQX-...`, `/login` ...).

nginx:

```nginx
location / {
    try_files $uri $uri/index.html /app.html;
}
```

Netlify `_redirects`: `/*  /app.html  200` (Netlify serves existing files first). Vercel `vercel.json`:
`{ "cleanUrls": true, "rewrites": [{ "source": "/(.*)", "destination": "/app.html" }] }`.
Don't use `index.html` as the catch-all: it now contains the home page.

## Run the backend

Requires Python 3.11+ and MySQL 8. Full steps in [backend/README.md](backend/README.md).

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env          # set DATABASE_URL
python -m scripts.seed        # alembic upgrade head + demo data (only on an empty DB)
uvicorn app.main:app --reload --port 8000    # http://localhost:8000/docs
```

## Demo logins

Password for all: `password123`

| Role | Email | Portal |
|---|---|---|
| Customer | vikram@torqx.com | `/dashboard` |
| Owner (admin) | admin@torqx.com | `/admin` (everything, incl. Staff & access) |
| Staff: manager | priya@torqx.com | `/admin` (workshop, stock, invoices; no pricing/coupons/audit) |
| Staff: front desk | neha@torqx.com | `/admin` (bookings, pickups, enquiries, invoices read-only) |
| Staff: accountant | amit@torqx.com | `/admin` (invoices, payments, reports) |
| Technician | rahul@torqx.com | `/technician` |
| Driver | ramesh@torqx.com | `/driver` |

These exist only in a freshly seeded database (`python -m scripts.seed` on an empty DB). On a real database the owner
creates accounts in **Admin → Staff & access**; new accounts must set their own password on first login.

In dev mode a floating **role switcher** signs you in as one of these demo accounts.

## Going live

Follow [DEPLOYMENT.md](DEPLOYMENT.md): live settings, a fresh database with `python -m scripts.setup_production`
(owner login, no demo data), the frontend's `VITE_API_URL`, and the checks to run after deploying.

## Docs

- [ARCHITECTURE.md](ARCHITECTURE.md): structure, routes, services, data flow, state machine, known limitations
- [CLAUDE.md](CLAUDE.md): working rules for AI assistants (incl. the no-git-without-permission rule)
