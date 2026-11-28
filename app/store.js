// The ledger store: holds the whole state, persists it to local storage,
// and answers the questions the views ask (month totals, category sums,
// budget standing, bill status). Amounts are always rupiah integers.

import { seedState, categoryGroup } from './seed.js';
import { monthKeyOf } from './format.js';

const STORAGE_KEY = 'nestledger-v1';

let state = null;
let seq = 100000;

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1 && Array.isArray(parsed.transactions)) {
        state = parsed;
        return state;
      }
    }
  } catch {
    // Corrupt or unavailable storage: fall through to the sample data.
  }
  state = seedState();
  saveState();
  return state;
}

export function getState() {
  return state;
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the site still works for this session.
  }
}

export function resetToSample() {
  state = seedState();
  saveState();
}

export function clearAll() {
  state = {
    version: 1,
    settings: state.settings,
    transactions: [],
    budgets: {},
    goals: [],
    bills: [],
  };
  saveState();
}

export function replaceState(next) {
  if (!next || next.version !== 1 || !Array.isArray(next.transactions)) return false;
  state = next;
  saveState();
  return true;
}

function newId(prefix) {
  return prefix + (++seq).toString(36) + Date.now().toString(36).slice(-4);
}

/* ---------- transactions ---------- */

export function addTransaction(tx) {
  state.transactions.push({ ...tx, id: newId('tx') });
  sortTransactions();
  saveState();
}

export function updateTransaction(id, patch) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  Object.assign(tx, patch);
  sortTransactions();
  saveState();
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveState();
}

function sortTransactions() {
  state.transactions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
}

/** Transactions of one month, newest first. */
export function monthTransactions(monthKey) {
  return state.transactions.filter((t) => monthKeyOf(t.date) === monthKey).reverse();
}

export function monthTotals(monthKey) {
  let income = 0;
  let spending = 0;
  for (const t of state.transactions) {
    if (monthKeyOf(t.date) !== monthKey) continue;
    if (t.type === 'income') income += t.amount;
    else spending += t.amount;
  }
  return { income, spending, net: income - spending };
}

/** Spending per expense category for a month: [{ name, total }] desc. */
export function spendingByCategory(monthKey) {
  const sums = new Map();
  for (const t of state.transactions) {
    if (t.type !== 'expense' || monthKeyOf(t.date) !== monthKey) continue;
    sums.set(t.category, (sums.get(t.category) || 0) + t.amount);
  }
  return [...sums.entries()]
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);
}

/** Needs / Wants / Savings split of a month, for the 50/30/20 check. */
export function needsWantsSavings(monthKey) {
  const { income, spending } = monthTotals(monthKey);
  let needs = 0;
  let wants = 0;
  for (const t of state.transactions) {
    if (t.type !== 'expense' || monthKeyOf(t.date) !== monthKey) continue;
    if (categoryGroup(t.category) === 'Needs') needs += t.amount;
    else wants += t.amount;
  }
  return { income, needs, wants, savings: income - spending };
}

/* ---------- budgets ---------- */

export function setBudget(category, limitIdr) {
  if (limitIdr > 0) state.budgets[category] = limitIdr;
  else delete state.budgets[category];
  saveState();
}

/* ---------- goals ---------- */

export function addGoal(goal) {
  state.goals.push({ ...goal, id: newId('goal'), saved: 0 });
  saveState();
}

export function addToGoal(id, amountIdr) {
  const goal = state.goals.find((g) => g.id === id);
  if (!goal) return;
  goal.saved = Math.max(0, goal.saved + amountIdr);
  saveState();
}

export function deleteGoal(id) {
  state.goals = state.goals.filter((g) => g.id !== id);
  saveState();
}

/* ---------- bills ---------- */

export function addBill(bill) {
  state.bills.push({ ...bill, id: newId('bill'), paidMonths: [] });
  saveState();
}

export function deleteBill(id) {
  state.bills = state.bills.filter((b) => b.id !== id);
  saveState();
}

export function toggleBillPaid(id, monthKey) {
  const bill = state.bills.find((b) => b.id === id);
  if (!bill) return;
  const i = bill.paidMonths.indexOf(monthKey);
  if (i >= 0) bill.paidMonths.splice(i, 1);
  else bill.paidMonths.push(monthKey);
  saveState();
}

/** Bills with their standing in a month: paid, due soon, or overdue. */
export function billsForMonth(monthKey, todayDay) {
  return state.bills
    .map((b) => ({
      ...b,
      paid: b.paidMonths.includes(monthKey),
      overdue: !b.paidMonths.includes(monthKey) && todayDay !== null && b.dueDay < todayDay,
    }))
    .sort((a, b) => a.dueDay - b.dueDay);
}

/* ---------- CSV ---------- */

export function transactionsToCsv() {
  const lines = ['date,type,category,note,amount_idr'];
  for (const t of state.transactions) {
    lines.push([t.date, t.type, csvCell(t.category), csvCell(t.note), t.amount].join(','));
  }
  return lines.join('\n') + '\n';
}

function csvCell(s) {
  const v = String(s ?? '');
  return /[",\n]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v;
}

/** Parse CSV text in the export format. Returns { added, skipped }. */
export function importCsv(text) {
  const rows = parseCsv(text);
  let added = 0;
  let skipped = 0;
  for (const row of rows) {
    if (row.length < 5) { skipped++; continue; }
    const [date, type, category, note, amountRaw] = row;
    const amount = Math.round(Number(String(amountRaw).replace(/[^0-9.-]/g, '')));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (type !== 'income' && type !== 'expense') || !category || !(amount > 0)) {
      skipped++;
      continue;
    }
    state.transactions.push({ id: newId('tx'), date, type, category, note: note || '', amount });
    added++;
  }
  sortTransactions();
  saveState();
  return { added, skipped };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.length > 1 || row[0] !== '') rows.push(row);
  // Drop the header row when it matches the export header.
  if (rows.length && rows[0][0] === 'date' && rows[0][1] === 'type') rows.shift();
  return rows;
}
