import { useEffect, useRef, useState } from 'react';
import { dueStatus, toISODate } from '../lib/dueDate';
import type { Task } from '../types';
import { DueDateLabel } from './DueDateLabel';
import { PriorityBadge } from './PriorityBadge';

interface Props {
  tasks: Task[];
  onToggle: (task: Task) => void;
  onRename: (task: Task, title: string) => void;
  onDelete: (task: Task) => void;
  onSetDueDate?: (task: Task, dueDate: string | null) => void;
  /** Today's local date as YYYY-MM-DD; decides which due dates are overdue. */
  today?: string;
  emptyMessage?: string;
}

interface TitleProps {
  task: Task;
  onRename: (task: Task, title: string) => void;
}

function TaskTitle({ task, onRename }: TitleProps) {
  const [draft, setDraft] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== undefined;

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  if (!editing) {
    return (
      <span className="title" onDoubleClick={() => setDraft(task.title)}>
        {task.title}
      </span>
    );
  }

  const save = () => {
    const title = draft.trim();
    if (title.length === 0) return;
    setDraft(undefined);
    if (title !== task.title) onRename(task, title);
  };

  return (
    <input
      ref={input}
      className="title-input"
      aria-label={`Edit title of ${task.title}`}
      value={draft}
      autoFocus
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => setDraft(undefined)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
        else if (e.key === 'Escape') setDraft(undefined);
      }}
    />
  );
}

export function TaskList({
  tasks,
  onToggle,
  onRename,
  onDelete,
  onSetDueDate = () => {},
  today = toISODate(new Date()),
  emptyMessage = 'No tasks',
}: Props) {
  if (tasks.length === 0) {
    return (
      <p className="empty" tabIndex={0}>
        {emptyMessage}
      </p>
    );
  }

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <li
          key={task.id}
          data-priority={task.priority}
          data-due={dueStatus(task, today) ?? undefined}
          className={task.done ? 'done' : undefined}
        >
          <div className="task-main">
            <input
              type="checkbox"
              aria-label={task.title}
              checked={task.done}
              onChange={() => onToggle(task)}
            />
            <div className="task-body">
              <TaskTitle task={task} onRename={onRename} />
              <DueDateLabel task={task} today={today} onChange={onSetDueDate} />
            </div>
          </div>
          <PriorityBadge priority={task.priority} />
          <button
            className="delete"
            aria-label={`Delete ${task.title}`}
            onClick={() => onDelete(task)}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}
