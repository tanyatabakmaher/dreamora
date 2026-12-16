import { footerHtml } from "./Footer.js";
import { pageLoader } from "./PageLoader.js";
import { track, goalType } from "../lib/track.js";
import { fromHTML } from "../lib/dom.js";
import { S } from "../strings.js";
import { Button } from "./ui/Button.js";
import { showToast, showSuccess } from "./ui/Toast.js";
import { createGoalList } from "./GoalList.js";
import { checkFit } from "../lib/budgetFit.js";
import { fitHtml, wireFit } from "./FitCheck.js";
import { pauseHtml } from "./PausePopup.js";
import { createGoalForm } from "./GoalForm.js";
import { createGoalPlanFlow } from "./GoalPlanFlow.js";
import { createGoalStartChooser } from "./GoalStartChooser.js";
import { createConfirm } from "./ConfirmDialog.js";
import { createBudgetSummary } from "./BudgetSummary.js";
import { createPageHelp } from "./PageHelp.js";
import { createInvestDialog } from "./InvestDialog.js";
import { summarize, isEmptyBudget } from "../lib/budget.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { PlusIcon } from "./ui/Icons.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { computeGoal, currentMilestone, pauseGoal, resumeGoal, completedMonths, parseISODate, netReturnPct } from "../lib/calc.js";
import { todayDate } from "../lib/format.js";
import { migrateGoals, syncNotifications, unreadCount, markRead, markAllRead, removeForGoal } from "../lib/notifications.js";

/* The main screen: brand bar, title row, goal list, goal form, profile dialog, delete confirmation.
   o.repo = goals storage, o.notifRepo = notifications storage, o.sharing = sharing service or null (demo mode has no sharing), o.auth = auth service (getProfile / updateProfile), o.onLogout(), o.onBudget() opens the budget page */
export function createGoalsScreen(o) {
  var el = fromHTML('<div><div class="wrap"><div class="titlebar"><div class="title-help"><h1>' + S["home.title"] + '</h1><button type="button" class="help-btn" id="gs-help" aria-haspopup="dialog" aria-label="' + S["help.aria"] + '">?</button></div>' +
    Button({ id: "gs-add", label: S["home.addGoal"], icon: PlusIcon(), extraClass: "add-btn" }) +
    '<button type="button" class="fab" id="gs-fab" aria-label="' + S["home.addGoal"] + '"><span class="fab-pol fab-pol-back" aria-hidden="true"><img src="pics/icons/goal-5.webp" alt="" draggable="false"></span>' +
    '<span class="fab-pol fab-pol-front" aria-hidden="true"><img src="pics/icons/goal-1.webp" alt="" draggable="false"></span><span class="fab-plus" aria-hidden="true">' + PlusIcon() + "</span></button>" +
    '</div></div>' +
    footerHtml() + "</div>");
  var profile = { name: "", email: "", photo: null, phone: "" };
  var profileDialog = createProfileDialog({
    auth: o.auth, onDeleted: o.onDeleted,
    save: function (p) { return o.auth.updateProfile(p); },
    onSaved: function (p) { profile = p; header.setProfile(p); list.render(goals); }
  });
  var notifications = [];
  var notifScreen = createNotificationsScreen({
    onOpen: function (n) {
      notifications = markRead(notifications, n.id); refreshBell();
      o.notifRepo.markRead(n.id).catch(function () { showToast(S["notif.failed"]); });
      notifScreen.close();
      if (n.goalId) setTimeout(function () { list.reveal(n.goalId); }, 60);
    },
    onRespond: function (n, accept) {
      if (!o.sharing) return;
      o.sharing.respond(n.id, accept).then(function (goalId) {
        notifications = notifications.map(function (x) {
          return x.id === n.id ? Object.assign({}, x, { read: true, payload: Object.assign({}, x.payload, { state: accept && goalId ? "accepted" : "declined" }) }) : x;
        });
        refreshBell(); notifScreen.update(notifications, todayDate());
        if (accept && goalId) reloadGoals().then(function () { notifScreen.close(); setTimeout(function () { list.reveal(goalId); }, 60); });
      }).catch(function () { showToast(S["notif.failed"]); notifScreen.update(notifications, todayDate()); });
    },
    onMarkAll: function () {
      notifications = markAllRead(notifications); refreshBell(); notifScreen.update(notifications, todayDate());
      o.notifRepo.markAllRead().catch(function () { showToast(S["notif.failed"]); });
    }
  });
  function refreshBell() { header.setUnread(unreadCount(notifications)); }
  /* Create notifications for milestones crossed since last time, and remember the highest one on each goal. Safe to run repeatedly. */
  function sync() {
    var today = todayDate(), res = syncNotifications(goals, notifications, today);
    goals = res.goals; notifications = res.notifications; refreshBell();
    res.changedGoals.forEach(function (g) { o.repo.save(g).catch(function () {}); });
    if (res.created.length) o.notifRepo.add(res.created).then(function () { return o.notifRepo.remove(res.dropped); }).catch(function () { showToast(S["notif.failed"]); });
  }
  var header = createAppHeader({
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onBudget: function () { if (o.onBudget) o.onBudget(); },
    onFuture: function () { if (o.onFuture) o.onFuture(); },
    onCalcs: function () { if (o.onCalcs) o.onCalcs(); },
    onSavings: function (opener) { if (invest) invest.open(opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  var pageLoad = pageLoader(el, "loading.goals");
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); if (typeof list !== "undefined" && loaded) list.render(goals); }).catch(function () {});
  var goals = [], loaded = false; /* loaded: the first goals load has finished (until then the list shows the loader) */
  var list = createGoalList({
    canShare: function () { return !!o.sharing; },
    canDiscover: function () { return !!o.repo.searchPublicOthers; },
    searchOthers: function (q) { return o.repo.searchPublicOthers(q); },
    viewer: function () { return { name: profile.name, photo: profile.photo }; },
    onAdd: function (opener) { startGoal(opener, opener.dataset.mode || null); },
    onEdit: function (g, opener) { if (g) { track("goal_open", { goal_type: goalType(g) }); loadBudget(); form.open(g, opener); } },
    onDelete: function (g, opener) { if (g) removeGoal(g, opener); },
    onPause: function (g, opener) { if (g) togglePause(g, opener); },
    onBudget: function () { if (o.onBudget) o.onBudget(); },
    /* phones, no goals yet: the two-step card needs to know whether a budget exists (null until that is known, or without a budget service) */
    onboard: function () {
      if (!o.budgetRepo || !budgetKnown) return null;
      return { hasBudget: !isEmptyBudget(budgetData), saving: budgetData ? Number(budgetData.saving) || 0 : 0, pool: budgetData ? Number(budgetData.pool) || 0 : 0 };
    }
  });
  /* The budget overview sits between the title and the list; it re-renders whenever the list does. */
  var invest = o.budgetRepo ? createInvestDialog({ toPage: o.onSavingsPage, budgetRepo: o.budgetRepo, goals: function () { return goals; }, onSaved: function () { reloadGoals(); loadBudget(); } }) : null;
  var summary = createBudgetSummary({ budgetRepo: o.budgetRepo, onOpen: function () { if (o.onBudget) o.onBudget(); }, onInvest: function (opener) { if (invest) invest.open(opener); } });
  var listRender = list.render;
  list.render = function (g) { listRender.call(list, g); summary.update(g); };
  el.querySelector(".wrap").appendChild(summary.el);
  el.querySelector(".wrap").appendChild(list.el);
  var summaryReady = o.budgetRepo ? summary.load() : Promise.resolve();
  var confirm = createConfirm({ title: S["delete.confirm.title"], body: S["delete.confirm.body"], yes: S["delete.confirm.yes"], no: S["delete.confirm.no"] });
  /* Delete (owner) or leave (participant) after the "are you sure" dialog; used by the card's trash button and by the edit form.
     A participant who leaves disappears from the goal's participants and the owner is notified; the owner deleting tells the participants (both done by the database). */
  function removeGoal(g, openerEl, closeForm) {
    var leaving = !!g.myRole && g.myRole !== "owner" && !!o.sharing;
    var texts = leaving ? { title: S["leave.confirm.title"], body: S["leave.confirm.body"], yes: S["leave.confirm.yes"] }
      : (g.members && g.members.length ? { body: S["delete.confirm.bodyShared"] } : null);
    confirm.ask(openerEl, texts).then(function (yes) {
      if (!yes) return;
      goals = goals.filter(function (x) { return x.id !== g.id; });
      notifications = removeForGoal(notifications, g.id); refreshBell();
      list.render(goals);
      if (closeForm) closeForm();
      track(leaving ? "goal_leave" : "goal_delete", { goal_type: goalType(g) });
      o.notifRepo.removeForGoal(g.id).catch(function () {});
      var done = leaving ? o.sharing.leave(g.id) : o.repo.remove(g.id);
      done.catch(function () { showToast(S["save.failed"]); reloadGoals(); });
    });
  }
  /* Pause or continue after the popup that says what happens to the money. The budget itself changes only when continuing needs more than is free. */
  var pauseConfirm = createConfirm({ title: S["pause.title"], body: "", yes: S["pause.yes"], no: S["fu.confirm.no"], variant: "primary" });
  function togglePause(g, openerEl) {
    var load = o.budgetRepo ? o.budgetRepo.load() : Promise.resolve(null);
    load.then(function (b) {
      var today = todayDate(), resume = !!g.pausedAt, next = resume ? resumeGoal(g, today) : pauseGoal(g, today);
      var fit = resume ? checkFit(b, goals, next, today) : null, toSave = null;
      return pauseConfirm.ask(openerEl, {
        title: S[resume ? "resume.title" : "pause.title"], yes: S[resume ? "resume.yes" : "pause.yes"], html: pauseHtml(g, next, goals, b, fit, today),
        onShow: function (body, yes) { yes.disabled = false; toSave = wireFit(fit, b, body, yes); }
      }).then(function (yes) { if (yes) saveGoal(next, null, toSave()); });
    }).catch(function (e) { if (window.console) console.error(e); showToast(S["bd.loadFailed"]); });
  }
  function reloadGoals() {
    return o.repo.load().then(function (g) { goals = g; list.render(goals); }).catch(function () {});
  }
  function saveGoal(g, diff, newBudget) {
    var existing = goals.find(function (x) { return x.id === g.id; });
    if (existing) { g.members = existing.members || []; g.myRole = existing.myRole; }
    /* Earlier deposit periods stay as long as the starting point is the same. */
    if (existing && existing.history && g.history === undefined && g.startDate === existing.startDate && g.initialAmount === existing.initialAmount) g.history = existing.history;
    /* Editing a paused goal keeps it paused; if its past was reset, the months before the pause still had their deposit. */
    if (existing && existing.pausedAt && g.pausedAt === undefined) {
      g.pausedAt = existing.pausedAt;
      var k = completedMonths(parseISODate(g.startDate), parseISODate(g.pausedAt));
      if (g.history === undefined && k > 0) g.history = [{ until: k, deposit: g.monthlyDeposit || 0, ret: netReturnPct(g.annualReturnPct, g.managementFeePct) }];
    }
    /* Progress that already exists when a goal is created or edited never produces notifications. */
    g.notifiedMilestonePct = currentMilestone(computeGoal(g, todayDate()).progressPct);
    var prev = goals.slice();
    /* what to say once it is in */
    var done = S[!existing ? "goal.created" : g.pausedAt && !existing.pausedAt ? "goal.paused" : existing.pausedAt && g.pausedAt === null ? "goal.resumed" : "fu.saved"];
    var event = !existing ? "goal_created" : g.pausedAt && !existing.pausedAt ? "goal_pause" : existing.pausedAt && g.pausedAt === null ? "goal_resume" : "goal_edit";
    var i = goals.findIndex(function (x) { return x.id === g.id; });
    if (i >= 0) goals[i] = g; else goals.push(g);
    list.render(goals);
    var saving = o.repo.save(g).catch(function (e) {
      goals = prev; list.render(goals); /* undo the optimistic change */
      showToast(e && e.storage ? S["error.storageFull"] : S["save.failed"]);
      throw e;
    });
    saving.then(function () {
      track(event, { goal_type: goalType(g, diff) });
      if (diff && o.sharing && diff.add.length) track("invite_sent", { count: diff.add.length });
    }, function () {});
    /* the budget the user agreed to in the popup, once the goal itself is in */
    if (newBudget) saving.then(function () { return o.budgetRepo.save(newBudget).then(function () { loadBudget(); summary.load(); }).catch(function () { showToast(S["bd.saveFailed"]); }); }, function () {});
    if (diff && o.sharing) {
      /* The goal is saved first, then the sharing changes; the dialog waits for both and stays open (draft kept) if sharing fails. */
      return saving.then(function () { return o.sharing.apply(g.id, diff); }).then(function () { return reloadGoals(); }).then(function () { sync(); showSuccess(done, g); });
    }
    saving.then(function () { sync(); showSuccess(done, g); }, function () {});
  }
  /* Free budget for the new-goal dialogs: what the user has and saves, and what the other goals already use (null without a budget). */
  var budgetData = null, budgetKnown = false, onbKey = "";
  function loadBudget() {
    if (o.budgetRepo) o.budgetRepo.load().then(function (b) {
      budgetData = b || null; budgetKnown = true;
      /* with no goals the two-step card depends on the budget: redraw only when what it shows changed (a redraw would reset a public-goals search) */
      var key = isEmptyBudget(budgetData) + ":" + (budgetData ? Number(budgetData.saving) + "/" + Number(budgetData.pool) : "");
      if (loaded && !goals.length && key !== onbKey) list.render(goals);
      onbKey = key;
    }).catch(function () {});
  }
  loadBudget();
  function avail(excludeId) {
    if (!budgetData) return null;
    var s = summarize(budgetData, goals.filter(function (x) { return x.id !== excludeId; }), todayDate());
    return { pool: s.poolTotal, usedInitial: s.allocated, saving: s.saving, usedMonthly: s.required };
  }
  /* Creating or editing a goal whose deposit does not fit the budget: -> { ok, budget to save or null } */
  var fitConfirm = createConfirm({ title: S["fit.goal.title"], body: "", yes: S["fit.goal.yes"], no: S["fu.confirm.no"], variant: "primary" });
  function fitFor(goal, openerEl) {
    var pass = { ok: true, budget: null };
    if (!o.budgetRepo) return Promise.resolve(pass);
    return o.budgetRepo.load().then(function (b) {
      var fit = checkFit(b, goals, goal, todayDate()), toSave = null;
      if (!fit || fit.kind === "enough") return pass;
      return fitConfirm.ask(openerEl, { html: fitHtml(fit, b), onShow: function (body, yes) { toSave = wireFit(fit, b, body, yes); } })
        .then(function (yes) { return yes ? { ok: true, budget: toSave() } : { ok: false, budget: null }; });
    }).catch(function (e) { if (window.console) console.error(e); showToast(S["bd.loadFailed"]); return { ok: false, budget: null }; });
  }
  var form = createGoalForm({
    checkFit: fitFor,
    avail: avail,
    sharing: !!o.sharing,
    ownEmail: function () { return profile.email; },
    onSave: saveGoal,
    onRates: reloadGoals,
    onDelete: function (g, openerEl, closeForm) { removeGoal(g, openerEl, closeForm); }
  });
  /* Adding a goal starts with a choice: "know the deposit" continues to the existing form, "know the date" to the plan flow (which saves through the same saveGoal). */
  var planFlow = createGoalPlanFlow({ checkFit: fitFor, onSave: saveGoal, onRates: reloadGoals, avail: avail, sharing: !!o.sharing, ownEmail: function () { return profile.email; } });
  /* a new goal needs a budget. A budget that cannot be read does not lock anything */
  var starting = false;
  function startGoal(opener, mode) {
    track("goal_start");
    if (!o.budgetRepo || !isEmptyBudget(budgetData)) { chooser.open(opener, mode, false); return; }
    if (starting) return;
    starting = true;
    o.budgetRepo.load().then(function (b) { budgetData = b || null; return isEmptyBudget(b); }, function () { return false; })
      .then(function (locked) { starting = false; if (el.isConnected) chooser.open(opener, mode, locked); });
  }
  var chooser = createGoalStartChooser({
    onBudget: function () { o.onBudget(); },
    onKnownDeposit: function (opener, mode) { loadBudget(); form.open(null, opener, mode); },
    onKnownDate: function (opener) { loadBudget(); planFlow.open(opener); }
  });
  var help = createPageHelp({ tabs: [
    { tab: "help.tab.budget", empty: "help.budget.none", example: "budget", source: function () { return summary.el.hidden || summary.el.querySelector(".bs-invite, .bs-solo") ? null : summary.el; }, items: [
      { text: "help.budget.status", at: [".bs-headline"], x: 0 },
      { text: "help.budget.free", at: [".bs-bar.i"], x: 0.5 },
      { text: "help.budget.month", at: [".bs-bar.m"], x: 0.5 },
      { text: "help.budget.invest", at: [".bs-bar.v"], x: 0.5 }] },
    { tab: "help.tab.card", empty: "help.card.none", example: "card", source: function () { return el.querySelector("article.card:not(.achieved):not(.paused)") || el.querySelector("article.card"); }, items: [
      { text: "help.card.when", at: [".vb-stamp", ".chips"], x: 1 },
      { text: "help.card.progress", at: [".vb-bar", ".gauge"], x: 0.12 },
      { text: "help.card.money", at: [".vb-money", ".gauge"], x: 0.34, wide: { x: 0.12, y: 0.78 } },
      { text: "help.card.actions", at: [".card-btns"], x: 1.25 }] }
  ] });
  el.querySelector("#gs-help").addEventListener("click", function () { help.open(this); });
  el.querySelector("#gs-add").addEventListener("click", function () { startGoal(this, null); });
  var fab = el.querySelector("#gs-fab");
  fab.addEventListener("click", function () { startGoal(this, null); });
  /* Arriving from a calculator ("create a goal from this calculation"): the goal form opens filled with its numbers.
     The rule of a new goal stays: without a budget the chooser asks for one first. */
  var CALC_GOALS = { home: { name: "calcs.goal.home", image: "pics/icons/goal-4.webp" } };
  function openFromCalc(c) {
    var kind = CALC_GOALS[c.calc];
    if (!kind) return;
    (o.budgetRepo ? o.budgetRepo.load() : Promise.resolve(null)).then(function (b) {
      if (!el.isConnected) return;
      budgetData = b || null;
      if (o.budgetRepo && isEmptyBudget(budgetData)) { startGoal(null, null); return; }
      form.open(null, null, null, { name: S[kind.name], image: kind.image, targetAmount: c.target, initialAmount: c.initial, monthlyDeposit: c.monthly });
    }).catch(function () { showToast(S["bd.loadFailed"]); });
  }
  /* Invitations sent to this email before there was an account become notifications first, then everything loads. */
  (o.sharing ? o.sharing.syncRequests().catch(function () {}) : Promise.resolve()).then(function () { return Promise.all([
    o.repo.load().catch(function () { showToast(S["load.failed"]); return []; }),
    o.notifRepo.load().catch(function () { return []; })
  ]); }).then(function (r) {
    goals = r[0]; notifications = r[1]; loaded = true;
    var mig = migrateGoals(goals, todayDate()); /* goals from before notifications: set silently, no history */
    goals = mig.goals;
    mig.changed.forEach(function (g) { o.repo.save(g).catch(function () {}); });
    list.render(goals);
    sync();
    summaryReady.then(function () { pageLoad.done(); });
    if (o.fromCalc) openFromCalc(o.fromCalc);
    /* Public goals of other users (random, up to 10) appear under the "public" filter; a failure just leaves them out. */
    if (o.repo.loadPublicOthers) o.repo.loadPublicOthers().then(function (others) { list.setOthers(others); }).catch(function () {});
  });
  /* With a server, new invitations and changes made by others appear when the person comes back to the app. */
  function onVisible() {
    if (document.visibilityState !== "visible" || form.isOpen() || !o.sharing) return;
    o.sharing.syncRequests().catch(function () {}).then(function () { return o.notifRepo.load(); })
      .then(function (n) { notifications = n; refreshBell(); if (notifScreen.isOpen()) notifScreen.update(notifications, todayDate()); }).catch(function () {});
    reloadGoals();
  }
  if (o.sharing) document.addEventListener("visibilitychange", onVisible);
  return { el: el, destroy: function () { document.removeEventListener("visibilitychange", onVisible); notifScreen.destroy(); chooser.destroy(); planFlow.destroy(); form.destroy(); confirm.destroy(); fitConfirm.destroy(); pauseConfirm.destroy(); help.destroy(); profileDialog.destroy(); summary.destroy(); if (invest) invest.destroy(); header.destroy(); el.remove(); } };
}
