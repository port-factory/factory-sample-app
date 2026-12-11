import type { Theme } from '../lib/theme';

interface Props {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}

export function SettingsPanel({ theme, onThemeChange }: Props) {
  return (
    <section className="settings-panel" aria-label="Settings panel">
      <label className="settings-row">
        <input
          type="checkbox"
          role="switch"
          checked={theme === 'dark'}
          onChange={(e) => onThemeChange(e.target.checked ? 'dark' : 'light')}
        />
        Dark mode
      </label>
    </section>
  );
}
