import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import type { Task } from '../types';
import { PriorityBadge } from './PriorityBadge';

interface Props {
  tasks: Task[];
  onToggle: (task: Task) => void;
  onRename: (task: Task, title: string) => void;
  onDelete: (task: Task) => void;
  emptyMessage?: string;
  /** Extra rows rendered above and below the viewport when virtualized. */
  overscan?: number;
  /** Lists with at least this many tasks are virtualized; shorter lists render normally. */
  virtualizeThreshold?: number;
  /** Id of a just-created task: it is scrolled into view and briefly highlighted. */
  newTaskId?: number;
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

interface RowProps {
  task: Task;
  rowIndex: number;
  highlighted: boolean;
  offset?: number;
  measure?: (el: HTMLElement | null) => void;
  onToggle: (task: Task) => void;
  onRename: (task: Task, title: string) => void;
  onDelete: (task: Task) => void;
}

const TaskRow = memo(
  function TaskRow({
    task,
    rowIndex,
    highlighted,
    offset,
    measure,
    onToggle,
    onRename,
    onDelete,
  }: RowProps) {
    const className = [task.done && 'done', highlighted && 'highlight'].filter(Boolean).join(' ');
    return (
      <li
        ref={measure}
        data-index={rowIndex}
        data-priority={task.priority}
        aria-rowindex={rowIndex + 1}
        className={className || undefined}
        style={offset === undefined ? undefined : { transform: `translateY(${offset}px)` }}
      >
        <div className="task-main">
          <input
            type="checkbox"
            aria-label={task.title}
            checked={task.done}
            onChange={() => onToggle(task)}
          />
          <TaskTitle task={task} onRename={onRename} />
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
    );
  },
  (prev, next) =>
    prev.task.id === next.task.id &&
    prev.task.title === next.task.title &&
    prev.task.priority === next.task.priority &&
    prev.task.done === next.task.done &&
    prev.rowIndex === next.rowIndex &&
    prev.highlighted === next.highlighted &&
    prev.offset === next.offset &&
    prev.measure === next.measure &&
    prev.onToggle === next.onToggle &&
    prev.onRename === next.onRename &&
    prev.onDelete === next.onDelete,
);

export const VIRTUALIZE_THRESHOLD = 100;
export const DEFAULT_OVERSCAN = 5;
const ESTIMATED_ROW_HEIGHT = 57;
const HIGHLIGHT_MS = 2000;

export function TaskList({
  tasks,
  onToggle,
  onRename,
  onDelete,
  emptyMessage = 'No tasks',
  overscan = DEFAULT_OVERSCAN,
  virtualizeThreshold = VIRTUALIZE_THRESHOLD,
  newTaskId,
}: Props) {
  const virtual = tasks.length >= virtualizeThreshold;
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [focusedId, setFocusedId] = useState<number>();
  const [highlightedId, setHighlightedId] = useState<number>();
  const pendingFocus = useRef<{ id: number; target: 'checkbox' | 'delete' }>();
  const handledNewId = useRef<number>();
  const highlightTimer = useRef<ReturnType<typeof setTimeout>>();

  const indexById = useMemo(() => new Map(tasks.map((t, i) => [t.id, i])), [tasks]);
  const focusedIndex = focusedId === undefined ? -1 : (indexById.get(focusedId) ?? -1);

  // A focused row stays mounted so focus is not lost when it scrolls out of view.
  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      if (focusedIndex >= 0 && !indexes.includes(focusedIndex)) {
        indexes.push(focusedIndex);
        indexes.sort((a, b) => a - b);
      }
      return indexes;
    },
    [focusedIndex],
  );

  const virtualizer = useVirtualizer({
    count: virtual ? tasks.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    getItemKey: (index) => tasks[index]?.id ?? index,
    overscan,
    rangeExtractor,
  });

  useEffect(
    () => () => {
      clearTimeout(highlightTimer.current);
    },
    [],
  );

  // Scroll to and briefly highlight a newly created task, once it is in the list.
  useEffect(() => {
    if (newTaskId === undefined || handledNewId.current === newTaskId) return;
    const index = indexById.get(newTaskId);
    if (index === undefined) return;
    handledNewId.current = newTaskId;
    if (virtual) virtualizer.scrollToIndex(index, { align: 'center' });
    setHighlightedId(newTaskId);
    clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightedId(undefined), HIGHLIGHT_MS);
    if (!virtual) {
      listRef.current
        ?.querySelector(`[data-index="${index}"]`)
        ?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [newTaskId, indexById, virtual, virtualizer]);

  // Move focus to the row requested by keyboard navigation as soon as it is rendered.
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    const index = indexById.get(pending.id);
    const row =
      index === undefined ? null : listRef.current?.querySelector(`[data-index="${index}"]`);
    const control = row?.querySelector<HTMLElement>(
      pending.target === 'delete' ? '.delete' : 'input[type="checkbox"]',
    );
    if (!control) return;
    pendingFocus.current = undefined;
    control.focus();
  });

  if (tasks.length === 0) {
    return (
      <p className="empty" tabIndex={0}>
        {emptyMessage}
      </p>
    );
  }

  const rowOf = (el: EventTarget | null) =>
    el instanceof HTMLElement ? el.closest<HTMLElement>('li[data-index]') : null;

  const onFocus = (e: FocusEvent<HTMLUListElement>) => {
    const row = rowOf(e.target);
    if (row) setFocusedId(tasks[Number(row.dataset.index)]?.id);
  };

  const onBlur = (e: FocusEvent<HTMLUListElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setFocusedId(undefined);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const target = e.target as HTMLElement;
    const row = rowOf(target);
    if (!row || target instanceof HTMLTextAreaElement || target.classList.contains('title-input')) {
      return;
    }
    e.preventDefault();
    const next = Number(row.dataset.index) + (e.key === 'ArrowDown' ? 1 : -1);
    if (next < 0 || next >= tasks.length) return;
    if (virtual) virtualizer.scrollToIndex(next);
    pendingFocus.current = {
      id: tasks[next].id,
      target: target.classList.contains('delete') ? 'delete' : 'checkbox',
    };
    setFocusedId(tasks[next].id);
  };

  const rowProps = { onToggle, onRename, onDelete };

  if (!virtual) {
    return (
      <ul
        ref={listRef}
        className="task-list"
        role="list"
        aria-rowcount={tasks.length}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      >
        {tasks.map((task, index) => (
          <TaskRow
            key={task.id}
            task={task}
            rowIndex={index}
            highlighted={task.id === highlightedId}
            {...rowProps}
          />
        ))}
      </ul>
    );
  }

  return (
    <div ref={scrollRef} className="task-scroll">
      <ul
        ref={listRef}
        className="task-list virtual"
        role="list"
        aria-rowcount={tasks.length}
        style={{ height: virtualizer.getTotalSize() }}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      >
        {virtualizer.getVirtualItems().map((item) => (
          <TaskRow
            key={item.key}
            task={tasks[item.index]}
            rowIndex={item.index}
            highlighted={tasks[item.index].id === highlightedId}
            offset={item.start}
            measure={virtualizer.measureElement}
            {...rowProps}
          />
        ))}
      </ul>
    </div>
  );
}
