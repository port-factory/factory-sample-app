interface Props {
  open: number;
}

export function TaskCounter({ open }: Props) {
  return (
    <footer className="task-counter" aria-label="tasks left">
      {open} {open === 1 ? 'task' : 'tasks'} left
    </footer>
  );
}
