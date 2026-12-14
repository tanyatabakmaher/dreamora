/* Behavior of the site top bar. Same moves as the app's bar (app/src/components/AppHeader.js): a hover highlight that glides between the tabs and a mint underline that slides from the page we came from to this one (wide screens), and a dropdown menu on phones. The links themselves are plain <a href> in each page, so they work without this file. */
(function () {
  var bar = document.querySelector(".sitebar"); if (!bar) return;
  var btn = bar.querySelector(".gear-btn"), menu = bar.querySelector(".menu");
  function onOutside(ev) { if (!menu.contains(ev.target) && !btn.contains(ev.target)) close(false); }
  function onKey(ev) {
    var items = Array.prototype.slice.call(menu.querySelectorAll(".menu-item")), i = items.indexOf(document.activeElement);
    if (ev.key === "Escape") { ev.stopPropagation(); close(true); }
    else if (ev.key === "ArrowDown") { ev.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (ev.key === "Tab") close(false);
  }
  function open() { menu.hidden = false; btn.setAttribute("aria-expanded", "true"); document.addEventListener("mousedown", onOutside, true); document.addEventListener("keydown", onKey, true); var f = menu.querySelector(".menu-item"); if (f) f.focus(); }
  function close(back) { if (menu.hidden) return; menu.hidden = true; btn.setAttribute("aria-expanded", "false"); document.removeEventListener("mousedown", onOutside, true); document.removeEventListener("keydown", onKey, true); if (back) btn.focus(); }
  if (btn && menu) btn.addEventListener("click", function () { if (menu.hidden) open(); else close(true); });

  var hnav = bar.querySelector(".hnav"); if (!hnav) return;
  var ghost = hnav.querySelector(".hn-ghost"), line = hnav.querySelector(".hn-line"), tabs = Array.prototype.slice.call(hnav.querySelectorAll(".hn-tab"));
  var cur = hnav.dataset.current || "", desk = window.matchMedia("(min-width: 1024px)");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tabOf(id) { return tabs.find(function (t) { return t.dataset.id === id; }); }
  function put(node, a) { var r = a.getBoundingClientRect(), n = hnav.getBoundingClientRect(); node.style.insetInlineStart = (n.right - r.right) + "px"; node.style.width = r.width + "px"; }
  function jump(node, a) { node.style.transition = "none"; put(node, a); node.getBoundingClientRect(); node.style.transition = ""; }
  tabs.forEach(function (a) { a.addEventListener("mouseenter", function () { glide(a); }); a.addEventListener("focus", function () { glide(a); }); });
  function glide(a) {
    if (ghost.style.opacity !== "1") jump(ghost, tabOf(cur) || a);
    ghost.style.opacity = "1"; put(ghost, a);
  }
  function rest() { var a = tabOf(cur); if (a) put(ghost, a); ghost.style.opacity = "0"; }
  hnav.addEventListener("mouseleave", rest);
  hnav.addEventListener("focusout", function (ev) { if (!hnav.contains(ev.relatedTarget)) rest(); });
  var prev = ""; try { prev = sessionStorage.getItem("keepi_nav") || ""; sessionStorage.setItem("keepi_nav", cur); } catch (e) {}
  var placed = false, shown = "";
  function key(a) { var r = a.getBoundingClientRect(), n = hnav.getBoundingClientRect(); return Math.round(n.right - r.right) + ":" + Math.round(r.width); }
  function layout() {
    if (!desk.matches) return;
    var a = tabOf(cur); if (!a) { line.style.display = "none"; return; }
    if (!a.offsetWidth) return;
    line.style.display = "";
    var from = !placed && prev && prev !== cur ? tabOf(prev) : null;
    if (from && !still) { jump(line, from); requestAnimationFrame(function () { requestAnimationFrame(function () { put(line, a); }); }); }
    else jump(line, a);
    placed = true; shown = key(a);
  }
  /* After the fonts load or the window resizes: move the line only if the tab itself moved or changed size, so the slide that is under way is not cut short. */
  function relayout() { var a = tabOf(cur); if (!a || !desk.matches || !a.offsetWidth) return; var k = key(a); if (!placed) { layout(); return; } if (k !== shown) { jump(line, a); shown = k; } }
  requestAnimationFrame(layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { requestAnimationFrame(relayout); });
  window.addEventListener("resize", relayout);
  if (desk.addEventListener) desk.addEventListener("change", layout);
})();
