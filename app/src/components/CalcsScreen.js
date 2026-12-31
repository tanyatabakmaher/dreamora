import { footerHtml } from "./Footer.js";
import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { todayDate } from "../lib/format.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast } from "./ui/Toast.js";
import { createCalcEmbed } from "../lib/calcEmbed.js";
import { createCalcGoal } from "./CalcGoal.js";
import { createModal } from "./ui/Modal.js";
import { Button, IconButton } from "./ui/Button.js";

/* "כמה זה עולה?": the page of calculators. A banner and a board of calculator cards with a starting price; a card opens that calculator's public page inside the app (o.calc = its id), with a back button at the end.
   o = calc (optional), onOpen(id), auth, notifRepo, sharing, onLogout(), onDeleted(), and the page changers onCalcs(), onBack() (goals), onBudget(), onFuture(), onSavingsPage(). */
/* price = the cheapest result the calculator itself can show (tests/calcprices.test.js checks wedding and trip); the grant is what one receives, not a cost. */
export var ITEMS = [
  { id: "home", img: "pics/icons/goal-4.webp", title: "calcs.home.title", sub: "calcs.home.sub", price: 218000, head: "calcs.from", note: "calcs.home.note" },
  { id: "wedding", img: "pics/icons/goal-6.webp", title: "calcs.wedding.title", sub: "calcs.wedding.sub", price: 13220, head: "calcs.from", note: "calcs.wedding.note" },
  { id: "trip", img: "pics/icons/goal-1.webp", title: "calcs.trip.title", sub: "calcs.trip.sub", price: 8600, head: "calcs.from", note: "calcs.trip.note" },
  { id: "grant", img: "pics/icons/goal-10.webp", title: "calcs.grant.title", sub: "calcs.grant.sub", price: 53825, head: "calcs.get", note: "calcs.grant.note" },
  { id: "baby", img: "pics/icons/goal-7.webp", title: "calcs.baby.title", sub: "calcs.baby.sub", price: 2800, head: "calcs.from", note: "calcs.baby.note" },
  { id: "mitzvah", img: "pics/icons/calc-mitzvah.webp", title: "calcs.mitzvah.title", sub: "calcs.mitzvah.sub", price: 6500, head: "calcs.from", note: "calcs.mitzvah.note" },
  { id: "family", img: "pics/icons/calc-family.webp", title: "calcs.family.title", sub: "calcs.family.sub", price: 9630, head: "calcs.from", note: "calcs.family.note" }
];
/* the "?" of a calculator: what it works out, and that the numbers are estimates */
function createHelp(item) {
  var sheet = fromHTML('<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cx-help-title"><div class="sheet-head"><h2 id="cx-help-title">' + esc(S[item.title]) + "</h2>" + IconButton({ id: "cx-help-close", label: S["form.close"], glyph: "✕" }) + "</div>" +
    "<p>" + esc(S["calcs." + item.id + ".help"]) + "</p><p>" + esc(S["calcs.help.how"]) + "</p>" + Button({ id: "cx-help-ok", label: S["help.done"], block: true }) + "</div>");
  var modal = createModal({ sheet: sheet, center: true });
  sheet.querySelector("#cx-help-close").addEventListener("click", function () { modal.close(); });
  sheet.querySelector("#cx-help-ok").addEventListener("click", function () { modal.close(); });
  return modal;
}
/* the bar at the bottom: shown once the calculator's own button has scrolled out above, hidden again over the footer. Returns a function that stops watching. */
function watchStick(el, frame) {
  var bar = el.querySelector(".cx-stick");
  function paint() {
    var d = frame.contentDocument, b = d && d.getElementById("save"), foot = el.querySelector(".foot");
    var on = !!b && frame.getBoundingClientRect().top + b.getBoundingClientRect().bottom < 130 && !(foot && foot.getBoundingClientRect().top < window.innerHeight);
    bar.classList.toggle("on", on);
    bar.querySelector("b").textContent = frame.dataset.total || "";
  }
  /* a frame later: a calculator may move its own summary on the same scroll */
  function later() { window.requestAnimationFrame(paint); }
  window.addEventListener("scroll", later, { passive: true });
  return function () { window.removeEventListener("scroll", later); };
}
export function createCalcsScreen(o) {
  var rows = ITEMS.map(function (it) {
    return '<li><a class="cx-row" href="#/calculators/' + it.id + '" data-calc="' + it.id + '"><span class="cx-tape" aria-hidden="true"></span><span class="cx-ph"><img class="cx-pic" src="' + it.img + '" alt="" width="256" height="150">' +
      '<span class="cx-stamp"><span class="cx-stamp-h">' + esc(S[it.head]) + '</span><b class="num"><bdi>' + it.price.toLocaleString("en-US") + " \u20AA</bdi></b><span class=\"cx-stamp-n\">" + esc(S[it.note]) + '</span></span></span>' +
      "<h2>" + esc(S[it.title]) + '</h2><p>' + esc(S[it.sub]) + '</p><span class="btn btn-primary cx-more">' + esc(S["calcs.more"]) + "</span></a></li>";
  }).join("");
  var item = ITEMS.filter(function (x) { return x.id === o.calc; })[0], embed = null, help = null, stick = null, calcGoal = null;
  /* on a phone the link back is a small stack of photos: this calculator's in front, the next one behind */
  var behind = item ? ITEMS[(ITEMS.indexOf(item) + 1) % ITEMS.length] : null;
  var stack = item ? '<span class="cx-stack" aria-hidden="true"><span><img src="' + behind.img + '" alt=""></span><span><img src="' + item.img + '" alt=""></span><i><svg viewBox="0 0 24 24"><path d="M20 12H5M11 5.5 4.5 12l6.5 6.5"/></svg></i></span>' : "";
  var el = item ? fromHTML('<div class="cx-page"><div class="titlebar cx-bar"><div class="title-help"><h1 id="cx-title" tabindex="-1">' + esc(S[item.title]) + '</h1><button type="button" class="help-btn" id="cx-help" aria-haspopup="dialog" aria-label="' + esc(S["help.aria"]) + '">?</button></div>' +
    '<a class="cx-all" href="#/calculators"><span class="cx-tape" aria-hidden="true"></span>' + stack + '<span class="cx-all-t">' + esc(S["calcs.all"]) + '</span><svg class="cx-all-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5.5 4.5 12l6.5 6.5"/></svg></a></div>' +
    '<div class="cx-calc" id="cx-calc"></div>' + footerHtml() +
    '<div class="cx-stick"><div class="cx-stick-in"><span><small>' + esc(S[item.id === "grant" ? "calcs.need.grant" : item.id === "baby" ? "calcs.need.baby" : "calcs.need"]) + '</small><b class="num"></b></span>' + Button({ id: "cx-goal", label: S[item.id === "grant" ? "calcs.goal.new" : "calcs.goal"] }) + "</div></div></div>") : fromHTML('<div class="cx-page"><div class="wrap cx-wrap"><div class="titlebar"><div class="title-help"><h1 id="cx-title" tabindex="-1">' + esc(S["calcs.title"]) + "</h1></div></div>" +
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
    embed = createCalcEmbed({ id: item.id, title: S[item.title], onGoal: function (data) { calcGoal.open(data, null); } });
    el.querySelector("#cx-calc").appendChild(embed.el);
    el.querySelector(".cx-all").addEventListener("click", function (e) { e.preventDefault(); o.onCalcs(); });
    help = createHelp(item);
    stick = watchStick(el, embed.el);
    calcGoal = createCalcGoal({ repo: o.repo, budgetRepo: o.budgetRepo, sharing: o.sharing, ownEmail: function () { return profile.email; }, onSaved: function () { o.onBack(); } });
    el.querySelector("#cx-goal").addEventListener("click", function () {
      var b = embed.el.contentDocument && embed.el.contentDocument.getElementById("save");
      if (b) b.click();
    });
    el.querySelector("#cx-help").addEventListener("click", function (e) { help.open(e.currentTarget, "#cx-help-close"); });
  } else {
    Array.prototype.forEach.call(el.querySelectorAll("a.cx-row"), function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); o.onOpen(a.getAttribute("data-calc")); });
    });
    setTimeout(function () { var t = el.querySelector("#cx-title"); if (t) t.focus(); }, 0);
  }
  return { el: el, destroy: function () { if (embed) embed.destroy(); if (help) help.destroy(); if (stick) stick(); if (calcGoal) calcGoal.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
