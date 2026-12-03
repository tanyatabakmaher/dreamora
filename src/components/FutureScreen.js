import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { money, todayDate, durText } from "../lib/format.js";
import { fill } from "./BudgetForm.js";
import { summarize, budgetGoals } from "../lib/budget.js";
import { computeGoal, changePlan } from "../lib/calc.js";
import { compare, project } from "../lib/whatif.js";
import { TRACKS, trackById } from "../data/tracks.js";
import { Button } from "./ui/Button.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { createInvestDialog } from "./InvestDialog.js";
import { createConfirm } from "./ConfirmDialog.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast } from "./ui/Toast.js";
import { SavingsIcon, GiftIcon, HourglassIcon, CoinsIcon } from "./ui/Icons.js";

/* "העתיד שלי": a full page opened from the menu. Everything saved so far, then a "what if" game: pick a question, set it with the bar, tap a goal on the timeline.
   Only that goal moves. A new deposit or track can be saved to the goal (from today on). o = the same services as the budget page, plus o.onBack() and o.onBudget(). */
var TYPES = [
  { id: "extra", icon: CoinsIcon, min: 0, max: 2000, step: 50, value: 300, unit: "fu.perMonth" },
  { id: "lump", icon: GiftIcon, min: 0, max: 50000, step: 500, value: 5000, unit: "fu.once" },
  { id: "skip", icon: HourglassIcon, min: 1, max: 12, step: 1, value: 1, unit: "fu.months" },
  { id: "track", icon: SavingsIcon }
];
/* "ב־3 חודשים" but "בחודש": the hyphen belongs only before a number. */
function span(key, n) { var t = durText(n), s = fill(S[key], { t: t }); return /^\d/.test(t) ? s : s.replace("ב־" + t, "ב" + t); }
function monthYear(d) { return String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear(); }
function picture(g) { return g.image ? '<img src="' + esc(String(g.image).replace(/^pics\/icons\/(goal-\d+\.webp)$/, "pics/cards/$1")) + '" alt="">' : '<span aria-hidden="true">' + esc(g.emoji || "🎯") + "</span>"; }

export function createFutureScreen(o) {
  var el = fromHTML('<div class="fu-page"><div class="wrap fu-wrap"><div class="titlebar fu-titlebar"><h1 id="fu-title" tabindex="-1">' + esc(S["fu.title"]) + "</h1></div>" +
    '<div id="fu-body"></div></div><footer class="foot">' + S["disclaimer"] + "</footer></div>");
  var q = function (s) { return el.querySelector(s); };
  var profile = { name: "", email: "", photo: null, phone: "" }, notifications = [];
  var profileDialog = createProfileDialog({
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
    current: "future",
    onGoals: function () { o.onBack(); },
    onBudget: function () { o.onBudget(); },
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onSavings: function (opener) { invest.open(opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); }).catch(function () {});
  o.notifRepo.load().then(function (n) { notifications = n; refreshBell(); }).catch(function () {});
  var goals = [], budget = null, destroyed = false, type = "extra", selected = null, trackId = null;
  var values = {}; TYPES.forEach(function (t) { values[t.id] = t.value; });
  var invest = createInvestDialog({ budgetRepo: o.budgetRepo, goals: function () { return goals; }, onSaved: function (b) { budget = b; render(); } });
  var confirm = createConfirm({ title: S["fu.confirm.title"], body: "", yes: S["fu.confirm.yes"], no: S["fu.confirm.no"], variant: "primary" });

  function def() { return TYPES.filter(function (t) { return t.id === type; })[0]; }
  function active() {
    var today = todayDate();
    return budgetGoals(goals, today).map(function (g) { return { g: g, date: project(g, today, null).date }; })
      .sort(function (a, b) { return (a.date ? a.date.getTime() : Infinity) - (b.date ? b.date.getTime() : Infinity); }).map(function (x) { return x.g; });
  }
  function current() { return active().filter(function (g) { return g.id === selected; })[0]; }
  function scenario() { return { type: type, value: type === "track" ? trackById(trackId) : values[type] }; }
  function amountText() { var v = values[type]; return type === "skip" ? String(v) : (type === "extra" ? "+ " : "") + money(v); }

  function render() {
    var today = todayDate(), list = active();
    var total = summarize(budget || { pool: 0, saving: 0 }, goals, today).accrued;
    var h = '<section class="fu-hero"><span>' + esc(S["fu.total"]) + '</span><b class="num">' + money(total) + "</b><small>" + esc(fill(S["fu.count"], { n: list.length })) + "</small></section>";
    if (!list.length) {
      q("#fu-body").innerHTML = h + '<p class="fu-empty">' + esc(S["fu.empty"]) + "</p>" + Button({ id: "fu-back", label: S["fu.toGoals"], block: true });
      q("#fu-back").addEventListener("click", function () { o.onBack(); });
      return;
    }
    if (!current()) selected = list[0].id;
    if (!trackId || trackId === current().trackId) trackId = TRACKS.filter(function (t) { return t.id !== current().trackId && t.id !== "custom"; })[0].id;
    h += '<h2 id="fu-q">' + esc(S["fu.whatif"]) + '</h2><div class="fu-seg" role="group" aria-labelledby="fu-q">' + TYPES.map(function (t) {
      return '<button type="button" data-type="' + t.id + '" aria-pressed="' + (t.id === type) + '">' + t.icon() + "<span>" + esc(S["fu." + t.id]) + "</span></button>";
    }).join("") + '</div><div class="fu-box">';
    if (type === "track") {
      h += '<div class="fu-tracks" role="group" aria-label="' + esc(S["fu.track"]) + '">' + TRACKS.filter(function (t) { return t.id !== "custom" && t.id !== current().trackId; }).map(function (t) {
        return '<button type="button" data-track="' + t.id + '" aria-pressed="' + (t.id === trackId) + '">' + esc(t.labelHe) + "</button>";
      }).join("") + '</div><p class="fu-risk">' + esc(S["fu.risk"]) + "</p>";
    } else {
      var d = def();
      h += '<div class="fu-amount"><b class="num" id="fu-val"></b> <span>' + esc(S[d.unit]) + "</span></div>" +
        '<input type="range" id="fu-range" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + values[type] + '" aria-label="' + esc(S["fu." + type]) + '">' +
        '<div class="fu-ends num"><span>' + (type === "skip" ? d.min : money(d.min)) + "</span><span>" + (type === "skip" ? d.max : money(d.max)) + "</span></div>";
    }
    h += '</div><h2>' + esc(S["fu.pick"]) + '</h2><ol class="fu-line" id="fu-line"></ol><div id="fu-act"></div><p class="fu-note">' + esc(S["fu.note"]) + "</p>";
    q("#fu-body").innerHTML = h;
    paint();
  }

  /* Only the parts that follow the bar: the amount, the timeline and the save button (the bar itself stays in place while dragging). */
  function paint() {
    var today = todayDate(), d = def(), range = q("#fu-range");
    if (range) {
      q("#fu-val").textContent = amountText();
      range.style.setProperty("--p", ((values[type] - d.min) / (d.max - d.min) * 100) + "%");
      range.setAttribute("aria-valuetext", amountText() + " " + S[d.unit]);
    }
    var changed = false;
    q("#fu-line").innerHTML = active().map(function (g) {
      var on = g.id === selected, r = compare(g, today, on ? scenario() : null), dates, gain = "";
      if (!on) dates = '<span class="fu-date num">' + (r.base.date ? monthYear(r.base.date) : "—") + "</span>";
      else {
        if (r.next.status === "achieved") gain = S["fu.now"];
        else if (!r.next.date) gain = S["fu.never"];
        else if (r.diff === null) gain = "";
        else gain = r.diff > 0 ? span("fu.earlier", r.diff) : r.diff < 0 ? span("fu.later", -r.diff) : S["fu.same"];
        changed = r.diff !== 0;
        dates = (changed && r.base.date ? '<del class="num">' + monthYear(r.base.date) + "</del>" : "") + '<span class="fu-date num">' + (r.next.date ? monthYear(r.next.date) : "—") + "</span>" +
          '<span class="fu-gain' + (r.diff < 0 || !r.next.date ? " later" : "") + '">' + esc(gain) + "</span>";
      }
      return '<li class="' + (on ? "on" : "") + '"><button type="button" data-goal="' + esc(g.id) + '" aria-pressed="' + on + '"><span class="fu-pic">' + picture(g) + '</span><span class="fu-text"><b>' + esc(g.name) + '</b><span class="fu-dates">' + dates + "</span></span></button></li>";
    }).join("");
    var act = q("#fu-act"), canSave = (type === "extra" && values.extra > 0) || type === "track";
    act.innerHTML = canSave ? Button({ id: "fu-save", label: S[type === "track" ? "fu.saveTrack" : "fu.save"], block: true }) + '<p class="fu-change">' + esc(changeText()) + "</p>" : "";
  }
  function changeText() {
    var g = current();
    if (type === "track") return fill(S["fu.change.track"], { name: g.name, from: trackById(g.trackId).labelHe, to: trackById(trackId).labelHe });
    return fill(S["fu.change.deposit"], { name: g.name, from: Math.round(g.monthlyDeposit).toLocaleString("he-IL"), to: Math.round(g.monthlyDeposit + values.extra).toLocaleString("he-IL") });
  }

  function save(opener) {
    var g = current(), today = todayDate(), t = trackById(trackId);
    var patch = type === "track" ? { trackId: t.id, annualReturnPct: t.defaultReturnPct, managementFeePct: t.defaultFeePct } : { monthlyDeposit: g.monthlyDeposit + values.extra };
    var lines = [changeText() + "."];
    if (type === "extra" && budget) {
      var s = summarize(budget, goals, today), left = Math.round(s.saving - s.required - values.extra);
      lines.push(fill(S[left >= 0 ? "fu.confirm.fits" : "fu.confirm.over"], { amount: Math.abs(left).toLocaleString("he-IL") }));
    }
    lines.push(S["fu.confirm.from"]);
    confirm.ask(opener, { body: lines.join(" ") }).then(function (yes) {
      if (!yes || destroyed) return;
      var next = changePlan(g, today, patch);
      next.notifiedMilestonePct = g.notifiedMilestonePct;
      o.repo.save(next).then(function () {
        goals = goals.map(function (x) { return x.id === next.id ? next : x; });
        values.extra = 0; type = "extra"; render();
        showToast(S["fu.saved"], "success");
      }).catch(function () { showToast(S["save.failed"]); });
    });
  }

  el.addEventListener("click", function (ev) {
    var b = ev.target.closest("#fu-body button"); if (!b) return;
    if (b.dataset.type) { type = b.dataset.type; render(); q('[data-type="' + type + '"]').focus(); }
    else if (b.dataset.track) { trackId = b.dataset.track; render(); q('[data-track="' + trackId + '"]').focus(); }
    else if (b.dataset.goal) { selected = b.dataset.goal; var id = selected; render(); q('[data-goal="' + id.replace(/"/g, "") + '"]').focus(); }
    else if (b.id === "fu-save") save(b);
  });
  el.addEventListener("input", function (ev) { if (ev.target.id === "fu-range") { values[type] = Number(ev.target.value); paint(); } });

  Promise.all([o.budgetRepo.load(), o.repo.load()]).then(function (r) {
    if (destroyed) return;
    budget = r[0]; goals = r[1] || []; render();
  }).catch(function () { if (!destroyed) showToast(S["bd.loadFailed"]); });
  setTimeout(function () { var t = q("#fu-title"); if (t) t.focus(); }, 0);
  return { el: el, destroy: function () { destroyed = true; confirm.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
