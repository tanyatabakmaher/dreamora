import { esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { getChoice, setChoice } from "../lib/consent.js";
import { replayScreen } from "../lib/track.js";

/* The cookie bar: shown on the first visit (before sign-in too) until the visitor chooses, and again from "Cookie settings" in the footer.
   Accept and Decline look and weigh the same. Closing without choosing is not a choice: nothing optional is loaded. */
export function mountCookieBar() {
  var bar = null;
  function close() {
    if (bar) { bar.remove(); bar = null; }
    document.body.classList.remove("cookie-open");
    document.documentElement.style.removeProperty("--cookie-h");
  }
  function choose(analytics) {
    setChoice(analytics);
    close();
    if (analytics) replayScreen();
  }
  function open(focus) {
    if (bar) { if (focus) bar.querySelector(".cookie-yes").focus(); return; }
    bar = document.createElement("div");
    bar.className = "cookie-bar"; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", S["cookie.label"]);
    bar.innerHTML = '<span class="cookie-ico" aria-hidden="true">\uD83C\uDF6A</span>' +
      '<p class="cookie-text"><span class="cookie-full">' + esc(S["cookie.full"]) + '</span><span class="cookie-short">' + esc(S["cookie.short"]) + "</span> " +
      '<a href="/privacy.html" target="_blank" rel="noopener">' + esc(S["cookie.policy"]) + "</a></p>" +
      '<div class="cookie-actions"><button type="button" class="btn cookie-no">' + esc(S["cookie.reject"]) + '</button>' +
      '<button type="button" class="btn btn-primary cookie-yes">' + esc(S["cookie.accept"]) + "</button></div>";
    document.body.appendChild(bar);
    document.body.classList.add("cookie-open");
    document.documentElement.style.setProperty("--cookie-h", bar.offsetHeight + "px");
    bar.querySelector(".cookie-yes").addEventListener("click", function () { choose(true); });
    bar.querySelector(".cookie-no").addEventListener("click", function () { choose(false); });
    if (focus) bar.querySelector(".cookie-yes").focus();
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cookie-settings]");
    if (t) { e.preventDefault(); open(true); }
  });
  window.addEventListener("resize", function () { if (bar) document.documentElement.style.setProperty("--cookie-h", bar.offsetHeight + "px"); });
  if (!getChoice()) open(false);
}
