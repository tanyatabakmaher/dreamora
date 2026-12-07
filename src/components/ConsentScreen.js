import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { BRAND_NAME } from "../brand.js";
import { Button } from "./ui/Button.js";
import { Message, showMessage, hideMessage } from "./ui/Message.js";

/* Shown once after sign-in when the current terms are not approved yet: a first sign-in with Google, an account from before the approval existed,
   or after the terms changed. o.accept() -> promise (records the approval), o.onDone(), o.onCancel() (sign out). */
export function createConsentScreen(o) {
  var el = fromHTML('<div class="auth"><section class="auth-view consent-view">' +
    '<img class="welcome-logo" src="pics/welcome/keepi-logo-dark.webp" alt="' + esc(BRAND_NAME) + '" width="720" height="241">' +
    '<div class="consent-mid"><h1 id="cs-title" tabindex="-1">' + S["consent.title"] + "</h1><p>" + S["consent.text"] + "</p>" +
    '<label class="terms-check"><input type="checkbox" id="cs-terms"><span class="terms-box" aria-hidden="true"></span><span class="terms-text">' + S["auth.terms.label"] + "</span></label>" +
    Message({ kind: "error", id: "cs-err" }) +
    Button({ id: "cs-go", label: S["consent.go"], block: true, attrs: "disabled" }) +
    Button({ id: "cs-cancel", variant: "link", label: S["consent.cancel"] }) + "</div></section></div>");
  var $ = function (id) { return el.querySelector("#" + id); };
  $("cs-terms").addEventListener("change", function () { $("cs-go").disabled = !$("cs-terms").checked; });
  $("cs-go").addEventListener("click", function () {
    if (!$("cs-terms").checked) return;
    hideMessage($("cs-err")); $("cs-go").disabled = true;
    o.accept().then(o.onDone).catch(function () { showMessage($("cs-err"), S["consent.failed"]); $("cs-go").disabled = !$("cs-terms").checked; });
  });
  $("cs-cancel").addEventListener("click", o.onCancel);
  setTimeout(function () { $("cs-title").focus(); }, 0);
  return { el: el, destroy: function () { el.remove(); } };
}
