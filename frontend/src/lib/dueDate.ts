import type { Task } from '../types';

export type DueStatus = 'overdue' | 'today' | 'normal';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date of `date` as YYYY-MM-DD. */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** `iso` moved by a number of days, as YYYY-MM-DD. */
export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** An open task is overdue once its due date is before today; done tasks never are. */
export function dueStatus(task: Pick<Task, 'done' | 'dueDate'>, today: string): DueStatus | null {
  if (!task.dueDate) return null;
  if (task.dueDate === today) return 'today';
  if (task.dueDate < today) return task.done ? 'normal' : 'overdue';
  return 'normal';
}

export function isOverdue(task: Pick<Task, 'done' | 'dueDate'>, today: string): boolean {
  return dueStatus(task, today) === 'overdue';
}

function shortDate(date: Date, withYear: boolean): string {
  const text = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return withYear ? `${text}, ${date.getFullYear()}` : text;
}

/** "Today", "Tomorrow", otherwise a full date such as "Fri, Dec 18". */
export function formatDueDate(iso: string, today: string): string {
  if (iso === today) return 'Today';
  if (iso === addDays(today, 1)) return 'Tomorrow';
  const date = parseISODate(iso);
  const withYear = date.getFullYear() !== parseISODate(today).getFullYear();
  return `${WEEKDAYS[date.getDay()]}, ${shortDate(date, withYear)}`;
}

/** The text of the label on a task card, for example "Overdue · Dec 8". */
export function dueLabel(task: Pick<Task, 'done' | 'dueDate'>, today: string): string | null {
  if (!task.dueDate) return null;
  if (dueStatus(task, today) === 'overdue') {
    const withYear = parseISODate(task.dueDate).getFullYear() !== parseISODate(today).getFullYear();
    return `Overdue · ${shortDate(parseISODate(task.dueDate), withYear)}`;
  }
  return formatDueDate(task.dueDate, today);
}

/** Soonest due date first, tasks without one last. Equal dates keep their order. */
export function sortByDueDate(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.dueDate === b.dueDate) return 0;
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}
