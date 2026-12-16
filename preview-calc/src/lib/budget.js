/* budget.js - pure budget logic ("התקציב שלי"). No UI, no storage.
   One savings pool: the goals' monthly deposits are compared with the monthly amount the user plans to save.
   Money that is not allocated to a goal earns nothing; the "if invested" figure is only an estimate. */
import { TRACKS, trackById } from "../data/tracks.js";
import { computeGoal, netReturnPct, addMonths, parseISODate, balanceAfter, completedMonths, lumpTotal, monthsFromStart, toISODate, depositOf, changePlan } from "./calc.js";

function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }

/* Goals that count against the budget: the user's own goals that are not achieved yet. */
export function budgetGoals(goals, today) {
  return (goals || []).filter(function (g) {
    return !g.fromOthers && (g.myRole === undefined || g.myRole === "owner") && !computeGoal(g, today).achieved;
  });
}

/* Who gets covered, in the order the goals are listed (the first goals have priority).
   The monthly saving is handed out to the goals' monthly deposits, and the savings pool to their starting amounts, each until it runs out.
   Returns { rows, depositGot, depositNeed, initialGot, initialNeed }; a row is { goal, need, got, initialNeed, initialGot, depositShort, initialShort }. */
export function allocate(b, goals, today) {
  var left = num(b.saving), poolLeft = num(b.pool);
  var out = { rows: [], depositGot: 0, depositNeed: 0, initialGot: 0, initialNeed: 0 };
  budgetGoals(goals, today).forEach(function (g) {
    var need = num(depositOf(g)), init = num(g.initialAmount) + lumpTotal(g);
    var got = Math.min(need, left), igot = Math.min(init, poolLeft);
    left -= got; poolLeft -= igot;
    out.rows.push({ goal: g, need: need, got: got, initialNeed: init, initialGot: igot, depositShort: got < need - 1e-9, initialShort: igot < init - 1e-9 });
    out.depositGot += got; out.depositNeed += need; out.initialGot += igot; out.initialNeed += init;
  });
  return out;
}

/* What is left each month after expenses (can be negative). */
export function freeAmount(income, expenses) { return num(income) - num(expenses); }

/* b = { pool, income, expenses, saving }. Returns everything the page shows.
   status: "empty" (no active goals) | "fits" | "over". */
export function summarize(b, goals, today) {
  var mine = budgetGoals(goals, today);
  var required = mine.reduce(function (s, g) { return s + num(depositOf(g)); }, 0);
  var allocated = mine.reduce(function (s, g) { return s + num(g.initialAmount) + lumpTotal(g); }, 0);
  var income = num(b.income), expenses = num(b.expenses), saving = num(b.saving), pool = num(b.pool);
  var free = income - expenses, gap = required - saving;
  /* what the unallocated money has become in its track (the monthly deposits that went into it plus the interest) is part of what the user has: the total (poolTotal) is what everything else compares the goals' starting amounts with, so what is left of it is exactly the investment's value */
  var base = Math.max(0, pool - allocated), room = Math.max(0, saving - required);
  var deposit = b.investMonthly !== null && b.investMonthly !== undefined ? Math.min(num(b.investMonthly), room) : room;
  var iv = b.investTrack ? investmentView(b, base, today, deposit) : null;
  var interest = iv ? iv.earned : 0, goalInterest = mine.reduce(function (t, g) { return t + computeGoal(g, today).interest; }, 0), goalBalance = mine.reduce(function (t, g) { return t + computeGoal(g, today).balance; }, 0), poolTotal = pool + (iv ? Math.max(0, iv.value - base) : 0);
  /* everything saved so far: the goals' balances (starting amount, deposits and interest) plus the unallocated money in its track */
  var accrued = goalBalance + (iv ? iv.value : base);
  var poolShort = Math.max(0, allocated - poolTotal);
  var status = mine.length === 0 ? "empty" : gap <= 0 && poolShort <= 0 ? "fits" : "over"; /* over: the monthly deposits or the starting amounts do not fit */
  return {
    goals: mine, alloc: allocate(Object.assign({}, b, { pool: poolTotal }), goals, today), required: required, free: free, saving: saving, gap: gap, status: status,
    savingTooHigh: saving > Math.max(free, 0),
    savingRatePct: income > 0 ? Math.round(saving / income * 1000) / 10 : null,
    allocated: allocated, unallocated: base, interest: interest, goalInterest: goalInterest, interestTotal: interest + goalInterest, accrued: accrued,
    /* the summary's free-amount line: all the money saved so far (the same number as `accrued`: the goals' balances plus the investment) and what the goals hold of it (their balances); the difference is the investment's value */
    totalWithInterest: accrued, heldByGoals: goalBalance, poolTotal: poolTotal, poolShort: poolShort,
    /* one tap fix: raise the saving to the required amount when the free money covers it */
    raiseTo: gap > 0 && required <= free ? required : null
  };
}

/* Yearly return the unallocated money would have earned in the default (first) track, net of its fee. An estimate, never promised. */
export function investedEstimate(amount) {
  var t = TRACKS[0], net = netReturnPct(t.defaultReturnPct, t.defaultFeePct);
  return { netPct: net, perYear: Math.round(num(amount) * net / 100) };
}

/* What is left of the monthly saving after the goals' deposits: the most that can go to the investment each month. */
export function investRoom(s) { return Math.max(0, num(s.saving) - num(s.required)); }
/* The monthly amount that goes to the investment: what the user chose (b.investMonthly), never more than what is left; all of what is left when nothing was chosen. */
export function investDeposit(s, b) {
  var room = investRoom(s);
  return b && b.investMonthly !== null && b.investMonthly !== undefined ? Math.min(num(b.investMonthly), room) : room;
}

/* The investment as a list of periods, oldest first: each past period is { trackId, since, until, ret, fee } (b.investHistory, ISO dates),
   the current one starts at b.investSince and has no end. ret / fee are the user's own yearly return and fee for that period, or null for the track's defaults. */
export function investPeriods(b) {
  if (!b || !b.investTrack || !b.investSince) return [];
  var out = [];
  (b.investHistory || []).forEach(function (h) {
    var a = parseISODate(h.since), z = parseISODate(h.until);
    if (a && z && !isNaN(a.getTime()) && !isNaN(z.getTime())) out.push({ trackId: h.trackId, since: a, until: z, ret: h.ret === undefined ? null : h.ret, fee: h.fee === undefined ? null : h.fee, dep: Number(h.dep) || 0, shift: Number(h.shift) || 0, more: h.more === true });
  });
  var cur = parseISODate(openParts(b).from); /* after its last part, when the period was cut */
  if (!cur || isNaN(cur.getTime())) return [];
  out.push({ trackId: b.investTrack, since: cur, until: null, ret: b.investRet === undefined ? null : b.investRet, fee: b.investFee === undefined ? null : b.investFee });
  return out;
}
/* Net yearly return of one period (the user's own numbers when set, the track's defaults otherwise). */
export function periodNetPct(p) {
  var t = trackById(p.trackId);
  var gross = p.ret !== null && p.ret !== undefined ? p.ret : (t.defaultReturnPct || 0), fee = p.fee !== null && p.fee !== undefined ? p.fee : t.defaultFeePct;
  return netReturnPct(gross, fee);
}

/* The money that is not allocated to a goal, invested in tracks since a date ("השקעה" row of the summary and the investment dialog).
   b = { investTrack, investSince (ISO date), investRet, investFee, investHistory }; base = the unallocated amount at the start; deposit = the monthly amount added to it (default 0).
   Each period grows at its own track's net yearly return; only the current period adds the monthly deposit (past periods are not assumed to have had one). Returns null when no track or date is set. An estimate, never promised.
   Result: { trackId, label, netPct, base, value, earned, since, earnedSharePct, invested, months, periods: [{ trackId, label, netPct, since, until, months, current }] } (periods newest first). */
export function investmentView(b, base, today, deposit) {
  var periods = investPeriods(b);
  if (!periods.length) return null;
  /* A period can be cut into parts when the monthly deposit or the unallocated amount changes ("more" = the same period goes on in the next part):
     each part has the deposit it had (p.dep), and p.shift is how much the unallocated amount changed when it ended. So `base` (today's) started as base minus the shifts. */
  var shifted = periods.reduce(function (t, p) { return t + (p.shift || 0); }, 0);
  var amount = num(base), dep = num(deposit), value = Math.max(0, amount - shifted), months = 0, pastIn = 0, rows = [], anchor = null, open = null;
  periods.forEach(function (p, i) {
    var net = periodNetPct(p), end = p.until || today;
    /* months are counted from the period's own start, so cutting it never loses part of a month */
    anchor = anchor || p.since;
    var k = completedMonths(anchor, end) - completedMonths(anchor, p.since);
    /* a past period grows the amount at its own track's return; it has a monthly deposit only when one was recorded (p.dep). The current one adds the deposit each completed month */
    var cur = !p.until; value = balanceAfter(value, cur ? dep : p.dep, net, k); if (cur) months = k; else pastIn += p.dep * k;
    value = Math.max(0, value + (p.shift || 0));
    if (open) { open.until = p.until; open.months += k; open.current = i === periods.length - 1; }
    else { open = { trackId: p.trackId, label: trackById(p.trackId).labelHe, netPct: net, since: p.since, until: p.until, months: k, current: i === periods.length - 1 }; rows.push(open); }
    if (!p.more) { anchor = null; open = null; }
  });
  var last = rows[rows.length - 1], invested = amount + pastIn + dep * months, earned = Math.max(0, value - invested);
  return { trackId: last.trackId, label: last.label, netPct: last.netPct, base: amount, value: value, earned: earned, since: b.investSince, earnedSharePct: value > 0 ? earned / value * 100 : 0, invested: invested, months: rows[rows.length - 1].months, periods: rows.slice().reverse() };
}

/* If only `saving` per month is available: every goal gets the same share of its planned deposit, and the new target date follows.
   Returns one row per goal: { id, name, oldDate, newDate, status } (newDate is null when the goal can no longer be reached). Empty when the budget already fits. */
export function stretchPlan(goals, saving, today) {
  var mine = budgetGoals(goals, today).filter(function (g) { return !g.pausedAt; });
  var required = mine.reduce(function (s, g) { return s + num(depositOf(g)); }, 0);
  if (required <= 0 || num(saving) >= required) return [];
  var factor = num(saving) / required;
  return mine.map(function (g) {
    var start = parseISODate(g.startDate);
    var oldDep = num(g.monthlyDeposit), newDep = Math.floor(oldDep * factor); /* whole shekels, rounded down so that together they never pass the saving */
    var old = monthsFromStart(g, today, g.targetAmount, oldDep);
    var now = monthsFromStart(g, today, g.targetAmount, newDep);
    return { id: g.id, name: g.name, emoji: g.emoji || "", oldDeposit: oldDep, newDeposit: newDep, goal: g,
      oldDate: old.months === null ? null : addMonths(start, old.months),
      newDate: now.status === "ok" ? addMonths(start, now.months) : null,
      status: now.status };
  });
}

/* The plan with the new deposits applied from today: every goal keeps what it had saved until now, and the rest follows the new deposit. */
export function applyStretch(plan, today) {
  return plan.map(function (r) { return changePlan(r.goal, today, { monthlyDeposit: r.newDeposit }); });
}

/* ---- changes that count from today ---- */
function dayOf(d) { return toISODate(d); }
/* the parts already cut off the current period, and where the current part starts */
function openParts(b) {
  var h = b.investHistory || [], i = h.length;
  while (i > 0 && h[i - 1].more) i--;
  return { done: h.slice(0, i), parts: h.slice(i), from: h.length > i ? h[h.length - 1].until : b.investSince };
}
/* The earliest date another track can start from: the end of the last finished period ("" = none). */
export function investFloor(b) { var d = openParts(b).done; return d.length ? d[d.length - 1].until : ""; }
/* The history with the current period closed on `until` (ISO), keeping the monthly deposit it had.
   Parts after that date are dropped; what they changed in the amount is kept. */
export function closePeriod(b, until, dep) {
  var o = openParts(b), kept = [], carried = 0, from = b.investSince;
  o.parts.forEach(function (p) {
    if (p.since >= until) { carried += Number(p.shift) || 0; return; }
    if (p.until > until) { p = Object.assign({}, p, { until: until }); }
    kept.push(p); from = p.until;
  });
  var hist = o.done.concat(kept);
  if (from < until) {
    var last = { trackId: b.investTrack, since: from, until: until, ret: b.investRet === undefined ? null : b.investRet, fee: b.investFee === undefined ? null : b.investFee };
    if (num(dep) > 0) last.dep = num(dep);
    if (carried) last.shift = carried;
    hist.push(last);
  } else if (kept.length) {
    var end = Object.assign({}, kept[kept.length - 1]); delete end.more;
    if (carried) end.shift = (Number(end.shift) || 0) + carried;
    hist[hist.length - 1] = end;
  }
  return hist;
}
/* The monthly deposit into the investment, or the unallocated amount, changed (the budget or a goal was edited): what happened until today keeps the old numbers.
   Returns the new investHistory, or null when there is nothing to record. */
export function carryInvestment(oldB, oldGoals, newB, newGoals, today) {
  if (!oldB || !newB || !oldB.investTrack || oldB.investTrack !== newB.investTrack || oldB.investSince !== newB.investSince) return null;
  var a = summarize(oldB, oldGoals, today), z = summarize(newB, newGoals, today);
  var dep = investDeposit(a, oldB), shift = z.unallocated - a.unallocated;
  if (dep === investDeposit(z, newB) && !shift) return null;
  var anchor = parseISODate(oldB.investSince), o = openParts(oldB), from = parseISODate(o.from);
  if (!anchor || !from || isNaN(anchor.getTime())) return null;
  var hist = (oldB.investHistory || []).slice();
  if (completedMonths(anchor, today) - completedMonths(anchor, from) > 0) {
    var part = { trackId: oldB.investTrack, since: o.from, until: dayOf(today), ret: oldB.investRet === undefined ? null : oldB.investRet, fee: oldB.investFee === undefined ? null : oldB.investFee, more: true };
    if (dep > 0) part.dep = dep;
    if (shift) part.shift = shift;
    hist.push(part);
  } else {
    /* no monthly step since the last cut: the new deposit simply applies, only a change of the amount has to be remembered */
    if (!o.parts.length || !shift) return null;
    var prev = Object.assign({}, hist[hist.length - 1]); prev.shift = (Number(prev.shift) || 0) + shift; hist[hist.length - 1] = prev;
  }
  return hist;
}

/* No budget: nothing stored, or a stored one with nothing in it. */
export function isEmptyBudget(b) {
  return !b || ["pool", "income", "expenses", "saving", "savingManual"].every(function (k) { return !(Number(b[k]) > 0); });
}

/* What a save of the budget page changed, for the "התקציב עודכן" popup: the monthly saving and what is left of it for deposits, before and after.
   null when neither changed (then the page only shows the small "saved" message). before is null or empty on the first save: then from is null. */
export function savedChange(before, after, goals, today) {
  var a = summarize(after, goals, today);
  var to = { saving: a.saving, left: investRoom(a) }, out = { to: to, status: a.status, gap: Math.max(0, a.gap) };
  if (isEmptyBudget(before)) { out.from = null; return to.saving > 0 ? out : null; }
  var b = summarize(before, goals, today), from = { saving: b.saving, left: investRoom(b) };
  if (Math.round(from.saving) === Math.round(to.saving) && Math.round(from.left) === Math.round(to.left)) return null;
  out.from = from; out.diff = to.saving - from.saving;
  return out;
}
