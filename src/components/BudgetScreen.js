import { track } from "../lib/track.js";
import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { money, fmtDate, todayDate } from "../lib/format.js";
import { createBudgetForm, fill, numOf } from "./BudgetForm.js";
import { summarize, stretchPlan, applyStretch, carryInvestment, savedChange } from "../lib/budget.js";
import { monthsUntil, pauseGoal, resumeGoal, parseISODate } from "../lib/calc.js";
import { pauseHtml } from "./PausePopup.js";
import { footerHtml } from "./Footer.js";
import { pageLoader } from "./PageLoader.js";
import { Button } from "./ui/Button.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { createInvestDialog } from "./InvestDialog.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast, showSuccess } from "./ui/Toast.js";
import { createPageHelp } from "./PageHelp.js";
import { createConfirm } from "./ConfirmDialog.js";

/* "התקציב שלי": a full page (not a dialog) opened from the settings menu.
   The user enters their own capital and either income and expenses (saving = what is left) or just the monthly deposit; it is checked live against the goals.
   o.repo = goals storage, o.budgetRepo = budget storage, o.onBack(). */
export { fill, numOf };
function pct(got, need) { return need > 0 ? Math.max(0, Math.min(100, got / need * 100)) : 100; }
/* Double ring: the outer ring is the starting amount, the inner ring the monthly deposit. A goal that is fully covered gets two closed rings and a check mark. */
function rings(pi, pm, size, sw, ok, lack) {
  lack = lack || {};
  var h = size / 2, r1 = (size - sw) / 2, r2 = r1 - sw - 3, c1 = 2 * Math.PI * r1, c2 = 2 * Math.PI * r2;
  function arc(cls, r, c, p) { return p > 0 ? '<circle class="' + cls + (lack[cls === "bd-r-i" ? "i" : "d"] ? " lack" : "") + '" cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke-width="' + sw + '" stroke-linecap="round" stroke-dasharray="' + (c * Math.min(p, 100) / 100).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 ' + h + " " + h + ')"/>' : ""; }
  return '<svg class="bd-rings" viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" role="img" aria-label="' + esc(fill(S["bd.ring.aria"], { i: Math.round(pi), d: Math.round(pm) })) + '">' +
    '<circle class="bd-r-track' + (lack.i ? " lack" : "") + '" cx="' + h + '" cy="' + h + '" r="' + r1 + '" fill="none" stroke-width="' + sw + '"/><circle class="bd-r-track' + (lack.d ? " lack" : "") + '" cx="' + h + '" cy="' + h + '" r="' + r2 + '" fill="none" stroke-width="' + sw + '"/>' +
    arc("bd-r-i", r1, c1, pi) + arc("bd-r-d", r2, c2, pm) +
    (ok ? '<text class="bd-r-check" x="' + h + '" y="' + (h + size * 0.08) + '" text-anchor="middle" font-size="' + Math.round(size * 0.24) + '">✓</text>' : "") + "</svg>";
}
/* In the warning the rings show only what is missing: a covered ring stays empty (faded), a ring that falls short is painted by the missing share. */
function short(lack, got, need) { return lack ? Math.max(3, 100 - pct(got, need)) : 0; }
/* The goal's own picture as a small polaroid (its emoji when it has no picture). */
function polaroid(g, colour) {
  var pic = g.image ? '<img src="' + esc(g.image) + '" alt="" loading="lazy" decoding="async">' + (colour ? '<img class="bd-pol-col" src="' + esc(g.image) + '" alt="" loading="lazy" decoding="async">' : "") : '<span class="bd-pol-emoji" aria-hidden="true">' + esc(g.emoji || "🎯") + "</span>";
  return '<span class="bd-pol" aria-hidden="true">' + pic + "</span>";
}
/* A paused goal (no deposit, its money stays and keeps growing) looks like neither a covered nor a lacking one: stamp on the picture, grey rings with a pause sign. */
function isPaused(r) { return !!r.goal.pausedAt && !r.initialShort; }
function pausedRings(size) {
  var h = size / 2, r1 = (size - 7) / 2, r2 = r1 - 10;
  return '<span class="bd-pz-ring" style="width:' + size + "px;height:" + size + 'px"><svg viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="' + h + '" cy="' + h + '" r="' + r1 + '"/><circle cx="' + h + '" cy="' + h + '" r="' + r2 + '"/></svg><i aria-hidden="true"><b></b><b></b></i></span>';
}
function lackLine(r) {
  if (isPaused(r)) {
    /* two lines that swap when the budget has room to continue the goal: "no deposit" and "continue with X a month" */
    var dep = Number(r.goal.monthlyDeposit) || 0;
    return '<div class="bd-lack bd-lack-paused"><span>' + esc(fill(S["bd.row.pausedSince"], { date: fmtDate(parseISODate(r.goal.pausedAt)) })) + '</span><span class="bd-l2"><span class="a">' + esc(S["bd.row.pausedNoDeposit"]) + "</span>" +
      (dep > 0 ? '<span class="b">' + esc(fill(S["bd.row.resumeWith"], { amount: money(dep) })) + "</span>" : "") + "</span></div>";
  }
  if (!r.depositShort && !r.initialShort) return '<div class="bd-lack ok">' + esc(S["bd.row.covered"]) + " ✓</div>";
  var t = r.depositShort ? fill(S["bd.row.lack.deposit"], { amount: "<b>" + money(r.need - r.got) + "</b>" }) + (r.initialShort ? " " + fill(S["bd.row.lack.both"], { amount: "<b>" + money(r.initialNeed - r.initialGot) + "</b>" }) : "")
    : fill(S["bd.row.lack.initial"], { amount: "<b>" + money(r.initialNeed - r.initialGot) + "</b>" });
  return '<div class="bd-lack">' + t + "</div>";
}
/* A covered goal lights up; a goal that does not converge fades into the background. */
function rowHtml(r, can, t) {
  var paused = isPaused(r), ok = !paused && !r.depositShort && !r.initialShort;
  /* t: 0 = paused, 1 = the budget has room to continue; the stamp, the text and the picture's colour all follow it (and animate between the two) */
  var stamp = paused ? '<button type="button" class="bd-pz-stamp"' + (can ? ' data-resume="' + esc(r.goal.id) + '" aria-label="' + esc(fill(S["bd.row.resumeAria"], { name: r.goal.name })) + '"' : " disabled") + '><span class="a">' + esc(S["card.paused"]) + '</span><span class="b">' + esc(S["bd.row.resumeStamp"]) + '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 0.5 9 5 1 9.5z"/></svg></span></button>' : "";
  return '<li class="bd-row ' + (paused ? "paused" : ok ? "ok" : "dim") + '"' + (paused ? ' data-id="' + esc(r.goal.id) + '" style="--t:' + t + '"' : "") + ">" + stamp + polaroid(r.goal, paused) + '<div class="bd-goal-main"><div class="bd-goal-name">' + esc(r.goal.name) + "</div>" + lackLine(r) + "</div>" +
    (paused ? pausedRings(64) : rings(pct(r.initialGot, r.initialNeed), pct(r.got, r.need), 64, 7, ok)) + "</li>";
}
function totalCard(al, gap) {
  var ok = al.depositGot >= al.depositNeed && al.initialGot >= al.initialNeed;
  return '<div class="bd-total">' + rings(pct(al.initialGot, al.initialNeed), pct(al.depositGot, al.depositNeed), 104, 11, ok) + '<div class="bd-total-text"><b>' + esc(S["bd.all"]) + "</b>" +
    "<span><i class=\"d-i\"></i>" + esc(fill(S["bd.total.initial"], { got: money(al.initialGot), need: money(al.initialNeed) })) + "</span>" +
    "<span><i class=\"d-d\"></i>" + esc(fill(S["bd.total.deposit"], { got: money(al.depositGot), need: money(al.depositNeed) })) + "</span></div>" +
    /* on wide screens the offer to arrange sits here, next to the numbers it is about; on narrow ones it is under the list */
    (gap > 0 ? '<div class="bd-total-fix"><span class="bd-total-gap">' + esc(fill(S["bd.sum.gapDeposit"], { gap: money(gap) })) + "</span>" + Button({ extraClass: "bd-arrange-btn", label: S["bd.fix.arrange"] }) + "</div>" : "") + "</div>";
}
export function createBudgetScreen(o) {
  var el = fromHTML('<div class="bd-page">' +
    '<div class="wrap bd-wrap"><div class="titlebar bd-titlebar has-save"><div><div class="title-help"><h1 id="bd-title" tabindex="-1">' + esc(S["bd.title"]) + '</h1><button type="button" class="help-btn" id="bd-help" aria-haspopup="dialog" aria-label="' + esc(S["help.aria"]) + '">?</button></div><p class="bd-sub">' + esc(S["bd.subtitle"]) + "</p></div>" +
    /* the page saves from the title bar, which stays on screen */
    '<div class="top-save bd-topsave"><span class="dirty-note" role="status" hidden><i aria-hidden="true"></i>' + esc(S["bd.dirty"]) + "</span>" + Button({ id: "bd-save-top", label: S["bd.save"] }) + "</div></div>" +
    '<div class="bd-grid"><section class="bd-hero"><div class="bd-hero-in">' +
    '<div id="bd-form"></div>' +
    '</div></section><section class="bd-result" aria-live="polite"><div class="bd-result-in"><div id="bd-sum"></div><div id="bd-notice"></div></div></section></div></div>' + footerHtml() + "</div>");
  var q = function (s) { return el.querySelector(s); };
  /* The same brand bar as the goals page; the menu marks this page as the current one. Opening a notification goes back to the goals. */
  var profile = { name: "", email: "", photo: null, phone: "" }, notifications = [];
  var profileDialog = createProfileDialog({
    auth: o.auth, onDeleted: o.onDeleted,
    save: function (p) { return o.auth.updateProfile(p); },
    onSaved: function (p) { profile = p; header.setProfile(p); }
  });
  var notifScreen = createNotificationsScreen({
    onOpen: function (n) {
      notifications = markRead(notifications, n.id); refreshBell();
      o.notifRepo.markRead(n.id).catch(function () { showToast(S["notif.failed"]); });
      notifScreen.close(); o.onBack();
    },
    onRespond: function (n, accept) {
      if (!o.sharing) return;
      o.sharing.respond(n.id, accept).then(function (goalId) {
        notifications = notifications.map(function (x) {
          return x.id === n.id ? Object.assign({}, x, { read: true, payload: Object.assign({}, x.payload, { state: accept && goalId ? "accepted" : "declined" }) }) : x;
        });
        refreshBell(); notifScreen.update(notifications, todayDate());
        if (accept && goalId) { notifScreen.close(); o.onBack(); }
      }).catch(function () { showToast(S["notif.failed"]); notifScreen.update(notifications, todayDate()); });
    },
    onMarkAll: function () {
      notifications = markAllRead(notifications); refreshBell(); notifScreen.update(notifications, todayDate());
      o.notifRepo.markAllRead().catch(function () { showToast(S["notif.failed"]); });
    }
  });
  function refreshBell() { header.setUnread(unreadCount(notifications)); }
  var header = createAppHeader({
    current: "budget",
    onGoals: function () { o.onBack(); },
    onFuture: function () { if (o.onFuture) o.onFuture(); },
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onSavings: function (opener) { invest.open(opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  var pageLoad = pageLoader(el);
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); }).catch(function () {});
  o.notifRepo.load().then(function (n) { notifications = n; refreshBell(); }).catch(function () {});
  var goals = [], destroyed = false, saved = null; /* saved = the stored budget: it carries the investment fields the form does not edit */
  var invest = createInvestDialog({ toPage: o.onSavingsPage, budgetRepo: o.budgetRepo, goals: function () { return goals; }, onSaved: function (b) { saved = b; fillForm(b); o.repo.load().then(function (g) { goals = g || []; render(); }); } });
  var form = createBudgetForm({ uid: "bd", onChange: function () { render(); markDirty(); } });
  q("#bd-form").appendChild(form.el);
  function values() { return form.values(); }
  /* what the form held when it was last filled or saved: anything else is not saved yet */
  var clean = JSON.stringify(values());
  function markDirty() { q(".dirty-note").hidden = JSON.stringify(values()) === clean; }
  function fillForm(b) { form.setValues(b); clean = JSON.stringify(values()); markDirty(); }

  var shownT = {};
  function render() {
    var b = values(), today = todayDate(), draft = Object.assign({}, saved || {}, b);
    /* numbers typed and not saved yet count from today, like they will once saved */
    var history = saved ? carryInvestment(saved, goals, draft, goals, today) : null; if (history) draft.investHistory = history;
    var s = summarize(draft, goals, today);
    form.paint(s);
    var h = '<div class="card-lite bd-sum ' + s.status + '"><h2>' + esc(S["bd.sum.title"]) + "</h2>";
    if (s.status === "empty") h += "<p>" + esc(S["bd.sum.none"]) + "</p>";
    else {
      var al = s.alloc;
      /* paused goals the saving has room for (in the list's order, each one uses up its deposit) */
      var room = Math.max(0, s.saving - s.required), can = {};
      al.rows.forEach(function (r) {
        var dep = Number(r.goal.monthlyDeposit) || 0;
        if (isPaused(r) && dep > 0 && dep <= room + 0.5) { can[r.goal.id] = true; room -= dep; }
      });
      /* where each paused row is right now (it may be in the middle of moving), so a redraw while typing carries on from there */
      var before = {}; shownT = {};
      Array.prototype.forEach.call(el.querySelectorAll(".bd-row.paused"), function (row) {
        var v = parseFloat(getComputedStyle(row).getPropertyValue("--t"));
        if (!isNaN(v)) before[row.getAttribute("data-id")] = Math.round(v * 1000) / 1000;
      });
      h += totalCard(al, s.gap) + '<ul class="bd-goals">' + al.rows.map(function (r) {
        var now = can[r.goal.id] ? 1 : 0;
        if (isPaused(r)) shownT[r.goal.id] = now;
        return rowHtml(r, now === 1, isPaused(r) && before[r.goal.id] !== undefined ? before[r.goal.id] : now);
      }).join("") + "</ul>";
      h += '<div class="bd-foot">';
      h += "<p>" + esc(s.status === "fits" ? S["bd.sum.fits"] : s.gap > 0 ? fill(S["bd.sum.over"], { required: money(s.required), saving: money(s.saving), gap: money(s.gap) }) :
        fill(S["bd.sum.overInitial"], { need: money(s.allocated), pool: money(b.pool), gap: money(s.poolShort) })) + "</p>";
      if (s.status === "over") h += '<p class="bd-tip">' + esc(S["bd.row.order"]) + "</p>";
      if (s.gap > 0) {
        h += '<div class="bd-actions bd-actions-low">' + Button({ extraClass: "bd-arrange-btn", label: S["bd.fix.arrange"] }) + "</div>";
      }
      h += "</div>";
    }
    q("#bd-sum").innerHTML = h + "</div>";
    Array.prototype.forEach.call(el.querySelectorAll(".bd-arrange-btn"), function (ab) { ab.addEventListener("click", function () { arrange(ab); }); });
    Array.prototype.forEach.call(el.querySelectorAll("[data-resume]"), function (rb) { rb.addEventListener("click", function () { askResume(rb.getAttribute("data-resume"), rb); }); });
    /* a row that was drawn in its old state moves to the new one: the transition on --t does the animation */
    Array.prototype.forEach.call(el.querySelectorAll(".bd-row.paused"), function (row) {
      var want = shownT[row.getAttribute("data-id")];
      if (want !== undefined && row.style.getPropertyValue("--t") !== String(want)) {
        void row.offsetWidth;
        requestAnimationFrame(function () { requestAnimationFrame(function () { row.style.setProperty("--t", String(want)); }); });
      }
    });
    var n = q("#bd-notice");
    if (s.unallocated > 0 && !(saved && saved.investTrack)) { /* the offer to invest is only for money that has no track yet */
      n.innerHTML = '<div class="bd-notice"><b>' + esc(S["bd.notice.title"]) + "</b><p>" + esc(fill(S["bd.notice.text"], { amount: money(s.unallocated) })) + "</p></div>";
    } else n.innerHTML = "";
  }

  var help = createPageHelp({ tabs: [
    { tab: "help.tab.mine", empty: "help.mine.none", example: "mine", source: function () { var v = values(); return v.saving || v.pool || v.income ? q(".bd-hero") : null; },
      items: [
        { text: "help.mine.ring", at: [".bd-donut-disc"], x: 0.9, y: 0.2 },
        { text: "help.mine.numbers", at: [".bd-tri > div"], x: 0.5, y: -0.12 },
        { text: "help.mine.mode", at: [".bd-seg"], x: 0.5 },
        { text: "help.mine.amounts", at: [".bd-ledger .bd-fl.bd-pool"], x: 0.45 }] },
    { tab: "help.tab.fit", empty: "help.fit.none", example: "fit", source: function () { return q(".bd-sum:not(.empty)"); },
      /* two goals are enough for the picture */
      prepare: function (copy) { Array.prototype.slice.call(copy.querySelectorAll(".bd-row"), 2).forEach(function (r) { r.remove(); }); },
      items: [
        { text: "help.fit.total", at: [".bd-total .bd-rings"], x: 0.08, y: 0.15 },
        { text: "help.fit.lines", at: [".bd-total-text span"], x: 0 },
        { text: "help.fit.goal", at: [".bd-row"], x: 0.4 },
        { text: "help.fit.sum", at: [".bd-foot p"], x: 0.02 }] }
  ] });
  q("#bd-help").addEventListener("click", function () { help.open(this); });
  var saveButton = q("#bd-save-top");
  /* Shrinking the budget under what the goals need is allowed, but first it shows which goals will be left short. */
  var warn = createConfirm({ title: S["bd.warn.title"], body: "", yes: S["fit.goal.yes"], no: S["fu.confirm.no"], variant: "primary" });
  function lackRows(s) { return s.alloc.rows.filter(function (r) { return r.depositShort || r.initialShort; }); }
  function warnRows(s) {
    return lackRows(s).map(function (r) {
      return '<li class="bd-warn-row">' + polaroid(r.goal) + '<span class="bd-warn-name">' + esc(r.goal.name) + "</span>" + lackLine(r) + '<span class="bd-warn-ring">' + rings(short(r.initialShort, r.initialGot, r.initialNeed), short(r.depositShort, r.got, r.need), 46, 5, false, { i: true, d: true }) + "</span></li>";
    }).join("");
  }
  function warnHtml(s) {
    var rows = lackRows(s);
    var text = rows.length === 1 ? S["bd.warn.one"] : fill(S["bd.warn.many"], { n: rows.length });
    return '<span class="bd-warn"><span class="bd-warn-text">' + esc(text) + '</span><ul class="bd-warn-list">' + warnRows(s) + '</ul><span class="bd-warn-note">' + esc(S["bd.warn.note"]) + "</span></span>";
  }
  /* "Arrange my goals": every goal gets the same share of the deposit it planned; the popup shows what that does and can apply it. */
  var arr = createConfirm({ title: S["bd.arr.title"], body: "", yes: S["bd.arr.yes"], no: S["bd.fix.close"], variant: "primary" });
  function lateText(n) { return n === 1 ? S["bd.arr.late1"] : fill(S["bd.arr.late"], { n: n }); }
  function arrHtml(plan, saving) {
    var need = plan.reduce(function (t, r) { return t + r.oldDeposit; }, 0), pct = need > 0 ? Math.round(saving / need * 100) : 0;
    var rows = plan.map(function (r) {
      var dates = r.newDate
        ? (r.oldDate ? "<del>" + esc(fmtDate(r.oldDate)) + "</del>" : "") + "<b>" + esc(fmtDate(r.newDate)) + "</b>" + (r.oldDate ? '<span class="bd-arr-late">' + esc(lateText(monthsUntil(r.oldDate, r.newDate))) + "</span>" : "")
        : '<span class="bd-arr-never">' + esc(S["bd.arr.never"]) + "</span>";
      return '<li class="bd-arr-row">' + polaroid(r.goal) + '<span class="bd-arr-name">' + esc(r.name) + '</span><span class="bd-arr-line bd-arr-dates">' + dates + '</span><span class="bd-arr-line">' + esc(S["bd.arr.monthly"]) + " <del>" + money(r.oldDeposit) + "</del> <b class=\"m\">" + money(r.newDeposit) + "</b></span></li>";
    });
    return '<span class="bd-arr"><span class="bd-arr-text">' + esc(S["bd.arr.sub"]).replace("{saving}", '<bdi><strong class="fit-amt k-m">' + esc(money(saving)) + "</strong></bdi>").replace("{pct}", esc(String(pct))) + '</span><ul class="bd-arr-list">' + rows.join("") + "</ul></span>";
  }
  /* put the new deposits into the goals, then save the budget that was typed: that is what makes them fit */
  function applyPlan(next, doneText) {
    var prev = goals.slice();
    goals = goals.map(function (g) { return next.find(function (x) { return x.id === g.id; }) || g; });
    render();
    Promise.all(next.map(function (g) { return o.repo.save(g); })).then(function () { doSave(doneText); }, function () {
      goals = prev; render(); showToast(S["bd.saveFailed"]);
      o.repo.load().then(function (g) { goals = g || []; render(); }).catch(function () {});
    });
  }
  /* Continue a paused goal the saving has room for: the popup says what changes, and continuing saves the budget as it is typed. */
  var resumeConfirm = createConfirm({ title: S["resume.title"], body: "", yes: S["resume.yes"], no: S["fu.confirm.no"], variant: "primary" });
  function askResume(id, opener) {
    var g = goals.find(function (x) { return x.id === id; });
    if (!g || !g.pausedAt) return;
    var today = todayDate(), next = resumeGoal(g, today), draft = Object.assign({}, saved || {}, values());
    resumeConfirm.ask(opener, { html: pauseHtml(g, next, goals, draft, null, today) }).then(function (yes) {
      if (yes) applyPlan([next], S["bd.res.done"]);
    });
  }
  function arrange(opener) {
    var plan = stretchPlan(goals, values().saving, todayDate());
    if (!plan.length) return;
    arr.ask(opener, { html: arrHtml(plan, values().saving) }).then(function (yes) {
      if (yes) applyPlan(applyStretch(plan, todayDate()), S["bd.arr.done"]);
    });
  }
  /* The saving is short for the goals: stretch every goal (and see what that does first), or pause the goals that are not covered. */
  var fixChoice = "stretch";
  function lackedGoals(s) { return s.alloc.rows.filter(function (r) { return r.depositShort; }); }
  function fixHtml(s) {
    var n = lackedGoals(s).length;
    var seg = '<span class="bd-fix-seg"><span class="bd-seg" role="radiogroup" aria-label="' + esc(S["bd.fix.title"]) + '"><i aria-hidden="true"></i>' +
      '<button type="button" role="radio" data-fix="stretch">' + esc(S["bd.fix.opt.stretch"]) + '</button>' +
      '<button type="button" role="radio" data-fix="pause">' + esc(n === 1 ? S["bd.fix.opt.pause1"] : fill(S["bd.fix.opt.pause"], { n: n })) + "</button></span></span>";
    return '<span class="bd-warn bd-fix"><span class="bd-warn-text">' + esc(S["bd.fix.lead"]).replace("{gap}", '<bdi><strong class="fit-amt k-r">' + esc(money(s.gap)) + "</strong></bdi>") + '</span><ul class="bd-warn-list">' + warnRows(s) + "</ul>" + seg + '<span class="bd-warn-note bd-fix-desc"></span></span>';
  }
  function wireFix(s) {
    return function (bodyEl, yesBtn) {
      var seg = bodyEl.querySelector(".bd-fix-seg"), desc = bodyEl.querySelector(".bd-fix-desc"), n = lackedGoals(s).length;
      function show(c, animate) {
        fixChoice = c;
        seg.setAttribute("data-pause", c === "pause" ? "1" : "");
        Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) { var on = b.getAttribute("data-fix") === c; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); });
        desc.textContent = c === "pause" ? (n === 1 ? S["bd.fix.desc.pause1"] : fill(S["bd.fix.desc.pause"], { n: n })) : S["bd.fix.desc.stretch"];
        yesBtn.textContent = c === "pause" ? S["fit.goal.yes"] : S["bd.fix.next"]; /* stretching shows what it does before anything is saved */
        if (animate && desc.animate && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) desc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      }
      Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) { b.addEventListener("click", function () { show(b.getAttribute("data-fix"), b.getAttribute("data-fix") !== fixChoice); }); });
      show(fixChoice, false);
    };
  }
  function pauseLacked(s) {
    var today = todayDate(), ids = lackedGoals(s).map(function (r) { return r.goal.id; });
    var paused = goals.filter(function (g) { return ids.indexOf(g.id) >= 0; }).map(function (g) { return pauseGoal(g, today); });
    applyPlan(paused, ids.length === 1 ? S["bd.fix.paused1"] : S["bd.fix.paused"]);
  }
  function askFix(s) {
    fixChoice = "stretch";
    warn.ask(saveButton, {
      title: S["bd.fix.title"], html: fixHtml(s), onShow: wireFix(s), yes: S["bd.fix.next"],
      next: function () {
        if (fixChoice !== "stretch") return null;
        var saving = values().saving, plan = stretchPlan(goals, saving, todayDate());
        return plan.length ? { title: S["bd.arr.title"], html: arrHtml(plan, saving), yes: S["bd.arr.yes"], no: S["bd.fix.back"] } : null;
      }
    }).then(function (yes) {
      if (!yes) return;
      if (fixChoice === "pause") pauseLacked(s);
      else { var plan = stretchPlan(goals, values().saving, todayDate()); if (plan.length) applyPlan(applyStretch(plan, todayDate()), S["bd.arr.done"]); else doSave(); }
    });
  }
  function save() {
    var today = todayDate(), draft = Object.assign({}, saved || {}, values());
    var after = summarize(draft, goals, today), before = saved ? summarize(saved, goals, today) : null;
    var worse = after.status === "over" && !!before && (before.status !== "over" || after.gap > before.gap + 0.5 || after.poolShort > before.poolShort + 0.5);
    if (!worse) return doSave();
    if (after.gap > 0 && lackedGoals(after).length) return askFix(after);
    warn.ask(saveButton, { html: warnHtml(after) }).then(function (yes) { if (yes) doSave(); });
  }
  /* After the big save button: a popup says what changed in the budget and asks whether to go back to the goals or stay. Saves that come out of another popup (arrange, pause, continue) keep the small message. */
  var done = createConfirm({ title: S["bd.done.title"], body: "", yes: S["bd.done.back"], no: S["bd.done.stay"], variant: "primary" });
  function doneRow(cls, label, from, to) { return '<span class="fu-cf-row ' + cls + '"><span>' + esc(label) + "</span><span>" + (from !== null ? "<del><bdi>" + esc(money(from)) + "</bdi></del> \u2190 " : "") + "<b><bdi>" + esc(money(to)) + "</bdi></b></span></span>"; }
  function doneHtml(c) {
    var lead = !c.from ? S["bd.done.first"] : c.diff > 0 ? S["bd.done.up"] : c.diff < 0 ? S["bd.done.down"] : S["bd.done.same"];
    var amt = '<bdi><strong class="fit-amt k-m">' + esc(money(Math.abs(c.diff || 0))) + "</strong></bdi>";
    var state = c.status === "fits" ? '<span class="fit-state ok">' + esc(S["bd.done.covered"]) + " \u2713</span>" : c.status === "over" && c.gap > 0 ? '<span class="fit-state neg">' + esc(fill(S["bd.sum.gapDeposit"], { gap: money(c.gap) })) + "</span>" : "";
    return '<span class="bd-done"><span class="bd-done-text">' + esc(lead).replace("{diff}", amt) + '</span><span class="fu-cf-rows">' + doneRow("m", S["bd.tri.total"], c.from && c.from.saving, c.to.saving) + doneRow("v", S["bd.tri.left"], c.from && c.from.left, c.to.left) + "</span>" + state + "</span>";
  }
  function afterSave(before, now) {
    var c = savedChange(before, now, goals, todayDate());
    if (!c) { showSuccess(S["bd.saved"]); return; }
    done.ask(saveButton, { html: doneHtml(c) }).then(function (back) { if (back && o.onBack) o.onBack(); });
  }
  function doSave(doneText) {
    var before = saved;
    saveButton.disabled = true;
    var sent = JSON.stringify(values()); /* typing while the save is on its way stays unsaved */
    var budgetMode = values().mode;
    o.budgetRepo.save(values()).then(function () { track("budget_saved", { mode: budgetMode === "ie" ? "income_expenses" : "monthly_saving" }); clean = sent; markDirty(); if (typeof doneText === "string") showSuccess(doneText); return o.budgetRepo.load().then(function (x) { saved = x; render(); if (typeof doneText !== "string") afterSave(before, x); }); })
      .catch(function () { showToast(S["bd.saveFailed"]); }).then(function () { saveButton.disabled = false; });
  }
  saveButton.addEventListener("click", save);

  render();
  Promise.all([o.budgetRepo.load(), o.repo.load()]).then(function (r) {
    if (destroyed) return;
    var b = r[0]; goals = r[1] || []; saved = b;
    if (b) fillForm(b);
    render();
    pageLoad.done();
  }).catch(function () { pageLoad.done(); if (!destroyed) showToast(S["bd.loadFailed"]); });
  setTimeout(function () { var t = q("#bd-title"); if (t) t.focus(); }, 0);
  return { el: el, destroy: function () { destroyed = true; done.destroy(); help.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
