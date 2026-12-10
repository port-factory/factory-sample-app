import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { ProgressBar } from './components/ProgressBar';
import { TaskForm } from './components/TaskForm';
import { TaskCounter } from './components/TaskCounter';
import { TaskList } from './components/TaskList';
import { isOverdue, sortByDueDate } from './lib/dueDate';
import { filterTasks, type Filter } from './lib/filterTasks';
import { useToday } from './lib/useToday';
import type { Priority, Task, TaskListResponse } from './types';

type Sort = 'default' | 'dueDate';

const FILTERS: {
  value: Filter;
  label: string;
  count: (s: TaskListResponse['summary'], overdue: number) => number;
}[] = [
  { value: 'all', label: 'All', count: (s) => s.total },
  { value: 'open', label: 'Open', count: (s) => s.open },
  { value: 'done', label: 'Done', count: (s) => s.done },
  { value: 'overdue', label: 'Overdue', count: (_s, overdue) => overdue },
];

export function App() {
  const [data, setData] = useState<TaskListResponse>();
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('default');
  const today = useToday();

  const run = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action();
      setData(await api.listTasks());
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void run(async () => {});
  }, [run]);

  const create = (title: string, priority: Priority, dueDate: string | null) =>
    run(() => api.createTask(title, priority, dueDate));
  const toggle = (task: Task) => run(() => api.setDone(task.id, !task.done));
  const rename = (task: Task, title: string) => run(() => api.renameTask(task.id, title));
  const setDueDate = (task: Task, dueDate: string | null) =>
    run(() => api.setDueDate(task.id, dueDate));
  const remove = (task: Task) => run(() => api.deleteTask(task.id));

  const overdueCount = data ? data.tasks.filter((t) => isOverdue(t, today)).length : 0;
  const filtered = data ? filterTasks(data.tasks, filter, '', today) : [];
  const visibleTasks = sort === 'dueDate' ? sortByDueDate(filtered) : filtered;

  const emptyMessage =
    data && data.tasks.length > 0
      ? filter === 'overdue'
        ? 'Nothing overdue. Nice work!'
        : `No tasks match the "${filter}" filter`
      : undefined;

  return (
    <main>
      <h1>Tasks</h1>
      {data && <ProgressBar done={data.summary.done} total={data.summary.total} />}
      {error && <p role="alert">{error}</p>}
      <TaskForm onSubmit={create} today={today} />
      {!data ? (
        <p>Loading…</p>
      ) : (
        <>
          <p aria-label="summary">
            {data.summary.open} open / {data.summary.done} done
          </p>
          <div className="toolbar">
            <div role="group" aria-label="filter">
              {FILTERS.map(({ value, label, count }) => (
                <button
                  key={value}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label} ({count(data.summary, overdueCount)})
                </button>
              ))}
            </div>
            <label className="sort">
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="default">Default</option>
                <option value="dueDate">Due date</option>
              </select>
            </label>
          </div>
          <TaskList
            tasks={visibleTasks}
            today={today}
            onToggle={toggle}
            onRename={rename}
            onSetDueDate={setDueDate}
            onDelete={remove}
            emptyMessage={emptyMessage}
          />
          <TaskCounter open={data.summary.open} />
        </>
      )}
    </main>
  );
}
