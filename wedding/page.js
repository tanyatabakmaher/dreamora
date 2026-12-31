/* The wedding page: what a wedding costs by portions, type, region, season and weekday, and when saving reaches it. */
import { money } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { cost, saving, TYPE, offerTotal, portionPrice, hasOwn } from "./model.js";
import { saveHandoff } from "../app/src/lib/calcHandoff.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "wedding" }, params)); };

const S = { type: "hall", region: "c", season: "p", day: "thu", level: 1, guests: 250, price: 0, have: 0, mon: 5000 };
let didStart = false;
/* calPick: the price shown in the input was picked in the month calendar and follows the estimate */
let calPick = false, afterRender = () => {};
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const range = (id, key) => $(id).addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); });
let ownUsed = false;
$("pr-in").addEventListener("input", (e) => { calPick = false; S.price = Number(e.target.value) || 0; started(); if (hasOwn(S) && !ownUsed) { ownUsed = true; track("own_price"); } render(); });
range("g-r", "guests"); range("have-r", "have"); range("mon-r", "mon");
$("level").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  S.level = Number(b.dataset.v); started(); track("level_pick", { v: S.level }); render();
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
  pressed("level", "level");
  const own = hasOwn(S), est = portionPrice(Object.assign({}, S, { price: 0 }));
  $("pr-l").textContent = dest ? "מחיר לאורח" : "מחיר מנה " + { hall: "באולם", garden: "בגן אירועים", small: "בחתונה קטנה" }[S.type];
  $("pr-in").placeholder = String(est); $("pr-u").textContent = dest ? "₪ לאורח" : "₪ למנה";
  $("pr-h").innerHTML = own
    ? "משתמשים במחיר שהזנתם, ולכן החודש, היום והאזור לא משנים אותו. לחיצה בלוח תחזיר את ההערכה. יש כמה הצעות? <a href=\"#compare\">להשוואה ביניהן</a>"
    : "יש הצעת מחיר מהאולם? הזינו אותה. ריק? משתמשים בהערכה שלנו, " + money(est) + (dest ? " לאורח" : " למנה") + ", לפי הבחירות.";
  if (calPick) {
    $("pr-in").value = String(est);
    $("pr-h").textContent = "המחיר נבחר בלוח החודשים, " + money(est) + " למנה. הוא מתעדכן לפי עונה, יום ואזור. יש הצעה מהאולם? הקלידו אותה במקומו.";
  }
  afterRender();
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
  saveHandoff("wedding", didStart ? { type: S.type, region: S.region, season: S.season, day: S.day, level: S.level, guests: S.guests, price: S.price, have: S.have, mon: S.mon } : {}); /* nothing picked yet: still open this calculator in the app, on its own defaults */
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

/* month calendar: price per portion by wedding type, month, day and region. A pick here fills the calculator. */
(function () {
  const root = $("mc-cal"); if (!root) return;
  const months = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
  const SEASONS = "wwmmppmmppww", names = { c: "מרכז", s: "שרון וירושלים", p: "צפון ודרום" };
  const M = { m: 4, day: "thu", region: "c", type: "hall" };
  const TYPES = { hall: "באולם סטנדרטי", garden: "בגן אירועים", small: "בחתונה קטנה" };
  const lead = $("mc-lead"), types = $("mc-types");
  const guests = () => (M.type === S.type ? S.guests : TYPE[M.type].guests);
  const at = (m, region) => Object.assign({}, S, { type: M.type, guests: guests(), price: 0, season: SEASONS[m], day: M.day, region });
  const nis = (n) => n.toLocaleString("en-US") + "\u00a0₪";
  function draw() {
    /* the calendar is the calculator's own control, so it always shows the state */
    const dest = S.type === "dest";
    if (!dest) M.type = S.type;
    $("mc-cal").hidden = dest; $("mc-dest").hidden = !dest; lead.hidden = dest;
    M.day = S.day; M.region = S.region;
    if (SEASONS[M.m] !== S.season) M.m = SEASONS.indexOf(S.season);
    root.querySelectorAll("[data-d]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.d === M.day)));
    root.querySelectorAll(".mc-m").forEach((b) => {
      const m = Number(b.dataset.m);
      b.setAttribute("aria-pressed", String(m === M.m));
      b.querySelector("b").textContent = nis(portionPrice(at(m, M.region)));
    });
    types.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === S.type)));
    const low = portionPrice(Object.assign(at(0, "p"), { day: "thu" })), high = portionPrice(Object.assign(at(4, "c"), { day: "thu" }));
    lead.innerHTML = "מחיר מנה " + TYPES[M.type] + " לכל חודש בשנה. ההערכה ביום חמישי: מ-<b class=\"lo\">" + nis(low) + "</b> (צפון ודרום, בחורף) עד <b class=\"hi\">" + nis(high) + "</b> (מרכז, בשיא)." + (M.type === "small" ? " המחיר לחתונה קטנה הוא הנחה שלנו, לא טווח שפורסם." : "") + " בוחרים יום וחודש, ורואים את מחירי שלושת האזורים.";
    const top = portionPrice(at(M.m, "c"));
    root.querySelectorAll(".mc-r").forEach((b) => {
      const p = portionPrice(at(M.m, b.dataset.r));
      b.setAttribute("aria-pressed", String(b.dataset.r === M.region));
      b.querySelector("u").style.width = (p / top) * 100 + "%";
      b.querySelector("b").textContent = nis(p);
    });
    $("mc-h").textContent = "חתונה ב" + months[M.m] + ": איפה מתחתנים?";
  }
  function apply() {
    calPick = true;
    Object.assign(S, { guests: guests(), type: M.type, price: 0, season: SEASONS[M.m], day: M.day, region: M.region });
    $("pr-in").value = "";
    started(); render();
  }
  types.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const type = b.dataset.t; track("type_pick", { v: type });
    if (type !== "dest") { M.type = type; apply(); return; }
    calPick = false; Object.assign(S, { type, guests: TYPE[type].guests, price: 0 }); $("pr-in").value = ""; started(); render();
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.m !== undefined) { M.m = Number(b.dataset.m); track("month_pick", { v: M.m + 1 }); }
    else if (b.dataset.d) M.day = b.dataset.d;
    else M.region = b.dataset.r;
    /* apply() renders, and render syncs from S, so S must hold the new pick first */
    apply();
  });
  afterRender = draw;
  draw();
})();
