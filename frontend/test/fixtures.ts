import type { Task } from '../src/types';

export const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 1,
  title: 'Task',
  priority: 'medium',
  done: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

/** Builds `count` tasks with ids 1..count and titles "Task 1".."Task N". */
export const makeTasks = (count: number): Task[] =>
  Array.from({ length: count }, (_, i) =>
    makeTask({ id: i + 1, title: `Task ${i + 1}`, createdAt: `2026-01-01T00:00:${i % 60}.000Z` }),
  );
