/* A track's return and fee belong to the user's track: the numbers set here are what every screen reads from TRACKS,
   and changing them moves the existing goals and the investment on that track from today on (what was saved until today keeps its numbers). */
import { TRACKS, trackById } from "../data/tracks.js";
import { changePlan, completedMonths, parseISODate, addMonths, toISODate } from "./calc.js";
import { summarize, investDeposit, closePeriod } from "./budget.js";

var BASE = {};
TRACKS.forEach(function (t) { BASE[t.id] = { ret: t.defaultReturnPct, fee: t.defaultFeePct }; });
var own = {};

export function applyRates(map) {
  own = {};
  TRACKS.forEach(function (t) {
    var r = map && map[t.id];
    if (r) own[t.id] = { ret: Number(r.ret), fee: Number(r.fee) || 0 };
    var use = own[t.id] || BASE[t.id];
    t.defaultReturnPct = use.ret; t.defaultFeePct = use.fee;
  });
}
export function hasOwnRate(id) { return !!own[id]; }
export function baseRate(id) { return BASE[id]; }

/* From the edits of a screen ([{ id, ret, fee }]) keep the real changes: valid numbers that differ from what the track has now. */
export function realChanges(list) {
  return (list || []).map(function (c) { return { id: c.id, ret: c.ret === "" || c.ret === null || c.ret === undefined ? null : Number(c.ret), fee: c.fee === "" || c.fee === undefined || c.fee === null ? 0 : Number(c.fee) }; })
    .filter(function (c) {
      var t = trackById(c.id);
      if (c.ret === null || !isFinite(c.ret) || c.ret < 0 || c.ret > 100 || !isFinite(c.fee) || c.fee < 0 || c.fee > 10) return false;
      return c.ret !== t.defaultReturnPct || c.fee !== t.defaultFeePct;
    });
}
function mine(g) { return !g.fromOthers && (!g.myRole || g.myRole === "owner"); }

/* What the changes do. Call before applyRates (it needs the numbers as they are now).
   -> { goals: the goals to save, budget: the budget to save or null } */
export function planRateChanges(changes, goals, budget, today) {
  var byId = {}; changes.forEach(function (c) { byId[c.id] = c; });
  var moved = (goals || []).filter(function (g) {
    var c = byId[g.trackId];
    return c && mine(g) && (Number(g.annualReturnPct) !== c.ret || (Number(g.managementFeePct) || 0) !== c.fee);
  }).map(function (g) { var c = byId[g.trackId]; return changePlan(g, today, { annualReturnPct: c.ret, managementFeePct: c.fee }); });
  var next = null;
  if (budget && budget.investTrack) {
    var touched = false;
    var filled = function (p, id) {
      var t = trackById(id);
      return { ret: p.ret === null || p.ret === undefined ? t.defaultReturnPct : p.ret, fee: p.fee === null || p.fee === undefined ? t.defaultFeePct : p.fee };
    };
    /* earlier periods that follow the track's numbers keep the ones they had */
    var history = (budget.investHistory || []).map(function (h) {
      if (!byId[h.trackId] || (h.ret !== null && h.ret !== undefined && h.fee !== null && h.fee !== undefined)) return h;
      touched = true; return Object.assign({}, h, filled(h, h.trackId));
    });
    var c = byId[budget.investTrack];
    next = Object.assign({}, budget);
    if (c) {
      var now = filled({ ret: budget.investRet, fee: budget.investFee }, budget.investTrack);
      if (now.ret !== c.ret || now.fee !== c.fee) {
        touched = true;
        var since = parseISODate(budget.investSince), k = since ? completedMonths(since, today) : 0;
        if (k > 0) {
          /* the months that passed become a period of their own, with the old numbers and the monthly deposit they had */
          var until = toISODate(addMonths(since, k));
          history = closePeriod(Object.assign({}, budget, { investHistory: history, investRet: now.ret, investFee: now.fee }), until, investDeposit(summarize(budget, goals || [], today), budget));
          next.investSince = until;
        }
        next.investRet = null; next.investFee = null;
      }
    }
    next.investHistory = history;
    if (!touched) next = null;
  }
  return { goals: moved, budget: next };
}
