// UI wiring for Savings Goal Planner.
import { $, readForm, onInput, money, num, kpis, table, rowEditor, ready } from './ui.js';
import { barChart } from './chart.js';
import { plan } from './calc.js';

const STATUS = { reached: 'Reached', 'on track': 'On track', short: 'Short', 'past deadline': 'Deadline passed' };

const now = new Date();
const ASOF = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

const GOALS = [
  { name: 'Emergency fund', target: 15000, current: 6240, deadline: '2027-12', priority: 1 },
  { name: 'Halifax trip', target: 1800, current: 450, deadline: '2027-06', priority: 2 },
  { name: 'Winter tires and service', target: 900, current: 0, deadline: '2027-10', priority: 3 },
  { name: 'TFSA top-up', target: 7000, current: 3150, deadline: '2027-12', priority: 4 },
];

const goalEd = rowEditor($('#goals'), {
  columns: [
    { key: 'name', label: 'Goal', type: 'text', placeholder: 'e.g. Car' },
    { key: 'target', label: 'Target ($)', type: 'number', min: 0 },
    { key: 'current', label: 'Saved so far ($)', type: 'number', min: 0 },
    { key: 'deadline', label: 'Deadline', type: 'month' },
    { key: 'priority', label: 'Priority', type: 'number', min: 1, step: 1 },
  ],
  rows: GOALS,
  blank: { name: '', target: 0, current: 0, deadline: ASOF, priority: 9 },
  addLabel: '+ Add goal',
  onChange: () => render(),
});

function render() {
  const f = readForm($('#inputs'));
  const p = plan(goalEd.get(), { monthly: f.monthly, annualPct: f.annualPct, asOf: ASOF });
  const misses = p.rows.filter((r) => r.status === 'short' || r.status === 'past deadline').length;

  kpis($('#kpis'), [
    { label: 'Needed each month', value: money(p.totalRequired, 0), tone: 'main' },
    { label: 'Savings available', value: money(f.monthly, 0) },
    { label: 'Left over after goals', value: money(p.spare, 0), tone: p.spare > 0 ? 'good' : '' },
    { label: 'Goals that miss', value: num(misses), tone: misses > 0 ? 'bad' : 'good' },
  ]);

  $('#verdict').textContent = !p.rows.length
    ? 'Add a goal to see what each one needs each month.'
    : misses
      ? `${misses} of ${p.rows.length} goals will miss their deadline at this savings rate. Move a deadline back or raise the monthly amount.`
      : `Every goal is on track. ${money(p.spare, 0)} a month is left over.`;

  table($('#table'), ['Goal', 'Months left', 'Needed a month', 'Gets a month', 'Status', 'Still short'],
    p.rows.map((r) => [
      r.name,
      num(Math.max(0, r.monthsLeft)),
      Number.isFinite(r.required) ? money(r.required) : 'n/a',
      money(r.allocated),
      STATUS[r.status],
      r.status === 'reached' ? '' : r.status === 'past deadline' ? money(r.gap) : money(r.short),
    ]),
    { num: [1, 2, 3, 5] });

  barChart($('#chart'), {
    labels: p.rows.map((r) => r.name),
    series: [
      { name: 'Needed a month', data: p.rows.map((r) => (Number.isFinite(r.required) ? r.required : 0)), color: '#94a3b8' },
      { name: 'Gets a month', data: p.rows.map((r) => r.allocated), color: 'var(--accent)' },
    ],
    y: (v) => money(v, 0),
  });
}

onInput($('#inputs'), render);
render();
ready();
