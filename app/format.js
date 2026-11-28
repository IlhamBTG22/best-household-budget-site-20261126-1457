// Formatting helpers: money (rupiah base, optional US-dollar display),
// dates and small text utilities. Pure functions, no state of their own.

const idrFmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const usdFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Format an amount held in rupiah. `settings` is { currency, rate }. */
export function money(idr, settings) {
  if (settings.currency === 'USD') {
    return '$' + usdFmt.format(idr / settings.rate);
  }
  return 'Rp' + idrFmt.format(Math.round(idr));
}

/** Compact money for chart labels, e.g. Rp12,5jt or $1.2k. */
export function moneyShort(idr, settings) {
  if (settings.currency === 'USD') {
    const v = idr / settings.rate;
    if (Math.abs(v) >= 1000) return '$' + (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return '$' + Math.round(v);
  }
  const v = idr;
  if (Math.abs(v) >= 1e9) return 'Rp' + trimZero(v / 1e9) + 'M';
  if (Math.abs(v) >= 1e6) return 'Rp' + trimZero(v / 1e6) + 'jt';
  if (Math.abs(v) >= 1e3) return 'Rp' + trimZero(v / 1e3) + 'rb';
  return 'Rp' + Math.round(v);
}

function trimZero(v) {
  return v.toFixed(1).replace(/\.0$/, '').replace('.', ',');
}

/** Convert a value typed in the display currency back to rupiah. */
export function toIdr(displayValue, settings) {
  const n = Number(displayValue);
  if (!Number.isFinite(n)) return 0;
  return settings.currency === 'USD' ? Math.round(n * settings.rate) : Math.round(n);
}

/** Convert rupiah to the number shown in a form field (display currency). */
export function fromIdr(idr, settings) {
  if (settings.currency === 'USD') return Math.round((idr / settings.rate) * 100) / 100;
  return Math.round(idr);
}

export function percent(part, whole) {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

/** "2026-11" -> "November 2026" */
export function monthName(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

/** "2026-11" -> "Nov" (for chart axes) */
export function monthShort(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short' });
}

/** "2026-11-28" -> "28 Nov 2026" */
export function dateLabel(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function todayIso() {
  const t = new Date();
  return toIso(t.getFullYear(), t.getMonth() + 1, t.getDate());
}

export function toIso(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function monthKeyOf(iso) {
  return iso.slice(0, 7);
}

export function currentMonthKey() {
  return monthKeyOf(todayIso());
}

/** Shift a "YYYY-MM" key by whole months. */
export function shiftMonth(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** The last `count` month keys ending at `endKey`, oldest first. */
export function lastMonths(endKey, count) {
  const out = [];
  for (let i = count - 1; i >= 0; i--) out.push(shiftMonth(endKey, -i));
  return out;
}

/** Escape text for safe interpolation into HTML. */
export function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
