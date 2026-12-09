export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'theme';

function readSaved(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/** The saved theme, or the system theme when nothing is saved. */
export function getInitialTheme(): Theme {
  return readSaved() ?? (systemPrefersDark() ? 'dark' : 'light');
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode); the theme still applies for this session.
  }
}

/** Apply and save a theme chosen by the user. */
export function setTheme(theme: Theme): void {
  applyTheme(theme);
  saveTheme(theme);
}
