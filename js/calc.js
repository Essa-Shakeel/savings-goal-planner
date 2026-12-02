// Monthly savings needed for each goal, shared out by priority. Pure math, no DOM: unit-tested in Node.
import { pmt, round2, sum } from './fin.js';

const nonNeg = (x) => Math.max(0, Number(x) || 0);

/**
 * Months from asOf to the deadline, both 'YYYY-MM'. Deposits start at the end of the
 * month after asOf, so a deadline in the current month leaves zero months.
 */
export function monthsLeft(deadline, asOf) {
  const idx = (s) => {
    const [y, m] = String(s).split('-').map(Number);
    return y * 12 + (m - 1);
  };
  const n = idx(deadline) - idx(asOf);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Monthly deposit that grows `current` to `target` in n months at an annual rate in percent,
 * compounded monthly with month-end deposits. Zero when the goal is already met.
 * Returns Infinity when the deadline has passed and money is still missing.
 */
export function requiredMonthly(target, current, n, annualPct = 0) {
  const gap = nonNeg(target) - nonNeg(current);
  if (gap <= 0) return 0;
  if (n <= 0) return Infinity;
  // pmt() returns the payment that runs a balance from current down to balloon. Negate it
  // to get the deposit that runs current up to target.
  return -pmt(nonNeg(annualPct) / 100 / 12, n, nonNeg(current), nonNeg(target));
}

/**
 * Savings plan for a list of goals.
 * goals: [{ name, target, current, deadline: 'YYYY-MM', priority }], priority 1 is paid first.
 * opts: { monthly: savings available each month, annualPct: interest in percent, asOf: 'YYYY-MM' }
 * Each goal gets min(needed, money left) in priority order. A goal is on track when it gets all
 * it needs, and short by the rest otherwise.
 */
export function plan(goals, opts) {
  const ordered = (goals || [])
    .map((g, i) => ({ g, i }))
    .sort((a, b) => (Number(a.g.priority) || 99) - (Number(b.g.priority) || 99) || a.i - b.i)
    .map((x) => x.g);
  let left = nonNeg(opts.monthly);
  const rows = ordered.map((g) => {
    const target = nonNeg(g.target);
    const current = nonNeg(g.current);
    const n = monthsLeft(g.deadline, opts.asOf);
    const gap = Math.max(0, target - current);
    const required = requiredMonthly(target, current, n, opts.annualPct);
    const allocated = Number.isFinite(required) ? Math.min(required, left) : 0;
    left = round2(left - allocated);
    const short = Number.isFinite(required) ? round2(Math.max(0, required - allocated)) : gap;
    const status = gap === 0 ? 'reached' : !Number.isFinite(required) ? 'past deadline' : short > 0 ? 'short' : 'on track';
    return {
      name: (g.name || '').trim() || 'Untitled goal',
      target,
      current,
      gap,
      monthsLeft: n,
      required,
      allocated: round2(allocated),
      short,
      status,
    };
  });
  return {
    rows,
    spare: left,
    totalRequired: sum(rows.filter((r) => Number.isFinite(r.required)).map((r) => r.required)),
    totalAllocated: round2(sum(rows.map((r) => r.allocated))),
    totalShort: round2(sum(rows.map((r) => r.short))),
  };
}
