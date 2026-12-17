import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { createWelcome } from "./Welcome.js";
import { createAuthForm } from "./AuthForm.js";
import { footerHtml } from "./Footer.js";

/* Welcome -> sign-in/sign-up. onAuthed() fires once a session exists. initialError opens sign-in with a message (e.g. used email link). */
export function createAuthScreen(o) {
  var el = fromHTML('<div class="auth"></div>'); /* both views carry their own Keepi logo */
  var welcome = createWelcome({ onSignup: function () { open("signup"); }, onLogin: function () { open("login"); } });
  var form = createAuthForm({ auth: o.auth, demo: o.demo, onAuthed: o.onAuthed, onBack: function () { show("welcome"); } });
  /* wide screens: the form is a popup over the welcome page (which stays visible behind it), on phones it fills the screen */
  var wide = window.matchMedia ? window.matchMedia("(min-width: 768px)") : { matches: false };
  var backdrop = fromHTML('<div class="auth-backdrop" hidden></div>');
  el.appendChild(welcome.el); el.appendChild(backdrop); el.appendChild(form.el);
  var foot = fromHTML(footerHtml());
  foot.querySelector(".foot-links").insertAdjacentHTML("afterbegin", '<a href="/about/" target="_blank" rel="noopener">' + esc(S["menu.about"]) + '</a><span class="foot-sep" aria-hidden="true"></span>');
  el.appendChild(foot);
  function layout(formOpen) {
    welcome.el.hidden = formOpen && !wide.matches; form.el.hidden = !formOpen;
    foot.hidden = formOpen && !wide.matches; /* on a phone the form sheet fills the screen and carries its own terms line */
    backdrop.hidden = !(formOpen && wide.matches);
    el.classList.toggle("auth-pop-open", formOpen && wide.matches);
  }
  function show(which) {
    layout(which === "form");
    (which === "welcome" ? welcome : form).focus();
  }
  backdrop.addEventListener("click", function () { show("welcome"); });
  function onKey(e) { if (e.key === "Escape" && !backdrop.hidden) show("welcome"); }
  document.addEventListener("keydown", onKey);
  function open(mode) { form.setMode(mode); show("form"); }
  show("welcome");
  if (o.initialMode === "newpw") { form.setMode("newpw"); layout(true); }
  else if (o.initialError) { form.setMode("login"); layout(true); form.showError(o.initialError); }
  else if (o.initialMode === "signup" || o.initialMode === "login") open(o.initialMode);
  return { el: el, reset: function () { form.reset(); show("welcome"); }, destroy: function () { document.removeEventListener("keydown", onKey); if (form.destroy) form.destroy(); el.remove(); } };
}
