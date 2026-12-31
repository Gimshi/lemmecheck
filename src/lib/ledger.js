import { dateFromKey, formatHistoryDate, startOfWeekKey } from './date.js';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatMoney(value) {
  return money.format(Number(value) || 0);
}

export function formatNet(value) {
  return value < 0 ? `−${formatMoney(-value)}` : formatMoney(value);
}

export function summarize(entries) {
  let moneyIn = 0;
  let moneyOut = 0;
  entries.forEach((entry) => {
    if (entry.type === 'in') moneyIn += entry.amount;
    else moneyOut += entry.amount;
  });
  const round = (value) => Math.round(value * 100) / 100;
  return { in: round(moneyIn), out: round(moneyOut), net: round(moneyIn - moneyOut) };
}

function periodKey(dateKeyValue, period) {
  if (period === 'week') return startOfWeekKey(dateKeyValue);
  if (period === 'month') return dateKeyValue.slice(0, 7);
  if (period === 'year') return dateKeyValue.slice(0, 4);
  return dateKeyValue;
}

function periodLabel(key, period) {
  if (period === 'week') {
    const start = dateFromKey(key);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const dayMonth = { day: 'numeric', month: 'short' };
    const startText = new Intl.DateTimeFormat('en-GB', dayMonth).format(start);
    const endOptions = { ...dayMonth };
    if (end.getFullYear() !== start.getFullYear()) endOptions.year = 'numeric';
    return `${startText} – ${new Intl.DateTimeFormat('en-GB', endOptions).format(end)}`;
  }
  if (period === 'month') {
    return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(
      dateFromKey(`${key}-01`),
    );
  }
  if (period === 'year') return key;
  return formatHistoryDate(key, key);
}

export function groupEntries(entries, period, todayKey) {
  const groups = new Map();
  entries.forEach((entry) => {
    const key = periodKey(entry.date, period);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  });
  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, list]) => ({
      key,
      entries: list,
      label: period === 'day' ? formatHistoryDate(key, todayKey) : periodLabel(key, period),
      totals: summarize(list),
    }));
}
