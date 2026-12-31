import { useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, X } from 'lucide-react';
import { formatHistoryDate, formatLongDate } from '../lib/date.js';
import {
  CURRENCIES,
  formatMoney,
  formatNet,
  groupEntries,
  summarize,
} from '../lib/ledger.js';
import { useDialogFocus } from '../hooks/useDialogFocus.js';

const PERIODS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

function entryLabel(entry) {
  return entry.note || (entry.type === 'in' ? 'Money in' : 'Money out');
}

function EntryRow({ entry, onRemove, todayKey, showDate, currency }) {
  const moneyIn = entry.type === 'in';
  return (
    <li className={`ledger-entry ${moneyIn ? 'is-money-in' : 'is-money-out'}`}>
      <span className="ledger-sign" aria-hidden="true">
        {moneyIn ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
      </span>
      <span className="ledger-entry-main">
        <span className="ledger-entry-note">{entryLabel(entry)}</span>
        {showDate && (
          <span className="ledger-entry-date">{formatHistoryDate(entry.date, todayKey)}</span>
        )}
      </span>
      <span className="ledger-entry-amount tabular">
        {moneyIn ? '+' : '−'}
        {formatMoney(entry.amount, currency)}
      </span>
      <button
        type="button"
        className="ledger-delete"
        onClick={() => onRemove(entry.id)}
        aria-label={`Delete ${entryLabel(entry)}`}
      >
        <X size={14} />
      </button>
    </li>
  );
}

export default function ReceiptPanel({
  todayKey,
  entries,
  currency,
  onCurrencyChange,
  onAdd,
  onRemove,
  onClose,
  storageOk,
}) {
  const [tab, setTab] = useState('today');
  const [period, setPeriod] = useState('day');
  const [type, setType] = useState('in');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayKey);
  const panelRef = useRef(null);
  const amountRef = useRef(null);

  useDialogFocus(panelRef, onClose);

  const isRupiah = currency === 'IDR';
  const symbol = isRupiah ? 'Rp' : '$';

  const todayEntries = useMemo(
    () => entries.filter((entry) => entry.date === todayKey),
    [entries, todayKey],
  );
  const todayTotals = useMemo(() => summarize(todayEntries), [todayEntries]);
  const groups = useMemo(
    () => groupEntries(entries, period, todayKey),
    [entries, period, todayKey],
  );

  const numericAmount = Number.parseFloat(amount.replace(',', '.'));
  const canAdd = Number.isFinite(numericAmount) && numericAmount > 0;

  const inText = `+${formatMoney(todayTotals.in, currency)}`;
  const outText = `−${formatMoney(todayTotals.out, currency)}`;
  const netText = formatNet(todayTotals.net, currency);
  const statClass = (text) => (text.length > 13 ? 'is-xlong' : text.length > 10 ? 'is-long' : '');

  const handleAmountChange = (event) => {
    const next = event.target.value.replace(',', '.');
    const pattern = isRupiah ? /^\d{0,9}$/ : /^\d{0,7}(\.\d{0,2})?$/;
    if (pattern.test(next)) setAmount(next);
  };

  const handleCurrency = (next) => {
    if (next === currency) return;
    onCurrencyChange(next);
    setAmount('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canAdd) return;
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayKey;
    const value = isRupiah ? Math.round(numericAmount) : Math.round(numericAmount * 100) / 100;
    const added = onAdd({ type, amount: value, note, date: cleanDate });
    if (!added) return;
    setAmount('');
    setNote('');
    if (cleanDate !== todayKey) {
      setTab('history');
      setPeriod('day');
    }
    amountRef.current?.focus();
  };

  const handleTabKeys = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = tab === 'today' ? 'history' : 'today';
    setTab(next);
    window.requestAnimationFrame(() => {
      document.getElementById(`receipt-tab-${next}`)?.focus();
    });
  };

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <section
        ref={panelRef}
        className="sheet receipt-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
        tabIndex={-1}
      >
        <header className="sheet-head">
          <div>
            <p className="sheet-date">Money in and out</p>
            <h2 id="receipt-title" className="sheet-title">
              Receipts
            </h2>
          </div>
          <div className="sheet-actions">
            <div className="currency-switch" role="group" aria-label="Currency">
              {CURRENCIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`currency-button ${currency === item.id ? 'is-active' : ''}`}
                  aria-pressed={currency === item.id}
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => handleCurrency(item.id)}
                >
                  {item.symbol}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="icon-button"
              data-autofocus
              onClick={onClose}
              aria-label="Close receipts"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="tabs" role="tablist" aria-label="Receipt view">
          <button
            type="button"
            role="tab"
            id="receipt-tab-today"
            aria-selected={tab === 'today'}
            aria-controls="receipt-panel-today"
            tabIndex={tab === 'today' ? 0 : -1}
            className={`tab ${tab === 'today' ? 'is-active' : ''}`}
            onClick={() => setTab('today')}
            onKeyDown={handleTabKeys}
          >
            Today
            {todayEntries.length > 0 && <span className="tab-count">{todayEntries.length}</span>}
          </button>
          <button
            type="button"
            role="tab"
            id="receipt-tab-history"
            aria-selected={tab === 'history'}
            aria-controls="receipt-panel-history"
            tabIndex={tab === 'history' ? 0 : -1}
            className={`tab ${tab === 'history' ? 'is-active' : ''}`}
            onClick={() => setTab('history')}
            onKeyDown={handleTabKeys}
          >
            History
            {entries.length > 0 && <span className="tab-count">{entries.length}</span>}
          </button>
        </div>

        {tab === 'today' ? (
          <div
            className="tab-panel"
            id="receipt-panel-today"
            role="tabpanel"
            aria-labelledby="receipt-tab-today"
          >
            <div className="ledger-summary">
              <div className="ledger-stat">
                <span className="ledger-stat-label">In</span>
                <span className={`ledger-stat-value is-money-in tabular ${statClass(inText)}`}>
                  {inText}
                </span>
              </div>
              <div className="ledger-stat">
                <span className="ledger-stat-label">Out</span>
                <span className={`ledger-stat-value is-money-out tabular ${statClass(outText)}`}>
                  {outText}
                </span>
              </div>
              <div className="ledger-stat">
                <span className="ledger-stat-label">Net</span>
                <span className={`ledger-stat-value tabular ${statClass(netText)}`}>
                  {netText}
                </span>
              </div>
            </div>

            <form className="ledger-form" onSubmit={handleSubmit}>
              <div className="ledger-type" role="group" aria-label="Money direction">
                <button
                  type="button"
                  className={`ledger-type-button is-money-in ${type === 'in' ? 'is-active' : ''}`}
                  aria-pressed={type === 'in'}
                  onClick={() => setType('in')}
                >
                  Money in
                </button>
                <button
                  type="button"
                  className={`ledger-type-button is-money-out ${type === 'out' ? 'is-active' : ''}`}
                  aria-pressed={type === 'out'}
                  onClick={() => setType('out')}
                >
                  Money out
                </button>
              </div>
              <div className="ledger-fields">
                <label className="ledger-amount-field">
                  <span aria-hidden="true">{symbol}</span>
                  <input
                    ref={amountRef}
                    type="text"
                    inputMode={isRupiah ? 'numeric' : 'decimal'}
                    value={amount}
                    onChange={handleAmountChange}
                    placeholder={isRupiah ? '0' : '0.00'}
                    aria-label={`Amount in ${isRupiah ? 'Rupiah' : 'US Dollars'}`}
                    autoComplete="off"
                  />
                </label>
                <input
                  className="ledger-note-input"
                  type="text"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="What was it for?"
                  aria-label="Note"
                  maxLength={60}
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="add-button ledger-add"
                  disabled={!canAdd}
                  aria-label="Add receipt entry"
                >
                  <Plus size={20} strokeWidth={2.4} />
                </button>
              </div>
              <label className="ledger-date-field">
                <span>Day</span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value || todayKey)}
                  aria-label="Day of this entry"
                />
              </label>
            </form>

            {todayEntries.length === 0 ? (
              <div className="empty ledger-empty">
                <p className="empty-title">A blank receipt.</p>
                <p className="empty-copy">
                  Add money in or out to start today's page. History sorts it by day, week, month
                  and year.
                </p>
              </div>
            ) : (
              <ul className="ledger-list">
                {todayEntries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    onRemove={onRemove}
                    todayKey={todayKey}
                    showDate={false}
                    currency={currency}
                  />
                ))}
              </ul>
            )}

            <p className="sheet-foot">
              {storageOk
                ? 'Saved on this device.'
                : 'Private mode: receipts clear when you close the tab.'}
            </p>
          </div>
        ) : (
          <div
            className="tab-panel"
            id="receipt-panel-history"
            role="tabpanel"
            aria-labelledby="receipt-tab-history"
          >
            <div className="period-switch" role="group" aria-label="Group history by">
              {PERIODS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`period-button ${period === item.id ? 'is-active' : ''}`}
                  aria-pressed={period === item.id}
                  onClick={() => setPeriod(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {groups.length === 0 ? (
              <div className="empty ledger-empty">
                <p className="empty-title">No receipts yet.</p>
                <p className="empty-copy">
                  Money you add will collect here, ready to sort by day, week, month or year.
                </p>
              </div>
            ) : (
              <div className="ledger-groups">
                {groups.map((group) => (
                  <section className="ledger-group" key={group.key}>
                    <header className="ledger-group-head">
                      <div className="ledger-group-title">
                        <h3>{group.label}</h3>
                        <span>
                          {group.entries.length} {group.entries.length === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>
                      <div className="ledger-group-totals tabular">
                        <span className="is-money-in">
                          +{formatMoney(group.totals.in, currency)}
                        </span>
                        <span className="is-money-out">
                          −{formatMoney(group.totals.out, currency)}
                        </span>
                        <span className="ledger-group-net">
                          Net {formatNet(group.totals.net, currency)}
                        </span>
                      </div>
                    </header>
                    <ul>
                      {group.entries.map((entry) => (
                        <EntryRow
                          key={entry.id}
                          entry={entry}
                          onRemove={onRemove}
                          todayKey={todayKey}
                          showDate={period !== 'day'}
                          currency={currency}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}

            <p className="sheet-foot">Each entry stays on this device.</p>
          </div>
        )}
      </section>
    </>
  );
}
