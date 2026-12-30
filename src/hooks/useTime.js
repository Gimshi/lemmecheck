import { useEffect, useState } from 'react';
import { dateKey } from '../lib/date.js';

export function useNow(intervalMs = 15000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function useDayKey() {
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    const check = () => {
      const next = dateKey();
      setToday((previous) => (previous === next ? previous : next));
    };
    const id = window.setInterval(check, 30000);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}
