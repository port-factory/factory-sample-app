import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskList } from '../../src/components/TaskList';
import { makeTask } from '../fixtures';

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

  describe('due date', () => {
    const today = '2026-12-10';
    const renderList = (task = makeTask({ title: 'Pay rent' }), onSetDueDate = vi.fn()) => {
      render(
        <TaskList
          tasks={[task]}
          today={today}
          onToggle={vi.fn()}
          onRename={vi.fn()}
          onDelete={vi.fn()}
          onSetDueDate={onSetDueDate}
        />,
      );
      return { task, onSetDueDate };
    };

    it('offers to add a date to a task without one', async () => {
      const { task, onSetDueDate } = renderList();
      await userEvent.click(screen.getByRole('button', { name: 'Add due date to Pay rent' }));
      await userEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
      expect(onSetDueDate).toHaveBeenCalledWith(task, '2026-12-11');
      expect(screen.queryByRole('group')).not.toBeInTheDocument();
    });

    it('shows friendly labels', () => {
      renderList(makeTask({ title: 'Pay rent', dueDate: '2026-12-10' }));
      expect(screen.getByRole('button', { name: /Today/ })).toHaveAttribute('data-status', 'today');
    });

    it('marks overdue open tasks with an icon and the word Overdue', () => {
      renderList(makeTask({ title: 'Pay rent', dueDate: '2026-12-08' }));
      const label = screen.getByRole('button', { name: /Overdue · Dec 8/ });
      expect(label).toHaveAttribute('data-status', 'overdue');
      expect(label).toHaveTextContent('⚠');
      expect(label).toHaveTextContent('Overdue · Dec 8');
    });

    it('never shows a done task as overdue', () => {
      renderList(makeTask({ title: 'Pay rent', dueDate: '2026-12-08', done: true }));
      expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
      expect(screen.getByRole('listitem')).not.toHaveAttribute('data-due', 'overdue');
    });

    it('changes the date from the label and can remove it', async () => {
      const task = makeTask({ title: 'Pay rent', dueDate: '2026-12-08' });
      const { onSetDueDate } = renderList(task);
      await userEvent.click(screen.getByRole('button', { name: /Overdue · Dec 8/ }));
      fireEvent.change(screen.getByLabelText('Due date'), { target: { value: '2026-12-20' } });
      expect(onSetDueDate).toHaveBeenLastCalledWith(task, '2026-12-20');

      await userEvent.click(screen.getByRole('button', { name: /Overdue · Dec 8/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Remove date' }));
      expect(onSetDueDate).toHaveBeenLastCalledWith(task, null);
    });

    it('closes the picker on Escape and returns focus to the label', async () => {
      renderList(makeTask({ title: 'Pay rent', dueDate: '2026-12-08' }));
      const label = screen.getByRole('button', { name: /Overdue · Dec 8/ });
      await userEvent.click(label);
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('group')).not.toBeInTheDocument();
      expect(label).toHaveFocus();
    });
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
});
