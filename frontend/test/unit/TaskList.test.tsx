import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskList } from '../../src/components/TaskList';
import { makeTask, makeTasks } from '../fixtures';

describe('TaskList', () => {
  it('shows an empty state', () => {
    render(<TaskList tasks={[]} onToggle={vi.fn()} onRename={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('No tasks')).toBeInTheDocument();
  });

  it('shows a custom empty message', () => {
    render(
      <TaskList
        tasks={[]}
        emptyMessage="Nothing here"
        onToggle={vi.fn()}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.queryByText('No tasks')).not.toBeInTheDocument();
  });

  it('keeps the empty state keyboard-focusable so Tab from the filters does not leave the page', async () => {
    render(<TaskList tasks={[]} onToggle={vi.fn()} onRename={vi.fn()} onDelete={vi.fn()} />);
    await userEvent.tab();
    expect(screen.getByText('No tasks')).toHaveFocus();
  });

  it('renders tasks and forwards toggle/delete', async () => {
    const task = makeTask({ title: 'Review PR', done: true });
    const onToggle = vi.fn();
    const onDelete = vi.fn();
    render(<TaskList tasks={[task]} onToggle={onToggle} onRename={vi.fn()} onDelete={onDelete} />);

    const checkbox = screen.getByRole('checkbox', { name: 'Review PR' });
    expect(checkbox).toBeChecked();

    await userEvent.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(task);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Review PR' }));
    expect(onDelete).toHaveBeenCalledWith(task);
  });

  describe('inline edit', () => {
    const setup = () => {
      const task = makeTask({ title: 'Review PR' });
      const onToggle = vi.fn();
      const onRename = vi.fn();
      render(
        <TaskList tasks={[task]} onToggle={onToggle} onRename={onRename} onDelete={vi.fn()} />,
      );
      return { task, onToggle, onRename };
    };
    const startEdit = async () => {
      await userEvent.dblClick(screen.getByText('Review PR'));
      return screen.getByRole('textbox', { name: 'Edit title of Review PR' });
    };

    it('shows a focused input with the current title on double-click', async () => {
      const { onToggle } = setup();
      const input = await startEdit();
      expect(input).toHaveValue('Review PR');
      expect(input).toHaveFocus();
      expect(onToggle).not.toHaveBeenCalled();
    });

    it('saves the trimmed title on Enter', async () => {
      const { task, onRename } = setup();
      const input = await startEdit();
      await userEvent.clear(input);
      await userEvent.type(input, '  Ship it  {Enter}');
      expect(onRename).toHaveBeenCalledWith(task, 'Ship it');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('discards the edit on Escape', async () => {
      const { onRename } = setup();
      const input = await startEdit();
      await userEvent.type(input, ' changed{Escape}');
      expect(onRename).not.toHaveBeenCalled();
      expect(screen.getByText('Review PR')).toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('discards the edit on blur', async () => {
      const { onRename } = setup();
      const input = await startEdit();
      await userEvent.type(input, ' changed');
      await userEvent.tab();
      expect(onRename).not.toHaveBeenCalled();
      expect(screen.getByText('Review PR')).toBeInTheDocument();
    });

    it('keeps the input open and sends nothing for a blank title', async () => {
      const { onRename } = setup();
      const input = await startEdit();
      await userEvent.clear(input);
      await userEvent.type(input, '   {Enter}');
      expect(onRename).not.toHaveBeenCalled();
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('sends nothing when the title is unchanged', async () => {
      const { onRename } = setup();
      await startEdit();
      await userEvent.keyboard('{Enter}');
      expect(onRename).not.toHaveBeenCalled();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });
  });

  describe('virtualization', () => {
    const ROW = 57; // equals the list estimate, so measured and estimated offsets agree
    const VIEWPORT = 400;
    const handlers = { onToggle: vi.fn(), onRename: vi.fn(), onDelete: vi.fn() };
    const rows = () => screen.queryAllByRole('listitem');
    const scroller = () => screen.getByRole('list').parentElement as HTMLElement;

    // jsdom does no layout: give the scroll container a viewport (clientHeight) and every row a height.
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEWPORT);
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(ROW * 10000);
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(ROW);
    });
    afterEach(() => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    });

    it('renders every row normally below the threshold', () => {
      render(<TaskList tasks={makeTasks(99)} {...handlers} />);
      expect(rows()).toHaveLength(99);
      expect(screen.getByRole('list')).toHaveAttribute('aria-rowcount', '99');
      expect(screen.getByRole('list')).not.toHaveClass('virtual');
    });

    it('renders only the visible rows plus overscan for a large list', () => {
      render(<TaskList tasks={makeTasks(10000)} overscan={5} {...handlers} />);
      const list = screen.getByRole('list');
      expect(list).toHaveAttribute('aria-rowcount', '10000');
      expect(list).toHaveStyle({ height: `${10000 * ROW}px` });
      expect(rows().length).toBeGreaterThan(0);
      expect(rows().length).toBeLessThanOrEqual(50);
      expect(rows()[0]).toHaveAttribute('aria-rowindex', '1');
      expect(screen.getByText('Task 1')).toBeInTheDocument();
      expect(screen.queryByText('Task 5000')).not.toBeInTheDocument();
    });

    it('renders more rows with a larger overscan', () => {
      const { unmount } = render(<TaskList tasks={makeTasks(1000)} overscan={0} {...handlers} />);
      const small = rows().length;
      unmount();
      render(<TaskList tasks={makeTasks(1000)} overscan={20} {...handlers} />);
      expect(rows().length).toBeGreaterThan(small);
    });

    it('virtualizes at a custom threshold', () => {
      render(<TaskList tasks={makeTasks(30)} virtualizeThreshold={20} {...handlers} />);
      expect(rows().length).toBeLessThan(30);
      expect(screen.getByRole('list')).toHaveAttribute('aria-rowcount', '30');
    });

    it('scrolls the list and exposes the row position', () => {
      render(<TaskList tasks={makeTasks(10000)} {...handlers} />);
      scroller().scrollTop = ROW * 5000;
      fireEvent.scroll(scroller());
      expect(screen.getByText('Task 5001')).toBeInTheDocument();
      expect(screen.queryByText('Task 1')).not.toBeInTheDocument();
      expect(rows().length).toBeLessThanOrEqual(50);
      expect(screen.getByText('Task 5001').closest('li')).toHaveAttribute('aria-rowindex', '5001');
    });

    it('shows the empty state for an empty large-list filter result', () => {
      const { rerender } = render(<TaskList tasks={makeTasks(1000)} {...handlers} />);
      rerender(<TaskList tasks={[]} emptyMessage="No tasks match" {...handlers} />);
      expect(screen.getByText('No tasks match')).toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    it('forwards toggle and delete from virtualized rows', async () => {
      const onToggle = vi.fn();
      const onDelete = vi.fn();
      const tasks = makeTasks(500);
      render(<TaskList tasks={tasks} {...handlers} onToggle={onToggle} onDelete={onDelete} />);
      await userEvent.click(screen.getByRole('checkbox', { name: 'Task 2' }));
      expect(onToggle).toHaveBeenCalledWith(tasks[1]);
      await userEvent.click(screen.getByRole('button', { name: 'Delete Task 3' }));
      expect(onDelete).toHaveBeenCalledWith(tasks[2]);
    });

    it('moves focus between rows with the arrow keys', async () => {
      render(<TaskList tasks={makeTasks(500)} {...handlers} />);
      screen.getByRole('checkbox', { name: 'Task 1' }).focus();
      await userEvent.keyboard('{ArrowDown}');
      expect(screen.getByRole('checkbox', { name: 'Task 2' })).toHaveFocus();
      await userEvent.keyboard('{ArrowUp}{ArrowUp}');
      expect(screen.getByRole('checkbox', { name: 'Task 1' })).toHaveFocus();
    });

    it('keeps a focused row mounted after it scrolls out of view', () => {
      render(<TaskList tasks={makeTasks(10000)} {...handlers} />);
      const checkbox = screen.getByRole('checkbox', { name: 'Task 1' });
      checkbox.focus();
      scroller().scrollTop = ROW * 5000;
      fireEvent.scroll(scroller());
      expect(screen.getByRole('checkbox', { name: 'Task 1' })).toHaveFocus();
      expect(rows().length).toBeLessThanOrEqual(51);
    });

    it('scrolls to and highlights a newly created task', () => {
      const scrollTo = vi.fn();
      HTMLElement.prototype.scrollTo = scrollTo;
      const tasks = makeTasks(500);
      const { rerender } = render(<TaskList tasks={tasks} {...handlers} />);
      scrollTo.mockClear();
      rerender(<TaskList tasks={tasks} newTaskId={500} {...handlers} />);
      // Row 500 is centred in the viewport.
      const top = scrollTo.mock.calls[0][0].top;
      expect(top).toBeGreaterThan(ROW * 499 - VIEWPORT);
      expect(top).toBeLessThanOrEqual(ROW * 499);
    });

    it('highlights a new task in view in a long list', () => {
      const tasks = makeTasks(500);
      const { rerender } = render(<TaskList tasks={tasks} {...handlers} />);
      rerender(<TaskList tasks={tasks} newTaskId={2} {...handlers} />);
      expect(screen.getByText('Task 2').closest('li')).toHaveClass('highlight');
    });

    it('highlights a new task in a short list too', () => {
      const tasks = makeTasks(3);
      const { rerender } = render(<TaskList tasks={tasks} {...handlers} />);
      rerender(<TaskList tasks={tasks} newTaskId={3} {...handlers} />);
      expect(screen.getByText('Task 3').closest('li')).toHaveClass('highlight');
    });
  });
});
