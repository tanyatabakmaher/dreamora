/* The calculator pages that live inside the app (app/calculators/<name>/): each is its own copy, independent of the public pages, and is shown in an iframe of the same origin.
   Here: only what a frame needs. The frame is as tall as the page, and a link to a place on the page scrolls the app's own page to it. */
export var CALC_PAGES = {
  home: "down-payment",
  wedding: "wedding",
  trip: "post-army-trip",
  grant: "grant-and-deposit",
  baby: "new-baby",
  mitzvah: "bar-mitzvah",
  family: "family-trip"
};

/* o.id: a key of CALC_PAGES; o.onGoal(numbers) when the page asks to create a goal from its calculation. Returns { el, destroy }. */
export function createCalcEmbed(o) {
  var frame = document.createElement("iframe");
  frame.className = "cx-frame";
  frame.title = o.title || "";
  frame.setAttribute("scrolling", "no");
// bump when a calculator page changes, so browsers do not keep an old copy of it
const CALC_VERSION = "20261231c";
  frame.style.visibility = "hidden";
  frame.src = "calculators/" + CALC_PAGES[o.id] + "/index.html?v=" + CALC_VERSION;
  var ro = null, timer = 0;
  /* a plain copy: the object was made inside the frame, which is about to be removed */
  frame.addEventListener("calc-goal", function (e) { if (o.onGoal) o.onGoal(JSON.parse(JSON.stringify(e.detail))); });
  function fit() {
    try { var d = frame.contentDocument; frame.style.height = Math.ceil(d.body.scrollHeight) + "px"; } catch (e) {}
  }
  /* what stays on screen above the calculator: the app header and the title bar */
  function topGap() { var bar = document.querySelector(".cx-bar"); return bar ? bar.getBoundingClientRect().bottom + 12 : 80; }
  function scrollToId(id) {
    var d = frame.contentDocument, t = d && d.getElementById(id);
    if (!t) return;
    window.scrollTo({ top: Math.max(0, window.scrollY + frame.getBoundingClientRect().top + t.getBoundingClientRect().top - topGap()), behavior: "smooth" });
  }
  frame.addEventListener("load", function () {
    var d;
    try { d = frame.contentDocument; if (!d || !d.body) return; } catch (e) { frame.style.visibility = "visible"; return; }
    var st = d.createElement("style"); st.textContent = "html,body{overflow-y:hidden!important}"; d.head.appendChild(st);
    d.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      scrollToId(a.getAttribute("href").slice(1));
    });
    if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(d.documentElement); ro.observe(d.body); }
    timer = setInterval(fit, 700); /* the calculator changes the page's height as it fills */
    fit();
    frame.style.visibility = "visible";
  });
  return { el: frame, destroy: function () { if (ro) ro.disconnect(); clearInterval(timer); frame.remove(); } };
}
