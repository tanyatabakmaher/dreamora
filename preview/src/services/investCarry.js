/* The money that goes to the investment comes out of the budget and the goals. Whenever one of them is saved, what the investment had until today is recorded first,
   so a change never rewrites the past. Wraps the two repos; goals() and budget() make plain ones. */
import { carryInvestment } from "../lib/budget.js";
import { todayDate } from "../lib/format.js";

var INV = ["investTrack", "investSince", "investRet", "investFee", "investHistory", "investMonthly"];

export function carryingBudgetRepo(budget, goals) {
  var repo = budget();
  return Object.assign({}, repo, {
    save: function (b) {
      return Promise.all([repo.load(), goals().load()]).then(function (r) {
        var old = r[0]; if (!old) return repo.save(b);
        var next = Object.assign({}, old, b);
        INV.forEach(function (k) { if (b[k] === undefined) next[k] = old[k]; });
        /* the same period: the stored history is the one to build on (a screen may hold an older copy) */
        if (next.investTrack === old.investTrack && next.investSince === old.investSince) {
          next.investHistory = carryInvestment(old, r[1] || [], Object.assign({}, next, { investHistory: old.investHistory }), r[1] || [], todayDate()) || old.investHistory;
        }
        return repo.save(next);
      });
    }
  });
}

export function carryingGoalsRepo(goals, budget) {
  var repo = goals();
  function around(change, write) {
    var b = budget();
    return Promise.all([b.load(), repo.load()]).then(function (r) {
      var old = r[0], before = (r[1] || []).slice();
      var history = old ? carryInvestment(old, before, old, change(before), todayDate()) : null;
      return write().then(function (res) {
        return history ? b.save(Object.assign({}, old, { investHistory: history })).then(function () { return res; }) : res;
      });
    });
  }
  return Object.assign({}, repo, {
    save: function (g) {
      return around(function (list) {
        var found = list.some(function (x) { return x.id === g.id; });
        return found ? list.map(function (x) { return x.id === g.id ? Object.assign({}, x, g) : x; }) : list.concat([g]);
      }, function () { return repo.save(g); });
    },
    remove: function (id) { return around(function (list) { return list.filter(function (x) { return x.id !== id; }); }, function () { return repo.remove(id); }); }
  });
}
