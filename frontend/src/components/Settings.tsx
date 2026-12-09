import { useState } from 'react';
import { getInitialTheme, setTheme } from '../lib/theme';

export function Settings() {
  const [dark, setDark] = useState(() => getInitialTheme() === 'dark');

  const onChange = (checked: boolean) => {
    setDark(checked);
    setTheme(checked ? 'dark' : 'light');
  };

  return (
    <section className="settings-panel" aria-label="Settings">
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={dark}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>Dark mode</span>
      </label>
    </section>
  );
}
