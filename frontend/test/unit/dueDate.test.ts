import { addDays, dueLabel, dueStatus, sortByDueDate, toISODate } from '../../src/lib/dueDate';
import { makeTask } from '../fixtures';

const today = '2026-12-10';

describe('dueDate helpers', () => {
  it('formats local dates and adds days across month and year ends', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  describe('dueStatus', () => {
    it('is null without a date', () => {
      expect(dueStatus(makeTask(), today)).toBeNull();
    });
    it('is not overdue on the due day', () => {
      expect(dueStatus(makeTask({ dueDate: today }), today)).toBe('today');
    });
    it('is overdue the day after', () => {
      expect(dueStatus(makeTask({ dueDate: '2026-12-09' }), today)).toBe('overdue');
    });
    it('is never overdue for done tasks', () => {
      expect(dueStatus(makeTask({ dueDate: '2026-12-01', done: true }), today)).toBe('normal');
    });
    it('is normal in the future', () => {
      expect(dueStatus(makeTask({ dueDate: '2026-12-11' }), today)).toBe('normal');
    });
  });

  describe('dueLabel', () => {
    it.each([
      [null, null],
      ['2026-12-10', 'Today'],
      ['2026-12-11', 'Tomorrow'],
      ['2026-12-18', 'Fri, Dec 18'],
      ['2027-01-04', 'Mon, Jan 4, 2027'],
      ['2026-12-08', 'Overdue · Dec 8'],
      ['2025-12-31', 'Overdue · Dec 31, 2025'],
    ])('%s -> %s', (dueDate, label) => {
      expect(dueLabel(makeTask({ dueDate }), today)).toBe(label);
    });

    it('drops the overdue wording once the task is done', () => {
      expect(dueLabel(makeTask({ dueDate: '2026-12-08', done: true }), today)).toBe('Tue, Dec 8');
    });
  });

  it('sorts soonest first with undated tasks last, keeping ties in order', () => {
    const tasks = [
      makeTask({ id: 1 }),
      makeTask({ id: 2, dueDate: '2026-12-20' }),
      makeTask({ id: 3, dueDate: '2026-12-01' }),
      makeTask({ id: 4, dueDate: '2026-12-20' }),
      makeTask({ id: 5 }),
    ];
    expect(sortByDueDate(tasks).map((t) => t.id)).toEqual([3, 2, 4, 1, 5]);
    expect(tasks.map((t) => t.id)).toEqual([1, 2, 3, 4, 5]);
  });
});
