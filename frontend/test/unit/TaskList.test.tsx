import { act, render, screen } from '@testing-library/react';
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
    const rowHeight = 60;
    const viewportHeight = 480;
    const handlers = { onToggle: vi.fn(), onRename: vi.fn(), onDelete: vi.fn() };
    const rows = () => screen.queryAllByRole('row');

    // jsdom does no layout, so give the scroll container and rows a size.
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.classList.contains('task-list-scroll') ? viewportHeight : rowHeight;
      });
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(600);
      vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.classList.contains('task-list-scroll') ? viewportHeight : rowHeight;
      });
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const height = this.classList.contains('task-list-scroll') ? viewportHeight : rowHeight;
        return {
          width: 600,
          height,
          top: 0,
          left: 0,
          right: 600,
          bottom: height,
          x: 0,
          y: 0,
        } as DOMRect;
      });
      vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(1_000_000);
      Element.prototype.scrollTo = vi.fn();
    });
    afterEach(() => vi.restoreAllMocks());

    it('renders normally, without virtualization, up to 100 tasks', () => {
      render(<TaskList tasks={makeTasks(100)} {...handlers} />);
      expect(screen.getAllByRole('checkbox')).toHaveLength(100);
      expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    });

    it('renders only the visible rows plus overscan for a large list', () => {
      render(<TaskList tasks={makeTasks(10_000)} {...handlers} />);
      expect(rows().length).toBeGreaterThan(0);
      expect(rows().length).toBeLessThanOrEqual(50);
      expect(screen.getByRole('checkbox', { name: 'Task 1' })).toBeInTheDocument();
      expect(screen.queryByRole('checkbox', { name: 'Task 5000' })).not.toBeInTheDocument();
    });

    it('renders more rows with a larger overscan', () => {
      const { unmount } = render(<TaskList tasks={makeTasks(1000)} overscan={0} {...handlers} />);
      const withoutOverscan = rows().length;
      unmount();
      render(<TaskList tasks={makeTasks(1000)} overscan={20} {...handlers} />);
      expect(rows().length).toBe(withoutOverscan + 20);
    });

    it('exposes the total row count and each row position', () => {
      render(<TaskList tasks={makeTasks(10_000)} {...handlers} />);
      expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '10000');
      expect(rows()[0]).toHaveAttribute('aria-rowindex', '1');
      expect(rows()[1]).toHaveAttribute('aria-rowindex', '2');
    });

    it('sizes the scrollable area for the whole list', () => {
      render(<TaskList tasks={makeTasks(10_000)} {...handlers} />);
      const height = parseInt(screen.getByRole('grid').style.height, 10);
      // Rendered rows are measured (60px); the rest use the estimate.
      expect(height).toBeGreaterThanOrEqual(10_000 * rowHeight);
      expect(height).toBeLessThan(10_000 * (rowHeight + 5));
    });

    it('forwards toggle and delete from virtualized rows', async () => {
      const tasks = makeTasks(500);
      render(<TaskList tasks={tasks} {...handlers} />);
      await userEvent.click(screen.getByRole('checkbox', { name: 'Task 2' }));
      expect(handlers.onToggle).toHaveBeenCalledWith(tasks[1]);
      await userEvent.click(screen.getByRole('button', { name: 'Delete Task 2' }));
      expect(handlers.onDelete).toHaveBeenCalledWith(tasks[1]);
    });

    it('moves focus between rows with the arrow keys', async () => {
      render(<TaskList tasks={makeTasks(500)} {...handlers} />);
      act(() => rows()[0].focus());
      await userEvent.keyboard('{ArrowDown}{ArrowDown}');
      expect(rows()[2]).toHaveFocus();
      await userEvent.keyboard('{ArrowUp}');
      expect(rows()[1]).toHaveFocus();
    });

    it('keeps a single tab stop in the list', () => {
      render(<TaskList tasks={makeTasks(500)} {...handlers} />);
      expect(rows().filter((r) => r.tabIndex === 0)).toHaveLength(1);
      expect(screen.getByRole('checkbox', { name: 'Task 1' }).tabIndex).toBe(0);
      expect(screen.getByRole('checkbox', { name: 'Task 2' }).tabIndex).toBe(-1);
    });

    it('jumps to the last row with End, rendering a row that was not in the DOM', async () => {
      render(<TaskList tasks={makeTasks(500)} {...handlers} />);
      expect(screen.queryByRole('checkbox', { name: 'Task 500' })).not.toBeInTheDocument();
      act(() => rows()[0].focus());
      await userEvent.keyboard('{End}');
      expect(await screen.findByRole('checkbox', { name: 'Task 500' })).toBeInTheDocument();
      expect(rows().length).toBeLessThanOrEqual(50);
    });

    it('keeps a row mounted while it has focus after the list changes', async () => {
      const tasks = makeTasks(500);
      const { rerender } = render(<TaskList tasks={tasks} {...handlers} />);
      act(() => rows()[1].focus());
      rerender(<TaskList tasks={tasks.filter((t) => t.id !== 1)} {...handlers} />);
      expect(screen.getByRole('checkbox', { name: 'Task 2' })).toBeInTheDocument();
      expect(rows()[0]).toHaveAttribute('aria-rowindex', '1');
    });

    it('keeps an open title editor mounted', async () => {
      render(<TaskList tasks={makeTasks(500)} {...handlers} />);
      await userEvent.dblClick(screen.getByText('Task 1'));
      expect(screen.getByRole('textbox', { name: 'Edit title of Task 1' })).toHaveFocus();
    });

    it('scrolls to the highlighted task', () => {
      render(<TaskList tasks={makeTasks(500)} highlightId={400} {...handlers} />);
      // Row 400 is far below the viewport, so the list scrolls down to roughly its offset.
      const [options] = vi.mocked(Element.prototype.scrollTo).mock.calls.at(-1)!;
      expect((options as ScrollToOptions).top).toBeGreaterThan(300 * rowHeight);
    });

    it('highlights a new task in a small list too', () => {
      render(<TaskList tasks={makeTasks(3)} highlightId={2} {...handlers} />);
      expect(screen.getByRole('checkbox', { name: 'Task 2' }).closest('li')).toHaveClass(
        'highlight',
      );
    });

    it('shows the empty state when the list becomes empty', () => {
      const { rerender } = render(<TaskList tasks={makeTasks(500)} {...handlers} />);
      rerender(<TaskList tasks={[]} emptyMessage="Nothing here" {...handlers} />);
      expect(screen.getByText('Nothing here')).toBeInTheDocument();
      expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    });

    it('switches to plain rendering when filtered down below the threshold', () => {
      const tasks = makeTasks(500);
      const { rerender } = render(<TaskList tasks={tasks} {...handlers} />);
      expect(screen.getByRole('grid')).toBeInTheDocument();
      rerender(<TaskList tasks={tasks.slice(0, 5)} {...handlers} />);
      expect(screen.queryByRole('grid')).not.toBeInTheDocument();
      expect(screen.getAllByRole('checkbox')).toHaveLength(5);
    });
  });
});
