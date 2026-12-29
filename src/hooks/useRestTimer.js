import { useCallback, useEffect, useRef, useState } from 'react';

export const REST_STORAGE_KEY = 'lemmecheck.rest.v1';

const EMPTY_REST = {
  status: 'idle',
  durationSec: 0,
  remainingSec: 0,
  endAt: null,
  startedAt: null,
  completedAt: null,
};

function loadRest() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(REST_STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return EMPTY_REST;
    const durationSec = Math.round(Number(raw.durationSec));
    if (!Number.isFinite(durationSec) || durationSec <= 0) return EMPTY_REST;

    if (raw.status === 'running' && Number.isFinite(Number(raw.endAt))) {
      const endAt = Number(raw.endAt);
      if (endAt <= Date.now()) {
        return {
          ...EMPTY_REST,
          status: 'done',
          durationSec,
          remainingSec: 0,
          startedAt: Number(raw.startedAt) || null,
          completedAt: endAt,
        };
      }
      return {
        ...EMPTY_REST,
        status: 'running',
        durationSec,
        remainingSec: Math.ceil((endAt - Date.now()) / 1000),
        endAt,
        startedAt: Number(raw.startedAt) || null,
      };
    }

    if (raw.status === 'paused') {
      const remainingSec = Math.max(0, Math.round(Number(raw.remainingSec)));
      if (remainingSec <= 0) return { ...EMPTY_REST, status: 'done', durationSec };
      return {
        ...EMPTY_REST,
        status: 'paused',
        durationSec,
        remainingSec,
        startedAt: Number(raw.startedAt) || null,
      };
    }

    if (raw.status === 'done') {
      return {
        ...EMPTY_REST,
        status: 'done',
        durationSec,
        completedAt: Number(raw.completedAt) || Date.now(),
      };
    }
  } catch {
    // Ignore broken storage and start with a clear timer.
  }
  return EMPTY_REST;
}

export function useRestTimer({ onFinish } = {}) {
  const [rest, setRest] = useState(loadRest);
  const [now, setNow] = useState(() => Date.now());
  const finishRef = useRef(onFinish);
  const previousStatus = useRef(rest.status);
  finishRef.current = onFinish;

  useEffect(() => {
    try {
      window.localStorage.setItem(REST_STORAGE_KEY, JSON.stringify(rest));
    } catch {
      // The timer still works in memory when storage is blocked.
    }
  }, [rest]);

  useEffect(() => {
    if (rest.status !== 'running' || !rest.endAt) return undefined;

    const tick = () => {
      const current = Date.now();
      if (rest.endAt && current >= rest.endAt) {
        setRest((previous) =>
          previous.status === 'running' && previous.endAt && current >= previous.endAt
            ? {
                ...previous,
                status: 'done',
                remainingSec: 0,
                endAt: null,
                completedAt: current,
              }
            : previous,
        );
      }
      setNow(current);
    };

    tick();
    const interval = window.setInterval(tick, 250);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [rest.status, rest.endAt]);

  useEffect(() => {
    if (previousStatus.current === 'running' && rest.status === 'done') {
      finishRef.current?.();
    }
    previousStatus.current = rest.status;
  }, [rest.status]);

  const begin = useCallback((durationSec) => {
    const safeDuration = Math.round(Number(durationSec));
    if (!Number.isFinite(safeDuration) || safeDuration <= 0) return;
    const current = Date.now();
    setNow(current);
    setRest({
      status: 'running',
      durationSec: safeDuration,
      remainingSec: safeDuration,
      endAt: current + safeDuration * 1000,
      startedAt: current,
      completedAt: null,
    });
  }, []);

  const start = useCallback(
    (minutes) => {
      begin(Math.round(Number(minutes) * 60));
    },
    [begin],
  );

  const pause = useCallback(() => {
    setRest((previous) => {
      if (previous.status !== 'running' || !previous.endAt) return previous;
      const left = Math.max(0, Math.ceil((previous.endAt - Date.now()) / 1000));
      return { ...previous, status: 'paused', remainingSec: left, endAt: null };
    });
  }, []);

  const resume = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setRest((previous) => {
      if (previous.status !== 'paused' || previous.remainingSec <= 0) return previous;
      return {
        ...previous,
        status: 'running',
        endAt: current + previous.remainingSec * 1000,
      };
    });
  }, []);

  const reset = useCallback(() => {
    setRest(EMPTY_REST);
    setNow(Date.now());
  }, []);

  const restart = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setRest((previous) => {
      if (previous.durationSec <= 0) return previous;
      return {
        status: 'running',
        durationSec: previous.durationSec,
        remainingSec: previous.durationSec,
        endAt: current + previous.durationSec * 1000,
        startedAt: current,
        completedAt: null,
      };
    });
  }, []);

  const remaining =
    rest.status === 'running' && rest.endAt
      ? Math.max(0, Math.ceil((rest.endAt - now) / 1000))
      : rest.remainingSec;

  return { rest, remaining, start, pause, resume, reset, restart };
}
