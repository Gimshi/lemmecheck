import { useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { formatHistoryDate, formatLongDate } from '../lib/date.js';
import { useDialogFocus } from '../hooks/useDialogFocus.js';

export default function MonitorPanel({
  todayKey,
  todayTasks,
  history,
  onAdd,
  onToggle,
  onRemove,
  onClose,
  storageOk,
}) {
  const [tab, setTab] = useState('today');
  const [draft, setDraft] = useState('');
  const panelRef = useRef(null);
  const inputRef = useRef(null);

  useDialogFocus(panelRef, onClose);

  const doneCount = todayTasks.filter((task) => task.done).length;
  const total = todayTasks.length;
  const percent = total ? Math.round((doneCount / total) * 100) : 0;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!onAdd(draft)) return;
    setDraft('');
    inputRef.current?.focus();
  };

  const handleTabKeys = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = tab === 'today' ? 'history' : 'today';
    setTab(next);
    window.requestAnimationFrame(() => {
      document.getElementById(`monitor-tab-${next}`)?.focus();
    });
  };

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section
        ref={panelRef}
        className="sheet monitor-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="monitor-title"
        tabIndex={-1}
      >
        <header className="sheet-head">
          <div>
            <p className="sheet-date">{formatLongDate(todayKey)}</p>
            <h2 id="monitor-title" className="sheet-title">
              Today's list
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            data-autofocus
            onClick={onClose}
            aria-label="Close monitor"
          >
            <X size={20} />
          </button>
        </header>

        <div className="tabs" role="tablist" aria-label="Monitor view">
          <button
            type="button"
            role="tab"
            id="monitor-tab-today"
            aria-selected={tab === 'today'}
            aria-controls="monitor-panel-today"
            tabIndex={tab === 'today' ? 0 : -1}
            className={`tab ${tab === 'today' ? 'is-active' : ''}`}
            onClick={() => setTab('today')}
            onKeyDown={handleTabKeys}
          >
            Today
            {total > 0 && (
              <span className="tab-count">
                {doneCount}/{total}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            id="monitor-tab-history"
            aria-selected={tab === 'history'}
            aria-controls="monitor-panel-history"
            tabIndex={tab === 'history' ? 0 : -1}
            className={`tab ${tab === 'history' ? 'is-active' : ''}`}
            onClick={() => setTab('history')}
            onKeyDown={handleTabKeys}
          >
            History
            {history.length > 0 && <span className="tab-count">{history.length}</span>}
          </button>
        </div>

        {tab === 'today' ? (
          <div
            className="tab-panel"
            id="monitor-panel-today"
            role="tabpanel"
            aria-labelledby="monitor-tab-today"
          >
            <div className="today-summary">
              <span>{total === 0 ? 'Nothing planned yet' : `${doneCount} of ${total} done`}</span>
              {total > 0 && <span>{percent}%</span>}
            </div>
            <div className="progress" aria-hidden="true">
              <span
                style={{
                  transform: `scaleX(${total ? Math.max(doneCount / total, 0.02) : 0})`,
                }}
              />
            </div>

            <form className="add-form" onSubmit={handleSubmit}>
              <input
                ref={inputRef}
                className="add-input"
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Add a small task…"
                aria-label="New task"
                maxLength={120}
                autoComplete="off"
                enterKeyHint="done"
              />
              <button
                type="submit"
                className="add-button"
                disabled={!draft.trim()}
                aria-label="Add task"
              >
                <Plus size={20} strokeWidth={2.4} />
              </button>
            </form>

            {total === 0 ? (
              <div className="empty">
                <p className="empty-title">A clear desk.</p>
                <p className="empty-copy">
                  Add one small thing for today. It will stay here until you come back.
                </p>
              </div>
            ) : (
              <ul className="task-list">
                {todayTasks.map((task) => (
                  <li key={task.id} className={`task ${task.done ? 'is-done' : ''}`}>
                    <label className="task-main">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => onToggle(task.id)}
                      />
                      <span className="task-box" aria-hidden="true">
                        <Check size={14} strokeWidth={3} />
                      </span>
                      <span className="task-text">{task.text}</span>
                    </label>
                    <button
                      type="button"
                      className="task-delete"
                      onClick={() => onRemove(task.id)}
                      aria-label={`Delete “${task.text}”`}
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <p className="sheet-foot">
              {storageOk
                ? 'Saved on this device.'
                : 'Private mode: this list clears when you close the tab.'}
            </p>
          </div>
        ) : (
          <div
            className="tab-panel"
            id="monitor-panel-history"
            role="tabpanel"
            aria-labelledby="monitor-tab-history"
          >
            {history.length === 0 ? (
              <div className="empty">
                <p className="empty-title">No past days yet.</p>
                <p className="empty-copy">
                  Finished days will collect here, with what you planned and what got done.
                </p>
              </div>
            ) : (
              <div className="history-list">
                {history.map(([key, list]) => {
                  const done = list.filter((task) => task.done).length;
                  return (
                    <section className="history-day" key={key}>
                      <header className="history-head">
                        <h3>{formatHistoryDate(key, todayKey)}</h3>
                        <span>
                          {done} of {list.length} done
                        </span>
                      </header>
                      <ul>
                        {list.map((task) => (
                          <li key={task.id} className={task.done ? 'is-done' : ''}>
                            <span className="history-mark" aria-hidden="true">
                              {task.done && <Check size={12} strokeWidth={3} />}
                            </span>
                            <span>{task.text}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
            <p className="sheet-foot">Each day stays on its own page.</p>
          </div>
        )}
      </section>
    </>
  );
}
