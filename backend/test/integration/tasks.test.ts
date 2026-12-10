import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createPool, migrate } from '../../src/db.js';
import { PgTaskRepository } from '../../src/tasks/pgRepository.js';

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://app:app@localhost:5432/tasks_test';

describe('tasks API against Postgres', () => {
  let pool: pg.Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    pool = createPool(DATABASE_URL);
    await migrate(pool);
    app = createApp(new PgTaskRepository(pool));
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE tasks RESTART IDENTITY');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('reports healthy', async () => {
    await request(app).get('/api/health').expect(200, { status: 'ok' });
  });

  it('creates a task and persists it', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'Wire up CI', priority: 'high' })
      .expect(201);

    expect(res.body).toMatchObject({ id: 1, title: 'Wire up CI', priority: 'high', done: false });

    const { rows } = await pool.query('SELECT title FROM tasks');
    expect(rows).toEqual([{ title: 'Wire up CI' }]);
  });

  it('lists tasks sorted with a summary', async () => {
    await request(app).post('/api/tasks').send({ title: 'low one', priority: 'low' });
    await request(app).post('/api/tasks').send({ title: 'high one', priority: 'high' });
    await request(app).patch('/api/tasks/2').send({ done: true });

    const res = await request(app).get('/api/tasks').expect(200);
    expect(res.body.tasks.map((t: { title: string }) => t.title)).toEqual(['low one', 'high one']);
    expect(res.body.summary).toEqual({ total: 2, done: 1, open: 1 });
  });

  it('toggles done and returns 404 for unknown ids', async () => {
    await request(app).post('/api/tasks').send({ title: 'toggle me' });
    const res = await request(app).patch('/api/tasks/1').send({ done: true }).expect(200);
    expect(res.body.done).toBe(true);

    await request(app).patch('/api/tasks/999').send({ done: true }).expect(404);
  });

  it('renames a task and keeps done', async () => {
    await request(app).post('/api/tasks').send({ title: 'old name' });
    await request(app).patch('/api/tasks/1').send({ done: true });
    const res = await request(app).patch('/api/tasks/1').send({ title: ' new name ' }).expect(200);
    expect(res.body).toMatchObject({ title: 'new name', done: true });
    await request(app).patch('/api/tasks/1').send({ title: '' }).expect(400);
  });

  it('stores, changes and removes a due date without time zone drift', async () => {
    const created = await request(app)
      .post('/api/tasks')
      .send({ title: 'Pay rent', dueDate: '2026-12-08' })
      .expect(201);
    expect(created.body.dueDate).toBe('2026-12-08');

    const changed = await request(app).patch('/api/tasks/1').send({ dueDate: '2026-12-20' });
    expect(changed.body).toMatchObject({ title: 'Pay rent', dueDate: '2026-12-20' });
    const renamed = await request(app).patch('/api/tasks/1').send({ title: 'Pay rent now' });
    expect(renamed.body.dueDate).toBe('2026-12-20');

    const list = await request(app).get('/api/tasks').expect(200);
    expect(list.body.tasks[0].dueDate).toBe('2026-12-20');

    const removed = await request(app).patch('/api/tasks/1').send({ dueDate: null }).expect(200);
    expect(removed.body.dueDate).toBeNull();
    await request(app).post('/api/tasks').send({ title: 'x', dueDate: 'soon' }).expect(400);
  });

  it('deletes a task', async () => {
    await request(app).post('/api/tasks').send({ title: 'delete me' });
    await request(app).delete('/api/tasks/1').expect(204);
    await request(app).delete('/api/tasks/1').expect(404);

    const { rowCount } = await pool.query('SELECT 1 FROM tasks');
    expect(rowCount).toBe(0);
  });

  it('enforces the priority constraint at the database level', async () => {
    await expect(
      pool.query("INSERT INTO tasks (title, priority) VALUES ('x', 'urgent')"),
    ).rejects.toThrow(/check constraint/);
  });
});
