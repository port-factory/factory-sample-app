import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { ProgressBar } from './components/ProgressBar';
import { TaskForm } from './components/TaskForm';
import { Settings } from './components/Settings';
import { TaskCounter } from './components/TaskCounter';
import { TaskList } from './components/TaskList';
import { filterTasks, type Filter } from './lib/filterTasks';
import { applyTheme, getInitialTheme, saveTheme, type Theme } from './lib/theme';
import type { Priority, Task, TaskListResponse } from './types';

const FILTERS: {
  value: Filter;
  label: string;
  count: (s: TaskListResponse['summary']) => number;
}[] = [
  { value: 'all', label: 'All', count: (s) => s.total },
  { value: 'open', label: 'Open', count: (s) => s.open },
  { value: 'done', label: 'Done', count: (s) => s.done },
];

export function App() {
  const [data, setData] = useState<TaskListResponse>();
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<Filter>('all');
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const changeTheme = (next: Theme) => {
    saveTheme(next);
    setTheme(next);
  };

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

  const create = (title: string, priority: Priority) => run(() => api.createTask(title, priority));
  const toggle = (task: Task) => run(() => api.setDone(task.id, !task.done));
  const rename = (task: Task, title: string) => run(() => api.renameTask(task.id, title));
  const remove = (task: Task) => run(() => api.deleteTask(task.id));

  const visibleTasks = data ? filterTasks(data.tasks, filter) : [];

  return (
    <main>
      <header className="app-header">
        <h1>Tasks</h1>
        <button
          type="button"
          className="settings-toggle"
          aria-expanded={settingsOpen}
          aria-controls="settings-panel"
          onClick={() => setSettingsOpen((open) => !open)}
        >
          Settings
        </button>
      </header>
      {settingsOpen && (
        <div id="settings-panel">
          <Settings theme={theme} onThemeChange={changeTheme} />
        </div>
      )}
      {data && <ProgressBar done={data.summary.done} total={data.summary.total} />}
      {error && <p role="alert">{error}</p>}
      <TaskForm onSubmit={create} />
      {!data ? (
        <p>Loading…</p>
      ) : (
        <>
          <p aria-label="summary">
            {data.summary.open} open / {data.summary.done} done
          </p>
          <div role="group" aria-label="filter">
            {FILTERS.map(({ value, label, count }) => (
              <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {label} ({count(data.summary)})
              </button>
            ))}
          </div>
          <TaskList
            tasks={visibleTasks}
            onToggle={toggle}
            onRename={rename}
            onDelete={remove}
            emptyMessage={
              data.tasks.length > 0 ? `No tasks match the "${filter}" filter` : undefined
            }
          />
          <TaskCounter open={data.summary.open} />
        </>
      )}
    </main>
  );
}
