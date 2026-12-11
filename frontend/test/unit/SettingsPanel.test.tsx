import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsPanel } from '../../src/components/SettingsPanel';

describe('SettingsPanel', () => {
  it('shows the dark mode switch unchecked in light mode', () => {
    render(<SettingsPanel theme="light" onThemeChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  });

  it('shows the dark mode switch checked in dark mode', () => {
    render(<SettingsPanel theme="dark" onThemeChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();
  });

  it('reports the new theme when toggled', async () => {
    const onThemeChange = vi.fn();
    const { rerender } = render(<SettingsPanel theme="light" onThemeChange={onThemeChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(onThemeChange).toHaveBeenLastCalledWith('dark');

    rerender(<SettingsPanel theme="dark" onThemeChange={onThemeChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(onThemeChange).toHaveBeenLastCalledWith('light');
  });
});
