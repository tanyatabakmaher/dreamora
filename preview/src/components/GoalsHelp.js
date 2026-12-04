/* The "?" popup of the goals screen: two tabs (the budget card, a goal card), each with a small copy of the user's own card, numbered, and what every number means.
   o.budgetEl() and o.cardEl() give the live elements to copy (null when there is none). open(openerEl). */
import { S } from "../strings.js";
import { fromHTML, esc } from "../lib/dom.js";
import { createModal } from "./ui/Modal.js";
import { Button, IconButton } from "./ui/Button.js";

/* what is numbered: the first selector that is visible in the copy wins; x = where along it the number sits (0 = left, 1 = right) */
var TABS = [
  { tab: "help.tab.budget", empty: "help.budget.none", items: [
    { text: "help.budget.status", at: [".bs-headline"], x: 0 },
    { text: "help.budget.free", at: [".bs-bar.i"], x: 0.5 },
    { text: "help.budget.month", at: [".bs-bar.m"], x: 0.5 },
    { text: "help.budget.invest", at: [".bs-bar.v"], x: 0.5 }] },
  { tab: "help.tab.card", empty: "help.card.none", items: [
    { text: "help.card.when", at: [".vb-stamp", ".chips"], x: 1 },
    { text: "help.card.progress", at: [".vb-bar", ".gauge"], x: 0.12 },
    { text: "help.card.money", at: [".vb-money", ".gauge"], x: 0.34, wide: { x: 0.12, y: 0.78 } },
    { text: "help.card.actions", at: [".card-btns"], x: 1.25 }] }
];

export function createGoalsHelp(o) {
  var sheet = fromHTML('<div class="sheet help" role="dialog" aria-modal="true" aria-labelledby="gh-title">' +
    '<div class="sheet-head"><h2 id="gh-title">' + esc(S["help.title"]) + "</h2>" + IconButton({ id: "gh-close", label: S["form.close"], glyph: "✕" }) + "</div>" +
    '<div class="gh-tabs" role="tablist">' + TABS.map(function (t, i) { return '<button type="button" role="tab" id="gh-tab-' + i + '" aria-controls="gh-panel" data-tab="' + i + '">' + esc(S[t.tab]) + "</button>"; }).join("") + "</div>" +
    '<div class="gh-panel" id="gh-panel" role="tabpanel"></div>' + Button({ id: "gh-next", label: S["help.next"], block: true }) + "</div>");
  var panel = sheet.querySelector("#gh-panel"), next = sheet.querySelector("#gh-next"), tab = 0;
  var modal = createModal({ sheet: sheet, onClose: function () { panel.innerHTML = ""; } });
  function seen(el) { return el && el.getClientRects().length > 0; }

  function show(i) {
    tab = Math.max(0, Math.min(TABS.length - 1, i));
    var t = TABS[tab], source = tab === 0 ? o.budgetEl() : o.cardEl();
    Array.prototype.forEach.call(sheet.querySelectorAll("[data-tab]"), function (b) { var on = Number(b.dataset.tab) === tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    sheet.querySelector("#gh-panel").setAttribute("aria-labelledby", "gh-tab-" + tab);
    next.textContent = S[tab === TABS.length - 1 ? "help.done" : "help.next"];
    panel.innerHTML = "";
    var found = t.items;
    if (seen(source)) {
      /* a copy of the real card, shrunk to fit; it cannot be used */
      var width = source.offsetWidth, copy = source.cloneNode(true);
      var frame = fromHTML('<div class="gh-frame"><div class="gh-copy" aria-hidden="true" inert></div></div>'), holder = frame.firstChild;
      Array.prototype.forEach.call(copy.querySelectorAll("button[id]"), function (b) { b.removeAttribute("id"); });
      copy.removeAttribute("data-id"); copy.style.width = width + "px"; copy.style.margin = "0";
      holder.appendChild(copy); holder.style.width = width + "px"; panel.appendChild(frame);
      var height = holder.offsetHeight, k = Math.min(1, panel.clientWidth / width, window.innerHeight * (window.innerHeight < 700 ? 0.32 : 0.42) / height);
      holder.style.transform = "scale(" + k + ")"; frame.style.width = width * k + "px"; frame.style.height = height * k + "px";
      var box = frame.getBoundingClientRect(), n = 0;
      found = t.items.filter(function (item) {
        var el = item.at.map(function (s) { return copy.querySelectorAll(s); }).reduce(function (a, list) { return a || Array.prototype.filter.call(list, seen)[0]; }, null);
        if (!el) return false;
        var at = item.wide && el.classList.contains("gauge") ? item.wide : item;
        var r = el.getBoundingClientRect(), mark = fromHTML('<span class="gh-n gh-mark" aria-hidden="true">' + (++n) + "</span>");
        mark.style.left = Math.max(10, Math.min(box.width - 10, r.left - box.left + r.width * at.x)) + "px";
        mark.style.top = (r.top - box.top + r.height * (at.y || 0.5)) + "px";
        frame.appendChild(mark);
        return true;
      });
    } else panel.appendChild(fromHTML('<p class="gh-empty">' + esc(S[t.empty]) + "</p>"));
    panel.appendChild(fromHTML('<ol class="gh-list">' + found.map(function (item, j) {
      var parts = S[item.text].split("|");
      return '<li><span class="gh-n" aria-hidden="true">' + (j + 1) + "</span><span><b>" + esc(parts[0]) + "</b> " + esc(parts[1]) + "</span></li>";
    }).join("") + "</ol>"));
  }

  sheet.querySelector("#gh-close").addEventListener("click", function () { modal.close(); });
  next.addEventListener("click", function () { if (tab === TABS.length - 1) modal.close(); else show(tab + 1); });
  sheet.querySelector(".gh-tabs").addEventListener("click", function (ev) { var b = ev.target.closest("[data-tab]"); if (b) show(Number(b.dataset.tab)); });
  /* Hebrew: the next tab is to the left, so the left arrow and a swipe to the right go forward */
  sheet.querySelector(".gh-tabs").addEventListener("keydown", function (ev) {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.preventDefault(); show(tab + (ev.key === "ArrowLeft" ? 1 : -1)); sheet.querySelector("#gh-tab-" + tab).focus();
  });
  var x0 = null, y0 = 0;
  sheet.addEventListener("touchstart", function (ev) { x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; }, { passive: true });
  sheet.addEventListener("touchend", function (ev) {
    if (x0 === null) return;
    var dx = ev.changedTouches[0].clientX - x0, dy = ev.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(tab + (dx > 0 ? 1 : -1));
  }, { passive: true });

  return {
    open: function (openerEl) { modal.open(openerEl, "#gh-close"); show(0); },
    destroy: function () { modal.destroy(); }
  };
}
