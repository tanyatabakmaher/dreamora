/* Saving a track's new return / fee, wherever it was typed: ask first (saying what it will change), then store the track's numbers,
   move the goals and the investment on it from today, and use the new numbers on every screen.
   setupRates(repos) once; loadRates() after sign-in; commitRates(list, openerEl) -> Promise<{ ok, changed }> (ok = false: the user said no, or it could not be saved). */
import { S } from "../strings.js";
import { esc } from "../lib/dom.js";
import { todayDate } from "../lib/format.js";
import { trackById } from "../data/tracks.js";
import { applyRates, baseRate, realChanges, planRateChanges } from "../lib/trackRates.js";
import { createConfirm } from "./ConfirmDialog.js";
import { showToast } from "./ui/Toast.js";

var repos = null, confirm = null, current = {};

export function setupRates(r) { repos = r; }
export function loadRates() {
  applyRates({}); current = {};
  if (!repos) return Promise.resolve();
  return repos.rates().load().then(function (m) { current = m; applyRates(m); });
}
export function resetRates() { current = {}; applyRates({}); }

function fill(t, m) { return Object.keys(m).reduce(function (s, k) { return s.split("{" + k + "}").join(m[k]); }, t); }
function row(label, from, to) {
  return '<span class="fu-cf-row"><span>' + esc(label) + "</span><span>" + (from !== to ? "<del><bdi>" + esc(from) + "%</bdi></del> ← " : "") + "<b><bdi>" + esc(to) + "%</bdi></b></span></span>";
}

export function commitRates(list, openerEl) {
  var changes = realChanges(list);
  if (!repos || !changes.length) return Promise.resolve({ ok: true, changed: false });
  var goalsRepo = repos.goals(), budgetRepo = repos.budget(), ratesRepo = repos.rates(), today = todayDate();
  return Promise.all([goalsRepo.load(), budgetRepo.load()]).then(function (r) {
    var plan = planRateChanges(changes, r[0] || [], r[1], today), n = plan.goals.length;
    var html = changes.map(function (c) {
      var t = trackById(c.id);
      return '<span class="rc-name">' + esc(t.labelHe) + "</span>" + row(S["rc.return"], String(t.defaultReturnPct === null ? "—" : t.defaultReturnPct), String(c.ret)) + row(S["rc.fee"], String(t.defaultFeePct), String(c.fee));
    }).join("");
    var what = [n === 1 ? S["rc.goal"] : n > 1 ? fill(S["rc.goals"], { n: String(n) }) : S["rc.noGoals"]];
    if (plan.budget) what.push(S["rc.invest"]);
    html += '<span class="rc-note">' + esc(what.join(" ")) + " " + esc(S["rc.from"]) + "</span>";
    if (!confirm) confirm = createConfirm({ title: S["rc.title"], body: "", yes: S["rc.yes"], no: S["rc.no"], variant: "primary" });
    return confirm.ask(openerEl, { html: html }).then(function (yes) {
      if (!yes) return { ok: false, changed: false };
      var next = Object.assign({}, current);
      var writes = changes.map(function (c) {
        var base = baseRate(c.id), back = base.ret === c.ret && base.fee === c.fee;
        if (back) delete next[c.id]; else next[c.id] = { ret: c.ret, fee: c.fee };
        return function () { return ratesRepo.save(c.id, back ? null : next[c.id]); };
      }).concat(plan.goals.map(function (g) { return function () { return goalsRepo.save(g); }; }));
      if (plan.budget) writes.push(function () { return budgetRepo.save(plan.budget); });
      return writes.reduce(function (p, w) { return p.then(w); }, Promise.resolve()).then(function () {
        current = next; applyRates(current);
        return { ok: true, changed: true };
      });
    });
  }).catch(function (e) { if (window.console) console.error(e); showToast(S["rc.failed"]); return { ok: false, changed: false }; });
}
