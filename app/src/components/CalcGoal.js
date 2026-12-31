/* "Create a goal from this calculation", as a popup over the calculator: the regular goal form, filled with the calculator's numbers.
   The same rules as a new goal on the goals page: a budget first, no track chosen for the user, nothing that asks for more than the budget has free.
   Without a budget, the short budget popup opens first, over the calculator, and the goal form follows with the same numbers (they stay in memory; the page does not change).
   o = repo, budgetRepo, sharing (service or null), ownEmail(), onSaved() (where to go after the goal was saved). Returns { open(numbers, openerEl), destroy() }. */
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
import { createBudgetDialog } from "./BudgetDialog.js";
import { showToast, showSuccess } from "./ui/Toast.js";

var KINDS = { home: { name: "calcs.goal.home", image: "pics/icons/goal-4.webp" },
  wedding: { name: "calcs.goal.wedding", image: "pics/icons/goal-6.webp" },
  trip: { name: "calcs.goal.trip", image: "pics/icons/goal-1.webp" },
  grant: { blank: true }, /* the grant is money, not a goal: the form opens empty and the user picks */
  /* new baby: one kind per button on the page */
  baby_birth: { name: "calcs.goal.baby", image: "pics/icons/goal-7.webp" },
  baby_total: { name: "calcs.goal.baby", image: "pics/icons/goal-7.webp" },
  baby_items: { name: "calcs.goal.items", image: "pics/icons/goal-7.webp" },
  baby_cushion: { name: "calcs.goal.cushion", image: "pics/icons/goal-10.webp" },
  baby_car: { name: "calcs.goal.car", image: "pics/icons/goal-5.webp" },
  mitzvah: { name: "calcs.goal.bar", image: "pics/icons/goal-9.webp" },
  family: { name: "calcs.goal.family", image: "pics/icons/goal-1.webp" } };

/* what the target is made of, in one line under the target field (the other numbers are already in the fields) */
function noteHtml(c) {
  if (/^baby_/.test(c.calc)) return c.target ? '<p class="hint gf-calc">' + esc(S["calcs.note." + c.calc]) + "</p>" : "";
  if (c.calc === "family") return c.target ? '<p class="hint gf-calc">' + esc(S[c.dest ? "calcs.note.family" : "calcs.note.family.any"].replace("{nights}", c.nights).replace("{dest}", c.dest ? "ב" + c.dest : "").replace("{months}", c.months).replace("  ", " ")) + "</p>" : "";
  if (c.calc === "mitzvah") return c.target ? '<p class="hint gf-calc">' + esc(S["calcs.note.mitzvah"].replace("{months}", c.months)) + "</p>" : "";
  var text = c.calc === "trip" ? S["calcs.note.trip"].replace("{duration}", c.duration).replace("{dest}", c.dest)
    : c.calc === "wedding"
    ? S[c.dest ? "calcs.note.wedding.dest" : "calcs.note.wedding"].replace("{guests}", c.guests.toLocaleString("en-US"))
    : S["calcs.note.home"].replace("{equity}", money(c.equity)).replace("{closing}", money(c.closing)).replace("{price}", money(c.price));
  return '<p class="hint gf-calc">' + esc(text) + "</p>";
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
  /* the goals that already exist ask for more than the budget saves: without saying so, the "over by" number looks wrong */
  function shortNote() {
    var a = avail(), gap = a ? a.usedMonthly - a.saving : 0;
    return gap > 0 ? '<p class="hint gf-calc">' + esc(S["calcs.short"].replace("{amount}", money(gap))) + "</p>" : "";
  }
  function reload() { return o.repo.load().then(function (g) { goals = g; }); }
  /* a new goal only: the goal first, then the budget agreed to in the popup, then the invitations */
  function save(g, diff, newBudget) {
    g.notifiedMilestonePct = currentMilestone(computeGoal(g, todayDate()).progressPct);
    var saving = o.repo.save(g).catch(function (e) { showToast(e && e.storage ? S["error.storageFull"] : S["save.failed"]); throw e; });
    var budgetSaved = null;
    saving.then(function () {
      goals.push(g);
      track("goal_created", { goal_type: goalType(g, diff) });
      if (diff && o.sharing && diff.add.length) track("invite_sent", { count: diff.add.length });
      if (newBudget) budgetSaved = o.budgetRepo.save(newBudget).catch(function () { showToast(S["bd.saveFailed"]); });
    }, function () {});
    function done() {
      showSuccess(S["goal.created"], g);
      /* to the goals page, once the budget agreed to is saved too (and after the form has closed itself) */
      Promise.resolve(budgetSaved).then(function () { setTimeout(function () { if (!gone && o.onSaved) o.onSaved(); }, 0); });
    }
    if (diff && o.sharing) return saving.then(function () { return o.sharing.apply(g.id, diff); }).then(done);
    saving.then(done, function () {});
  }
  var form = createGoalForm({ checkFit: fitFor, avail: avail, sharing: !!o.sharing, ownEmail: o.ownEmail, onSave: save, onRates: reload, onDelete: function () {} });
  var budgetDialog = null, gone = false;
  function openForm(c, openerEl) {
    var kind = KINDS[c.calc];
    if (kind.blank) { form.open(null, openerEl); return; }
    form.open(null, openerEl, null, { name: S[c.kid === "bat" ? "calcs.goal.bat" : c.calc === "family" && !c.dest ? "calcs.goal.family.any" : kind.name].replace("{dest}", c.dest || ""), image: kind.image, targetAmount: c.target || undefined, initialAmount: c.initial || undefined, monthlyDeposit: c.monthly || undefined }, noteHtml(c), shortNote());
  }
  /* saved or skipped: with a budget now, go on to the goal; without one, stay on the calculator */
  function askBudget(c, openerEl) {
    budgetDialog = createBudgetDialog({ budgetRepo: o.budgetRepo, note: S[KINDS[c.calc].blank ? "calcs.budgetFirst.new" : "calcs.budgetFirst"], onDone: function () {
      budgetDialog = null;
      if (gone) return;
      o.budgetRepo.load().then(function (b) {
        budget = b || null;
        if (!gone && !isEmptyBudget(budget)) openForm(c, openerEl);
      }).catch(function () { showToast(S["bd.loadFailed"]); });
    } });
    budgetDialog.open();
  }
  return {
    open: function (c, openerEl) {
      if (!KINDS[c.calc] || starting || budgetDialog) return;
      starting = true;
      track("goal_start");
      Promise.all([reload(), o.budgetRepo.load()]).then(function (r) {
        starting = false;
        budget = r[1] || null;
        if (isEmptyBudget(budget)) askBudget(c, openerEl); else openForm(c, openerEl);
      }).catch(function (e) { starting = false; if (window.console) console.error(e); showToast(S["load.failed"]); });
    },
    destroy: function () { gone = true; if (budgetDialog) budgetDialog.destroy(); form.destroy(); fitConfirm.destroy(); }
  };
}
