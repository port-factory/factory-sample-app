import type { NewTask, TaskRepository } from './types.js';

const pad = (n: number) => String(n).padStart(2, '0');

/** A local YYYY-MM-DD date, `offset` days from `from`. */
export function dateFromToday(offset: number, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const DEMO_TASKS: NewTask[] = [
  { title: 'Fix login redirect loop', priority: 'high', dueDate: dateFromToday(-2) },
  { title: 'Rotate staging database credentials', priority: 'high', dueDate: dateFromToday(0) },
  { title: 'Write release notes for v2.4', priority: 'medium', dueDate: dateFromToday(1) },
  { title: 'Review onboarding copy', priority: 'medium', dueDate: dateFromToday(8) },
  { title: 'Clean up unused feature flags', priority: 'low' },
];

export async function seed(repo: TaskRepository, tasks = DEMO_TASKS) {
  for (const task of tasks) await repo.create(task);
}
