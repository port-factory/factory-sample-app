import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { App } from '../../src/App';
import { createFakeBackend } from './server';

// Full App + real fetch client, with the network stubbed by MSW.
const backend = createFakeBackend();

beforeAll(() => {
  // jsdom has no origin for relative URLs; give fetch one.
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    realFetch(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init),
  );
  backend.server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => {
  backend.server.resetHandlers();
  backend.reset();
});
afterAll(() => {
  backend.server.close();
  vi.unstubAllGlobals();
});

async function addTask(title: string) {
  await userEvent.type(screen.getByLabelText('Title'), title);
  await userEvent.click(screen.getByRole('button', { name: 'Add' }));
  await screen.findByText(title);
}

describe('App', () => {
  it('loads and shows an empty list', async () => {
    render(<App />);
    expect(await screen.findByText('No tasks')).toBeInTheDocument();
    expect(screen.getByLabelText('summary')).toHaveTextContent('0 open / 0 done');
    const filters = within(screen.getByRole('group', { name: 'filter' }));
    expect(filters.getByRole('button', { name: 'All (0)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Open (0)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Done (0)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Overdue (0)' })).toBeInTheDocument();
  });

  it('creates, completes, filters and deletes tasks', async () => {
    render(<App />);
    await screen.findByText('No tasks');

    await addTask('Write integration tests');
    await addTask('Set up CI');
    expect(screen.getByLabelText('summary')).toHaveTextContent('2 open / 0 done');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Set up CI' }));
    expect(await screen.findByText('1 open / 1 done')).toBeInTheDocument();

    const filters = within(screen.getByRole('group', { name: 'filter' }));
    expect(filters.getByRole('button', { name: 'All (2)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Open (1)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Done (1)' })).toBeInTheDocument();

    await userEvent.click(filters.getByRole('button', { name: 'Done (1)' }));
    expect(filters.getByRole('button', { name: 'Done (1)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByText('Write integration tests')).not.toBeInTheDocument();
    expect(screen.getByText('Set up CI')).toBeInTheDocument();
    // counts do not change with the selected filter
    expect(filters.getByRole('button', { name: 'All (2)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Open (1)' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Set up CI' }));
    expect(await screen.findByText('No tasks match the "done" filter')).toBeInTheDocument();
    expect(screen.queryByText('No tasks')).not.toBeInTheDocument();

    await userEvent.click(filters.getByRole('button', { name: 'All (1)' }));
    expect(screen.getByText('Write integration tests')).toBeInTheDocument();
  });

  describe('due dates', () => {
    const iso = (offset: number) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const p = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    };

    async function addWithDate(title: string, offset: number) {
      await userEvent.type(screen.getByLabelText('Title'), title);
      fireEvent.change(screen.getByLabelText('Due date (optional)'), {
        target: { value: iso(offset) },
      });
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));
      await screen.findByText(title);
    }

    it('adds, changes and removes a due date', async () => {
      render(<App />);
      await screen.findByText('No tasks');
      await userEvent.type(screen.getByLabelText('Title'), 'Pay rent');
      await userEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));
      await screen.findByRole('button', { name: /Due date of Pay rent: Tomorrow/ });

      await userEvent.click(screen.getByRole('button', { name: /Due date of Pay rent/ }));
      const picker = within(screen.getByRole('group', { name: 'Due date of Pay rent' }));
      await userEvent.click(picker.getByRole('button', { name: 'Today' }));
      await screen.findByRole('button', { name: /Due date of Pay rent: Today/ });

      await userEvent.click(screen.getByRole('button', { name: /Due date of Pay rent/ }));
      await userEvent.click(
        within(screen.getByRole('group', { name: 'Due date of Pay rent' })).getByRole('button', {
          name: 'Remove date',
        }),
      );
      expect(
        await screen.findByRole('button', { name: 'Add due date to Pay rent' }),
      ).toBeInTheDocument();
    });

    it('filters overdue tasks with a count, ignoring done ones, and combines with sorting', async () => {
      render(<App />);
      await screen.findByText('No tasks');
      await addWithDate('Later', 5);
      await addWithDate('Very late', -5);
      await addWithDate('Late', -1);
      await addWithDate('Done late', -3);
      await addTask('No date');
      await userEvent.click(screen.getByRole('checkbox', { name: 'Done late' }));
      await screen.findByText('4 open / 1 done');

      const filters = within(screen.getByRole('group', { name: 'filter' }));
      await userEvent.click(filters.getByRole('button', { name: 'Overdue (2)' }));
      const names = () => screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'));
      expect(names()).toEqual(['Very late', 'Late']);

      await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'Due date');
      expect(names()).toEqual(['Very late', 'Late']);

      await userEvent.click(filters.getByRole('button', { name: 'All (5)' }));
      expect(names()).toEqual(['Very late', 'Done late', 'Late', 'Later', 'No date']);
    });

    it('shows the empty message when nothing is overdue', async () => {
      render(<App />);
      await screen.findByText('No tasks');
      await addWithDate('Soon', 2);
      await userEvent.click(screen.getByRole('button', { name: 'Overdue (0)' }));
      expect(screen.getByText('Nothing overdue. Nice work!')).toBeInTheDocument();
    });

    it('moves a task into Overdue when the day rolls over, without a reload', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'Date'], shouldAdvanceTime: true });
      try {
        render(<App />);
        await screen.findByText('No tasks');
        await addWithDate('Due today', 0);
        expect(screen.getByRole('button', { name: 'Overdue (0)' })).toBeInTheDocument();
        await act(async () => {
          await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
        });
        expect(screen.getByRole('button', { name: 'Overdue (1)' })).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('shows how many tasks are left as tasks change', async () => {
    render(<App />);
    await screen.findByText('No tasks');
    const footer = screen.getByRole('contentinfo', { name: 'tasks left' });
    expect(footer).toHaveTextContent('0 tasks left');

    await addTask('Write integration tests');
    expect(footer).toHaveTextContent('1 task left');
    await addTask('Set up CI');
    expect(footer).toHaveTextContent('2 tasks left');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Set up CI' }));
    await screen.findByText('1 open / 1 done');
    expect(footer).toHaveTextContent('1 task left');

    // the count covers every task, whatever the filter
    await userEvent.click(screen.getByRole('button', { name: 'Done (1)' }));
    expect(footer).toHaveTextContent('1 task left');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Set up CI' }));
    await screen.findByText('2 open / 0 done');
    expect(footer).toHaveTextContent('2 tasks left');

    await userEvent.click(screen.getByRole('button', { name: 'All (2)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Set up CI' }));
    await screen.findByText('1 open / 0 done');
    expect(footer).toHaveTextContent('1 task left');
  });

  it('updates the progress bar after toggling a task', async () => {
    render(<App />);
    await screen.findByText('No tasks');
    expect(screen.getByText('0 of 0 done (0%)')).toBeInTheDocument();

    await addTask('Write integration tests');
    await addTask('Set up CI');
    expect(screen.getByText('0 of 2 done (0%)')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Set up CI' }));
    expect(await screen.findByText('1 of 2 done (50%)')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '2');
  });

  it('renames a task inline with a double-click', async () => {
    render(<App />);
    await screen.findByText('No tasks');
    await addTask('Write docs');

    await userEvent.dblClick(screen.getByText('Write docs'));
    const input = screen.getByRole('textbox', { name: 'Edit title of Write docs' });
    await userEvent.clear(input);
    await userEvent.type(input, ' Write better docs {Enter}');

    expect(await screen.findByText('Write better docs')).toBeInTheDocument();
    expect(screen.queryByText('Write docs')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Write better docs' })).not.toBeChecked();
  });

  it('shows the API error when a rename fails', async () => {
    render(<App />);
    await screen.findByText('No tasks');
    await addTask('Write docs');
    backend.server.use(
      http.patch('*/api/tasks/:id', () =>
        HttpResponse.json({ errors: ['title must be at most 200 characters'] }, { status: 400 }),
      ),
    );

    await userEvent.dblClick(screen.getByText('Write docs'));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Edit title of Write docs' }),
      ' more{Enter}',
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('at most 200 characters');
    expect(screen.getByText('Write docs')).toBeInTheDocument();
  });

  it('surfaces API errors', async () => {
    backend.server.use(
      http.post('*/api/tasks', () =>
        HttpResponse.json({ errors: ['title is required'] }, { status: 400 }),
      ),
    );
    render(<App />);
    await screen.findByText('No tasks');

    await userEvent.type(screen.getByLabelText('Title'), 'boom');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('title is required');
  });
});
