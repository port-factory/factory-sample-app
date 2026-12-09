import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings } from '../../src/components/Settings';
import { applyTheme, getInitialTheme } from '../../src/lib/theme';

function mockSystemTheme(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe('Settings dark mode', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    mockSystemTheme(false);
  });

  it('shows the Dark mode switch off by default and toggles the theme immediately', async () => {
    render(<Settings />);
    const toggle = screen.getByRole('switch', { name: 'Dark mode' });
    expect(toggle).not.toBeChecked();

    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');

    await userEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('saves the choice and restores it on the next load', async () => {
    const { unmount } = render(<Settings />);
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(localStorage.getItem('theme')).toBe('dark');
    unmount();

    expect(getInitialTheme()).toBe('dark');
    render(<Settings />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  });

  it('follows the system theme when nothing is saved', () => {
    mockSystemTheme(true);
    expect(getInitialTheme()).toBe('dark');
    render(<Settings />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  });

  it('prefers the saved choice over the system theme', () => {
    mockSystemTheme(true);
    localStorage.setItem('theme', 'light');
    expect(getInitialTheme()).toBe('light');
    render(<Settings />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  });

  it('applies the theme to the html element', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
