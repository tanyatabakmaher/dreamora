/* The public calculator pages (/down-payment/, /wedding/, ...) shown inside the app, as they are, in an iframe of the same origin.
   Only the page's own marketing frame is taken off: its header, footer, cookie bar, sticky bar, sign-up and "create a goal" buttons, and the links to the other pages.
   The pages themselves are not changed, so they stay as they are for search. The hero button scrolls down to the calculator. */
export var CALC_PAGES = {
  home: "down-payment",
  wedding: "wedding",
  trip: "post-army-trip",
  grant: "grant-and-deposit"
};
var HIDE = [".skip", "header.top", "footer.end", ".sticky", "section.together", "section.closing", ".cookie-bar", ".hero-alt", "p.next", ".cta-center",
  "a[data-signup]:not(.hero-cta)", "#save", "[data-cookie-settings]"].join(",");
var CSS = HIDE + "{display:none!important}html,body{overflow-y:hidden!important}body{padding-bottom:0!important}main>section:last-of-type{padding-bottom:var(--space-16,16px)}";
var OTHER_PAGES = /(^|\/)(down-payment|wedding|post-army-trip|grant-and-deposit)\/?(#.*)?$|\/\?home|terms\.html|privacy\.html/;

/* o.id: a key of CALC_PAGES. Returns { el, destroy }. */
export function createCalcEmbed(o) {
  var frame = document.createElement("iframe");
  frame.className = "cx-frame";
  frame.title = o.title || "";
  frame.setAttribute("scrolling", "no");
  frame.style.visibility = "hidden";
  frame.src = "../" + CALC_PAGES[o.id] + "/?inapp=1";
  var ro = null, timer = 0;
  function fit() {
    try { var d = frame.contentDocument; frame.style.height = Math.ceil(Math.max(d.documentElement.scrollHeight, d.body.scrollHeight)) + "px"; } catch (e) {}
  }
  function scrollToId(id) {
    var d = frame.contentDocument, t = d && d.getElementById(id);
    if (!t) return;
    window.scrollTo({ top: Math.max(0, window.scrollY + frame.getBoundingClientRect().top + t.getBoundingClientRect().top - 80), behavior: "smooth" });
  }
  frame.addEventListener("load", function () {
    var d;
    try { d = frame.contentDocument; if (!d || !d.body) return; } catch (e) { frame.style.visibility = "visible"; return; }
    var st = d.createElement("style"); st.textContent = CSS; d.head.appendChild(st);
    var hero = d.querySelector(".hero-cta");
    if (hero) { hero.setAttribute("href", "#calculator"); hero.removeAttribute("data-signup"); }
    /* a link to another public page becomes plain text */
    Array.prototype.forEach.call(d.querySelectorAll("a[href]"), function (a) {
      if (!OTHER_PAGES.test(a.getAttribute("href"))) return;
      if (a.classList.contains("hero-cta")) return;
      a.replaceWith.apply(a, Array.prototype.slice.call(a.childNodes));
    });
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
