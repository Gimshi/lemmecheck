import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, LampDesk, Monitor, Moon, Receipt, Wind } from 'lucide-react';
import RoomStage from './components/RoomStage.jsx';
import MonitorPanel from './components/MonitorPanel.jsx';
import ReceiptPanel from './components/ReceiptPanel.jsx';
import RestSetup from './components/RestSetup.jsx';
import RestMode from './components/RestMode.jsx';
import { createChime } from './lib/alarm.js';
import { formatClock, formatDuration, formatHeaderDate } from './lib/date.js';
import { DAY_PHASE_CHOICES, pickDayPhase } from './lib/timeOfDay.js';
import { useDayKey, useNow } from './hooks/useTime.js';
import { useTasks } from './hooks/useTasks.js';
import { useRoomPreferences } from './hooks/useRoomPreferences.js';
import { useRestTimer } from './hooks/useRestTimer.js';
import { useLedger } from './hooks/useLedger.js';

const BASE_TITLE = 'lemmecheck — a room for your day';
const HINT_KEY = 'lemmecheck.hint.v1';

function loadHintVisible() {
  try {
    return !window.localStorage.getItem(HINT_KEY);
  } catch {
    return true;
  }
}

function Wordmark({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect
        x="4"
        y="3"
        width="24"
        height="26"
        rx="3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M16 5v22M6 16h20" stroke="currentColor" strokeWidth="2" />
      <circle cx="23" cy="10" r="2.5" fill="#e3b25f" />
    </svg>
  );
}

export default function App() {
  const todayKey = useDayKey();
  const now = useNow(15000);
  // Test switch only: 'auto' follows the local clock and is always the default.
  const [phaseChoice, setPhaseChoice] = useState('auto');
  const dayPhase = pickDayPhase(phaseChoice, now);
  const { todayTasks, history, addTask, toggleTask, removeTask, storageOk } = useTasks(todayKey);
  const ledger = useLedger();
  const room = useRoomPreferences();

  const [overlay, setOverlay] = useState(null);
  const [restViewOpen, setRestViewOpen] = useState(false);
  const [sceneState, setSceneState] = useState('loading');
  const [hintVisible, setHintVisible] = useState(loadHintVisible);

  const chimeRef = useRef(null);
  const getChime = useCallback(() => {
    if (!chimeRef.current) chimeRef.current = createChime();
    return chimeRef.current;
  }, []);

  useEffect(
    () => () => {
      chimeRef.current?.dispose();
      chimeRef.current = null;
    },
    [],
  );

  const ringAlarm = useCallback(() => {
    getChime().ring();
  }, [getChime]);

  const { rest, remaining, start, pause, resume, reset, restart } = useRestTimer({
    onFinish: ringAlarm,
  });

  const restActive = rest.status === 'running' || rest.status === 'paused' || rest.status === 'done';
  const modalOpen = overlay !== null || restViewOpen;

  useEffect(() => {
    if (rest.status !== 'done') chimeRef.current?.stop();
  }, [rest.status]);

  useEffect(() => {
    if (rest.status === 'done') {
      setOverlay(null);
      setRestViewOpen(true);
    }
  }, [rest.status]);

  useEffect(() => {
    if (rest.status === 'running') document.title = `${formatDuration(remaining)} · Resting — lemmecheck`;
    else if (rest.status === 'paused') document.title = `${formatDuration(remaining)} · Paused — lemmecheck`;
    else document.title = BASE_TITLE;
  }, [rest.status, remaining]);

  const dismissHint = useCallback(() => {
    setHintVisible(false);
    try {
      window.localStorage.setItem(HINT_KEY, '1');
    } catch {
      // The hint simply comes back next time.
    }
  }, []);

  const handleRoomAction = useCallback(
    (action) => {
      dismissHint();
      if (action === 'lamp') {
        room.toggleLamp();
      } else if (action === 'curtains') {
        room.toggleCurtains();
      } else if (action === 'monitor') {
        setRestViewOpen(false);
        setOverlay((previous) => (previous === 'monitor' ? null : 'monitor'));
      } else if (action === 'receipt') {
        setRestViewOpen(false);
        setOverlay((previous) => (previous === 'receipts' ? null : 'receipts'));
      } else if (action === 'bed') {
        if (restActive) {
          setOverlay(null);
          setRestViewOpen(true);
        } else {
          setOverlay((previous) => (previous === 'rest-setup' ? null : 'rest-setup'));
        }
      }
    },
    [dismissHint, restActive, room.toggleCurtains, room.toggleLamp],
  );

  const openMonitor = useCallback(() => {
    dismissHint();
    setRestViewOpen(false);
    setOverlay((previous) => (previous === 'monitor' ? null : 'monitor'));
  }, [dismissHint]);

  const openReceipts = useCallback(() => {
    dismissHint();
    setRestViewOpen(false);
    setOverlay((previous) => (previous === 'receipts' ? null : 'receipts'));
  }, [dismissHint]);

  const openRest = useCallback(() => {
    dismissHint();
    if (restActive) {
      setOverlay(null);
      setRestViewOpen(true);
    } else {
      setOverlay((previous) => (previous === 'rest-setup' ? null : 'rest-setup'));
    }
  }, [dismissHint, restActive]);

  const closeOverlay = useCallback(() => setOverlay(null), []);

  const handleStartRest = useCallback(
    (minutes) => {
      dismissHint();
      const chime = getChime();
      chime.stop();
      chime.unlock();
      setOverlay(null);
      setRestViewOpen(true);
      start(minutes);
    },
    [dismissHint, getChime, start],
  );

  const handleEndRest = useCallback(() => {
    chimeRef.current?.stop();
    reset();
    setRestViewOpen(false);
  }, [reset]);

  const handleRestartRest = useCallback(() => {
    const chime = getChime();
    chime.stop();
    chime.unlock();
    restart();
  }, [getChime, restart]);

  const handleMinimizeRest = useCallback(() => setRestViewOpen(false), []);

  const handleSceneReady = useCallback(() => setSceneState('ready'), []);
  const handleSceneError = useCallback(() => setSceneState('error'), []);

  const focus =
    overlay === 'monitor'
      ? 'monitor'
      : overlay === 'receipts'
        ? 'receipts'
        : overlay === 'rest-setup'
          ? 'bed'
          : restViewOpen
            ? 'rest'
            : 'room';

  const view = useMemo(
    () => ({
      focus,
      panelOpen: overlay !== null,
      restMode: restViewOpen,
      monitorOpen: overlay === 'monitor',
      inputEnabled: !modalOpen,
    }),
    [focus, overlay, restViewOpen, modalOpen],
  );

  const openCount = todayTasks.filter((task) => !task.done).length;

  return (
    <div className="app" data-scene={sceneState} data-modal={modalOpen ? 'open' : 'closed'}>
      <RoomStage
        tasks={todayTasks}
        todayKey={todayKey}
        ledgerEntries={ledger.entries}
        currency={ledger.currency}
        dayPhase={dayPhase}
        lampOn={room.lampOn}
        curtainsOpen={room.curtainsOpen}
        restActive={restActive}
        view={view}
        onAction={handleRoomAction}
        onReady={handleSceneReady}
        onError={handleSceneError}
      />

      {sceneState === 'error' && (
        <div className="scene-fallback" role="status">
          <span className="scene-fallback-mark" aria-hidden="true">
            <Wordmark />
          </span>
          <p className="scene-fallback-title">The 3D room needs WebGL.</p>
          <p className="scene-fallback-copy">
            Your list and rest timer still work from the room tools below.
          </p>
        </div>
      )}

      <div
        className="chrome"
        inert={modalOpen ? true : undefined}
        aria-hidden={modalOpen ? 'true' : undefined}
      >
        <header className="topbar">
          <h1 className="brand">
            <Wordmark className="brand-mark" />
            <span>lemmecheck</span>
          </h1>
          <div className="clock" aria-label={`${formatHeaderDate(now)}, ${formatClock(now)}`}>
            <span className="clock-time">{formatClock(now)}</span>
            <span className="clock-date">{formatHeaderDate(now)}</span>
          </div>
        </header>

        {hintVisible && sceneState === 'ready' && (
          <aside className="room-hint" aria-label="How to use the room">
            <p className="hint-title">The room is yours.</p>
            <p className="hint-copy">
              Click the monitor to plan your day, the bed to rest, or a receipt on the wall.
            </p>
          </aside>
        )}

        <div className="light-switch" role="group" aria-label="Mood (test switch)">
          <span className="light-switch-label" aria-hidden="true">
            Mood
          </span>
          {DAY_PHASE_CHOICES.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className="light-switch-button"
              aria-pressed={phaseChoice === choice.id}
              onClick={() => {
                dismissHint();
                setPhaseChoice(choice.id);
              }}
              data-phase-choice={choice.id}
            >
              {choice.label}
            </button>
          ))}
        </div>

        <nav className="dock" aria-label="Room tools">
          <button
            type="button"
            className={`dock-button ${overlay === 'monitor' ? 'is-active' : ''}`}
            onClick={openMonitor}
            data-room-action="monitor"
          >
            <Monitor size={18} />
            <span>Monitor</span>
            {openCount > 0 && (
              <span className="dock-badge" aria-hidden="true">
                {openCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className={`dock-button ${overlay === 'rest-setup' || restActive ? 'is-active' : ''}`}
            onClick={openRest}
            data-room-action="rest"
            aria-label={restActive ? `Rest timer, ${formatDuration(remaining)} remaining` : 'Open rest timer'}
          >
            {restActive ? <Moon size={18} /> : <BedDouble size={18} />}
            <span className="tabular">{restActive ? formatDuration(remaining) : 'Rest'}</span>
          </button>

          <button
            type="button"
            className={`dock-button ${overlay === 'receipts' ? 'is-active' : ''}`}
            onClick={openReceipts}
            data-room-action="receipts"
          >
            <Receipt size={18} />
            <span>Receipts</span>
          </button>

          <span className="dock-sep" aria-hidden="true" />

          <button
            type="button"
            className={`dock-button is-toggle ${room.lampOn ? 'is-on' : ''}`}
            onClick={() => {
              dismissHint();
              room.toggleLamp();
            }}
            aria-pressed={room.lampOn}
            aria-label={`Desk lamp, ${room.lampOn ? 'on' : 'off'}`}
            data-room-action="lamp"
          >
            <LampDesk size={18} />
            <span>Lamp</span>
          </button>

          <button
            type="button"
            className={`dock-button is-toggle ${room.curtainsOpen ? 'is-on' : ''}`}
            onClick={() => {
              dismissHint();
              room.toggleCurtains();
            }}
            aria-pressed={room.curtainsOpen}
            aria-label={`Curtains, ${room.curtainsOpen ? 'open' : 'closed'}`}
            data-room-action="curtains"
          >
            <Wind size={18} />
            <span>Curtains</span>
          </button>
        </nav>
      </div>

      {overlay === 'monitor' && (
        <MonitorPanel
          todayKey={todayKey}
          todayTasks={todayTasks}
          history={history}
          onAdd={addTask}
          onToggle={toggleTask}
          onRemove={removeTask}
          onClose={closeOverlay}
          storageOk={storageOk}
        />
      )}

      {overlay === 'receipts' && (
        <ReceiptPanel
          todayKey={todayKey}
          entries={ledger.entries}
          currency={ledger.currency}
          onCurrencyChange={ledger.setCurrency}
          onAdd={ledger.addEntry}
          onRemove={ledger.removeEntry}
          onClose={closeOverlay}
          storageOk={ledger.storageOk}
        />
      )}

      {overlay === 'rest-setup' && <RestSetup onClose={closeOverlay} onStart={handleStartRest} />}

      {restViewOpen && restActive && (
        <RestMode
          rest={rest}
          remaining={remaining}
          onPause={pause}
          onResume={resume}
          onMinimize={handleMinimizeRest}
          onEnd={handleEndRest}
          onRestart={handleRestartRest}
          onDismiss={handleEndRest}
        />
      )}

      <div className={`loader ${sceneState === 'loading' ? '' : 'is-done'}`} aria-hidden={sceneState !== 'loading'}>
        <div className="loader-inner">
          <Wordmark className="loader-mark" />
          <p className="loader-brand">lemmecheck</p>
          <p className="loader-text">Opening your room…</p>
        </div>
      </div>
    </div>
  );
}
