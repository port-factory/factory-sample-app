import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { InMemoryTaskRepository } from '../../src/tasks/memoryRepository.js';

// Route-level unit tests: HTTP layer with an in-memory repository, no database.
describe('task routes (in-memory)', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(new InMemoryTaskRepository());
  });

  it('returns 400 with validation errors', async () => {
    const res = await request(app).post('/api/tasks').send({ priority: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveLength(2);
  });

  it('returns 400 for a PATCH without a boolean done', async () => {
    const res = await request(app).patch('/api/tasks/1').send({ done: 'yes' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for a PATCH with neither title nor done', async () => {
    const res = await request(app).patch('/api/tasks/1').send({});
    expect(res.status).toBe(400);
  });

  it('updates the title with a trimmed value and keeps done', async () => {
    await request(app).post('/api/tasks').send({ title: 'Old' });
    await request(app).patch('/api/tasks/1').send({ done: true }).expect(200);
    const res = await request(app).patch('/api/tasks/1').send({ title: '  New  ' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, title: 'New', done: true });
  });

  it('still accepts done alone without touching the title', async () => {
    await request(app).post('/api/tasks').send({ title: 'Keep me' });
    const res = await request(app).patch('/api/tasks/1').send({ done: true });
    expect(res.body).toMatchObject({ title: 'Keep me', done: true });
  });

  it.each([{ title: '   ' }, { title: 'x'.repeat(201) }, { title: 5 }])(
    'rejects an invalid title %j with a message',
    async (body) => {
      await request(app).post('/api/tasks').send({ title: 'Old' });
      const res = await request(app).patch('/api/tasks/1').send(body);
      expect(res.status).toBe(400);
      expect(res.body.errors.length).toBeGreaterThan(0);
    },
  );

  it('creates a task with a due date and none by default', async () => {
    const withDate = await request(app)
      .post('/api/tasks')
      .send({ title: 'A', dueDate: '2026-12-08' });
    expect(withDate.status).toBe(201);
    expect(withDate.body.dueDate).toBe('2026-12-08');
    const without = await request(app).post('/api/tasks').send({ title: 'B' });
    expect(without.body.dueDate).toBeNull();
    await request(app).post('/api/tasks').send({ title: 'C', dueDate: '2026-02-31' }).expect(400);
  });

  it('changes and removes a due date, keeping the other fields', async () => {
    await request(app).post('/api/tasks').send({ title: 'Pay rent', dueDate: '2026-12-08' });
    const changed = await request(app).patch('/api/tasks/1').send({ dueDate: '2026-12-20' });
    expect(changed.body).toMatchObject({ title: 'Pay rent', dueDate: '2026-12-20' });
    const removed = await request(app).patch('/api/tasks/1').send({ dueDate: null });
    expect(removed.status).toBe(200);
    expect(removed.body).toMatchObject({ title: 'Pay rent', dueDate: null });
    await request(app).patch('/api/tasks/1').send({ dueDate: 'soon' }).expect(400);
    await request(app).patch('/api/tasks/1').send({ done: true }).expect(200);
    const list = await request(app).get('/api/tasks');
    expect(list.body.tasks[0]).toMatchObject({ done: true, dueDate: null });
  });

  it('returns 404 when renaming an unknown task', async () => {
    await request(app).patch('/api/tasks/99').send({ title: 'x' }).expect(404);
  });

  it('returns 404 when deleting an unknown task', async () => {
    const res = await request(app).delete('/api/tasks/99');
    expect(res.status).toBe(404);
  });
});
