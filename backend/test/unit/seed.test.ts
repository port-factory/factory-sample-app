import { describe, expect, it } from 'vitest';
import { InMemoryTaskRepository } from '../../src/tasks/memoryRepository.js';
import { DEMO_TASKS, dateFromToday, seed } from '../../src/tasks/seed.js';

describe('seed', () => {
  it('creates every demo task', async () => {
    const repo = new InMemoryTaskRepository();
    await seed(repo);
    expect((await repo.list()).map((t) => t.title)).toEqual(DEMO_TASKS.map((t) => t.title));
  });

  it('gives demo tasks due dates relative to today, including an overdue one', () => {
    expect(dateFromToday(0, new Date(2026, 11, 31))).toBe('2026-12-31');
    expect(dateFromToday(1, new Date(2026, 11, 31))).toBe('2027-01-01');
    expect(DEMO_TASKS.some((t) => t.dueDate && t.dueDate < dateFromToday(0))).toBe(true);
    expect(DEMO_TASKS.some((t) => !t.dueDate)).toBe(true);
  });
});
