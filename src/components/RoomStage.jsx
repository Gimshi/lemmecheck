import { useEffect, useRef, useState } from 'react';
import { RoomWorld } from '../three/RoomWorld.js';

function tooltipCopy(action, { lampOn, curtainsOpen, restActive }) {
  if (action === 'monitor') return { title: 'Monitor', hint: "Open today's list" };
  if (action === 'bed') {
    return {
      title: 'Bed',
      hint: restActive ? 'Return to your rest timer' : 'Set a rest timer',
    };
  }
  if (action === 'lamp') {
    return { title: 'Desk lamp', hint: lampOn ? 'Turn the lamp off' : 'Turn the lamp on' };
  }
  if (action === 'curtains') {
    return {
      title: 'Window',
      hint: curtainsOpen ? 'Draw the curtains' : 'Let the light back in',
    };
  }
  if (action === 'receipt') {
    return { title: 'Wall receipt', hint: "See today's money in and out" };
  }
  return null;
}

function placeTooltip(element, x, y) {
  if (!element) return;
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const left = Math.max(12, Math.min(x + 18, window.innerWidth - width - 12));
  const top = Math.max(12, Math.min(y - height - 14, window.innerHeight - height - 12));
  element.style.transform = `translate3d(${left}px, ${top}px, 0)`;
}

export default function RoomStage({
  tasks,
  todayKey,
  ledgerEntries,
  currency,
  dayPhase,
  lampOn,
  curtainsOpen,
  restActive,
  view,
  onAction,
  onReady,
  onError,
}) {
  const canvasRef = useRef(null);
  const tooltipRef = useRef(null);
  const worldRef = useRef(null);
  const handlersRef = useRef({});
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const [hover, setHover] = useState(null);

  handlersRef.current = { onAction, onReady, onError };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let world;
    try {
      world = new RoomWorld(canvas, {
        onAction: (action) => handlersRef.current.onAction?.(action),
        onReady: () => handlersRef.current.onReady?.(),
        onHover: (action) => setHover(action),
      });
    } catch (error) {
      console.error('lemmecheck: could not start the 3D room.', error);
      handlersRef.current.onError?.(error);
      return undefined;
    }

    worldRef.current = world;
    return () => {
      worldRef.current = null;
      world.dispose();
    };
  }, []);

  useEffect(() => {
    worldRef.current?.setTasks(tasks, todayKey);
  }, [tasks, todayKey]);

  useEffect(() => {
    worldRef.current?.setLedger(ledgerEntries, currency, todayKey);
  }, [ledgerEntries, currency, todayKey]);

  useEffect(() => {
    worldRef.current?.setDayPhase(dayPhase);
  }, [dayPhase]);

  useEffect(() => {
    worldRef.current?.setLamp(lampOn);
  }, [lampOn]);

  useEffect(() => {
    worldRef.current?.setCurtains(curtainsOpen);
  }, [curtainsOpen]);

  useEffect(() => {
    worldRef.current?.setView(view);
  }, [view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const handleMove = (event) => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY };
      if (event.pointerType === 'touch') return;
      placeTooltip(tooltipRef.current, event.clientX, event.clientY);
    };
    canvas.addEventListener('pointermove', handleMove);
    return () => canvas.removeEventListener('pointermove', handleMove);
  }, []);

  const copy =
    hover && view.inputEnabled ? tooltipCopy(hover, { lampOn, curtainsOpen, restActive }) : null;

  useEffect(() => {
    if (!copy) return;
    placeTooltip(tooltipRef.current, lastPointerRef.current.x, lastPointerRef.current.y);
  }, [copy]);

  return (
    <div className={`stage ${view.inputEnabled ? '' : 'is-locked'}`}>
      <canvas ref={canvasRef} className="stage-canvas" aria-hidden="true" />
      <div
        ref={tooltipRef}
        className={`room-tooltip ${copy ? 'is-visible' : ''}`}
        role="tooltip"
        aria-hidden={!copy}
      >
        {copy && (
          <>
            <span className="tooltip-title">{copy.title}</span>
            <span className="tooltip-hint">{copy.hint}</span>
          </>
        )}
      </div>
    </div>
  );
}
