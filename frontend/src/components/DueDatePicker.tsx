import { addDays } from '../lib/dueDate';

interface Props {
  value: string | null;
  today: string;
  /** Visible label of the date input. */
  label: string;
  onChange: (value: string | null) => void;
  /** Accessible name of the whole picker, when the label alone is not specific enough. */
  groupLabel?: string;
}

/** A date input with Today / Tomorrow / Next week shortcuts and a way to clear the date. */
export function DueDatePicker({ value, today, label, onChange, groupLabel }: Props) {
  const quick = [
    { text: 'Today', date: today },
    { text: 'Tomorrow', date: addDays(today, 1) },
    { text: 'Next week', date: addDays(today, 7) },
  ];

  return (
    <div className="due-picker" role="group" aria-label={groupLabel}>
      <label className="due-picker-field">
        <span>{label}</span>
        <input
          type="date"
          value={value ?? ''}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
        />
      </label>
      <div className="due-picker-quick">
        {quick.map(({ text, date }) => (
          <button
            key={text}
            type="button"
            className="chip"
            aria-pressed={value === date}
            onClick={() => onChange(date)}
          >
            {text}
          </button>
        ))}
        {value && (
          <button type="button" className="chip" onClick={() => onChange(null)}>
            Remove date
          </button>
        )}
      </div>
    </div>
  );
}
