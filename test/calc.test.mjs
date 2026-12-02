import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthsLeft, requiredMonthly, plan } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

// Hand-worked: 12,000 over 12 months with no interest is 12,000 / 12 = 1,000 a month
test('no interest: 12,000 in 12 months needs 1,000 a month', () => {
  near(requiredMonthly(12000, 0, 12, 0), 1000);
});

// Hand-worked: r = 5% / 12 = 0.0041667. (1 + r)^12 = 1.0511619, so (1 + r)^12 - 1 = 0.0511619.
// Deposit = 12,000 x r / 0.0511619 = 50 / 0.0511619 = 977.29, under 1,000.
test('5% a year, monthly compounding: 12,000 in 12 months needs 977.29 a month', () => {
  const need = requiredMonthly(12000, 0, 12, 5);
  near(need, 977.29, 0.05);
  assert.ok(need < 1000);
});

// Hand-worked: months from 2026-12 to 2027-12 is 12. To 2027-03 it is 3.
test('months left count from the month after asOf to the deadline', () => {
  assert.equal(monthsLeft('2027-12', '2026-12'), 12);
  assert.equal(monthsLeft('2027-03', '2026-12'), 3);
  assert.equal(monthsLeft('2026-12', '2026-12'), 0);
});

// Hand-worked: budget 1,500 a month. Priority 1 Emergency needs 1,000 (left 500).
// Priority 2 Trip needs 800, gets 500, is short 300. Priority 3 Car needs 200, gets 0, is short 200.
// The list is entered out of order to check that priority sorts it.
test('savings go out by priority; goals that miss are short by the rest', () => {
  const p = plan([
    { name: 'Car', target: 2400, current: 0, deadline: '2027-12', priority: 3 },
    { name: 'Emergency', target: 12000, current: 0, deadline: '2027-12', priority: 1 },
    { name: 'Trip', target: 9600, current: 0, deadline: '2027-12', priority: 2 },
  ], { monthly: 1500, annualPct: 0, asOf: '2026-12' });
  assert.deepEqual(p.rows.map((r) => r.name), ['Emergency', 'Trip', 'Car']);
  assert.deepEqual(p.rows.map((r) => r.status), ['on track', 'short', 'short']);
  near(p.rows[1].short, 300);
  near(p.rows[2].short, 200);
  near(p.totalAllocated, 1500);
  near(p.totalShort, 500);
  near(p.spare, 0);
});

// Hand-worked: a goal already at or above target needs 0. A deadline of 2026-10 is two months
// before asOf, so money still missing can never arrive. Status is 'past deadline', nothing allocated.
test('goal already reached needs nothing; passed deadline gets no money', () => {
  const p = plan([
    { name: 'Done', target: 500, current: 600, deadline: '2027-06', priority: 1 },
    { name: 'Late', target: 1000, current: 100, deadline: '2026-10', priority: 2 },
  ], { monthly: 300, annualPct: 0, asOf: '2026-12' });
  assert.equal(p.rows[0].status, 'reached');
  assert.equal(p.rows[0].required, 0);
  assert.equal(p.rows[1].status, 'past deadline');
  assert.equal(p.rows[1].required, Infinity);
  assert.equal(p.rows[1].allocated, 0);
  near(p.spare, 300);
});

test('empty goal list and zero savings give zeros, never NaN', () => {
  const p = plan([], { monthly: 500, annualPct: 0, asOf: '2026-12' });
  assert.deepEqual(p.rows, []);
  near(p.spare, 500);
  assert.equal(p.totalRequired, 0);
  assert.equal(p.totalShort, 0);
  const q = plan([{ name: 'Fund', target: 1200, current: 0, deadline: '2027-12', priority: 1 }], { monthly: 0, annualPct: 0, asOf: '2026-12' });
  assert.equal(q.rows[0].status, 'short');
  near(q.rows[0].short, 100);
});
