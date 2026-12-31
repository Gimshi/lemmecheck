import { dateFromKey, formatHistoryDate, startOfWeekKey } from './date.js';

export const CURRENCIES = [
  { id: 'IDR', symbol: 'Rp', label: 'Rupiah' },
  { id: 'USD', symbol: '$', label: 'US Dollar' },
];
export const DEFAULT_CURRENCY = 'IDR';

export function normalizeCurrency(value) {
  return value === 'USD' ? 'USD' : DEFAULT_CURRENCY;
}

const formatters = {
  IDR: new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }),
  USD: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }),
};

export function formatMoney(value, currency = DEFAULT_CURRENCY) {
  const formatter = formatters[normalizeCurrency(currency)];
  return formatter.format(Number(value) || 0).replace(/\u00a0/g, ' ');
}

export function formatNet(value, currency = DEFAULT_CURRENCY) {
  return value < 0 ? `−${formatMoney(-value, currency)}` : formatMoney(value, currency);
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
