/* Usage statistics (Google Analytics). Only what was pressed and of which kind: never amounts, names, emails or ids.
   window.gtag exists only on the live site (see index.html), so everywhere else every call does nothing. */
var screen = "";
function send(name, params) {
  try { if (window.gtag) window.gtag("event", name, params || {}); } catch (e) {}
}
/* One address and no page loads, so every screen is reported as a page of its own. */
export function trackScreen(name) {
  screen = name;
  send("page_view", { page_title: name, page_location: window.location.origin + "/" + name, page_path: "/" + name });
}
/* After the visitor accepts the cookie bar: report the screen that is already open (it could not be reported before). */
export function replayScreen() { if (screen) trackScreen(screen); }
export function track(name, params) { send(name, Object.assign({ screen_name: screen }, params)); }
export function goalType(goal, diff) {
  if (goal && goal.isPublic) return "public";
  return (goal && goal.members && goal.members.length) || (diff && diff.add && diff.add.length) ? "shared" : "private";
}
