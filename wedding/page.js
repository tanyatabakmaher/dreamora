/* The wedding page: what a wedding costs by portions, type, region, season and weekday, and when saving reaches it. */
import { money } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { cost, saving, TYPE, offerTotal, portionPrice, hasOwn } from "./model.js";
import { saveHandoff } from "../app/src/lib/calcHandoff.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "wedding" }, params)); };

const S = { type: "hall", region: "c", season: "p", day: "thu", level: 1, guests: 250, price: 0, have: 0, mon: 5000 };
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
  $("o-total").textContent = money(total); $("st-total").textContent = money(total);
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
render();

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => {
  track("signup_click", { place: a.dataset.signup });
  /* only someone who used the calculator: the app then opens it with these numbers */
  if (didStart) saveHandoff("wedding", { type: S.type, region: S.region, season: S.season, day: S.day, level: S.level, guests: S.guests, price: S.price, have: S.have, mon: S.mon });
}));
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));
let calcSeen = false, saveSeen = false, topSeen = true, endSeen = false;
function paintSticky() { $("sticky").classList.toggle("on", calcSeen && !saveSeen && !topSeen && !endSeen); }
if ("IntersectionObserver" in window) {
  new IntersectionObserver((es) => { calcSeen = es[0].isIntersecting; paintSticky(); }, { rootMargin: "0px 0px -30% 0px" }).observe($("calc-card"));
  new IntersectionObserver((es) => { saveSeen = es[0].isIntersecting; paintSticky(); }).observe($("save"));
  new IntersectionObserver((es) => { endSeen = es[0].isIntersecting; paintSticky(); }).observe(document.querySelector(".closing .btn"));
  new IntersectionObserver((es) => { topSeen = es[0].isIntersecting; paintSticky(); }).observe(document.querySelector(".intro .hero-cta"));
}
$("year").textContent = new Date().getFullYear();
mountCookieBar();
let viewSent = false;
const pageView = () => { if (!viewSent && window.gtag) { viewSent = true; track("page_view"); } };
pageView();
document.addEventListener("click", (e) => { if (e.target.closest(".cookie-yes")) pageView(); });
