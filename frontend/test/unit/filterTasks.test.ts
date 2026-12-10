import { filterTasks } from '../../src/lib/filterTasks';
import { makeTask } from '../fixtures';

const tasks = [
  makeTask({ id: 1, title: 'Write tests', done: false }),
  makeTask({ id: 2, title: 'Ship release', done: true }),
  makeTask({ id: 3, title: 'Write docs', done: true }),
];

describe('filterTasks', () => {
  it.each([
    ['all', [1, 2, 3]],
    ['open', [1]],
    ['done', [2, 3]],
  ] as const)('filter=%s', (filter, ids) => {
    expect(filterTasks(tasks, filter).map((t) => t.id)).toEqual(ids);
  });

  describe('overdue', () => {
    const today = '2026-12-10';
    const dated = [
      makeTask({ id: 1, dueDate: '2026-12-09' }),
      makeTask({ id: 2, dueDate: '2026-12-10' }),
      makeTask({ id: 3, dueDate: '2026-12-01', done: true }),
      makeTask({ id: 4 }),
      makeTask({ id: 5, title: 'Late rent', dueDate: '2026-11-01' }),
    ];

    it('keeps open tasks due before today only', () => {
      expect(filterTasks(dated, 'overdue', '', today).map((t) => t.id)).toEqual([1, 5]);
    });

    it('combines with the query', () => {
      expect(filterTasks(dated, 'overdue', 'rent', today).map((t) => t.id)).toEqual([5]);
    });
  });

  it('matches the query case-insensitively', () => {
    expect(filterTasks(tasks, 'all', '  WRITE ').map((t) => t.id)).toEqual([1, 3]);
  });

  it('combines filter and query', () => {
    expect(filterTasks(tasks, 'done', 'write').map((t) => t.id)).toEqual([3]);
  });
});
