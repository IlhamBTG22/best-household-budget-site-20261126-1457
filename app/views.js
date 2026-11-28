// Page renderers: each returns the HTML for one route. main.js drops the
// HTML into #view, then draws the canvases and wires the controls.
// All amounts arrive in rupiah and are formatted through format.js.

import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, categoryColor, categoryGroup } from './seed.js';
import {
  billsForMonth, getState, monthTotals, monthTransactions, needsWantsSavings, spendingByCategory,
} from './store.js';
import {
  dateLabel, esc, fromIdr, lastMonths, money, monthName, monthShort, percent, todayIso,
} from './format.js';

function settings() {
  return getState().settings;
}

function barClass(spent, limit) {
  if (!limit) return '';
  if (spent > limit) return 'over';
  if (spent >= limit * 0.85) return 'near';
  return '';
}

function budgetBar(spent, limit) {
  const pct = limit ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
  return `<div class="bar" role="img" aria-label="${pct}% of budget used"><i class="${barClass(spent, limit)}" style="width:${pct}%"></i></div>`;
}

/* ---------------- Dashboard ---------------- */

export function dashboardView(monthKey) {
  const s = settings();
  const { income, spending, net } = monthTotals(monthKey);
  const rate = income ? Math.round((net / income) * 100) : 0;
  const byCat = spendingByCategory(monthKey);
  const topCats = byCat.slice(0, 6);
  const otherTotal = byCat.slice(6).reduce((sum, c) => sum + c.total, 0);

  const budgets = getState().budgets;
  const watch = byCat
    .filter((c) => budgets[c.name])
    .map((c) => ({ ...c, limit: budgets[c.name], pct: percent(c.total, budgets[c.name]) }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 5);

  const today = todayIso();
  const isCurrent = monthKey === today.slice(0, 7);
  const bills = billsForMonth(monthKey, isCurrent ? Number(today.slice(8, 10)) : null);
  const unpaid = bills.filter((b) => !b.paid);

  const split = needsWantsSavings(monthKey);
  const splitPct = (v) => (split.income ? Math.max(0, Math.round((v / split.income) * 100)) : 0);

  return `
  <div class="page-head">
    <div><h1>Dashboard</h1><p class="sub">${monthName(monthKey)} at a glance</p></div>
    <span class="spacer"></span>
    <a class="btn ghost small" href="#/transactions">Add a transaction</a>
  </div>

  <section class="grid grid-4" aria-label="Month summary">
    <div class="card stat"><p class="label">Income</p><p class="value">${money(income, s)}</p><p class="hint">${monthTransactions(monthKey).filter((t) => t.type === 'income').length} income entries</p></div>
    <div class="card stat"><p class="label">Spending</p><p class="value">${money(spending, s)}</p><p class="hint">${monthTransactions(monthKey).filter((t) => t.type === 'expense').length} expense entries</p></div>
    <div class="card stat ${net >= 0 ? 'pos' : 'neg'}"><p class="label">Net saved</p><p class="value">${money(net, s)}</p><p class="hint">${net >= 0 ? 'Kept from this month\u2019s income' : 'Spending passed income'}</p></div>
    <div class="card stat"><p class="label">Savings rate</p><p class="value">${rate}%</p><p class="hint">Guide: aim for 20% or more</p></div>
  </section>

  <section class="grid grid-main" style="margin-top:1rem">
    <div class="card">
      <h2>Spending by category</h2>
      <canvas class="chart" id="donut" aria-label="Donut chart of spending by category"></canvas>
      <ul class="legend">
        ${topCats.map((c) => `<li><span><span class="dot" style="background:${categoryColor(c.name)}"></span>${esc(c.name)}</span><span class="amt">${money(c.total, s)}</span></li>`).join('')}
        ${otherTotal ? `<li><span><span class="dot" style="background:#94a3b8"></span>Other</span><span class="amt">${money(otherTotal, s)}</span></li>` : ''}
      </ul>
    </div>
    <div class="card">
      <h2>Budget watch</h2>
      ${watch.length ? watch.map((c) => `
        <div style="margin-bottom:.85rem">
          <div style="display:flex;justify-content:space-between;gap:.6rem">
            <span><span class="dot" style="background:${categoryColor(c.name)}"></span>${esc(c.name)}</span>
            <span><strong>${money(c.total, s)}</strong> <span style="color:var(--muted)">of ${money(c.limit, s)}</span></span>
          </div>
          ${budgetBar(c.total, c.limit)}
          <p class="kbd-note" style="margin:.25rem 0 0">${c.pct}% used${c.total > c.limit ? ' — over budget' : ''}</p>
        </div>`).join('') : '<p class="empty">No budgets set yet. Set monthly limits on the Budget page.</p>'}
      <p style="margin:.4rem 0 0"><a href="#/budget">Open the budget planner &rarr;</a></p>
    </div>
  </section>

  <section class="card" style="margin-top:1rem">
    <h2>Last 6 months — income vs spending</h2>
    <canvas class="chart" id="trend" aria-label="Bar chart of income and spending for the last six months"></canvas>
  </section>

  <section class="grid grid-2" style="margin-top:1rem">
    <div class="card">
      <h2>Bills still to pay</h2>
      ${unpaid.length ? `<table><thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th></tr></thead><tbody>
        ${unpaid.map((b) => `<tr><td>${esc(b.name)} ${b.overdue ? '<span class="chip bad">overdue</span>' : ''}</td><td>day ${b.dueDay}</td><td class="num">${money(b.amount, s)}</td></tr>`).join('')}
      </tbody></table>` : '<p class="empty">Every bill for this month is marked paid.</p>'}
      <p style="margin:.5rem 0 0"><a href="#/bills">Manage bills &rarr;</a></p>
    </div>
    <div class="card">
      <h2>Savings goals</h2>
      ${getState().goals.length ? getState().goals.map((g) => `
        <div style="margin-bottom:.8rem">
          <div style="display:flex;justify-content:space-between;gap:.6rem">
            <span><span class="dot" style="background:${g.color}"></span>${esc(g.name)}</span>
            <span><strong>${money(g.saved, s)}</strong> <span style="color:var(--muted)">of ${money(g.target, s)}</span></span>
          </div>
          <div class="bar"><i style="width:${Math.min(100, percent(g.saved, g.target))}%;background:${g.color}"></i></div>
        </div>`).join('') : '<p class="empty">No goals yet.</p>'}
      <p style="margin:.4rem 0 0"><a href="#/goals">Open goals &rarr;</a></p>
    </div>
  </section>

  <section class="card" style="margin-top:1rem">
    <h2>The 50/30/20 check</h2>
    <p class="sub" style="color:var(--muted)">A common budgeting guide: about 50% of income on needs, 30% on wants, 20% saved. Here is this month:</p>
    <div class="splitbar" aria-label="Needs, wants and savings split">
      <i style="width:${splitPct(split.needs)}%;background:#0f766e"></i>
      <i style="width:${splitPct(split.wants)}%;background:#d97706"></i>
      <i style="width:${splitPct(Math.max(0, split.savings))}%;background:#2563eb"></i>
    </div>
    <div class="split-legend">
      <span><span class="dot" style="background:#0f766e"></span>Needs ${splitPct(split.needs)}% <span style="color:var(--muted)">(guide 50%)</span></span>
      <span><span class="dot" style="background:#d97706"></span>Wants ${splitPct(split.wants)}% <span style="color:var(--muted)">(guide 30%)</span></span>
      <span><span class="dot" style="background:#2563eb"></span>Saved ${splitPct(split.savings)}% <span style="color:var(--muted)">(guide 20%)</span></span>
    </div>
  </section>`;
}

/** Data for the dashboard charts, drawn by main.js after render. */
export function dashboardChartData(monthKey) {
  const byCat = spendingByCategory(monthKey);
  const slices = byCat.slice(0, 6).map((c) => ({ label: c.name, value: c.total, color: categoryColor(c.name) }));
  const other = byCat.slice(6).reduce((sum, c) => sum + c.total, 0);
  if (other) slices.push({ label: 'Other', value: other, color: '#94a3b8' });
  const groups = lastMonths(monthKey, 6).map((k) => {
    const t = monthTotals(k);
    return { label: monthShort(k), income: t.income, spending: t.spending };
  });
  return { slices, groups };
}

/* ---------------- Transactions ---------------- */

export function transactionsView(monthKey, filters) {
  const s = settings();
  const all = getState().transactions;
  const months = [...new Set(all.map((t) => t.date.slice(0, 7)))].sort().reverse();
  const cats = [...EXPENSE_CATEGORIES.map((c) => c.name), ...INCOME_CATEGORIES];

  let rows = [...all].reverse();
  if (filters.month !== 'all') rows = rows.filter((t) => t.date.startsWith(filters.month));
  if (filters.type !== 'all') rows = rows.filter((t) => t.type === filters.type);
  if (filters.category !== 'all') rows = rows.filter((t) => t.category === filters.category);
  if (filters.q) {
    const q = filters.q.toLowerCase();
    rows = rows.filter((t) => (t.note + ' ' + t.category).toLowerCase().includes(q));
  }
  const sumIn = rows.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const sumOut = rows.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);

  return `
  <div class="page-head">
    <div><h1>Transactions</h1><p class="sub">Every rupiah in and out, newest first</p></div>
    <span class="spacer"></span>
    <button class="btn ghost small" type="button" data-action="export-csv">Export CSV</button>
    <label class="btn ghost small" for="import-file" style="cursor:pointer">Import CSV</label>
    <input id="import-file" type="file" accept=".csv,text/csv" hidden>
  </div>

  <section class="card" aria-label="Add or edit a transaction">
    <h2 id="tx-form-title">Add a transaction</h2>
    <form id="tx-form">
      <input type="hidden" name="txid" value="">
      <div class="row">
        <div class="field"><label for="tx-date">Date</label><input id="tx-date" name="date" type="date" required value="${todayIso()}"></div>
        <div class="field"><label for="tx-type">Type</label>
          <select id="tx-type" name="type"><option value="expense">Expense</option><option value="income">Income</option></select></div>
        <div class="field"><label for="tx-category">Category</label><select id="tx-category" name="category"></select></div>
        <div class="field"><label for="tx-amount">Amount (${s.currency === 'USD' ? 'US dollars' : 'rupiah'})</label><input id="tx-amount" name="amount" type="number" min="0" step="any" required placeholder="0"></div>
        <div class="field" style="flex:2 1 220px"><label for="tx-note">Note</label><input id="tx-note" name="note" type="text" placeholder="What was it for?"></div>
      </div>
      <div class="form-actions">
        <button class="btn" type="submit" id="tx-submit">Add transaction</button>
        <button class="btn ghost" type="button" id="tx-cancel" hidden>Cancel edit</button>
        <span class="form-note">Amounts are stored in rupiah${s.currency === 'USD' ? ` and converted at Rp${s.rate.toLocaleString('id-ID')} = $1` : ''}.</span>
      </div>
    </form>
  </section>

  <section class="card" style="margin-top:1rem" aria-label="Transaction list">
    <form id="tx-filters">
      <div class="row">
        <div class="field"><label for="f-q">Search</label><input id="f-q" name="q" type="search" value="${esc(filters.q)}" placeholder="Note or category"></div>
        <div class="field"><label for="f-month">Month</label>
          <select id="f-month" name="month">
            <option value="all" ${filters.month === 'all' ? 'selected' : ''}>All months</option>
            ${months.map((m) => `<option value="${m}" ${filters.month === m ? 'selected' : ''}>${monthName(m)}</option>`).join('')}
          </select></div>
        <div class="field"><label for="f-type">Type</label>
          <select id="f-type" name="type">
            <option value="all" ${filters.type === 'all' ? 'selected' : ''}>All</option>
            <option value="income" ${filters.type === 'income' ? 'selected' : ''}>Income</option>
            <option value="expense" ${filters.type === 'expense' ? 'selected' : ''}>Expenses</option>
          </select></div>
        <div class="field"><label for="f-category">Category</label>
          <select id="f-category" name="category">
            <option value="all" ${filters.category === 'all' ? 'selected' : ''}>All categories</option>
            ${cats.map((c) => `<option value="${esc(c)}" ${filters.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select></div>
      </div>
    </form>

    ${rows.length ? `<div style="overflow-x:auto;margin-top:.6rem"><table>
      <thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="num">Amount</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>
      ${rows.map((t) => `<tr>
        <td style="white-space:nowrap">${dateLabel(t.date)}</td>
        <td><span class="dot" style="background:${t.type === 'income' ? '#15803d' : categoryColor(t.category)}"></span>${esc(t.category)}</td>
        <td>${esc(t.note)}</td>
        <td class="num ${t.type === 'income' ? 'amount-in' : 'amount-out'}">${t.type === 'income' ? '+' : '−'}${money(t.amount, s)}</td>
        <td style="white-space:nowrap">
          <button class="btn ghost small" type="button" data-action="edit-tx" data-id="${t.id}">Edit</button>
          <button class="btn ghost small" type="button" data-action="delete-tx" data-id="${t.id}">Delete</button>
        </td></tr>`).join('')}
      </tbody>
      <tfoot><tr><td colspan="3">${rows.length} shown — income ${money(sumIn, s)}, spending ${money(sumOut, s)}</td><td class="num">${money(sumIn - sumOut, s)}</td><td></td></tr></tfoot>
    </table></div>` : '<p class="empty" style="margin-top:.8rem">No transactions match. Loosen the filters, or add one above.</p>'}
  </section>`;
}

/** Category options for the transaction form, by type. */
export function categoryOptions(type, selected) {
  const names = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES.map((c) => c.name);
  return names.map((n) => `<option value="${esc(n)}" ${n === selected ? 'selected' : ''}>${esc(n)}</option>`).join('');
}

/* ---------------- Budget ---------------- */

export function budgetView(monthKey) {
  const s = settings();
  const spent = new Map(spendingByCategory(monthKey).map((c) => [c.name, c.total]));
  const budgets = getState().budgets;
  const totalLimit = Object.values(budgets).reduce((a, b) => a + b, 0);
  const totalSpent = [...spent.values()].reduce((a, b) => a + b, 0);
  const split = needsWantsSavings(monthKey);
  const splitPct = (v) => (split.income ? Math.max(0, Math.round((v / split.income) * 100)) : 0);

  return `
  <div class="page-head">
    <div><h1>Budget planner</h1><p class="sub">Monthly limits for ${monthName(monthKey)} — edit a limit and it saves at once</p></div>
  </div>

  <section class="grid grid-4" aria-label="Budget summary">
    <div class="card stat"><p class="label">Total budget</p><p class="value">${money(totalLimit, s)}</p><p class="hint">Across ${Object.keys(budgets).length} categories</p></div>
    <div class="card stat"><p class="label">Spent so far</p><p class="value">${money(totalSpent, s)}</p><p class="hint">${totalLimit ? percent(totalSpent, totalLimit) + '% of the total budget' : 'No budget set'}</p></div>
    <div class="card stat ${totalSpent <= totalLimit ? 'pos' : 'neg'}"><p class="label">Left to spend</p><p class="value">${money(totalLimit - totalSpent, s)}</p><p class="hint">${totalSpent <= totalLimit ? 'Within the plan' : 'Over the plan'}</p></div>
    <div class="card stat"><p class="label">Income</p><p class="value">${money(split.income, s)}</p><p class="hint">This month</p></div>
  </section>

  <section class="card" style="margin-top:1rem" aria-label="Category budgets">
    <h2>Category limits</h2>
    <div style="overflow-x:auto"><table>
      <thead><tr><th>Category</th><th>Group</th><th class="num">Spent</th><th class="num">Monthly limit (${s.currency})</th><th style="min-width:150px">Progress</th><th>Status</th></tr></thead>
      <tbody>
      ${EXPENSE_CATEGORIES.map((c) => {
        const used = spent.get(c.name) || 0;
        const limit = budgets[c.name] || 0;
        const status = !limit ? '<span class="chip">no limit</span>'
          : used > limit ? '<span class="chip bad">over</span>'
          : used >= limit * 0.85 ? '<span class="chip warn">near limit</span>'
          : '<span class="chip good">on track</span>';
        return `<tr>
          <td><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</td>
          <td>${categoryGroup(c.name)}</td>
          <td class="num">${money(used, s)}</td>
          <td class="num"><input class="budget-input" data-category="${esc(c.name)}" type="number" min="0" step="any"
              value="${limit ? fromIdr(limit, s) : ''}" placeholder="—" style="width:130px;text-align:right" aria-label="Monthly limit for ${esc(c.name)}"></td>
          <td>${budgetBar(used, limit)}</td>
          <td>${status}</td></tr>`;
      }).join('')}
      </tbody>
    </table></div>
    <p class="form-note">Tip: set a limit of 0 (or clear the box) to remove it. Limits apply to every month until you change them.</p>
  </section>

  <section class="card" style="margin-top:1rem">
    <h2>How the month splits: needs, wants, savings</h2>
    <p class="sub" style="color:var(--muted)">The 50/30/20 guide suggests roughly 50% of income for needs, 30% for wants and 20% saved. Your categories are grouped that way above; this month comes out as:</p>
    <div class="splitbar">
      <i style="width:${splitPct(split.needs)}%;background:#0f766e"></i>
      <i style="width:${splitPct(split.wants)}%;background:#d97706"></i>
      <i style="width:${splitPct(Math.max(0, split.savings))}%;background:#2563eb"></i>
    </div>
    <div class="split-legend">
      <span><span class="dot" style="background:#0f766e"></span>Needs ${money(split.needs, s)} (${splitPct(split.needs)}%)</span>
      <span><span class="dot" style="background:#d97706"></span>Wants ${money(split.wants, s)} (${splitPct(split.wants)}%)</span>
      <span><span class="dot" style="background:#2563eb"></span>Saved ${money(split.savings, s)} (${splitPct(split.savings)}%)</span>
    </div>
  </section>`;
}

/* ---------------- Goals ---------------- */

export function goalsView() {
  const s = settings();
  const goals = getState().goals;
  const totalSaved = goals.reduce((a, g) => a + g.saved, 0);
  const totalTarget = goals.reduce((a, g) => a + g.target, 0);

  return `
  <div class="page-head">
    <div><h1>Savings goals</h1><p class="sub">What the household is putting money aside for</p></div>
  </div>

  <section class="grid grid-4" aria-label="Goals summary">
    <div class="card stat"><p class="label">Saved so far</p><p class="value">${money(totalSaved, s)}</p><p class="hint">Across ${goals.length} goals</p></div>
    <div class="card stat"><p class="label">Combined target</p><p class="value">${money(totalTarget, s)}</p><p class="hint">${totalTarget ? percent(totalSaved, totalTarget) + '% reached' : 'No goals yet'}</p></div>
    <div class="card stat"><p class="label">Still to go</p><p class="value">${money(Math.max(0, totalTarget - totalSaved), s)}</p><p class="hint">To finish every goal</p></div>
    <div class="card stat"><p class="label">Completed</p><p class="value">${goals.filter((g) => g.saved >= g.target).length}</p><p class="hint">Goals fully funded</p></div>
  </section>

  <section class="grid grid-2" style="margin-top:1rem" aria-label="Goal cards">
    ${goals.length ? goals.map((g) => {
      const pct = percent(g.saved, g.target);
      return `<div class="card goal-card">
        <div class="goal-head"><h2><span class="dot" style="background:${g.color}"></span>${esc(g.name)}</h2><span class="pct">${pct}%</span></div>
        <div class="bar" style="height:14px"><i style="width:${Math.min(100, pct)}%;background:${g.color}"></i></div>
        <p class="goal-meta" style="margin-top:.5rem">${money(g.saved, s)} of ${money(g.target, s)} · target date ${dateLabel(g.deadline)}${g.saved >= g.target ? ' · <span class="chip good">funded</span>' : ` · ${money(g.target - g.saved, s)} to go`}</p>
        <form class="goal-add" data-id="${g.id}">
          <div class="row">
            <div class="field"><label>Add funds (${s.currency})</label><input name="amount" type="number" min="0" step="any" placeholder="0" required></div>
            <div class="field" style="flex:0 0 auto;align-self:flex-end"><button class="btn small" type="submit">Add</button></div>
            <div class="field" style="flex:0 0 auto;align-self:flex-end"><button class="btn ghost small" type="button" data-action="delete-goal" data-id="${g.id}">Delete</button></div>
          </div>
        </form>
      </div>`;
    }).join('') : '<p class="empty">No goals yet — create your first one below.</p>'}
  </section>

  <section class="card" style="margin-top:1rem" aria-label="New goal">
    <h2>New goal</h2>
    <form id="goal-form">
      <div class="row">
        <div class="field" style="flex:2 1 200px"><label for="goal-name">Goal name</label><input id="goal-name" name="name" type="text" required placeholder="e.g. School fees next year"></div>
        <div class="field"><label for="goal-target">Target (${s.currency})</label><input id="goal-target" name="target" type="number" min="0" step="any" required placeholder="0"></div>
        <div class="field"><label for="goal-deadline">Target date</label><input id="goal-deadline" name="deadline" type="date" required></div>
      </div>
      <div class="form-actions"><button class="btn" type="submit">Create goal</button>
      <span class="form-note">A widely used rule of thumb: keep an emergency fund of 3–6 months of expenses.</span></div>
    </form>
  </section>`;
}

/* ---------------- Bills ---------------- */

export function billsView(monthKey) {
  const s = settings();
  const today = todayIso();
  const isCurrent = monthKey === today.slice(0, 7);
  const bills = billsForMonth(monthKey, isCurrent ? Number(today.slice(8, 10)) : null);
  const total = bills.reduce((a, b) => a + b.amount, 0);
  const paidTotal = bills.filter((b) => b.paid).reduce((a, b) => a + b.amount, 0);

  return `
  <div class="page-head">
    <div><h1>Recurring bills</h1><p class="sub">Fixed monthly bills for ${monthName(monthKey)}</p></div>
  </div>

  <section class="grid grid-4" aria-label="Bills summary">
    <div class="card stat"><p class="label">Bills this month</p><p class="value">${bills.length}</p><p class="hint">${bills.filter((b) => b.paid).length} marked paid</p></div>
    <div class="card stat"><p class="label">Total due</p><p class="value">${money(total, s)}</p><p class="hint">Every recurring bill</p></div>
    <div class="card stat pos"><p class="label">Already paid</p><p class="value">${money(paidTotal, s)}</p><p class="hint">Marked paid for ${monthShort(monthKey)}</p></div>
    <div class="card stat ${total - paidTotal > 0 ? 'neg' : 'pos'}"><p class="label">Still to pay</p><p class="value">${money(total - paidTotal, s)}</p><p class="hint">${bills.filter((b) => b.overdue).length} overdue</p></div>
  </section>

  <section class="card" style="margin-top:1rem" aria-label="Bill list">
    <h2>Monthly bills</h2>
    ${bills.length ? `<div style="overflow-x:auto"><table>
      <thead><tr><th>Bill</th><th>Category</th><th>Due day</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead>
      <tbody>
      ${bills.map((b) => `<tr>
        <td>${esc(b.name)}</td>
        <td><span class="dot" style="background:${categoryColor(b.category)}"></span>${esc(b.category)}</td>
        <td>day ${b.dueDay}</td>
        <td class="num">${money(b.amount, s)}</td>
        <td>${b.paid ? '<span class="chip good">paid</span>' : b.overdue ? '<span class="chip bad">overdue</span>' : '<span class="chip warn">unpaid</span>'}</td>
        <td style="white-space:nowrap">
          <button class="btn ghost small" type="button" data-action="toggle-bill" data-id="${b.id}">${b.paid ? 'Mark unpaid' : 'Mark paid'}</button>
          <button class="btn ghost small" type="button" data-action="delete-bill" data-id="${b.id}">Delete</button>
        </td></tr>`).join('')}
      </tbody>
      <tfoot><tr><td colspan="3">Monthly total</td><td class="num">${money(total, s)}</td><td colspan="2"></td></tr></tfoot>
    </table></div>` : '<p class="empty">No recurring bills yet — add your first one below.</p>'}
  </section>

  <section class="card" style="margin-top:1rem" aria-label="Add a bill">
    <h2>Add a recurring bill</h2>
    <form id="bill-form">
      <div class="row">
        <div class="field" style="flex:2 1 200px"><label for="bill-name">Bill name</label><input id="bill-name" name="name" type="text" required placeholder="e.g. Home internet"></div>
        <div class="field"><label for="bill-amount">Amount (${s.currency})</label><input id="bill-amount" name="amount" type="number" min="0" step="any" required placeholder="0"></div>
        <div class="field"><label for="bill-due">Due day of month</label><input id="bill-due" name="dueDay" type="number" min="1" max="31" required placeholder="15"></div>
        <div class="field"><label for="bill-category">Category</label>
          <select id="bill-category" name="category">${EXPENSE_CATEGORIES.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('')}</select></div>
      </div>
      <div class="form-actions"><button class="btn" type="submit">Add bill</button>
      <span class="form-note">Paid marks are kept per month, so last month stays as you left it.</span></div>
    </form>
  </section>`;
}

/* ---------------- Settings ---------------- */

export function settingsView() {
  const s = settings();
  return `
  <div class="page-head">
    <div><h1>Settings</h1><p class="sub">Currency, your data, and a few budgeting basics</p></div>
  </div>

  <section class="grid grid-2">
    <div class="card" aria-label="Currency">
      <h2>Currency</h2>
      <p>Amounts are stored in rupiah. Switch the display to US dollars and every figure converts at the rate below — handy for a household paid partly in dollars.</p>
      <form id="currency-form">
        <div class="row">
          <div class="field"><label for="cur-select">Display currency</label>
            <select id="cur-select" name="currency">
              <option value="IDR" ${s.currency === 'IDR' ? 'selected' : ''}>Rupiah (Rp)</option>
              <option value="USD" ${s.currency === 'USD' ? 'selected' : ''}>US dollar ($)</option>
            </select></div>
          <div class="field"><label for="cur-rate">Rupiah per $1</label><input id="cur-rate" name="rate" type="number" min="1" step="any" value="${s.rate}" required></div>
        </div>
        <div class="form-actions"><button class="btn" type="submit">Save currency</button></div>
      </form>
    </div>

    <div class="card" aria-label="Your data">
      <h2>Your data</h2>
      <p>Everything lives in this browser's local storage — nothing is uploaded anywhere. Take a backup before clearing browser data.</p>
      <div class="form-actions" style="margin-top:.2rem">
        <button class="btn ghost" type="button" data-action="export-csv">Export transactions (CSV)</button>
        <button class="btn ghost" type="button" data-action="export-json">Download backup (JSON)</button>
        <label class="btn ghost" for="restore-file" style="cursor:pointer">Restore backup</label>
        <input id="restore-file" type="file" accept=".json,application/json" hidden>
      </div>
      <div class="form-actions">
        <button class="btn ghost" type="button" data-action="reset-sample">Reset to sample data</button>
        <button class="btn danger" type="button" data-action="clear-all">Clear everything</button>
      </div>
      <p class="form-note">Reset and clear ask first, and cannot be undone — download a backup if in doubt.</p>
    </div>
  </section>

  <section class="card" style="margin-top:1rem" aria-label="Budgeting basics">
    <h2>Budgeting basics</h2>
    <ul class="tips">
      <li><strong>50/30/20:</strong> a common guide is to spend about 50% of take-home pay on needs, 30% on wants, and save 20%. The dashboard checks your month against it.</li>
      <li><strong>Emergency fund:</strong> a widely used target is 3–6 months of essential expenses, kept somewhere easy to reach.</li>
      <li><strong>Pay yourself first:</strong> move savings on payday, before spending starts, instead of saving whatever is left at month end.</li>
      <li><strong>Review weekly:</strong> a five-minute look at the dashboard each week catches overspending while it is still small.</li>
      <li><strong>One category at a time:</strong> if a limit keeps breaking, raise it honestly and trim a wants category — a budget you can keep beats a perfect one you abandon.</li>
    </ul>
  </section>`;
}
