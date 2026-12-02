# TORQX AUTOCARE

Website and workshop management prototype for a car service center in Pune. It covers marketing pages, online booking, a live service tracker, and customer/admin/technician portals.

> ⚠️ This is a **frontend-only prototype** (built with Google AI Studio). All data lives in your browser's `localStorage`, and login is demo-only.

## Run locally

Requires Node.js 18+.

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint` (type check).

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
