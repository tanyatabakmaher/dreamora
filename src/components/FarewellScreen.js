import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { BRAND_NAME } from "../brand.js";
import { Button } from "./ui/Button.js";

/* Shown after the account was deleted. o.onBack() returns to the welcome screen. */
export function createFarewellScreen(o) {
  var el = fromHTML('<div class="auth"><section class="auth-view consent-view">' +
    '<img class="welcome-logo" src="pics/welcome/keepi-logo-dark.webp" alt="' + esc(BRAND_NAME) + '" width="720" height="241">' +
    '<div class="consent-mid"><h1 id="bye-title" tabindex="-1">' + S["bye.title"] + "</h1><p>" + S["bye.text"] + "</p>" +
    Button({ id: "bye-back", label: S["bye.back"], block: true }) + "</div></section></div>");
  el.querySelector("#bye-back").addEventListener("click", o.onBack);
  setTimeout(function () { el.querySelector("#bye-title").focus(); }, 0);
  return { el: el, destroy: function () { el.remove(); } };
}
