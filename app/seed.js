// Sample household data, generated relative to today so the site always
// opens on a living month: six months of income and spending, monthly
// category budgets, three savings goals and the recurring bills.
// A fixed-seed generator keeps the figures identical on every fresh load.

import { currentMonthKey, shiftMonth, toIso, todayIso } from './format.js';

export const EXPENSE_CATEGORIES = [
  { name: 'Rent', color: '#0f766e', group: 'Needs' },
  { name: 'Utilities', color: '#38b2ac', group: 'Needs' },
  { name: 'Groceries', color: '#65a30d', group: 'Needs' },
  { name: 'Transport', color: '#2563eb', group: 'Needs' },
  { name: 'Dining Out', color: '#d97706', group: 'Wants' },
  { name: 'Health', color: '#db2777', group: 'Needs' },
  { name: 'School & Kids', color: '#7c3aed', group: 'Needs' },
  { name: 'Household', color: '#0891b2', group: 'Needs' },
  { name: 'Subscriptions', color: '#9333ea', group: 'Wants' },
  { name: 'Entertainment', color: '#ea580c', group: 'Wants' },
  { name: 'Shopping', color: '#be185d', group: 'Wants' },
  { name: 'Giving', color: '#4d7c0f', group: 'Wants' },
];

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Other Income'];

export function categoryColor(name) {
  const found = EXPENSE_CATEGORIES.find((c) => c.name === name);
  return found ? found.color : '#94a3b8';
}

export function categoryGroup(name) {
  const found = EXPENSE_CATEGORIES.find((c) => c.name === name);
  return found ? found.group : 'Wants';
}

// Small deterministic PRNG (mulberry32) so the sample data never changes
// between two loads on the same day.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round5000 = (n) => Math.round(n / 5000) * 5000;

function monthTransactions(rand, y, m, lastDay, add) {
  const day = (d, category, note, amount, type = 'expense') => {
    if (d >= 1 && d <= lastDay) add(toIso(y, m, d), type, category, note, round5000(amount));
  };
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const between = (lo, hi) => lo + rand() * (hi - lo);

  // Income: salary on the 1st, freelance work mid-month.
  day(1, 'Salary', 'Monthly salary — PT Nusantara', 12500000, 'income');
  day(14 + Math.floor(rand() * 4), 'Freelance', pick(['Freelance design project', 'Freelance writing', 'Weekend consulting']), between(1800000, 3600000), 'income');
  if (rand() < 0.35) day(22 + Math.floor(rand() * 5), 'Other Income', pick(['Sold unused bike', 'Cashback & refunds', 'Family gift']), between(150000, 700000), 'income');

  // Fixed household costs.
  day(5, 'Rent', 'House rent', 3500000);
  day(20, 'Utilities', 'Electricity (PLN token)', between(380000, 520000));
  day(20, 'Utilities', 'Water bill', between(90000, 150000));
  day(15, 'Utilities', 'Home internet', 349000);
  day(25, 'Utilities', 'Mobile phone credit', between(120000, 180000));
  day(10, 'Subscriptions', 'Streaming & music', 99000);
  day(3, 'School & Kids', 'School fees & transport', 1150000);

  // Weekly groceries.
  for (const d of [2, 9, 16, 23]) {
    day(d + Math.floor(rand() * 2), 'Groceries', pick(['Weekly groceries — market', 'Weekly groceries — supermarket', 'Groceries & pantry restock']), between(420000, 780000));
  }
  day(6 + Math.floor(rand() * 3), 'Groceries', 'Rice, oil & staples', between(280000, 420000));

  // Transport through the month.
  for (let i = 0; i < 5; i++) {
    day(2 + Math.floor(rand() * 26), 'Transport', pick(['Fuel', 'Ride-hailing', 'Toll & parking', 'Motorbike service']), between(60000, 260000));
  }

  // Eating out and small treats.
  for (let i = 0; i < 4; i++) {
    day(3 + Math.floor(rand() * 25), 'Dining Out', pick(['Family dinner out', 'Coffee & snacks', 'Lunch with colleagues', 'Weekend brunch']), between(90000, 340000));
  }

  day(8 + Math.floor(rand() * 12), 'Household', pick(['Cleaning supplies', 'Kitchenware', 'Light bulbs & repairs']), between(120000, 380000));
  day(12 + Math.floor(rand() * 10), 'Health', pick(['Pharmacy', 'Clinic check-up', 'Vitamins']), between(90000, 420000));
  day(18 + Math.floor(rand() * 8), 'Entertainment', pick(['Cinema tickets', 'Kids play area', 'Books & games']), between(120000, 380000));
  if (rand() < 0.7) day(9 + Math.floor(rand() * 15), 'Shopping', pick(['Clothes for the kids', 'Shoes', 'Home storage boxes']), between(150000, 650000));
  day(7, 'Giving', 'Monthly charity', 250000);
}

export function seedState() {
  const today = todayIso();
  const [ty, tm, td] = today.split('-').map(Number);
  const transactions = [];
  let seq = 0;
  const add = (date, type, category, note, amount) => {
    transactions.push({ id: 'tx' + ++seq, date, type, category, note, amount });
  };

  // Five full past months plus the current month up to today.
  for (let back = 5; back >= 0; back--) {
    const key = shiftMonth(currentMonthKey(), -back);
    const [y, m] = key.split('-').map(Number);
    const rand = rng(20261126 + back * 7919);
    const lastDay = back === 0 ? td : new Date(y, m, 0).getDate();
    monthTransactions(rand, y, m, lastDay, add);
  }
  transactions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));

  const budgets = {
    'Rent': 3500000, 'Utilities': 1100000, 'Groceries': 3200000, 'Transport': 1000000,
    'Dining Out': 1200000, 'Health': 500000, 'School & Kids': 1300000, 'Household': 500000,
    'Subscriptions': 150000, 'Entertainment': 500000, 'Shopping': 600000, 'Giving': 300000,
  };

  const goals = [
    { id: 'goal1', name: 'Emergency fund', target: 30000000, saved: 18500000, deadline: shiftMonth(currentMonthKey(), 6) + '-01', color: '#0f766e' },
    { id: 'goal2', name: 'Family holiday', target: 15000000, saved: 6200000, deadline: shiftMonth(currentMonthKey(), 4) + '-15', color: '#d97706' },
    { id: 'goal3', name: 'New laptop', target: 12000000, saved: 9800000, deadline: shiftMonth(currentMonthKey(), 2) + '-01', color: '#2563eb' },
  ];

  const thisMonth = currentMonthKey();
  const paidIfDue = (dueDay) => (td > dueDay ? [thisMonth] : []);
  const bills = [
    { id: 'bill1', name: 'House rent', amount: 3500000, dueDay: 5, category: 'Rent', paidMonths: paidIfDue(5) },
    { id: 'bill2', name: 'Electricity (PLN)', amount: 450000, dueDay: 20, category: 'Utilities', paidMonths: paidIfDue(20) },
    { id: 'bill3', name: 'Home internet', amount: 349000, dueDay: 15, category: 'Utilities', paidMonths: paidIfDue(15) },
    { id: 'bill4', name: 'Water bill', amount: 120000, dueDay: 20, category: 'Utilities', paidMonths: paidIfDue(20) },
    { id: 'bill5', name: 'Mobile phone', amount: 150000, dueDay: 25, category: 'Utilities', paidMonths: paidIfDue(25) },
    { id: 'bill6', name: 'Streaming & music', amount: 99000, dueDay: 10, category: 'Subscriptions', paidMonths: paidIfDue(10) },
  ];

  return {
    version: 1,
    settings: { currency: 'IDR', rate: 16000 },
    transactions,
    budgets,
    goals,
    bills,
  };
}
