import type { NewTask, Priority, TaskPatch } from './types.js';

export const PRIORITIES: readonly Priority[] = ['low', 'medium', 'high'];
export const MAX_TITLE_LENGTH = 200;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/** A real calendar date written as YYYY-MM-DD. */
export function isValidDueDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

const DUE_DATE_ERROR = 'dueDate must be a YYYY-MM-DD date or null';

function titleErrors(title: unknown): string[] {
  if (typeof title !== 'string' || title.trim().length === 0) return ['title is required'];
  if (title.trim().length > MAX_TITLE_LENGTH) {
    return [`title must be at most ${MAX_TITLE_LENGTH} characters`];
  }
  return [];
}

export function validateNewTask(body: unknown): ValidationResult<NewTask> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, errors: ['body must be an object'] };
  }
  const { title, priority = 'medium', dueDate } = body as Record<string, unknown>;
  const errors: string[] = [];

  errors.push(...titleErrors(title));
  if (!PRIORITIES.includes(priority as Priority)) {
    errors.push(`priority must be one of ${PRIORITIES.join(', ')}`);
  }

  if (dueDate !== undefined && dueDate !== null && !isValidDueDate(dueDate)) {
    errors.push(DUE_DATE_ERROR);
  }

  if (errors.length > 0) return { ok: false, errors };
  const value: NewTask = { title: (title as string).trim(), priority: priority as Priority };
  if (typeof dueDate === 'string') value.dueDate = dueDate;
  return { ok: true, value };
}

export function parseId(raw: string): number | undefined {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** A task update may change the title, the done flag, the due date, or any mix of them. */
export function validateTaskPatch(body: unknown): ValidationResult<TaskPatch> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, errors: ['body must be an object'] };
  }
  const { title, done, dueDate } = body as Record<string, unknown>;
  if (title === undefined && done === undefined && dueDate === undefined) {
    return { ok: false, errors: ['"title", "done" or "dueDate" is required'] };
  }
  const errors: string[] = [];
  const value: TaskPatch = {};

  if (title !== undefined) {
    errors.push(...titleErrors(title));
    if (typeof title === 'string') value.title = title.trim();
  }
  if (done !== undefined) {
    if (typeof done === 'boolean') value.done = done;
    else errors.push('done must be a boolean');
  }
  if (dueDate !== undefined) {
    if (dueDate === null || isValidDueDate(dueDate)) value.dueDate = dueDate;
    else errors.push(DUE_DATE_ERROR);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value };
}
