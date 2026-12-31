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

// Choices for the test switch: 'auto' follows the clock, the rest force a mood.
export const DAY_PHASE_CHOICES = [
  { id: 'auto', label: 'Auto' },
  { id: 'day', label: 'Day' },
  { id: 'evening', label: 'Evening' },
  { id: 'night', label: 'Night' },
];

export function pickDayPhase(choice, date = new Date()) {
  if (choice === 'day' || choice === 'evening' || choice === 'night') return choice;
  return getDayPhase(date);
}
