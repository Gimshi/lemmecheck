import { useCallback, useEffect, useState } from 'react';

const ROOM_STORAGE_KEY = 'lemmecheck.room.v1';

function loadRoomPreferences() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(ROOM_STORAGE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        lampOn: typeof raw.lampOn === 'boolean' ? raw.lampOn : true,
        curtainsOpen: typeof raw.curtainsOpen === 'boolean' ? raw.curtainsOpen : true,
      };
    }
  } catch {
    // Use the default room lighting.
  }
  return { lampOn: true, curtainsOpen: true };
}

export function useRoomPreferences() {
  const [preferences, setPreferences] = useState(loadRoomPreferences);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // The room still responds when storage is blocked.
    }
  }, [preferences]);

  const toggleLamp = useCallback(() => {
    setPreferences((previous) => ({ ...previous, lampOn: !previous.lampOn }));
  }, []);

  const toggleCurtains = useCallback(() => {
    setPreferences((previous) => ({ ...previous, curtainsOpen: !previous.curtainsOpen }));
  }, []);

  return { ...preferences, toggleLamp, toggleCurtains };
}
