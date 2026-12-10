import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskForm } from '../../src/components/TaskForm';

describe('TaskForm', () => {
  it('disables submit until a title is entered', async () => {
    render(<TaskForm onSubmit={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Add' });
    expect(button).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Title'), '   ');
    expect(button).toBeDisabled();
  });

  it('submits trimmed title and chosen priority, then clears', async () => {
    const onSubmit = vi.fn();
    render(<TaskForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Title'), '  Deploy  ');
    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'high');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onSubmit).toHaveBeenCalledWith('Deploy', 'high', null);
    expect(screen.getByLabelText('Title')).toHaveValue('');
  });

  describe('due date', () => {
    it('is optional and labelled as such', () => {
      render(<TaskForm onSubmit={vi.fn()} today="2026-12-10" />);
      expect(screen.getByLabelText('Due date (optional)')).toHaveValue('');
    });

    it.each([
      ['Today', '2026-12-10'],
      ['Tomorrow', '2026-12-11'],
      ['Next week', '2026-12-17'],
    ])('quick option %s sets %s', async (name, date) => {
      const onSubmit = vi.fn();
      render(<TaskForm onSubmit={onSubmit} today="2026-12-10" />);
      await userEvent.type(screen.getByLabelText('Title'), 'Pay rent');
      await userEvent.click(screen.getByRole('button', { name }));
      expect(screen.getByLabelText('Due date (optional)')).toHaveValue(date);
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));
      expect(onSubmit).toHaveBeenCalledWith('Pay rent', 'medium', date);
    });

    it('accepts a past date, can remove it, and resets after submit', async () => {
      const onSubmit = vi.fn();
      render(<TaskForm onSubmit={onSubmit} today="2026-12-10" />);
      await userEvent.type(screen.getByLabelText('Title'), 'Late');
      fireEvent.change(screen.getByLabelText('Due date (optional)'), {
        target: { value: '2026-12-01' },
      });
      await userEvent.click(screen.getByRole('button', { name: 'Remove date' }));
      expect(screen.getByLabelText('Due date (optional)')).toHaveValue('');
      fireEvent.change(screen.getByLabelText('Due date (optional)'), {
        target: { value: '2026-12-01' },
      });
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));
      expect(onSubmit).toHaveBeenCalledWith('Late', 'medium', '2026-12-01');
      expect(screen.getByLabelText('Due date (optional)')).toHaveValue('');
    });
  });
});
