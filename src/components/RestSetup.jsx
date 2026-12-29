import { useRef, useState } from 'react';
import { Moon, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus.js';

const PRESETS = [
  { minutes: 1, note: 'A quick pause.' },
  { minutes: 5, note: 'A short break.' },
  { minutes: 15, note: 'A proper reset.' },
  { minutes: 25, note: 'A deep rest.' },
];

export default function RestSetup({ onClose, onStart }) {
  const [preset, setPreset] = useState(15);
  const [custom, setCustom] = useState('');
  const panelRef = useRef(null);

  useDialogFocus(panelRef, onClose);

  const usingCustom = custom !== '';
  const customNumber = Number(custom);
  const valid = usingCustom
    ? Number.isInteger(customNumber) && customNumber >= 1 && customNumber <= 120
    : true;
  const duration = usingCustom ? customNumber : preset;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (valid) onStart(duration);
  };

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section
        ref={panelRef}
        className="sheet rest-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rest-setup-title"
        tabIndex={-1}
      >
        <header className="sheet-head">
          <div>
            <p className="sheet-date">Rest mode</p>
            <h2 id="rest-setup-title" className="sheet-title">
              Rest for a while
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            data-autofocus
            onClick={onClose}
            aria-label="Close rest setup"
          >
            <X size={20} />
          </button>
        </header>

        <p className="sheet-lead">
          Pick a length. The room dims, keeps time, and wakes you with a soft chime.
        </p>

        <form onSubmit={handleSubmit}>
          <fieldset className="duration-fieldset">
            <legend className="sr-only">Rest length</legend>
            <div className="duration-grid">
              {PRESETS.map((item) => {
                const selected = !usingCustom && preset === item.minutes;
                return (
                  <button
                    key={item.minutes}
                    type="button"
                    className={`duration-opt ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setPreset(item.minutes);
                      setCustom('');
                    }}
                  >
                    <span className="duration-number">{item.minutes}</span>
                    <span className="duration-unit">min</span>
                    <span className="duration-note">{item.note}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="custom-row">
            <span className="custom-label">Or set your own</span>
            <span className="custom-field">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={custom}
                onChange={(event) =>
                  setCustom(event.target.value.replace(/[^0-9]/g, '').slice(0, 3))
                }
                placeholder="—"
                aria-label="Custom rest length in minutes"
                aria-invalid={!valid}
              />
              <span aria-hidden="true">min</span>
            </span>
          </label>

          <p
            className={`duration-caption ${!valid ? 'is-error' : ''}`}
            role={!valid ? 'alert' : undefined}
          >
            {valid
              ? usingCustom
                ? `A ${customNumber}-minute rest.`
                : ''
              : 'Choose a whole number from 1 to 120.'}
          </p>

          <button type="submit" className="primary-button" disabled={!valid}>
            <Moon size={18} />
            Start resting
          </button>
        </form>

        <p className="sheet-foot">
          You can minimize the rest view. The timer keeps running.
        </p>
      </section>
    </>
  );
}
