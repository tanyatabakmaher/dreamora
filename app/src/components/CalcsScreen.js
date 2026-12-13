import { footerHtml } from "./Footer.js";
import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { todayDate } from "../lib/format.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast } from "./ui/Toast.js";
import { Button } from "./ui/Button.js";
import { createCalcEmbed } from "../lib/calcEmbed.js";

/* "כמה זה עולה?": the page of calculators. A banner and a list of the calculators; a row opens that calculator's public page inside the app (o.calc = its id), with a back button at the end.
   o = calc (optional), onOpen(id), auth, notifRepo, sharing, onLogout(), onDeleted(), and the page changers onCalcs(), onBack() (goals), onBudget(), onFuture(), onSavingsPage(). */
var ITEMS = [
  { id: "home", img: "pics/icons/goal-4.webp", title: "calcs.home.title", sub: "calcs.home.sub" },
  { id: "wedding", img: "pics/icons/goal-6.webp", title: "calcs.wedding.title", sub: "calcs.wedding.sub" },
  { id: "trip", img: "pics/icons/goal-1.webp", title: "calcs.trip.title", sub: "calcs.trip.sub" },
  { id: "grant", img: "pics/icons/goal-10.webp", title: "calcs.grant.title", sub: "calcs.grant.sub" }
];
export function createCalcsScreen(o) {
  var rows = ITEMS.map(function (it) {
    return '<li><a class="cx-row" href="#/calculators/' + it.id + '" data-calc="' + it.id + '"><img class="cx-pic" src="' + it.img + '" alt="" width="88" height="88"><div class="cx-txt"><h2>' + esc(S[it.title]) + "</h2><p>" + esc(S[it.sub]) + '</p></div><span class="cx-go" aria-hidden="true">\u2190</span></a></li>';
  }).join("");
  var item = ITEMS.filter(function (x) { return x.id === o.calc; })[0], embed = null;
  var el = item ? fromHTML('<div class="cx-page"><div class="cx-calc" id="cx-calc"></div><div class="wrap cx-backrow">' + Button({ id: "cx-back", label: S["calcs.back"], variant: "ghost", block: true }) + "</div>" + footerHtml() + "</div>") : fromHTML('<div class="cx-page"><div class="wrap cx-wrap"><div class="titlebar"><div class="title-help"><h1 id="cx-title" tabindex="-1">' + esc(S["calcs.title"]) + "</h1></div></div>" +
    '<section class="cx-hero"><div class="cx-hero-in"><p>' + esc(S["calcs.subtitle"]) + "</p></div></section>" +
    '<ul class="cx-list">' + rows + '<li class="cx-soon"><span class="cx-plus" aria-hidden="true">+</span><div class="cx-txt"><h2>' + esc(S["calcs.soon.title"]) + "</h2><p>" + esc(S["calcs.soon.sub"]) + "</p></div></li></ul></div>" + footerHtml() + "</div>");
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
    current: "calcs", calcsSub: !!o.calc,
    onGoals: function () { o.onBack(); },
    onBudget: function () { o.onBudget(); },
    onFuture: function () { o.onFuture(); },
    onSavings: function () { o.onSavingsPage(); },
    onCalcs: function () { if (o.calc) o.onCalcs(); },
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
  if (item) {
    embed = createCalcEmbed({ id: item.id, title: S[item.title] });
    el.querySelector("#cx-calc").appendChild(embed.el);
    el.querySelector("#cx-back").addEventListener("click", function () { o.onCalcs(); });
  } else {
    Array.prototype.forEach.call(el.querySelectorAll("a.cx-row"), function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); o.onOpen(a.getAttribute("data-calc")); });
    });
    setTimeout(function () { var t = el.querySelector("#cx-title"); if (t) t.focus(); }, 0);
  }
  return { el: el, destroy: function () { if (embed) embed.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
