import type { Theme } from '../lib/theme';

interface Props {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}

export function Settings({ theme, onThemeChange }: Props) {
  return (
    <section className="settings" aria-label="Settings">
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={theme === 'dark'}
          onChange={(e) => onThemeChange(e.target.checked ? 'dark' : 'light')}
        />
        <span>Dark mode</span>
      </label>
    </section>
  );
}
