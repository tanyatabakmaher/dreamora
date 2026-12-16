/* "Create a goal from this calculation", as a popup over the calculator: the regular goal form, filled with the calculator's numbers.
   The same rules as a new goal on the goals page: a budget first, no track chosen for the user, nothing that asks for more than the budget has free.
   o = repo, budgetRepo, sharing (service or null), ownEmail(), onBudget(). Returns { open(numbers, openerEl), destroy() }. */
import { track, goalType } from "../lib/track.js";
import { S } from "../strings.js";
import { esc } from "../lib/dom.js";
import { money, todayDate } from "../lib/format.js";
import { summarize, isEmptyBudget } from "../lib/budget.js";
import { checkFit } from "../lib/budgetFit.js";
import { computeGoal, currentMilestone } from "../lib/calc.js";
import { fitHtml, wireFit } from "./FitCheck.js";
import { createConfirm } from "./ConfirmDialog.js";
import { createGoalForm } from "./GoalForm.js";
import { createGoalStartChooser } from "./GoalStartChooser.js";
import { showToast, showSuccess } from "./ui/Toast.js";

var KINDS = { home: { name: "calcs.goal.home", image: "pics/icons/goal-4.webp" } };

/* what the calculator worked out, shown at the top of the form */
function noteHtml(c) {
  function row(label, value, cls) { return '<div class="' + (cls || "") + '"><dt>' + esc(S[label]) + '</dt><dd class="num"><bdi>' + esc(money(value)) + "</bdi></dd></div>"; }
  return '<div class="gf-calc"><h3>' + esc(S["calcs.note.title"]) + "</h3><dl>" +
    row("calcs.note.price", c.price) + row("calcs.note.equity", c.equity) + row("calcs.note.closing", c.closing) +
    row("calcs.need", c.target, "sum") + row("calcs.note.have", c.initial) + row("calcs.note.monthly", c.monthly) + "</dl></div>";
}

export function createCalcGoal(o) {
  var goals = [], budget = null, starting = false;
  var fitConfirm = createConfirm({ title: S["fit.goal.title"], body: "", yes: S["fit.goal.yes"], no: S["fu.confirm.no"], variant: "primary" });
  function fitFor(goal, openerEl) {
    var pass = { ok: true, budget: null };
    return o.budgetRepo.load().then(function (b) {
      var fit = checkFit(b, goals, goal, todayDate()), toSave = null;
      if (!fit || fit.kind === "enough") return pass;
      return fitConfirm.ask(openerEl, { html: fitHtml(fit, b), onShow: function (body, yes) { toSave = wireFit(fit, b, body, yes); } })
        .then(function (yes) { return yes ? { ok: true, budget: toSave() } : { ok: false, budget: null }; });
    }).catch(function (e) { if (window.console) console.error(e); showToast(S["bd.loadFailed"]); return { ok: false, budget: null }; });
  }
  function avail() {
    if (!budget) return null;
    var s = summarize(budget, goals, todayDate());
    return { pool: s.poolTotal, usedInitial: s.allocated, saving: s.saving, usedMonthly: s.required };
  }
  function reload() { return o.repo.load().then(function (g) { goals = g; }); }
  /* a new goal only: the goal first, then the budget agreed to in the popup, then the invitations */
  function save(g, diff, newBudget) {
    g.notifiedMilestonePct = currentMilestone(computeGoal(g, todayDate()).progressPct);
    var saving = o.repo.save(g).catch(function (e) { showToast(e && e.storage ? S["error.storageFull"] : S["save.failed"]); throw e; });
    saving.then(function () {
      goals.push(g);
      track("goal_created", { goal_type: goalType(g, diff) });
      if (diff && o.sharing && diff.add.length) track("invite_sent", { count: diff.add.length });
      if (newBudget) o.budgetRepo.save(newBudget).catch(function () { showToast(S["bd.saveFailed"]); });
    }, function () {});
    if (diff && o.sharing) return saving.then(function () { return o.sharing.apply(g.id, diff); }).then(function () { showSuccess(S["goal.created"], g); });
    saving.then(function () { showSuccess(S["goal.created"], g); }, function () {});
  }
  var form = createGoalForm({ checkFit: fitFor, avail: avail, sharing: !!o.sharing, ownEmail: o.ownEmail, onSave: save, onRates: reload, onDelete: function () {} });
  var chooser = createGoalStartChooser({ onBudget: o.onBudget, onKnownDeposit: function () {}, onKnownDate: function () {} });
  return {
    open: function (c, openerEl) {
      var kind = KINDS[c.calc];
      if (!kind || starting) return;
      starting = true;
      track("goal_start");
      Promise.all([reload(), o.budgetRepo.load()]).then(function (r) {
        starting = false;
        budget = r[1] || null;
        if (isEmptyBudget(budget)) { chooser.open(openerEl, null, true); return; }
        form.open(null, openerEl, null, { name: S[kind.name], image: kind.image, targetAmount: c.target, initialAmount: c.initial, monthlyDeposit: c.monthly }, noteHtml(c));
      }).catch(function (e) { starting = false; if (window.console) console.error(e); showToast(S["load.failed"]); });
    },
    destroy: function () { form.destroy(); chooser.destroy(); fitConfirm.destroy(); }
  };
}
