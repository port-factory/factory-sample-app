# factory-sample-app

A small full-stack Tasks app used as a test bed for the factory. It exists to have
realistic code paths and a meaningful set of CI checks.

| Part       | Stack                                  | Unit tests                                   | Integration tests                                    |
| ---------- | -------------------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| `backend`  | Node 22, Express, TypeScript, Postgres | Vitest: validation, sorting, routes (in-mem) | Vitest + Supertest against a real Postgres           |
| `frontend` | React 18, Vite, TypeScript             | Vitest + Testing Library: components, utils  | Full `<App />` with the real API client, MSW backend |

## Getting started

```bash
npm install
npm run db:up                  # Postgres on :5432 (set DB_PORT to change the host port)
DATABASE_URL=postgres://app:app@localhost:5432/tasks_test npm run dev -w backend
npm run dev -w frontend        # http://localhost:5173, proxies /api to :3000
```

## Scripts (run from the repo root)

| Command                    | What it does                                                   |
| -------------------------- | -------------------------------------------------------------- |
| `npm run lint`             | ESLint across both workspaces                                  |
| `npm run format:check`     | Prettier check                                                 |
| `npm run typecheck`        | `tsc --noEmit` in each workspace                               |
| `npm run test:unit`        | Unit tests (no external dependencies)                          |
| `npm run test:integration` | Integration tests (backend needs Postgres, see `DATABASE_URL`) |
| `npm run build`            | Production builds                                              |

## CI checks

Every PR runs `.github/workflows/ci.yml`, one job per check:

- **Lint & format**
- **Typecheck**
- **Backend unit tests**
- **Backend integration tests** (Postgres service container)
- **Frontend unit tests**
- **Frontend integration tests**
- **Build**

## Task list virtualization

The task list uses [TanStack Virtual](https://tanstack.com/virtual). Up to 100 tasks it renders as a
plain list. Above that it scrolls inside a fixed-height container and renders only the rows in view
plus an overscan buffer (`overscan` prop of `TaskList`, default 5). Rows are measured, so long titles
that wrap are fine. The list exposes `aria-rowcount` and each row `aria-rowindex`; arrow keys, Home
and End move between rows, including rows that are not rendered yet.

### Manual benchmark

1. Start the demo (`npm run demo`) and seed 10,000 tasks into the in-memory backend:

   ```bash
   node -e "
   let i = 0;
   const worker = async () => { while (i < 10000) { const n = ++i;
     await fetch('http://localhost:3000/api/tasks', { method: 'POST',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({ title: 'Task #' + n, priority: ['low', 'medium', 'high'][n % 3] }) }); } };
   Promise.all(Array.from({ length: 20 }, worker)).then(() => console.log('seeded'));
   "
   ```

2. Open http://localhost:5173 with DevTools. Reload with the Performance panel recording and note
   the time until the first row paints, then scroll, filter, add and delete tasks.
3. Count rendered rows in the console: `document.querySelectorAll('.task-list li').length`, and DOM
   nodes: `document.querySelectorAll('*').length`.

Reference results (headless Chromium, 10,005 tasks):

|                     | Time to first row | Task rows in the DOM | DOM nodes |
| ------------------- | ----------------- | -------------------- | --------- |
| Before (plain list) | ~1.7 s            | 10,005               | ~60,000   |
| After (virtualized) | ~0.65 s           | 13                   | ~120      |

## API

| Method   | Path             | Body                                            |
| -------- | ---------------- | ----------------------------------------------- |
| `GET`    | `/api/health`    |                                                 |
| `GET`    | `/api/tasks`     | returns `{ tasks, summary }`                    |
| `POST`   | `/api/tasks`     | `{ title, priority?: "low"\|"medium"\|"high" }` |
| `PATCH`  | `/api/tasks/:id` | `{ done: boolean }`                             |
| `DELETE` | `/api/tasks/:id` |                                                 |
