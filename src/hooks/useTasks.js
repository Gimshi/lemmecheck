import { useCallback, useEffect, useMemo, useState } from 'react';

export const TASKS_STORAGE_KEY = 'lemmecheck.tasks.v1';

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeTasks(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, list] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Array.isArray(list)) continue;
    const tasks = list
      .filter((task) => task && typeof task.text === 'string' && task.text.trim())
      .map((task) => ({
        id: typeof task.id === 'string' ? task.id : makeId(),
        text: task.text.trim().slice(0, 120),
        done: Boolean(task.done),
        createdAt: Number(task.createdAt) || Date.now(),
        doneAt: task.done && Number(task.doneAt) ? Number(task.doneAt) : null,
      }));
    if (tasks.length) clean[key] = tasks;
  }
  return clean;
}

function loadTasks() {
  try {
    return sanitizeTasks(JSON.parse(window.localStorage.getItem(TASKS_STORAGE_KEY) || '{}'));
  } catch {
    return {};
  }
}

export function useTasks(todayKey) {
  const [tasksByDay, setTasksByDay] = useState(loadTasks);
  const [storageOk, setStorageOk] = useState(true);

  useEffect(() => {
    try {
      window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasksByDay));
      setStorageOk(true);
    } catch {
      setStorageOk(false);
    }
  }, [tasksByDay]);

  const todayTasks = useMemo(() => tasksByDay[todayKey] ?? [], [tasksByDay, todayKey]);

  const addTask = useCallback(
    (text) => {
      const clean = text.trim().replace(/\s+/g, ' ').slice(0, 120);
      if (!clean) return false;
      const task = {
        id: makeId(),
        text: clean,
        done: false,
        createdAt: Date.now(),
        doneAt: null,
      };
      setTasksByDay((previous) => ({
        ...previous,
        [todayKey]: [...(previous[todayKey] ?? []), task],
      }));
      return true;
    },
    [todayKey],
  );

  const toggleTask = useCallback(
    (id) => {
      setTasksByDay((previous) => {
        const list = previous[todayKey];
        if (!list) return previous;
        return {
          ...previous,
          [todayKey]: list.map((task) =>
            task.id === id
              ? { ...task, done: !task.done, doneAt: !task.done ? Date.now() : null }
              : task,
          ),
        };
      });
    },
    [todayKey],
  );

  const removeTask = useCallback(
    (id) => {
      setTasksByDay((previous) => {
        const list = previous[todayKey];
        if (!list) return previous;
        const next = list.filter((task) => task.id !== id);
        const copy = { ...previous };
        if (next.length) copy[todayKey] = next;
        else delete copy[todayKey];
        return copy;
      });
    },
    [todayKey],
  );

  const history = useMemo(
    () =>
      Object.entries(tasksByDay)
        .filter(([key, list]) => key !== todayKey && list.length > 0)
        .sort(([a], [b]) => b.localeCompare(a)),
    [tasksByDay, todayKey],
  );

  return { todayTasks, history, addTask, toggleTask, removeTask, storageOk };
}
