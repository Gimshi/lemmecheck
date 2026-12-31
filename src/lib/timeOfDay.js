// Picks a room mood from the device's own local time zone.
export function getDayPhase(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 21 || hour < 5) return 'night';
  if (hour >= 17) return 'evening';
  return 'day';
}

export const DAY_PHASE_LABELS = {
  day: 'Daytime',
  evening: 'Evening',
  night: 'Night',
};
