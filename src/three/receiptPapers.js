import { dateFromKey, formatHistoryDate, startOfWeekKey } from '../lib/date.js';
import { formatMoney, formatNet, summarize } from '../lib/ledger.js';

const SANS = '"DM Sans Variable", "DM Sans", sans-serif';
const SERIF = '"Fraunces Variable", Georgia, serif';
const INK = '#3b3227';
const SOFT = 'rgba(59, 50, 39, 0.62)';

function fitText(ctx, text, maxWidth) {
  const value = String(text ?? '');
  if (maxWidth <= 0) return '';
  if (ctx.measureText(value).width <= maxWidth) return value;
  let cut = value;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export function drawReceiptPaper(ctx, w, h, spec) {
  let seed = spec.seed >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const torn = spec.torn !== false;
  const note = Boolean(spec.note);
  const paperBottom = torn ? h - 32 : h;

  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, paperBottom);
  if (torn) {
    const teeth = 12;
    const step = w / teeth;
    for (let i = teeth; i > 0; i -= 1) {
      ctx.lineTo((i - 0.5) * step, paperBottom + 18);
      ctx.lineTo((i - 1) * step, paperBottom);
    }
  } else {
    ctx.lineTo(0, paperBottom);
  }
  ctx.closePath();
  ctx.save();
  ctx.fillStyle = note ? '#f0e5cd' : '#f6efdf';
  ctx.fill();
  ctx.clip();

  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(118, 92, 58, 0.05)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(rnd() * w, rnd() * (paperBottom + 18), 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5);
  }
  const shade = ctx.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, 'rgba(92, 68, 40, 0.13)');
  shade.addColorStop(0.14, 'rgba(92, 68, 40, 0)');
  shade.addColorStop(0.86, 'rgba(92, 68, 40, 0)');
  shade.addColorStop(1, 'rgba(92, 68, 40, 0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, paperBottom + 18);
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;

  const tracking = (value) => {
    try {
      ctx.letterSpacing = value;
    } catch {
      // Older canvas engines do not support tracking.
    }
  };

  if (note) {
    ctx.font = `italic 600 30px ${SERIF}`;
    ctx.fillText(fitText(ctx, spec.title, w - 36), w / 2, 50);
    if (spec.sub) {
      ctx.save();
      tracking('2px');
      ctx.fillStyle = SOFT;
      ctx.font = `600 12px ${SANS}`;
      ctx.fillText(fitText(ctx, spec.sub, w - 48), w / 2, 74);
      ctx.restore();
      ctx.fillStyle = INK;
    }
  } else {
    ctx.save();
    tracking('4px');
    ctx.font = `700 22px ${SANS}`;
    ctx.fillText(fitText(ctx, spec.title, w - 44), w / 2, 46);
    ctx.restore();
    if (spec.sub) {
      ctx.fillStyle = SOFT;
      ctx.font = `600 13px ${SANS}`;
      ctx.fillText(fitText(ctx, spec.sub, w - 40), w / 2, 68);
    }
  }

  const dashed = (y) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(59, 50, 39, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(w - 20, y);
    ctx.stroke();
    ctx.restore();
  };

  dashed(note ? (spec.sub ? 92 : 76) : 88);

  const rowHeight = spec.rowHeight ?? 31;
  const rowTop = note && spec.sub ? 124 : 122;
  const nameX = note ? 46 : 20;
  const items = spec.items ?? [];

  items.forEach(([rawName, rawValue = ''], index) => {
    const y = rowTop + index * rowHeight;
    if (note) {
      ctx.strokeStyle = 'rgba(59, 50, 39, 0.5)';
      ctx.lineWidth = 2;
      roundRect(ctx, 20, y - 15, 15, 15, 4);
      ctx.stroke();
      if (rnd() > 0.45) {
        ctx.beginPath();
        ctx.moveTo(23, y - 8);
        ctx.lineTo(26.5, y - 4);
        ctx.lineTo(33, y - 12);
        ctx.stroke();
      }
    }

    let valueWidth = 0;
    const valueMax = w - 20 - nameX - 62;
    if (rawValue) {
      let size = 17;
      ctx.font = `500 ${size}px ${SANS}`;
      while (ctx.measureText(rawValue).width > valueMax && size > 11) {
        size -= 1;
        ctx.font = `500 ${size}px ${SANS}`;
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = SOFT;
      ctx.fillText(fitText(ctx, rawValue, valueMax), w - 20, y);
      valueWidth = ctx.measureText(fitText(ctx, rawValue, valueMax)).width;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = `500 17px ${SANS}`;
    const nameMax = w - 20 - nameX - (valueWidth ? valueWidth + 12 : 0);
    ctx.fillText(fitText(ctx, rawName, nameMax), nameX, y);
  });

  let y = rowTop + items.length * rowHeight;

  if (spec.total) {
    y += 6;
    dashed(y);
    y += 32;
    const totalLabel = spec.total.label ?? 'TOTAL';
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = `700 19px ${SANS}`;
    ctx.fillText(totalLabel, 20, y);
    const labelWidth = ctx.measureText(totalLabel).width;

    const value = String(spec.total.value ?? '');
    const valueMax = w - 40 - labelWidth - 12;
    let size = 22;
    ctx.font = `700 ${size}px ${SANS}`;
    while (ctx.measureText(value).width > valueMax && size > 11) {
      size -= 1;
      ctx.font = `700 ${size}px ${SANS}`;
    }
    ctx.textAlign = 'right';
    ctx.fillText(value, w - 20, y);
    y += 28;
  } else {
    y += 2;
    dashed(y);
    y += 26;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = SOFT;
  ctx.save();
  tracking('3px');
  ctx.font = `600 12px ${SANS}`;
  ctx.fillText(fitText(ctx, spec.footer ?? 'THANK YOU', w - 48), w / 2, y);
  ctx.restore();

  if (spec.barcode !== false) {
    const barBottom = paperBottom - 16;
    const barTop = Math.max(y + 16, barBottom - 52);
    if (barBottom - barTop >= 22) {
      const region = 132;
      let bx = (w - region) / 2;
      ctx.fillStyle = INK;
      for (let i = 0; i < 34; i += 1) {
        const bw = 1.4 + rnd() * 3.6;
        if (i % 2 === 0) ctx.fillRect(bx, barTop, bw, barBottom - barTop);
        bx += bw + 1.1;
        if (bx > (w + region) / 2) break;
      }
    }
  }
}

export function buildReceiptSpecs({ entries = [], currency = 'IDR', todayKey }) {
  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt,
  );
  const today = sorted.filter((entry) => entry.date === todayKey);
  const weekStart = startOfWeekKey(todayKey);
  const week = sorted.filter((entry) => startOfWeekKey(entry.date) === weekStart);
  const monthKey = todayKey.slice(0, 7);
  const month = sorted.filter((entry) => entry.date.slice(0, 7) === monthKey);
  const year = sorted.filter((entry) => entry.date.slice(0, 4) === todayKey.slice(0, 4));

  const signed = (entry) =>
    `${entry.type === 'in' ? '+' : '−'}${formatMoney(entry.amount, currency)}`;
  const entryLabel = (entry) =>
    entry.note || (entry.type === 'in' ? 'Money in' : 'Money out');
  const shortDate = (key) => formatHistoryDate(key, todayKey).toUpperCase();

  const summary = (list) => {
    const totals = summarize(list);
    return {
      items: [
        ['Money in', `+${formatMoney(totals.in, currency)}`],
        ['Money out', `−${formatMoney(totals.out, currency)}`],
      ],
      total: { label: 'NET', value: formatNet(totals.net, currency) },
    };
  };

  const listRows = (list, limit, emptyLabel) => {
    if (!list.length) return { items: [[emptyLabel, '']], total: null };
    const rows = list.slice(0, limit).map((entry) => [entryLabel(entry), signed(entry)]);
    if (list.length > limit) rows.push([`+ ${list.length - limit} more`, '']);
    return { items: rows, total: null };
  };

  const weekLabel = () => {
    const start = dateFromKey(weekStart);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
    return `${format.format(start)} – ${format.format(end)}`.toUpperCase();
  };

  const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
    .format(dateFromKey(todayKey))
    .toUpperCase();

  const latest = sorted[0];

  return [
    // Back wall, tall receipt: today's summary.
    { title: 'TODAY', sub: shortDate(todayKey), ...summary(today), footer: 'LEMMECHECK' },
    // Back wall note: today's entries.
    {
      note: true,
      torn: false,
      barcode: false,
      rowHeight: 33,
      title: 'little notes',
      sub: shortDate(todayKey),
      ...listRows(today, 3, 'No entries yet'),
      footer: today.length ? 'TODAY ON THE WALL' : 'ADD ONE IN THE ROOM',
    },
    // Back wall, medium receipt: this week's summary.
    { title: 'THIS WEEK', sub: weekLabel(), ...summary(week), footer: 'LEMMECHECK' },
    // Back wall, short receipt: the latest entry.
    latest
      ? {
          title: latest.type === 'in' ? 'MONEY IN' : 'MONEY OUT',
          sub: shortDate(latest.date),
          items: [[entryLabel(latest), signed(latest)]],
          total: { label: 'TOTAL', value: signed(latest) },
          footer: 'THANK YOU',
        }
      : {
          title: 'LEMMECHECK',
          sub: 'NO ENTRIES YET',
          items: [['Add one in the room', '']],
          total: null,
          footer: 'ALL QUIET',
          barcode: false,
        },
    // Back wall, tall receipt: recent entries.
    { title: 'RECENT', sub: 'LATEST ENTRIES', ...listRows(sorted, 5, 'No entries yet'), footer: 'LEMMECHECK' },
    // Back wall note near the window: this month's summary.
    {
      note: true,
      torn: false,
      barcode: false,
      rowHeight: 33,
      title: 'this month',
      sub: monthLabel,
      ...summary(month),
      footer: 'LEMMECHECK',
    },
    // Left wall, short receipt: all-time summary.
    { title: 'ALL TIME', sub: 'EVERY RECEIPT', ...summary(sorted), footer: 'LEMMECHECK' },
    // Left wall note: this year's summary.
    {
      note: true,
      torn: false,
      barcode: false,
      rowHeight: 33,
      title: 'this year',
      sub: todayKey.slice(0, 4),
      ...summary(year),
      footer: 'LEMMECHECK',
    },
  ];
}
