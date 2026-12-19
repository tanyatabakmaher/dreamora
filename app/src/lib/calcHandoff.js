/* What someone filled in on a public calculator page (keepi.co.il/wedding/ ...) travels with them through sign-up, so the app opens the same calculator with the same numbers.
   Kept in this browser only (localStorage, same site as the app), for a week, and used once. Nothing here may ever break sign-up: every function swallows its own errors.
   calc: the app's calculator id (see CALC_PAGES in calcEmbed.js); state: that calculator's own numbers, checked by the calculator when it reads them. */
var KEY = "keepi_calc_handoff", DAY = 864e5, KEEP = 7 * DAY;

function box() { try { return window.localStorage; } catch (e) { return null; } }

/* the public page, when someone presses a sign-up button after using the calculator */
export function saveHandoff(calc, state) {
  var s = box(); if (!s) return;
  try { s.setItem(KEY, JSON.stringify({ v: 1, calc: calc, at: Date.now(), state: state })); } catch (e) {}
}

function read() {
  var s = box(); if (!s) return null;
  try {
    var o = JSON.parse(s.getItem(KEY) || "null");
    if (!o || o.v !== 1 || typeof o.calc !== "string" || !o.state || typeof o.state !== "object") return null;
    if (!(Date.now() - o.at < KEEP) || o.at > Date.now() + DAY) return null; /* too old, or a clock that is off */
    return o;
  } catch (e) { return null; }
}
export function clearHandoff() { var s = box(); if (s) { try { s.removeItem(KEY); } catch (e) {} } }

/* the app, right after sign-in: which calculator to open, or null. Asked once per handoff: if the calculator never picks the numbers up, the next sign-in does not send the person there again. */
export function handoffCalc(known) {
  var o = read();
  if (!o) { clearHandoff(); return null; }
  if (o.sent || known.indexOf(o.calc) < 0) { clearHandoff(); return null; }
  var s = box();
  try { s.setItem(KEY, JSON.stringify(Object.assign({}, o, { sent: true }))); } catch (e) { clearHandoff(); return null; }
  return o.calc;
}

/* the calculator page inside the app: its saved numbers (once; they are removed), or null */
export function takeHandoff(calc) {
  var o = read(); clearHandoff();
  return o && o.calc === calc ? o.state : null;
}
