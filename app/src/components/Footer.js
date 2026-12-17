import { esc } from "../lib/dom.js";
import { BRAND_NAME } from "../brand.js";
import { S } from "../strings.js";

/* The one footer for every screen: copyright, the "not a recommendation" notice, and the legal pages.
   Wide screens show the full notice and the links; narrow screens keep the short notice (see .foot in goals.css). */
export function footerHtml() {
  return '<footer class="foot"><div class="foot-in">' +
    '<span class="foot-copy">\u00A9 ' + new Date().getFullYear() + " " + esc(BRAND_NAME) + ". " + esc(S["foot.copy"]) + "</span>" +
    '<p class="foot-disc"><span class="foot-full">' + esc(S["foot.full"]) + '</span><span class="foot-short">' + esc(S["disclaimer"]) + "</span></p>" +
    '<nav class="foot-links" aria-label="' + esc(S["foot.legal"]) + '">' +
    '<a href="/about/" target="_blank" rel="noopener">' + esc(S["foot.about"]) + "</a>" +
    '<span class="foot-sep" aria-hidden="true"></span>' +
    '<a href="/terms.html" target="_blank" rel="noopener">' + esc(S["foot.terms"]) + "</a>" +
    '<span class="foot-sep" aria-hidden="true"></span>' +
    '<a href="/privacy.html" target="_blank" rel="noopener">' + esc(S["foot.privacy"]) + "</a>" +
    '<span class="foot-sep" aria-hidden="true"></span>' +
    '<button type="button" class="foot-cookie" data-cookie-settings>' + esc(S["foot.cookies"]) + "</button></nav>" +
    "</div></footer>";
}
