import type { Task } from '../types';
import { isOverdue, toISODate } from './dueDate';

export type Filter = 'all' | 'open' | 'done' | 'overdue';

export function filterTasks(
  tasks: Task[],
  filter: Filter,
  query = '',
  today = toISODate(new Date()),
): Task[] {
  const needle = query.trim().toLowerCase();
  return tasks.filter(
    (t) =>
      matchesFilter(t, filter, today) && (needle === '' || t.title.toLowerCase().includes(needle)),
  );
}

function matchesFilter(task: Task, filter: Filter, today: string): boolean {
  if (filter === 'all') return true;
  if (filter === 'overdue') return isOverdue(task, today);
  return (filter === 'done') === task.done;
}
