import { useCallback, useEffect, useMemo, useState } from 'react';

export const LEDGER_STORAGE_KEY = 'lemmecheck.ledger.v1';

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeEntries(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || (entry.type !== 'in' && entry.type !== 'out')) return null;
      const amount = Math.round(Number(entry.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0) return null;
      if (typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return null;
      return {
        id: typeof entry.id === 'string' ? entry.id : makeId(),
        type: entry.type,
        amount: Math.min(amount, 99999999),
        note: typeof entry.note === 'string' ? entry.note.trim().slice(0, 60) : '',
        date: entry.date,
        createdAt: Number(entry.createdAt) || Date.now(),
      };
    })
    .filter(Boolean);
}

function loadEntries() {
  try {
    return sanitizeEntries(JSON.parse(window.localStorage.getItem(LEDGER_STORAGE_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function useLedger() {
  const [entries, setEntries] = useState(loadEntries);
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    try {
      window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(entries));
      setStorageOk(true);
    } catch {
      setStorageOk(false);
    }
  }, [entries]);

  const addEntry = useCallback(({ type, amount, note = '', date }) => {
    const value = Math.round(Number(amount) * 100) / 100;
    if ((type !== 'in' && type !== 'out') || !Number.isFinite(value) || value <= 0) return false;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const entry = {
      id: makeId(),
      type,
      amount: Math.min(value, 99999999),
      note: String(note).trim().replace(/\s+/g, ' ').slice(0, 60),
      date,
      createdAt: Date.now(),
    };
    setEntries((previous) => [...previous, entry]);
    return true;
  }, []);

  const removeEntry = useCallback((id) => {
    setEntries((previous) => previous.filter((entry) => entry.id !== id));
  }, []);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [entries],
  );

  return { entries: sortedEntries, addEntry, removeEntry, storageOk };
}
