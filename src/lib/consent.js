/* The visitor's cookie choice, kept in this browser. v: bump it to ask everyone again (for example when a new kind of cookie is added).
   Only "analytics" is optional; the technical storage that sign-in and saved settings need is always on. */
var KEY = "keepi_cookies", VERSION = 1;
export function getChoice() {
  try { var o = JSON.parse(window.localStorage.getItem(KEY) || "null"); return o && o.v === VERSION ? o : null; } catch (e) { return null; }
}
export function setChoice(analytics) {
  try { window.localStorage.setItem(KEY, JSON.stringify({ v: VERSION, analytics: !!analytics, at: new Date().toISOString() })); } catch (e) {}
  /* keepiGA exists on the live site only */
  try { if (window.keepiGA) { if (analytics) window.keepiGA.enable(); else window.keepiGA.disable(); } } catch (e) {}
}
