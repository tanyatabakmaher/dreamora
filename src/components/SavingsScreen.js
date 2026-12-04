import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { todayDate } from "../lib/format.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { createInvestDialog } from "./InvestDialog.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast } from "./ui/Toast.js";

/* "החיסכון שלי" as a full page (wide screens; phones keep the dialog). The title and the side column stay put, the tracks and the history scroll.
   o = the same services as the budget page, plus o.onBack(), o.onBudget() and o.onFuture(). */
export function createSavingsScreen(o) {
  var el = fromHTML('<div class="sv-page"><div class="wrap sv-wrap"><div class="titlebar"><h1 id="sv-title" tabindex="-1">' + esc(S["inv.title"]) + '</h1></div></div><footer class="foot">' + S["disclaimer"] + "</footer></div>");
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
    current: "savings",
    onGoals: function () { o.onBack(); },
    onBudget: function () { o.onBudget(); },
    onFuture: function () { o.onFuture(); },
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); }).catch(function () {});
  o.notifRepo.load().then(function (n) { notifications = n; refreshBell(); }).catch(function () {});
  var goals = [], destroyed = false;
  var view = createInvestDialog({ page: true, budgetRepo: o.budgetRepo, goals: function () { return goals; } });
  view.el.hidden = true;
  el.querySelector(".sv-wrap").appendChild(view.el);
  o.repo.load().then(function (g) {
    if (destroyed) return;
    goals = g || [];
    return view.load(function () { view.el.hidden = false; });
  }).catch(function () { if (!destroyed) showToast(S["bd.loadFailed"]); });
  setTimeout(function () { var t = el.querySelector("#sv-title"); if (t) t.focus(); }, 0);
  return { el: el, destroy: function () { destroyed = true; notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
