import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { Avatar } from "./ui/Avatar.js";
import { HeaderLogo } from "./ui/Logo.js";
import { MenuIcon, LogoutIcon, BellIcon, WalletIcon, FlagIcon, SavingsIcon, HourglassIcon, GearIcon, CalcIcon, InfoIcon } from "./ui/Icons.js";
import { badgeText } from "../lib/notifications.js";
import { createMenu } from "./ui/Menu.js";

/* The purple brand bar, laid out for right-to-left: logo + wordmark at the start (right); at the end (left) the menu button (opens a dropdown from the right edge) then the logo; at the end (left): notifications bell with unread badge, a divider, then the profile (name and avatar, avatar on the outer edge, opens the profile).
   o.onProfile(openerEl), o.onNotifications(openerEl), o.onLogout(), o.onBudget(), o.onGoals() and o.onSavings(openerEl) (optional; the last opens "החיסכון שלי"), o.current = "goals" (default) | "budget": the menu marks that page. setUnread(count). setProfile({name, photo}) refreshes the avatar and name. */
/* The page we came from: on wide screens the underline of the tab bar slides from there to the new page. */
var lastTab = null;
export function createAppHeader(o) {
  var el = fromHTML('<div class="appbar"><div class="appbar-in">' +
    '<div class="appbar-start"><div class="menu-wrap"><button type="button" class="gear-btn" id="ah-settings" aria-label="' + esc(S["header.menuAria"]) + '">' + MenuIcon() + "</button></div>" +
    '<div class="appbar-brand">' + HeaderLogo({ height: 40 }) + '</div><nav class="hnav" aria-label="' + esc(S["header.menuAria"]) + '"><i class="hn-ghost" aria-hidden="true"></i><i class="hn-line" aria-hidden="true"></i></nav></div>' +
    '<div class="appbar-end">' +
    '<a class="about-btn" href="/about/" target="_blank" rel="noopener" aria-label="' + esc(S["menu.about"]) + '" title="' + esc(S["menu.about"]) + '">' + InfoIcon() + "</a>" +
    '<button type="button" class="bell-btn" id="ah-bell" aria-haspopup="dialog">' + BellIcon() + '<span class="bell-badge" id="ah-badge" hidden></span></button>' +
    '<span class="appbar-sep" aria-hidden="true"></span>' +
    '<div class="who"><button type="button" class="profile-btn" id="ah-profile" aria-label="' + esc(S["header.profileAria"]) + '"></button></div></div></div></div>');
  var profileBtn = el.querySelector("#ah-profile");
  var items = [{ id: "goals", label: S["menu.goals"], icon: FlagIcon(), current: !o.current || o.current === "goals", onSelect: function () { if (o.current && o.current !== "goals" && o.onGoals) o.onGoals(); } },
      { id: "calcs", label: S["menu.calcs"], icon: CalcIcon(), current: o.current === "calcs", onSelect: function () { if ((o.current !== "calcs" || o.calcsSub) && o.onCalcs) o.onCalcs(); } },
      { id: "budget", label: S["menu.budget"], icon: WalletIcon(), current: o.current === "budget", onSelect: function () { if (o.current !== "budget" && o.onBudget) o.onBudget(); } },
      { id: "savings", label: S["menu.savings"], icon: SavingsIcon(), current: o.current === "savings", onSelect: function () { if (o.onSavings) o.onSavings(el.querySelector("#ah-settings")); } },
      { id: "future", label: S["menu.future"], icon: HourglassIcon(), current: o.current === "future", onSelect: function () { if (o.current !== "future" && o.onFuture) o.onFuture(); } },
      { id: "logout", label: S["menu.logout"], icon: LogoutIcon(), danger: true, onSelect: function () { o.onLogout(); } }];
  var menu = createMenu({ button: el.querySelector("#ah-settings"), items: items });
  el.querySelector(".menu-wrap").appendChild(menu.el);
  /* Phones: a quiet last row under the sign-out. */
  menu.el.appendChild(fromHTML('<a role="menuitem" class="menu-item menu-about" href="/about/" target="_blank" rel="noopener" style="border-top:1px solid var(--color-border);border-radius:0;margin-top:6px"><span>' + esc(S["menu.about"]) + "</span></a>"));
  /* Wide screens: the pages are tabs in the bar; the name opens a small menu with the profile settings and the sign-out. */
  var desk = window.matchMedia ? window.matchMedia("(min-width: 1024px)") : { matches: false, addEventListener: function () {} };
  var hnav = el.querySelector(".hnav"), ghost = hnav.querySelector(".hn-ghost"), line = hnav.querySelector(".hn-line");
  var cur = o.current || "goals", tabs = [];
  items.filter(function (it) { return !it.danger; }).forEach(function (it) {
    var a = document.createElement("button"); a.type = "button"; a.className = "hn-tab" + (it.id === cur ? " on" : ""); a.dataset.id = it.id; a.textContent = it.label;
    if (it.id === cur) a.setAttribute("aria-current", "page");
    a.addEventListener("click", function () { it.onSelect(); });
    a.addEventListener("mouseenter", function () { glide(a); });
    hnav.appendChild(a); tabs.push(a);
  });
  /* The hover highlight glides out of the current tab to the one under the pointer (same spring as the underline) and glides back when the pointer leaves. */
  function glide(a) {
    if (ghost.style.opacity !== "1") {
      var from = tabOf(cur) || a;
      ghost.style.transition = "none"; put(ghost, from); ghost.getBoundingClientRect(); ghost.style.transition = "";
    }
    ghost.style.opacity = "1"; put(ghost, a);
  }
  hnav.addEventListener("mouseleave", function () { var a = tabOf(cur); if (a) put(ghost, a); ghost.style.opacity = "0"; });
  function tabOf(id) { return tabs.find(function (t) { return t.dataset.id === id; }); }
  function put(node, a) { var r = a.getBoundingClientRect(), n = hnav.getBoundingClientRect(); node.style.insetInlineStart = (n.right - r.right) + "px"; node.style.width = r.width + "px"; }
  /* The underline starts under the tab of the page we came from and slides to the current one (once); after that it only follows a change of the tab's size or place. */
  var placed = false, shown = "";
  function key(a) { var r = a.getBoundingClientRect(), n = hnav.getBoundingClientRect(); return Math.round(n.right - r.right) + ":" + Math.round(r.width); }
  function layout() {
    if (!desk.matches) return;
    var a = tabOf(cur); if (!a || !a.offsetWidth) return;
    var k = key(a);
    if (!placed) {
      placed = true;
      var from = lastTab && lastTab !== cur ? tabOf(lastTab) : null;
      lastTab = cur;
      if (from && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        line.style.transition = "none"; put(line, from); line.getBoundingClientRect(); line.style.transition = "";
        requestAnimationFrame(function () { requestAnimationFrame(function () { put(line, a); }); });
      } else { line.style.transition = "none"; put(line, a); line.getBoundingClientRect(); line.style.transition = ""; }
    } else if (k !== shown) { line.style.transition = "none"; put(line, a); line.getBoundingClientRect(); line.style.transition = ""; }
    shown = k;
  }
  requestAnimationFrame(layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { requestAnimationFrame(layout); });
  window.addEventListener("resize", layout);
  if (desk.addEventListener) desk.addEventListener("change", layout);
  var pmenu = createMenu({ button: profileBtn, items: [
    { id: "profile", label: S["profile.title"], icon: GearIcon(), onSelect: function () { o.onProfile(profileBtn); } },
    { id: "logout", label: S["menu.logout"], icon: LogoutIcon(), danger: true, onSelect: function () { o.onLogout(); } }] });
  var pinfo = document.createElement("div"); pinfo.className = "menu-hd"; pmenu.el.insertBefore(pinfo, pmenu.el.firstChild);
  el.querySelector(".who").appendChild(pmenu.el);
  /* On phones the name opens the profile dialog directly, as before. */
  profileBtn.addEventListener("click", function (ev) { if (!desk.matches) { ev.stopImmediatePropagation(); o.onProfile(profileBtn); } }, true);
  var bell = el.querySelector("#ah-bell"), badge = el.querySelector("#ah-badge");
  bell.addEventListener("click", function () { o.onNotifications(bell); });
  function setUnread(count) {
    var txt = badgeText(count);
    badge.hidden = !txt; badge.textContent = txt;
    bell.setAttribute("aria-label", count > 0 ? S["header.notificationsAriaCount"].replace("{count}", String(count)) : S["header.notificationsAria"]);
  }
  setUnread(0);
  /* The page title sticks right under this bar on phones (where the bar itself is fixed): it needs the bar's height. */
  function measure() { var h = el.getBoundingClientRect().height; if (h) document.documentElement.style.setProperty("--appbar-h", h + "px"); }
  var ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
  if (ro) ro.observe(el); else window.addEventListener("resize", measure);
  function setProfile(p) {
    pinfo.innerHTML = "<b>" + esc(p.name || "") + "</b><small>" + esc(p.email || "") + "</small>";
    profileBtn.innerHTML = '<span class="appbar-name">' + esc(p.name || "") + "</span>" + Avatar({ name: p.name || p.email, photo: p.photo }) + '<svg class="pb-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  }
  setProfile({ name: "", photo: null });
  return { el: el, setProfile: setProfile, setUnread: setUnread, destroy: function () { if (ro) ro.disconnect(); else window.removeEventListener("resize", measure); menu.destroy(); pmenu.destroy(); window.removeEventListener("resize", layout); el.remove(); } };
}
