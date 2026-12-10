import { useState, type FormEvent } from 'react';
import { toISODate } from '../lib/dueDate';
import type { Priority } from '../types';
import { DueDatePicker } from './DueDatePicker';

interface Props {
  onSubmit: (title: string, priority: Priority, dueDate: string | null) => Promise<void> | void;
  today?: string;
}

export function TaskForm({ onSubmit, today = toISODate(new Date()) }: Props) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onSubmit(title.trim(), priority, dueDate);
    setTitle('');
    setDueDate(null);
  }

  return (
    <form onSubmit={handleSubmit} aria-label="new task">
      <input
        aria-label="Title"
        placeholder="What needs doing?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <select
        aria-label="Priority"
        value={priority}
        onChange={(e) => setPriority(e.target.value as Priority)}
      >
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
      </select>
      <button type="submit" disabled={!title.trim()}>
        Add
      </button>
      <DueDatePicker
        value={dueDate}
        today={today}
        label="Due date (optional)"
        onChange={setDueDate}
      />
    </form>
  );
}
