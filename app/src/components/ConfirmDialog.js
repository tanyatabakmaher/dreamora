import { fromHTML } from "../lib/dom.js";
import { createModal } from "./ui/Modal.js";
import { Button } from "./ui/Button.js";
/* texts.onShow(bodyEl, yesButton) runs after the text is in (for a popup with fields). Yes/no dialog: a bottom sheet on phones, centered from 640px. ask(openerEl, texts?) resolves true on "yes", false on anything else (no, Escape, backdrop).
   texts.next() (optional) runs on "yes": when it returns more texts ({ title, html, yes, no, onShow, next }), the same dialog changes into that second screen (its "no" goes back to the first) instead of answering;
   returning nothing answers "yes". The change is a short fade with a small slide, and the height follows; no animation under reduced motion. */
function still() { return !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
export function createConfirm(o) {
  var sheet = fromHTML('<div class="sheet confirm" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-body">' +
    '<h2 id="cf-title"></h2><p id="cf-body"></p><div class="actions">' +
    Button({ id: "cf-yes", variant: o.variant || "solid-danger", label: o.yes, grow: true }) + Button({ id: "cf-no", variant: "ghost", label: o.no }) + "</div></div>");
  sheet.querySelector("#cf-title").textContent = o.title;
  sheet.querySelector("#cf-body").textContent = o.body;
  var resolve = null, cur = null, trail = [], busy = false, swapId = 0;
  var title = sheet.querySelector("#cf-title"), body = sheet.querySelector("#cf-body"), yes = sheet.querySelector("#cf-yes"), no = sheet.querySelector("#cf-no"), actions = sheet.querySelector(".actions");
  function settle(v) { if (resolve) { var r = resolve; resolve = null; r(v); } }
  var modal = createModal({ sheet: sheet, onClose: function () { swapId++; busy = false; settle(false); } });
  /* put one screen of texts into the dialog */
  function paint(t) {
    cur = t;
    title.textContent = t.title || o.title;
    if (t.html) body.innerHTML = t.html; /* built by the caller, with its values escaped */
    else body.textContent = t.body || o.body;
    yes.textContent = t.yes || o.yes;
    yes.disabled = false;
    no.textContent = t.no || o.no;
    if (t.onShow) t.onShow(body, yes);
  }
  /* dir: +1 forward (the new screen comes in from the reading direction), -1 back */
  function swap(t, dir) {
    if (still() || !sheet.animate) { paint(t); return; }
    var id = ++swapId, parts = [title, body, actions], x = dir * 12, h0 = sheet.offsetHeight;
    busy = true;
    var out = parts.map(function (p) { return p.animate([{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: "translateX(" + x + "px)" }], { duration: 110, easing: "ease-in", fill: "forwards" }); });
    Promise.all(out.map(function (a) { return a.finished; })).then(function () {
      if (id !== swapId) return;
      paint(t);
      out.forEach(function (a) { a.cancel(); });
      sheet.style.height = "auto"; var h1 = sheet.offsetHeight;
      sheet.style.height = h1 + "px"; sheet.style.overflow = "hidden";
      var grow = sheet.animate([{ height: h0 + "px" }, { height: h1 + "px" }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
      parts.forEach(function (p) { p.animate([{ opacity: 0, transform: "translateX(" + (-x) + "px)" }, { opacity: 1, transform: "translateX(0)" }], { duration: 200, delay: 50, easing: "ease-out", fill: "backwards" }); });
      grow.finished.then(function () { if (id === swapId) { sheet.style.height = ""; sheet.style.overflow = ""; busy = false; } }, function () {});
    }, function () {});
  }
  yes.addEventListener("click", function () {
    if (busy) return;
    var n = cur && cur.next ? cur.next() : null;
    if (n) { trail.push(cur); swap(n, 1); return; }
    settle(true); modal.close();
  });
  no.addEventListener("click", function () {
    if (busy) return;
    if (trail.length) { swap(trail.pop(), -1); return; }
    modal.close();
  });
  return {
    /* texts (optional): { title, body or html, yes } replaces the default wording for this one question */
    ask: function (openerEl, texts) {
      swapId++; busy = false; trail = [];
      sheet.style.height = ""; sheet.style.overflow = "";
      paint(texts || {});
      modal.el.classList.toggle("center", window.matchMedia("(min-width: 640px)").matches);
      return new Promise(function (res) { resolve = res; modal.open(openerEl, "#cf-no"); });
    },
    destroy: function () { modal.destroy(); }
  };
}
