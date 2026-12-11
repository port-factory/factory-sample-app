import { act, renderHook } from '@testing-library/react';
import { THEME_STORAGE_KEY, getInitialTheme, useTheme } from '../../src/lib/theme';

function mockSystemTheme(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
    media: query,
  })) as unknown as typeof window.matchMedia;
}

describe('theme', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('follows the system theme when nothing is saved', () => {
    mockSystemTheme(true);
    expect(getInitialTheme()).toBe('dark');
    mockSystemTheme(false);
    expect(getInitialTheme()).toBe('light');
  });

  it('prefers the saved choice over the system theme', () => {
    mockSystemTheme(true);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(getInitialTheme()).toBe('light');
  });

  it('ignores an invalid saved value', () => {
    mockSystemTheme(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(getInitialTheme()).toBe('light');
  });

  it('applies the theme to the document and persists changes', () => {
    mockSystemTheme(false);
    const { result } = renderHook(() => useTheme());
    expect(document.documentElement.dataset.theme).toBe('light');

    act(() => result.current.setTheme('dark'));

    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('restores the saved theme in a new session', () => {
    mockSystemTheme(false);
    const first = renderHook(() => useTheme());
    act(() => first.result.current.setTheme('dark'));
    first.unmount();

    const second = renderHook(() => useTheme());
    expect(second.result.current.theme).toBe('dark');
  });
});
