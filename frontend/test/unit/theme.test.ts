import {
  applyTheme,
  getInitialTheme,
  getSavedTheme,
  saveTheme,
  THEME_STORAGE_KEY,
} from '../../src/lib/theme';

function mockSystemTheme(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
    media: query,
  }));
  window.matchMedia = globalThis.matchMedia;
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('theme', () => {
  it('follows the system theme when nothing is saved', () => {
    mockSystemTheme(true);
    expect(getInitialTheme()).toBe('dark');
    mockSystemTheme(false);
    expect(getInitialTheme()).toBe('light');
  });

  it('falls back to light when matchMedia is unavailable', () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(getInitialTheme()).toBe('light');
  });

  it('prefers the saved choice over the system theme', () => {
    mockSystemTheme(true);
    saveTheme('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(getInitialTheme()).toBe('light');
  });

  it('ignores an invalid saved value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    expect(getSavedTheme()).toBeUndefined();
  });

  it('applies the theme on the html element', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
