import type { NewTask, Priority, TaskPatch } from './types.js';

export const PRIORITIES: readonly Priority[] = ['low', 'medium', 'high'];
export const MAX_TITLE_LENGTH = 200;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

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
  const { title, priority = 'medium' } = body as Record<string, unknown>;
  const errors: string[] = [];

  errors.push(...titleErrors(title));
  if (!PRIORITIES.includes(priority as Priority)) {
    errors.push(`priority must be one of ${PRIORITIES.join(', ')}`);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { title: (title as string).trim(), priority: priority as Priority } };
}

export function parseId(raw: string): number | undefined {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** A task update may change the title, the done flag, or both. */
export function validateTaskPatch(body: unknown): ValidationResult<TaskPatch> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, errors: ['body must be an object'] };
  }
  const { title, done } = body as Record<string, unknown>;
  if (title === undefined && done === undefined) {
    return { ok: false, errors: ['"title" or "done" is required'] };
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

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value };
}
