# Working on factory-sample-app

## Run the app

```bash
npm ci
npm run demo   # backend on :3000 (in-memory sample tasks, no database needed) + frontend on :5173
API_PORT=3100 npm run demo   # if port 3000 is taken
```

Open http://localhost:5173. The API is proxied under `/api`.

## Screenshots

To capture the UI, for example to show a bug before and after a fix:

```bash
npx -y playwright@1.49.1 install --with-deps chromium
npx -y playwright@1.49.1 screenshot --viewport-size=1280,800 --wait-for-timeout=1500 http://localhost:5173 screenshot.png
```

## Checks

Every PR must pass the CI checks in `.github/workflows/ci.yml`. Run them locally before pushing:

```bash
npm run lint && npm run format:check && npm run typecheck && npm run test:unit
npm run test:integration -w frontend
```

Backend integration tests need Postgres (`npm run db:up`, then set `DATABASE_URL`).

## Task list virtualization benchmark (manual)

The task list uses `@tanstack/react-virtual` once it holds 100 or more tasks (`virtualizeThreshold`); shorter lists render as a plain list. Overscan defaults to 5 rows (`overscan` prop).

To check performance with 10,000 tasks:

1. Start the demo (`npm run demo`) and seed the in-memory backend:
   ```bash
   node -e "(async()=>{for(let i=0;i<10000;i+=50)await Promise.all(Array.from({length:50},(_,k)=>fetch('http://localhost:5173/api/tasks',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Sample task #'+(i+k+1),priority:'medium'})})))})()"
   ```
2. Open http://localhost:5173 with DevTools open. Reload and check that the list is visible in under 1 second (Performance panel, or `performance.now()` at first paint of the list).
3. Count the rows: `document.querySelectorAll('.task-list li').length` should be about 20 and never above 50, and `aria-rowcount` on the list should equal the number of tasks in the current filter.
4. Scroll quickly and drag the scrollbar: the Performance panel should stay near 60 fps with no blank flashes.
5. Switch between All / Open / Done, complete, rename and delete tasks, and add one: the scroll position must not jump, and a new task scrolls into view and is highlighted.
