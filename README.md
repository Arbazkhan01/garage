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

Other scripts: `npm run build`, `npm run preview`, `npm run lint` (type check).

## Run the backend

Requires Python 3.11+ and MySQL 8. Full steps in [backend/README.md](backend/README.md).

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env          # set DATABASE_URL
python -m scripts.seed        # create tables + demo data
uvicorn app.main:app --reload --port 8000    # http://localhost:8000/docs
```

## Demo logins

Password for all: `password123`

| Role | Email | Portal |
|---|---|---|
| Customer | vikram@torqx.com | `/dashboard` |
| Admin | admin@torqx.com | `/admin` |
| Technician | rahul@torqx.com | `/technician` |

In dev mode a floating **role switcher** lets you jump between roles and reset the demo data.

## Docs

- [ARCHITECTURE.md](ARCHITECTURE.md): structure, routes, services, data flow, state machine, known limitations
- [CLAUDE.md](CLAUDE.md): working rules for AI assistants (incl. the no-git-without-permission rule)
