import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings } from '../../src/components/Settings';
import { THEME_STORAGE_KEY } from '../../src/lib/theme';

function mockSystemTheme(dark: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
    media: query,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  mockSystemTheme(false);
});

async function openSettings() {
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('switch', { name: 'Dark mode' });
}

describe('Settings', () => {
  it('hides the switch until Settings is opened', async () => {
    render(<Settings />);
    expect(screen.queryByRole('switch', { name: 'Dark mode' })).not.toBeInTheDocument();
    await openSettings();
  });

  it('toggles dark mode immediately and saves the choice', async () => {
    render(<Settings />);
    const toggle = await openSettings();
    expect(toggle).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('light');

    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await userEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('starts in dark mode when the system theme is dark and nothing is saved', async () => {
    mockSystemTheme(true);
    render(<Settings />);
    expect(await openSettings()).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('restores the saved choice after a remount, over the system theme', async () => {
    mockSystemTheme(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const { unmount } = render(<Settings />);
    expect(await openSettings()).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('light');
    unmount();

    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    render(<Settings />);
    expect(await openSettings()).toBeChecked();
  });
});
