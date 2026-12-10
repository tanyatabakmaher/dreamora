// calc.js - pure functions, no UI or storage dependencies.
// Monthly compounding, deposits at the end of each month.

export function monthlyRate(annualPct) {
  return annualPct / 100 / 12;
}

// Yearly return used in every calculation: the gross expected return minus the yearly management fee, never below 0. Rounded to 2 decimals for display and stability.
export function netReturnPct(grossPct, feePct) {
  const net = (Number(grossPct) || 0) - (Number(feePct) || 0);
  return Math.max(0, Math.round(net * 100) / 100);
}

// Balance after k completed months.
export function balanceAfter(P, PMT, annualPct, k) {
  const i = monthlyRate(annualPct);
  if (i === 0) return P + PMT * k;
  const g = Math.pow(1 + i, k);
  return P * g + (PMT * (g - 1)) / i;
}

// Months needed to reach target T. Returns { status, months }.
// status: "achieved" | "ok" | "unreachable" | "tooFar"
export function monthsToGoal(T, P, PMT, annualPct) {
  if (P >= T) return { status: "achieved", months: 0 };
  const i = monthlyRate(annualPct);
  let months;
  if (i > 0) {
    const den = P * i + PMT;
    if (den <= 0) return { status: "unreachable", months: null };
    const n = Math.log((T * i + PMT) / den) / Math.log(1 + i);
    months = Math.ceil(n - 1e-9);
  } else {
    if (PMT <= 0) return { status: "unreachable", months: null };
    months = Math.ceil((T - P) / PMT - 1e-9);
  }
  if (months > 600) return { status: "tooFar", months };
  return { status: "ok", months };
}

// Add calendar months; clamp the day to the last day of the target month.
export function addMonths(d, n) {
  const m = d.getMonth() + n;
  const ty = d.getFullYear() + Math.floor(m / 12);
  const tm = ((m % 12) + 12) % 12;
  const dim = new Date(ty, tm + 1, 0).getDate();
  return new Date(ty, tm, Math.min(d.getDate(), dim));
}

export function parseISODate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(d) {
  const p = (x) => String(x).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

// Full calendar months elapsed between start and today (anchored to day of month).
export function completedMonths(start, today) {
  let k = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth());
  if (k < 0) return 0;
  if (today < addMonths(start, k)) k--;
  return Math.max(k, 0);
}

// Reverse calculation: the monthly deposit needed to go from P to T in exactly n months (deposits at the end of each month), rounded UP to a whole shekel so the date is never missed.
// status: "ok" | "achieved" (the starting amount alone grows to T, deposit 0) | "invalid" (n < 1 or T <= 0).
export function requiredDeposit(T, P, annualPct, n) {
  if (!(n >= 1) || !(T > 0)) return { status: "invalid", deposit: null };
  const i = monthlyRate(annualPct);
  const g = i === 0 ? 1 : Math.pow(1 + i, n);
  const pmt = i === 0 ? (T - P) / n : ((T - P * g) * i) / (g - 1);
  if (pmt <= 1e-9) return { status: "achieved", deposit: 0 };
  return { status: "ok", deposit: Math.ceil(pmt - 1e-9) };
}

// Whole calendar months from start to target, anchored to the day of month (same rule as completedMonths). 0 when target is not after start.
export function monthsUntil(start, target) { return completedMonths(start, target); }

export const MILESTONES = [25, 50, 75, 100];

// Smallest milestone strictly greater than progressPct, or null at 100%.
export function nextMilestone(progressPct) {
  for (const m of MILESTONES) if (m > progressPct) return m;
  return null;
}

// Largest milestone less than or equal to progressPct, or 0.
export function currentMilestone(progressPct) {
  let cur = 0;
  for (const m of MILESTONES) if (m <= progressPct + 1e-9) cur = m;
  return cur;
}

// Months until the balance reaches milestone m (25/50/75/100) of the target. null when it can never get there.
export function milestoneMonth(m, T, P, PMT, annualPct) {
  const r = monthsToGoal(T * m / 100, P, PMT, annualPct);
  return r.status === "unreachable" ? null : r.months;
}

// Whole days from today to targetDate, never negative; null when there is no target date.
export function daysRemaining(today, targetDate) {
  if (!targetDate) return null;
  return Math.max(0, Math.round((targetDate - today) / 86400000));
}

// goal.history = [{ until, deposit, ret, add? }] (add = a one-time sum put in at the end of that period): what applied up to month `until` (counted from the start), oldest first; ret is the net yearly return.
// The goal's own deposit and return apply from the last `until` onwards. No history = one period from the start.
export function replayHistory(goal, k) {
  let balance = goal.initialAmount || 0, invested = balance, months = 0;
  (goal.history || []).forEach((h) => {
    const n = Math.max(0, Math.min(h.until, k) - months);
    balance = balanceAfter(balance, h.deposit, h.ret, n);
    invested += h.deposit * n; months += n;
    if (h.add && h.until <= k) { balance += h.add; invested += h.add; }
  });
  return { balance, invested, months };
}

// What actually goes into the goal each month: nothing while it is paused (monthlyDeposit keeps the amount to resume with).
export function depositOf(goal) { return goal.pausedAt ? 0 : goal.monthlyDeposit || 0; }

// Pause / resume from today on: the months until today keep what they had. The money saved stays in the goal and keeps earning.
export function pauseGoal(goal, today) { return changePlan(goal, today, { pausedAt: toISODate(today) }); }
export function resumeGoal(goal, today) { return changePlan(goal, today, { pausedAt: null }); }

// A new deposit and/or track from today on: what was saved until today keeps its own deposit and return.
export function changePlan(goal, today, patch) {
  const k = completedMonths(parseISODate(goal.startDate), today);
  const history = (goal.history || []).filter((h) => h.until <= k);
  const last = history.length ? history[history.length - 1].until : 0;
  if (k > last) history.push({ until: k, deposit: depositOf(goal), ret: netReturnPct(goal.annualReturnPct, goal.managementFeePct) });
  return Object.assign({}, goal, patch, { history });
}

// A one-time sum from today on: it joins the balance now and earns nothing for the time before.
export function addLump(goal, today, amount) {
  const k = completedMonths(parseISODate(goal.startDate), today);
  const next = changePlan(goal, today, {});
  const last = next.history[next.history.length - 1];
  if (last && last.until === k) next.history[next.history.length - 1] = Object.assign({}, last, { add: (last.add || 0) + amount });
  else next.history.push({ until: k, deposit: depositOf(goal), ret: netReturnPct(goal.annualReturnPct, goal.managementFeePct), add: amount });
  return next;
}

// One-time sums put into the goal after it started.
export function lumpTotal(goal) { return (goal.history || []).reduce((s, h) => s + (h.add || 0), 0); }

// Months from the start until the balance reaches T with a monthly deposit pmt from now on; past changes are kept. Same shape as monthsToGoal.
export function monthsFromStart(goal, today, T, pmt) {
  const past = replayHistory(goal, completedMonths(parseISODate(goal.startDate), today));
  const r = monthsToGoal(T, past.balance, pmt, netReturnPct(goal.annualReturnPct, goal.managementFeePct));
  return { status: r.status, months: r.months === null ? null : past.months + r.months };
}

// Everything derived from a goal. Never stored.
export function computeGoal(goal, today) {
  const T = goal.targetAmount;
  const P = goal.initialAmount || 0;
  const PMT = depositOf(goal);
  const r = netReturnPct(goal.annualReturnPct, goal.managementFeePct);
  const start = parseISODate(goal.startDate);
  const k = completedMonths(start, today);
  const past = replayHistory(goal, k); /* earlier deposit / track periods, when the plan was changed mid-way */
  const rest = monthsToGoal(T, past.balance, PMT, r);
  const plan = { status: rest.status, months: rest.months === null ? null : past.months + rest.months };
  const balance = balanceAfter(past.balance, PMT, r, k - past.months);
  const interest = Math.max(0, balance - (past.invested + PMT * (k - past.months))); /* what the return added so far: balance minus what was actually put in */
  const achieved = balance >= T;
  const progressPct = achieved ? 100 : Math.min(100, (balance / T) * 100);
  const remaining = Math.max(T - balance, 0);
  const targetDate = plan.months === null || (goal.pausedAt && !achieved) ? null : /* a paused goal has no target date */ addMonths(start, plan.months);
  const nextMilestonePct = nextMilestone(progressPct);
  const amountToNextMilestone = nextMilestonePct === null ? 0 : Math.max(nextMilestonePct / 100 * T - balance, 0);
  return { plan, months: plan.months, targetDate, k, balance, interest, achieved, progressPct, remaining,
    daysRemaining: daysRemaining(today, targetDate), nextMilestonePct, amountToNextMilestone };
}

