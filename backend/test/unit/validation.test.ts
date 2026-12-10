import { describe, expect, it } from 'vitest';
import {
  MAX_TITLE_LENGTH,
  parseId,
  validateNewTask,
  validateTaskPatch,
} from '../../src/tasks/validation.js';

describe('validateNewTask', () => {
  it('accepts a valid task and trims the title', () => {
    expect(validateNewTask({ title: '  Ship it  ', priority: 'high' })).toEqual({
      ok: true,
      value: { title: 'Ship it', priority: 'high' },
    });
  });

  it('accepts a due date, or null for none', () => {
    expect(validateNewTask({ title: 'A', dueDate: '2026-12-18' })).toEqual({
      ok: true,
      value: { title: 'A', priority: 'medium', dueDate: '2026-12-18' },
    });
    expect(validateNewTask({ title: 'A', dueDate: null })).toEqual({
      ok: true,
      value: { title: 'A', priority: 'medium' },
    });
  });

  it.each(['tomorrow', '2026-13-01', '2026-02-30', '2026-1-1', '2026-12-18T10:00', 20261218])(
    'rejects the due date %p',
    (dueDate) => {
      expect(validateNewTask({ title: 'A', dueDate })).toEqual({
        ok: false,
        errors: ['dueDate must be a YYYY-MM-DD date or null'],
      });
    },
  );

  it('defaults priority to medium', () => {
    const result = validateNewTask({ title: 'Write docs' });
    expect(result.ok && result.value.priority).toBe('medium');
  });

  it.each([null, 'string', 42])('rejects non-object body %p', (body) => {
    expect(validateNewTask(body)).toEqual({ ok: false, errors: ['body must be an object'] });
  });

  it('rejects a blank title', () => {
    expect(validateNewTask({ title: '   ' })).toEqual({ ok: false, errors: ['title is required'] });
  });

  it('rejects a title that is too long', () => {
    const result = validateNewTask({ title: 'x'.repeat(MAX_TITLE_LENGTH + 1) });
    expect(result.ok).toBe(false);
  });

  it('reports every error at once', () => {
    const result = validateNewTask({ title: '', priority: 'urgent' });
    expect(!result.ok && result.errors).toHaveLength(2);
  });
});

describe('parseId', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['0', undefined],
    ['-3', undefined],
    ['1.5', undefined],
    ['abc', undefined],
  ])('parseId(%s) -> %s', (raw, expected) => {
    expect(parseId(raw)).toBe(expected);
  });
});

describe('validateTaskPatch', () => {
  it('accepts a title, a done flag, or both', () => {
    expect(validateTaskPatch({ title: ' A ' })).toEqual({ ok: true, value: { title: 'A' } });
    expect(validateTaskPatch({ done: false })).toEqual({ ok: true, value: { done: false } });
    expect(validateTaskPatch({ title: 'A', done: true })).toEqual({
      ok: true,
      value: { title: 'A', done: true },
    });
  });

  it('accepts a due date, or null to remove it, alone or with other fields', () => {
    expect(validateTaskPatch({ dueDate: '2026-12-08' })).toEqual({
      ok: true,
      value: { dueDate: '2026-12-08' },
    });
    expect(validateTaskPatch({ dueDate: null })).toEqual({ ok: true, value: { dueDate: null } });
    expect(validateTaskPatch({ done: true, dueDate: null })).toEqual({
      ok: true,
      value: { done: true, dueDate: null },
    });
    expect(validateTaskPatch({ dueDate: 'soon' }).ok).toBe(false);
  });

  it('rejects an empty patch and non-objects', () => {
    expect(validateTaskPatch({}).ok).toBe(false);
    expect(validateTaskPatch(null).ok).toBe(false);
  });

  it('reuses the title length rules and checks done', () => {
    expect(validateTaskPatch({ title: ' ' })).toEqual({ ok: false, errors: ['title is required'] });
    expect(validateTaskPatch({ title: 'x'.repeat(MAX_TITLE_LENGTH + 1) }).ok).toBe(false);
    expect(validateTaskPatch({ done: 'yes' })).toEqual({
      ok: false,
      errors: ['done must be a boolean'],
    });
  });
});
