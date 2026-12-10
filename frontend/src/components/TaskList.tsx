import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import type { Task } from '../types';
import { PriorityBadge } from './PriorityBadge';

/** Lists with this many tasks or fewer are rendered normally, without virtualization. */
export const VIRTUALIZE_ABOVE = 100;
/** Default number of extra rows rendered above and below the viewport. */
export const DEFAULT_OVERSCAN = 5;
/** Estimated row height in px; real heights are measured, so wrapping titles are fine. */
const ESTIMATED_ROW_HEIGHT = 61;

interface Props {
  tasks: Task[];
  onToggle: (task: Task) => void;
  onRename: (task: Task, title: string) => void;
  onDelete: (task: Task) => void;
  emptyMessage?: string;
  /** Extra rows rendered above and below the viewport when the list is virtualized. */
  overscan?: number;
  /** Task to scroll to and highlight, for example one that was just added. */
  highlightId?: number;
  /** Lists with more tasks than this are virtualized. */
  virtualizeAbove?: number;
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
  onToggle: (task: Task) => void;
  onRename: (task: Task, title: string) => void;
  onDelete: (task: Task) => void;
  highlight: boolean;
  /** Set only for virtualized rows. */
  virtual?: {
    index: number;
    start: number;
    /** Roving tab stop: only the active row's controls are reachable with Tab. */
    active: boolean;
    measure: (el: HTMLElement | null) => void;
  };
}

function sameRow(a: RowProps, b: RowProps) {
  return (
    a.task.id === b.task.id &&
    a.task.title === b.task.title &&
    a.task.priority === b.task.priority &&
    a.task.done === b.task.done &&
    a.onToggle === b.onToggle &&
    a.onRename === b.onRename &&
    a.onDelete === b.onDelete &&
    a.highlight === b.highlight &&
    a.virtual?.index === b.virtual?.index &&
    a.virtual?.start === b.virtual?.start &&
    a.virtual?.active === b.virtual?.active &&
    a.virtual?.measure === b.virtual?.measure
  );
}

const TaskRow = memo(function TaskRow({
  task,
  onToggle,
  onRename,
  onDelete,
  highlight,
  virtual,
}: RowProps) {
  const className = [task.done && 'done', highlight && 'highlight'].filter(Boolean).join(' ');
  const controlTabIndex = virtual && !virtual.active ? -1 : undefined;

  const actions = (
    <>
      <PriorityBadge priority={task.priority} />
      <button
        className="delete"
        aria-label={`Delete ${task.title}`}
        tabIndex={controlTabIndex}
        onClick={() => onDelete(task)}
      >
        ×
      </button>
    </>
  );

  return (
    <li
      ref={virtual?.measure}
      data-priority={task.priority}
      data-task-id={task.id}
      data-index={virtual?.index}
      className={className || undefined}
      {...(virtual && {
        role: 'row',
        'aria-rowindex': virtual.index + 1,
        tabIndex: virtual.active ? 0 : -1,
        style: { transform: `translateY(${virtual.start}px)` },
      })}
    >
      <div className="task-main" role={virtual && 'gridcell'}>
        <input
          type="checkbox"
          aria-label={task.title}
          checked={task.done}
          tabIndex={controlTabIndex}
          onChange={() => onToggle(task)}
        />
        <TaskTitle task={task} onRename={onRename} />
      </div>
      {virtual ? (
        <div className="task-actions" role="gridcell">
          {actions}
        </div>
      ) : (
        actions
      )}
    </li>
  );
}, sameRow);

type ListProps = Omit<Props, 'emptyMessage' | 'virtualizeAbove'>;

function PlainList({ tasks, onToggle, onRename, onDelete, highlightId }: ListProps) {
  const list = useRef<HTMLUListElement>(null);
  const scrolledTo = useRef<number>();

  useEffect(() => {
    if (highlightId === undefined || scrolledTo.current === highlightId) return;
    const row = list.current?.querySelector(`[data-task-id="${highlightId}"]`);
    if (!row) return;
    scrolledTo.current = highlightId;
    row.scrollIntoView?.({ block: 'nearest' });
  }, [highlightId, tasks]);

  return (
    <ul className="task-list" ref={list}>
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onToggle={onToggle}
          onRename={onRename}
          onDelete={onDelete}
          highlight={task.id === highlightId}
        />
      ))}
    </ul>
  );
}

function VirtualList({
  tasks,
  onToggle,
  onRename,
  onDelete,
  highlightId,
  overscan = DEFAULT_OVERSCAN,
}: ListProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<number>();
  const [focusWithin, setFocusWithin] = useState(false);
  const pendingFocus = useRef<number>();
  const scrolledTo = useRef<number>();

  const indexById = useMemo(() => new Map(tasks.map((t, i) => [t.id, i])), [tasks]);
  const activeIndex = activeId === undefined ? 0 : (indexById.get(activeId) ?? 0);
  // A row that holds focus (or an open title editor) must stay mounted even when scrolled away.
  const pinnedIndex = focusWithin && indexById.has(activeId ?? NaN) ? activeIndex : -1;

  // Removing the focused row (for example deleting it) fires no blur event, so check explicitly.
  useEffect(() => {
    if (focusWithin && !scroller.current?.contains(document.activeElement)) setFocusWithin(false);
  }, [focusWithin, tasks]);

  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      if (pinnedIndex < 0 || pinnedIndex >= range.count || indexes.includes(pinnedIndex)) {
        return indexes;
      }
      return [...indexes, pinnedIndex].sort((a, b) => a - b);
    },
    [pinnedIndex],
  );

  const virtualizer = useVirtualizer({
    count: tasks.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    getItemKey: (index) => tasks[index]?.id ?? index,
    overscan,
    rangeExtractor,
  });
  const items = virtualizer.getVirtualItems();

  // Scroll to a newly added task once it is in the list.
  useEffect(() => {
    if (highlightId === undefined || scrolledTo.current === highlightId) return;
    const index = indexById.get(highlightId);
    if (index === undefined) return;
    scrolledTo.current = highlightId;
    virtualizer.scrollToIndex(index, { align: 'center' });
  }, [highlightId, indexById, virtualizer]);

  // Move focus to a row that keyboard navigation scrolled into the DOM.
  useLayoutEffect(() => {
    if (pendingFocus.current === undefined) return;
    const row = scroller.current?.querySelector<HTMLElement>(
      `[data-index="${pendingFocus.current}"]`,
    );
    if (!row) return;
    pendingFocus.current = undefined;
    row.focus({ preventScroll: true });
  });

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const target = e.target as HTMLElement;
    if (target instanceof HTMLInputElement && target.type === 'text') return;
    const last = tasks.length - 1;
    const current = Number(
      target.closest('[data-index]')?.getAttribute('data-index') ?? activeIndex,
    );
    const next = {
      ArrowDown: Math.min(current + 1, last),
      ArrowUp: Math.max(current - 1, 0),
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActiveId(tasks[next].id);
    pendingFocus.current = next;
    virtualizer.scrollToIndex(next, { align: 'auto' });
  };

  return (
    <div
      ref={scroller}
      className="task-list-scroll"
      onFocus={(e) => {
        const id = Number(e.target.closest('[data-task-id]')?.getAttribute('data-task-id'));
        if (!Number.isNaN(id)) setActiveId(id);
        setFocusWithin(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocusWithin(false);
      }}
    >
      <ul
        className="task-list virtual"
        role="grid"
        aria-label="Tasks"
        aria-rowcount={tasks.length}
        style={{ height: virtualizer.getTotalSize() }}
        onKeyDown={onKeyDown}
      >
        {items.map((item) => {
          const task = tasks[item.index];
          return (
            <TaskRow
              key={task.id}
              task={task}
              onToggle={onToggle}
              onRename={onRename}
              onDelete={onDelete}
              highlight={task.id === highlightId}
              virtual={{
                index: item.index,
                start: item.start,
                active: item.index === activeIndex,
                measure: virtualizer.measureElement,
              }}
            />
          );
        })}
      </ul>
    </div>
  );
}

export function TaskList({
  tasks,
  emptyMessage = 'No tasks',
  virtualizeAbove = VIRTUALIZE_ABOVE,
  ...rest
}: Props) {
  if (tasks.length === 0) {
    return (
      <p className="empty" tabIndex={0}>
        {emptyMessage}
      </p>
    );
  }

  return tasks.length > virtualizeAbove ? (
    <VirtualList tasks={tasks} {...rest} />
  ) : (
    <PlainList tasks={tasks} {...rest} />
  );
}
