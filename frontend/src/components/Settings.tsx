import { useEffect, useId, useState } from 'react';
import { applyTheme, getInitialTheme, saveTheme, type Theme } from '../lib/theme';

export function Settings() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const panelId = useId();

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const changeTheme = (dark: boolean) => {
    const next: Theme = dark ? 'dark' : 'light';
    setTheme(next);
    saveTheme(next);
  };

  return (
    <div className="settings">
      <button
        type="button"
        className="settings-button"
        aria-label="Settings"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        ⚙
      </button>
      {open && (
        <div id={panelId} className="settings-panel" role="group" aria-label="Settings panel">
          <label className="settings-row">
            <input
              type="checkbox"
              role="switch"
              checked={theme === 'dark'}
              onChange={(e) => changeTheme(e.target.checked)}
            />
            Dark mode
          </label>
        </div>
      )}
    </div>
  );
}
