import { useEffect, useRef, useState } from 'react';
import { dueLabel, dueStatus } from '../lib/dueDate';
import type { Task } from '../types';
import { DueDatePicker } from './DueDatePicker';

interface Props {
  task: Task;
  today: string;
  onChange: (task: Task, dueDate: string | null) => void;
}

/** The due date of a task as a small label; clicking it opens the picker. */
export function DueDateLabel({ task, today, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const status = dueStatus(task, today);
  const text = dueLabel(task, today);

  useEffect(() => {
    if (wasOpen.current && !open) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const choose = (dueDate: string | null) => {
    setOpen(false);
    if (dueDate !== task.dueDate) onChange(task, dueDate);
  };

  return (
    <div className="due" onKeyDown={(e) => e.key === 'Escape' && open && setOpen(false)}>
      <button
        ref={trigger}
        type="button"
        className="due-label"
        data-status={status ?? 'none'}
        aria-expanded={open}
        aria-label={
          text ? `Due date of ${task.title}: ${text}. Change` : `Add due date to ${task.title}`
        }
        onClick={() => setOpen((o) => !o)}
      >
        {status === 'overdue' && (
          <span className="due-icon" aria-hidden="true">
            ⚠
          </span>
        )}
        <span>{text ?? '+ Due date'}</span>
      </button>
      {open && (
        <DueDatePicker
          value={task.dueDate}
          today={today}
          label="Due date"
          groupLabel={`Due date of ${task.title}`}
          onChange={choose}
        />
      )}
    </div>
  );
}
