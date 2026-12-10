import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings } from '../../src/components/Settings';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getInitialTheme,
  saveTheme,
  type Theme,
} from '../../src/lib/theme';

function mockSystemTheme(theme: Theme) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: theme === 'dark' && query === '(prefers-color-scheme: dark)',
    media: query,
  }));
}

afterEach(() => vi.unstubAllGlobals());

// Mirrors how App wires the component to the theme helpers.
function Harness() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  applyTheme(theme);
  return (
    <Settings
      theme={theme}
      onThemeChange={(next) => {
        saveTheme(next);
        setTheme(next);
      }}
    />
  );
}

describe('Settings', () => {
  it('shows a labelled "Dark mode" switch that reflects the current theme', () => {
    const { rerender } = render(<Settings theme="light" onThemeChange={() => {}} />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
    rerender(<Settings theme="dark" onThemeChange={() => {}} />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  });

  it('asks for the opposite theme when toggled', async () => {
    const onThemeChange = vi.fn();
    render(<Settings theme="light" onThemeChange={onThemeChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(onThemeChange).toHaveBeenCalledWith('dark');
  });

  it('recolors the page immediately and saves the choice when toggled', async () => {
    render(<Harness />);
    const toggle = screen.getByRole('switch', { name: 'Dark mode' });

    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await userEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('restores the saved theme on the next visit', () => {
    saveTheme('dark');
    render(<Harness />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('getInitialTheme', () => {
  it('follows a dark system theme when nothing is saved', () => {
    mockSystemTheme('dark');
    expect(getInitialTheme()).toBe('dark');
  });

  it('follows a light system theme when nothing is saved', () => {
    mockSystemTheme('light');
    expect(getInitialTheme()).toBe('light');
  });

  it('prefers the saved choice over the system theme', () => {
    mockSystemTheme('dark');
    saveTheme('light');
    expect(getInitialTheme()).toBe('light');
  });

  it('ignores an invalid saved value', () => {
    mockSystemTheme('dark');
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(getInitialTheme()).toBe('dark');
  });
});
