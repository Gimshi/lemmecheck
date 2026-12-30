import { useEffect, useRef } from 'react';
import { Check, ChevronDown, Pause, Play } from 'lucide-react';
import { formatClock, formatDuration } from '../lib/date.js';
import { useDialogFocus } from '../hooks/useDialogFocus.js';

export default function RestMode({
  rest,
  remaining,
  onPause,
  onResume,
  onMinimize,
  onEnd,
  onRestart,
  onDismiss,
}) {
  const overlayRef = useRef(null);
  const primaryRef = useRef(null);

  const done = rest.status === 'done';
  const paused = rest.status === 'paused';
  const minutes = Math.max(1, Math.round(rest.durationSec / 60));
  const total = rest.durationSec || 1;
  const progress = Math.max(0, Math.min(1, (total - remaining) / total));
  const progressPercent = Math.round(progress * 100);
  const closeAction = done ? onDismiss : onMinimize;

  useDialogFocus(overlayRef, closeAction);

  useEffect(() => {
    primaryRef.current?.focus({ preventScroll: true });
  }, [rest.status]);

  return (
    <div
      ref={overlayRef}
      className={`rest-mode ${done ? 'is-done' : paused ? 'is-paused' : 'is-running'}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rest-heading"
      tabIndex={-1}
    >
      <div className="rest-shade" aria-hidden="true" />

      <button type="button" className="rest-minimize" onClick={closeAction}>
        <ChevronDown size={18} />
        <span>{done ? 'Back to the room' : 'Keep in background'}</span>
      </button>

      {done ? (
        <div className="rest-deck rest-deck-done">
          <div className="rest-done-copy">
            <p className="rest-kicker">Rest complete</p>
            <h2 id="rest-heading" className="rest-done-title">
              You're rested.
            </h2>
            <p className="rest-done-text">Take your time getting up. The room is still here.</p>
          </div>
          <div className="rest-actions">
            <button
              ref={primaryRef}
              type="button"
              className="rest-button is-primary"
              onClick={onDismiss}
              data-autofocus
            >
              <Check size={17} strokeWidth={2.4} />
              Back to the room
            </button>
            <button type="button" className="rest-button is-ghost" onClick={onRestart}>
              Rest again · {minutes} min
            </button>
          </div>
        </div>
      ) : (
        <div className="rest-deck">
          <div className="rest-main">
            <div className="rest-clock">
              <h2 id="rest-heading" className="rest-kicker">
                {paused ? 'Rest paused' : 'Resting in your room'}
              </h2>
              <div
                className="rest-timer"
                role="timer"
                aria-label={`${formatDuration(remaining)} remaining`}
              >
                {formatDuration(remaining)}
              </div>
            </div>
            <div className="rest-side">
              <p className="rest-meta">
                {paused
                  ? 'Your place is held.'
                  : rest.endAt
                    ? `Soft chime at ${formatClock(new Date(rest.endAt))}`
                    : 'The room is keeping time.'}
              </p>
              <p className="rest-length">{minutes} min rest</p>
            </div>
          </div>

          <div
            className="rest-progress"
            role="progressbar"
            aria-label="Rest progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <span style={{ transform: `scaleX(${progress})` }} />
          </div>

          <div className="rest-actions">
            {paused ? (
              <button
                ref={primaryRef}
                type="button"
                className="rest-button is-primary"
                onClick={onResume}
                data-autofocus
              >
                <Play size={17} fill="currentColor" />
                Keep resting
              </button>
            ) : (
              <button
                ref={primaryRef}
                type="button"
                className="rest-button is-primary"
                onClick={onPause}
                data-autofocus
              >
                <Pause size={17} fill="currentColor" />
                Pause
              </button>
            )}
            <button type="button" className="rest-button is-ghost" onClick={onEnd}>
              End rest
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
