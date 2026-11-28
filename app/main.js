// NestLedger entry point: loads the ledger, routes between pages by hash,
// renders each view, draws its charts and wires every control.

import {
  addBill, addGoal, addToGoal, addTransaction, clearAll, deleteBill, deleteGoal,
  deleteTransaction, getState, importCsv, loadState, replaceState, resetToSample,
  saveState, setBudget, toggleBillPaid, transactionsToCsv, updateTransaction,
} from './store.js';
import {
  billsView, budgetView, categoryOptions, dashboardChartData, dashboardView,
  goalsView, settingsView, transactionsView,
} from './views.js';
import { drawDonut, drawGroupedBars } from './charts.js';
import {
  currentMonthKey, fromIdr, money, moneyShort, monthName, shiftMonth, toIdr,
} from './format.js';

loadState();

const viewEl = document.getElementById('view');
const monthLabelEl = document.getElementById('month-label');

let viewingMonth = currentMonthKey();
let filters = { q: '', month: viewingMonth, type: 'all', category: 'all' };
let notice = null; // { kind: 'ok' | 'err', text } shown once at the top of the next render

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  return ['transactions', 'budget', 'goals', 'bills', 'settings'].includes(hash) ? hash : 'dashboard';
}

function render() {
  const page = route();
  document.querySelectorAll('.nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === page);
  });
  monthLabelEl.textContent = monthName(viewingMonth);

  let html = '';
  if (page === 'dashboard') html = dashboardView(viewingMonth);
  else if (page === 'transactions') html = transactionsView(viewingMonth, filters);
  else if (page === 'budget') html = budgetView(viewingMonth);
  else if (page === 'goals') html = goalsView();
  else if (page === 'bills') html = billsView(viewingMonth);
  else if (page === 'settings') html = settingsView();

  viewEl.innerHTML = (notice ? `<div class="notice ${notice.kind}" role="status">${notice.text}</div>` : '') + html;
  notice = null;

  if (page === 'dashboard') drawDashboardCharts();
  if (page === 'transactions') fillCategoryOptions();
}

function drawDashboardCharts() {
  const s = getState().settings;
  const { slices, groups } = dashboardChartData(viewingMonth);
  const donut = document.getElementById('donut');
  const trend = document.getElementById('trend');
  if (donut) {
    const total = slices.reduce((a, x) => a + x.value, 0);
    drawDonut(donut, slices, { value: money(total, s), caption: 'total spending' });
  }
  if (trend) drawGroupedBars(trend, groups, (v) => moneyShort(v, s));
}

function fillCategoryOptions(selected) {
  const typeEl = document.getElementById('tx-type');
  const catEl = document.getElementById('tx-category');
  if (!typeEl || !catEl) return;
  catEl.innerHTML = categoryOptions(typeEl.value, selected || catEl.value);
}

/* ---------- month picker ---------- */

document.getElementById('month-prev').addEventListener('click', () => {
  viewingMonth = shiftMonth(viewingMonth, -1);
  if (filters.month !== 'all') filters.month = viewingMonth;
  render();
});
document.getElementById('month-next').addEventListener('click', () => {
  viewingMonth = shiftMonth(viewingMonth, 1);
  if (filters.month !== 'all') filters.month = viewingMonth;
  render();
});

/* ---------- downloads ---------- */

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- clicks (delegated) ---------- */

viewEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const s = getState().settings;

  if (action === 'delete-tx') {
    deleteTransaction(id);
    notice = { kind: 'ok', text: 'Transaction deleted.' };
    render();
  } else if (action === 'edit-tx') {
    const tx = getState().transactions.find((t) => t.id === id);
    if (!tx) return;
    const form = document.getElementById('tx-form');
    form.elements.txid.value = tx.id;
    form.elements.date.value = tx.date;
    form.elements.type.value = tx.type;
    fillCategoryOptions(tx.category);
    form.elements.note.value = tx.note;
    form.elements.amount.value = fromIdr(tx.amount, s);
    document.getElementById('tx-form-title').textContent = 'Edit transaction';
    document.getElementById('tx-submit').textContent = 'Save changes';
    document.getElementById('tx-cancel').hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (action === 'export-csv') {
    download('nestledger-transactions.csv', transactionsToCsv(), 'text/csv');
    notice = { kind: 'ok', text: 'Transactions exported as CSV.' };
    render();
  } else if (action === 'export-json') {
    download('nestledger-backup.json', JSON.stringify(getState(), null, 2), 'application/json');
    notice = { kind: 'ok', text: 'Backup downloaded. Keep it somewhere safe.' };
    render();
  } else if (action === 'delete-goal') {
    if (confirm('Delete this goal? Its saved amount record goes with it.')) {
      deleteGoal(id);
      notice = { kind: 'ok', text: 'Goal deleted.' };
      render();
    }
  } else if (action === 'toggle-bill') {
    toggleBillPaid(id, viewingMonth);
    render();
  } else if (action === 'delete-bill') {
    if (confirm('Delete this recurring bill?')) {
      deleteBill(id);
      notice = { kind: 'ok', text: 'Bill deleted.' };
      render();
    }
  } else if (action === 'reset-sample') {
    if (confirm('Replace everything with the sample household data? Your current figures will be lost.')) {
      resetToSample();
      viewingMonth = currentMonthKey();
      filters = { q: '', month: viewingMonth, type: 'all', category: 'all' };
      notice = { kind: 'ok', text: 'Sample data restored.' };
      render();
    }
  } else if (action === 'clear-all') {
    if (confirm('Clear every transaction, budget, goal and bill? This cannot be undone.')) {
      clearAll();
      notice = { kind: 'ok', text: 'Ledger cleared. Start fresh from Transactions.' };
      render();
    }
  }
});

/* ---------- form submits (delegated) ---------- */

viewEl.addEventListener('submit', (e) => {
  const form = e.target;
  const formId = form.getAttribute('id'); // form.id can be shadowed by a control named "id"
  const s = getState().settings;
  e.preventDefault();
  const data = new FormData(form);

  if (formId === 'tx-form') {
    const tx = {
      date: data.get('date'),
      type: data.get('type'),
      category: data.get('category'),
      note: String(data.get('note') || '').trim(),
      amount: toIdr(data.get('amount'), s),
    };
    if (!tx.date || !(tx.amount > 0)) {
      notice = { kind: 'err', text: 'Please give the transaction a date and an amount above zero.' };
      render();
      return;
    }
    const id = data.get('txid');
    if (id) {
      updateTransaction(id, tx);
      notice = { kind: 'ok', text: 'Transaction updated.' };
    } else {
      addTransaction(tx);
      notice = { kind: 'ok', text: `Added: ${tx.note || tx.category} — ${money(tx.amount, s)}.` };
    }
    render();
  } else if (formId === 'goal-form') {
    const target = toIdr(data.get('target'), s);
    if (!(target > 0)) {
      notice = { kind: 'err', text: 'Give the goal a target above zero.' };
      render();
      return;
    }
    const colors = ['#0f766e', '#d97706', '#2563eb', '#db2777', '#7c3aed', '#0891b2'];
    addGoal({
      name: String(data.get('name') || 'Goal').trim() || 'Goal',
      target,
      deadline: data.get('deadline'),
      color: colors[getState().goals.length % colors.length],
    });
    notice = { kind: 'ok', text: 'Goal created.' };
    render();
  } else if (form.classList.contains('goal-add')) {
    const amount = toIdr(data.get('amount'), s);
    if (amount > 0) {
      addToGoal(form.dataset.id, amount);
      notice = { kind: 'ok', text: `Added ${money(amount, s)} to the goal.` };
    }
    render();
  } else if (formId === 'bill-form') {
    const amount = toIdr(data.get('amount'), s);
    const dueDay = Math.min(31, Math.max(1, Number(data.get('dueDay')) || 1));
    if (!(amount > 0)) {
      notice = { kind: 'err', text: 'Give the bill an amount above zero.' };
      render();
      return;
    }
    addBill({
      name: String(data.get('name') || 'Bill').trim() || 'Bill',
      amount,
      dueDay,
      category: data.get('category'),
    });
    notice = { kind: 'ok', text: 'Bill added.' };
    render();
  } else if (formId === 'currency-form') {
    const rate = Number(data.get('rate'));
    getState().settings = {
      currency: data.get('currency') === 'USD' ? 'USD' : 'IDR',
      rate: rate > 0 ? rate : 16000,
    };
    saveState();
    notice = { kind: 'ok', text: 'Currency saved. Every figure now shows in ' + (getState().settings.currency === 'USD' ? 'US dollars.' : 'rupiah.') };
    render();
  }
});

/* ---------- changes (delegated): filters, budget inputs, file inputs ---------- */

viewEl.addEventListener('change', (e) => {
  const el = e.target;
  const s = getState().settings;

  if (el.id === 'tx-type') {
    fillCategoryOptions();
  } else if (el.id === 'tx-cancel') {
    // handled by click below; change never fires for buttons
  } else if (el.closest('#tx-filters')) {
    const form = document.getElementById('tx-filters');
    const data = new FormData(form);
    filters = {
      q: String(data.get('q') || ''),
      month: String(data.get('month') || 'all'),
      type: String(data.get('type') || 'all'),
      category: String(data.get('category') || 'all'),
    };
    render();
    const search = document.getElementById('f-q');
    if (search && el.id === 'f-q') {
      search.focus();
      search.setSelectionRange(search.value.length, search.value.length);
    }
  } else if (el.classList.contains('budget-input')) {
    setBudget(el.dataset.category, toIdr(el.value, s));
    render();
  } else if (el.id === 'import-file' && el.files[0]) {
    el.files[0].text().then((text) => {
      const { added, skipped } = importCsv(text);
      notice = added
        ? { kind: 'ok', text: `Imported ${added} transactions${skipped ? ` (${skipped} rows skipped)` : ''}.` }
        : { kind: 'err', text: 'No transactions imported — the file needs columns: date,type,category,note,amount_idr.' };
      render();
    });
  } else if (el.id === 'restore-file' && el.files[0]) {
    el.files[0].text().then((text) => {
      let ok = false;
      try { ok = replaceState(JSON.parse(text)); } catch { ok = false; }
      notice = ok
        ? { kind: 'ok', text: 'Backup restored.' }
        : { kind: 'err', text: 'That file is not a NestLedger backup.' };
      render();
    });
  }
});

viewEl.addEventListener('click', (e) => {
  if (e.target.id === 'tx-cancel') render();
});

/* ---------- routing + resize ---------- */

window.addEventListener('hashchange', render);

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (route() === 'dashboard') drawDashboardCharts();
  }, 150);
});

render();
