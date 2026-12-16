/* "מה אם": how one change, starting today, moves a goal's target date. Pure; nothing is saved here.
   scenario = { type: "extra" | "lump" | "skip" | "track", value }; value = shekels, shekels, months, or a track object. */
import { computeGoal, monthsToGoal, balanceAfter, netReturnPct, addMonths, parseISODate, depositOf } from "./calc.js";

export function project(goal, today, scenario) {
  var c = computeGoal(goal, today), T = goal.targetAmount, pmt = depositOf(goal);
  var ret = netReturnPct(goal.annualReturnPct, goal.managementFeePct), balance = c.balance, wait = 0, s = scenario || {};
  if (s.type === "extra") pmt += s.value;
  else if (s.type === "lump") balance += s.value;
  else if (s.type === "skip") { wait = s.value; balance = balanceAfter(balance, 0, ret, wait); }
  else if (s.type === "track" && s.value) ret = netReturnPct(s.value.defaultReturnPct, s.value.defaultFeePct);
  var r = monthsToGoal(T, balance, pmt, ret);
  if (r.status !== "ok" && r.status !== "achieved") return { status: r.status, months: null, date: null };
  var months = c.k + wait + r.months;
  return { status: r.status, months: months, date: addMonths(parseISODate(goal.startDate), months) };
}

/* Today's plan next to the scenario. diff = months earlier (positive) or later (negative); null when either never arrives. */
export function compare(goal, today, scenario) {
  var base = project(goal, today, null), next = project(goal, today, scenario);
  return { base: base, next: next, diff: base.months === null || next.months === null ? null : base.months - next.months };
}
