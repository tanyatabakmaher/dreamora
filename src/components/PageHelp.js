/* The "?" popup of a page: tabs, each with a small copy of the user's own card, numbered, and what every number means.
   o.tabs = [{ tab (string key), empty (string key), example (a saved picture in pics/help/, numbers included, shown when there is no data), source() -> the live element to copy or null, cls (classes its styles expect around it), prepare(copy, source)?, items }].
   items = [{ text (string key, "bold|rest"), at: [selectors, the first visible one in the copy wins], x, y (where on it the number sits, 0..1), wide: {x,y} used on the gauge }].
   open(openerEl). */
import { track } from "../lib/track.js";
import { S } from "../strings.js";
import { fromHTML, esc } from "../lib/dom.js";
import { createModal } from "./ui/Modal.js";
import { Button, IconButton } from "./ui/Button.js";

export function createPageHelp(o) {
  var TABS = o.tabs;
  var sheet = fromHTML('<div class="sheet help" role="dialog" aria-modal="true" aria-labelledby="gh-title">' +
    '<div class="sheet-head"><h2 id="gh-title">' + esc(S["help.title"]) + "</h2>" + IconButton({ id: "gh-close", label: S["form.close"], glyph: "✕" }) + "</div>" +
    '<div class="gh-tabs" role="tablist">' + TABS.map(function (t, i) { return '<button type="button" role="tab" id="gh-tab-' + i + '" aria-controls="gh-panel" data-tab="' + i + '">' + esc(S[t.tab]) + "</button>"; }).join("") + "</div>" +
    '<div class="gh-panel" id="gh-panel" role="tabpanel"></div>' + Button({ id: "gh-next", label: S["help.next"], block: true }) + "</div>");
  var panel = sheet.querySelector("#gh-panel"), next = sheet.querySelector("#gh-next"), tab = 0;
  var modal = createModal({ sheet: sheet, onClose: function () { panel.innerHTML = ""; } });
  function seen(el) { return el && el.getClientRects().length > 0; }
  /* desktop: when switching tabs changes the popup's height, it eases to the new height (0.22s) and the content fades in (0.16s). Not on open, not on a phone, not with reduced motion. */
  var ready = false, grow = 0;
  function easy() { return ready && window.matchMedia("(min-width: 640px)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function settle(h0) {
    var h1 = sheet.offsetHeight;
    panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
    if (Math.abs(h1 - h0) < 3) return;
    clearTimeout(grow);
    sheet.style.overflow = "hidden"; sheet.style.height = h0 + "px"; sheet.getBoundingClientRect();
    sheet.style.transition = "height 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)"; sheet.style.height = h1 + "px";
    grow = setTimeout(function () { sheet.style.height = ""; sheet.style.transition = ""; sheet.style.overflow = ""; }, 260);
  }

  function show(i) {
    var h0 = easy() ? sheet.offsetHeight : 0;
    if (h0) { clearTimeout(grow); sheet.style.height = ""; sheet.style.transition = ""; sheet.style.overflow = ""; h0 = sheet.offsetHeight; }
    tab = Math.max(0, Math.min(TABS.length - 1, i));
    var t = TABS[tab], source = t.source();
    Array.prototype.forEach.call(sheet.querySelectorAll("[data-tab]"), function (b) { var on = Number(b.dataset.tab) === tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    sheet.querySelector("#gh-panel").setAttribute("aria-labelledby", "gh-tab-" + tab);
    next.textContent = S[tab === TABS.length - 1 ? "help.done" : "help.next"];
    panel.innerHTML = "";
    var found = t.items;
    if (seen(source)) {
      /* a copy of the real card, shrunk to fit; it cannot be used */
      var width = source.offsetWidth, copy = source.cloneNode(true);
      var frame = fromHTML('<div class="gh-frame"><div class="gh-copy" aria-hidden="true" inert></div></div>'), holder = frame.firstChild;
      if (t.cls) holder.className += " " + t.cls;
      /* typed values are not part of a cloned node */
      var typed = source.querySelectorAll("input");
      Array.prototype.forEach.call(copy.querySelectorAll("input"), function (n, j) { n.value = typed[j].value; });
      Array.prototype.forEach.call(copy.querySelectorAll('button[id], input[id]:not([type="range"])'), function (b) { b.removeAttribute("id"); });
      if (t.prepare) t.prepare(copy);
      copy.removeAttribute("data-id"); copy.style.width = width + "px"; copy.style.margin = "0";
      holder.appendChild(copy); holder.style.width = width + "px"; panel.appendChild(frame);
      var height = holder.offsetHeight, k = Math.min(1, panel.clientWidth / width, window.innerHeight * (window.innerHeight < 700 ? 0.36 : 0.42) / height);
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
    } else panel.appendChild(fromHTML('<figure class="gh-example"><figcaption><b>' + esc(S["help.example"]) + "</b> " + esc(S[t.empty]) + '</figcaption><img src="pics/help/' + t.example + '.webp" alt=""></figure>'));
    panel.appendChild(fromHTML('<ol class="gh-list">' + found.map(function (item, j) {
      var parts = S[item.text].split("|");
      return '<li><span class="gh-n" aria-hidden="true">' + (j + 1) + "</span><span><b>" + esc(parts[0]) + "</b> " + esc(parts[1]) + "</span></li>";
    }).join("") + "</ol>"));
    if (h0) settle(h0);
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
    open: function (openerEl) { track("help_open"); modal.open(openerEl, "#gh-close"); ready = false; show(0); ready = true; },
    destroy: function () { modal.destroy(); }
  };
}
