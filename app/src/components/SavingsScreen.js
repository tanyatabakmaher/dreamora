import { footerHtml } from "./Footer.js";
import { pageLoader } from "./PageLoader.js";
import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { todayDate } from "../lib/format.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { createInvestDialog } from "./InvestDialog.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast } from "./ui/Toast.js";
import { Button } from "./ui/Button.js";
import { createPageHelp } from "./PageHelp.js";

/* "החיסכון שלי" as a full page . The title stays put on every screen; see InvestDialog (page mode) for what else does.
   o = the same services as the budget page, plus o.onBack(), o.onBudget() and o.onFuture(). */
export function createSavingsScreen(o) {
  var el = fromHTML('<div class="sv-page"><div class="wrap sv-wrap"><div class="titlebar has-save"><div class="title-help"><h1 id="sv-title" tabindex="-1">' + esc(S["inv.title"]) + '</h1><button type="button" class="help-btn" id="sv-help" aria-haspopup="dialog" aria-label="' + esc(S["help.aria"]) + '">?</button></div>' +
    /* the page saves from the title bar */
    '<div class="top-save sv-topsave" hidden><span class="dirty-note" role="status" hidden><i aria-hidden="true"></i>' + esc(S["bd.dirty"]) + "</span>" + Button({ id: "sv-save-top", label: S["inv.save"] }) + '</div></div></div>' + footerHtml() + "</div>");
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
    current: "savings",
    onGoals: function () { o.onBack(); },
    onBudget: function () { o.onBudget(); },
    onFuture: function () { o.onFuture(); },
    onCalcs: function () { if (o.onCalcs) o.onCalcs(); },
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  var pageLoad = pageLoader(el);
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); }).catch(function () {});
  o.notifRepo.load().then(function (n) { notifications = n; refreshBell(); }).catch(function () {});
  var goals = [], destroyed = false;
  var topSave = el.querySelector(".sv-topsave"), topButton = el.querySelector("#sv-save-top");
  var view = createInvestDialog({ page: true, onBudget: o.onBudget, budgetRepo: o.budgetRepo, goals: function () { return goals; }, onState: function (dirty, busy) {
    topSave.querySelector(".dirty-note").hidden = !dirty; topButton.disabled = busy;
  } });
  topButton.addEventListener("click", function () { view.save(topButton); });
  view.el.hidden = true;
  el.querySelector(".sv-wrap").appendChild(view.el);
  /* nothing to copy yet (no budget, or no money that is free or invested) = the saved example pictures */
  function own(selector) {
    var big = view.el.querySelector(".iv-big"), none = !big || view.el.querySelector(".iv-ring.iv-empty") && !/[1-9]/.test(big.textContent);
    return view.el.hidden || none ? null : view.el.querySelector(selector);
  }
  var help = createPageHelp({ tabs: [
    { tab: "help.tab.value", empty: "help.value.none", example: "value", cls: "planflow inv sv-help", source: function () { return own(".bh"); }, items: [
      { text: "help.value.total", at: [".iv-big"], x: 0.45 },
      { text: "help.value.pill", at: [".iv-pill"], x: 1 },
      { text: "help.value.cols", at: [".iv-cols"], x: 0.5, y: -0.08 }] },
    { tab: "help.tab.tracks", empty: "help.tracks.none", example: "tracks", cls: "planflow inv sv-help", source: function () { return own("#inv-tracks"); },
      /* three tracks are enough for the picture, all closed */
      prepare: function (copy) {
        Array.prototype.slice.call(copy.querySelectorAll(".pln-track"), 3).forEach(function (r) { r.remove(); });
        Array.prototype.forEach.call(copy.querySelectorAll(".pln-panel"), function (p) { p.hidden = true; });
      },
      items: [
        { text: "help.tracks.pick", at: [".pln-radio"], x: 0.001, y: 0.001 },
        { text: "help.tracks.net", at: [".pln-bartrack"], x: 0.5 },
        { text: "help.tracks.month", at: [".pln-amtnum"], x: 1.25 }] },
    { tab: "help.tab.deposit", empty: "help.deposit.none", example: "deposit", cls: "planflow inv sv-help", source: function () { return own(".inv-led"); }, items: [
      { text: "help.deposit.amount", at: [".inv-depval"], x: 0.5, y: 0.001 },
      { text: "help.deposit.step", at: [".inv-step"], x: 0.5, y: 0.001 },
      { text: "help.deposit.date", at: ["input.inv-date"], x: 0.5, y: 0.001 }] }
  ] });
  el.querySelector("#sv-help").addEventListener("click", function () {
    var tab = view.el.querySelector("#inv-tab-track"); if (tab) tab.click(); /* on phones the tracks must be on screen to be copied */
    help.open(this);
  });
  /* a failed load is not "no budget": say so and offer another try */
  var failed = fromHTML('<div class="sv-failed" role="alert" hidden><p>' + esc(S["inv.loadFailed"]) + "</p>" + Button({ id: "sv-retry", label: S["inv.retry"] }) + "</div>");
  el.querySelector(".sv-wrap").appendChild(failed);
  function load() {
    failed.hidden = true;
    o.repo.load().then(function (g) {
      if (destroyed) return;
      goals = g || [];
      return view.load(function () { view.el.hidden = false; topSave.hidden = !view.hasBudget(); pageLoad.done(); });
    }).catch(function () { pageLoad.done(); if (!destroyed) failed.hidden = false; });
  }
  failed.querySelector("button").addEventListener("click", load);
  load();
  setTimeout(function () { var t = el.querySelector("#sv-title"); if (t) t.focus(); }, 0);
  return { el: el, destroy: function () { destroyed = true; help.destroy(); view.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
