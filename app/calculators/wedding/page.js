/* The wedding page: what a wedding costs by portions, type, region, season and weekday, and when saving reaches it. */
import { money } from "../shared/lib/format.js";
import { cost, saving, TYPE, offerTotal, portionPrice, hasOwn, restore } from "./model.js";
import { takeHandoff } from "../../src/lib/calcHandoff.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "wedding" }, params)); };

const DEFAULTS = { type: "hall", region: "c", season: "p", day: "thu", level: 1, guests: 250, price: 0, have: 0, mon: 5000 };
/* someone who came from the public wedding page: their numbers, once (a failure leaves the usual defaults) */
let carried = null;
try { carried = takeHandoff("wedding"); } catch (e) {}
const S = carried ? restore(carried, DEFAULTS) : Object.assign({}, DEFAULTS);
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const range = (id, key) => $(id).addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); });
let ownUsed = false;
$("pr-in").addEventListener("input", (e) => { S.price = Number(e.target.value) || 0; started(); if (hasOwn(S) && !ownUsed) { ownUsed = true; track("own_price"); } render(); });
range("g-r", "guests"); range("have-r", "have"); range("mon-r", "mon");
const seg = (id, key, num) => $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  S[key] = num ? Number(b.dataset.v) : b.dataset.v;
  if (key === "type") { S.guests = TYPE[S.type].guests; S.price = 0; $("pr-in").value = ""; }
  started(); track(key + "_pick", { v: S[key] }); render();
});
seg("type", "type"); seg("region", "region"); seg("level", "level", true); seg("season", "season"); seg("day", "day");

/* "create a goal from this calculation": the app (the page around this frame) gets the numbers and opens its goal form with them */
const goalData = () => ({ calc: "wedding", target: cost(S).total, guests: S.guests, dest: S.type === "dest", initial: S.have, monthly: S.mon });
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-goal]") || !window.frameElement) return;
  track("calc_goal_click");
  window.frameElement.dispatchEvent(new window.parent.CustomEvent("calc-goal", { detail: goalData() }));
});

const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };
function whenText(need) {
  const left = need - S.have;
  if (left <= 0) return "כבר יש לכם את הסכום.";
  const m = Math.ceil(left / S.mon), y = Math.floor(m / 12), r = m % 12;
  const t = [y ? (y === 1 ? "שנה" : y + " שנים") : "", r ? (r === 1 ? "חודש" : r + " חודשים") : ""].filter(Boolean).join(" ו-");
  return "בחיסכון של <b class=\"hl-y\">" + money(S.mon) + "</b> בחודש, בלי ריבית, תגיעו לסכום אחרי <b class=\"hl-m\">" + t + "</b>.";
}
function pressed(id, key) { document.querySelectorAll("#" + id + " button").forEach((b) => b.setAttribute("aria-pressed", String(String(b.dataset.v) === String(S[key])))); }
function render() {
  const dest = S.type === "dest";
  fill($("g-r"), S.guests); fill($("have-r"), S.have); fill($("mon-r"), S.mon);
  $("g-v").textContent = S.guests.toLocaleString("en-US"); $("have-v").textContent = money(S.have); $("mon-v").textContent = money(S.mon);
  ["type", "region", "level", "season", "day"].forEach((k) => pressed(k, k));
  const own = hasOwn(S), est = portionPrice(Object.assign({}, S, { price: 0 }));
  ["region", "season", "day"].forEach((id) => document.querySelectorAll("#" + id + " button").forEach((b) => { b.disabled = dest || own; }));
  $("pr-l").textContent = dest ? "מחיר לאורח" : "מחיר מנה באולם";
  $("pr-in").placeholder = String(est); $("pr-u").textContent = dest ? "₪ לאורח" : "₪ למנה";
  $("pr-h").innerHTML = own
    ? "משתמשים במחיר שהזנתם. הוא כבר כולל אזור, עונה ויום, ולכן הם לא משפיעים. יש כמה הצעות? <a href=\"#compare\">להשוואה ביניהן</a>"
    : "יש הצעת מחיר מהאולם? הזינו אותה. ריק? משתמשים בהערכה שלנו, " + money(est) + (dest ? " לאורח" : " למנה") + ", לפי הבחירות.";
  const c = cost(S), total = c.total;
  $("o-total").textContent = money(total);
  if (window.frameElement) window.frameElement.dataset.total = money(total);
  $("o-venue").textContent = money(c.venue); $("o-prod").textContent = money(c.prod); $("o-per").textContent = money(c.per);
  $("o-venue-sub").textContent = S.guests.toLocaleString("en-US") + (dest ? " אורחים × " : " מנות × ") + money(c.port) + (own ? ", המחיר שלכם" : "");
  $("b-v").style.width = c.venue / total * 100 + "%"; $("b-p").style.width = c.prod / total * 100 + "%"; $("b-r").style.width = c.per / total * 100 + "%";
  $("o-pp").textContent = money(c.perPortion);
  $("o-pp-sub").textContent = "כך כל מנה צריכה להביא בממוצע כדי שהמתנות יכסו הכול. בפועל מתנות של חברים הן 300 עד 600 ₪ לאדם.";
  const sv = saving(S);
  $("o-save").textContent = dest || own ? "—" : money(sv);
  $("o-save-sub").textContent = own ? "המחיר שהזנתם כבר קובע את התאריך. נקו אותו כדי להשוות תאריכים." : dest ? "בחתונת יעד המחיר לאורח קבוע." : sv > 0 ? "אותה חתונה בחורף, בימים ראשון עד רביעי." : "כבר בתאריך הזול ביותר.";
  $("o-when").innerHTML = whenText(total);
  const left = total - S.have, months = left <= 0 ? 0 : Math.ceil(left / S.mon), now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + months, now.getDate());
  const done = left <= 0, today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  $("o-days").textContent = Math.max(1, Math.round((end - today) / 864e5)).toLocaleString("en-US");
  $("o-box").classList.toggle("done", done);
  $("o-date").textContent = done ? "יש לכם את כל הסכום" : end.toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  const C = 2 * Math.PI * 84, haveShare = Math.min(1, S.have / total), yearShare = Math.min(1 - haveShare, S.mon * 12 / total);
  const arc = (id, from, share) => { const e = $(id); e.setAttribute("stroke-dasharray", share * C + " " + C); e.setAttribute("stroke-dashoffset", String(-from * C)); e.style.opacity = share > 0 ? 1 : 0; };
  arc("arc-i", 0, haveShare); arc("arc-d", haveShare, yearShare);
  $("pct").textContent = Math.round(haveShare * 100) + "%";
  $("lg-i").textContent = money(Math.min(S.have, total)); $("lg-d").textContent = money(Math.round(yearShare * total));
  $("lg-r").textContent = money(Math.max(0, Math.round((1 - haveShare - yearShare) * total)));
  $("cp-g").textContent = S.guests.toLocaleString("en-US");
  renderOffers();
}

/* comparing offers from halls, for the number of portions chosen above */
let offerUsed = false;
function renderOffers() {
  const rows = [0, 1, 2].map((i) => {
    const price = Number($("of-p" + i).value), min = Number($("of-m" + i).value), vat = $("of-v" + i).checked;
    return { i, price, ok: price > 0, total: price > 0 ? offerTotal(price, min, S.guests, vat) : 0 };
  });
  const filled = rows.filter((r) => r.ok), best = filled.length > 1 ? Math.min(...filled.map((r) => r.total)) : -1;
  rows.forEach((r) => {
    $("of-t" + r.i).textContent = r.ok ? money(r.total) : "—";
    $("of-b" + r.i).textContent = r.ok && r.total === best ? "הזולה ביותר" : "";
    document.querySelector('.offer[data-i="' + r.i + '"]').classList.toggle("best", r.ok && r.total === best);
  });
}
$("offers").addEventListener("input", () => { if (!offerUsed) { offerUsed = true; track("offers_use"); } renderOffers(); });
if (S.price > 0) $("pr-in").value = String(S.price);
render();

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));
