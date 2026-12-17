/* The bar and bat mitzvah page: what the celebration costs by type, guests, level and extras, and the monthly saving until it. */
import { money } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { cost, preset, monthly, addonsFor, addonState, unitPrice, usesRegion, hasOwn, TYPE, KID } from "./model.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "bar_mitzvah" }, params)); };
const num = (v) => v.toLocaleString("en-US");

const S = Object.assign(preset("bar", "hall"), { on: {}, val: {}, years: 3, have: 0 });
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };

["kid", "type", "level", "region", "trip", "years"].forEach((key) => $(key).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  S[key] = key === "level" || key === "years" ? Number(b.dataset.v) : b.dataset.v;
  if (key === "type") { S.adults = TYPE[S.type].adults; S.kids = TYPE[S.type].kids; S.price = 0; S.on = {}; $("pr-in").value = ""; }
  if (key === "kid") S.on = {};
  if (key === "level") S.val = {};
  started(); track(key + "_pick", { v: S[key] }); render();
}));
["adults", "kids", "have"].forEach((key) => $(key + "-r").addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); }));
$("pr-in").addEventListener("input", (e) => { S.price = Math.max(0, Number(e.target.value) || 0); started(); render(); });
$("addons").addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.on) S.on[t.dataset.on] = t.checked;
  if (t.dataset.val) { S.val[t.dataset.val] = Math.max(0, Number(t.value) || 0); if (S.val[t.dataset.val] > 0) S.on[t.dataset.val] = true; }
  started(); render();
});

/* one row per extra that fits a boy or a girl; rebuilt only when that choice changes, so typing keeps its focus */
let listFor = "bar";
function renderAddons() {
  const list = $("addons");
  if (listFor !== S.kid) {
    listFor = S.kid;
    list.innerHTML = addonsFor(S.kid).map((a) => `<li><label><input type="checkbox" data-on="${a.id}"><span>${a.n}</span></label><input type="number" inputmode="numeric" min="0" max="100000" step="100" data-val="${a.id}" aria-label="מחיר: ${a.n}"></li>`).join("");
  }
  for (const a of addonsFor(S.kid)) {
    const s = addonState(S, a), box = list.querySelector(`[data-on="${a.id}"]`), input = list.querySelector(`[data-val="${a.id}"]`);
    box.checked = s.on;
    if (document.activeElement !== input) input.value = s.v;
  }
}

const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };
function render() {
  document.querySelectorAll("#calc-form .tp-seg").forEach((g) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(String(S[g.id]) === b.dataset.v))));
  fill($("adults-r"), S.adults); fill($("kids-r"), S.kids); fill($("have-r"), S.have);
  $("adults-v").textContent = num(S.adults); $("kids-v").textContent = num(S.kids); $("have-v").textContent = money(S.have);
  renderAddons();
  const own = hasOwn(S), unit = unitPrice(S), est = unitPrice(Object.assign({}, S, { price: 0 }));
  document.querySelectorAll("#region button").forEach((b) => { b.disabled = own || !usesRegion(S.type); });
  const what = S.type === "club" ? ["מחיר חבילה שקיבלתם", "₪ לחבילה"] : S.type === "syn" ? ["מחיר קידוש לאורח", "₪ לאורח"] : S.type === "home" ? ["מחיר לאורח שקיבלתם", "₪ לאורח"] : ["מחיר מנה שקיבלתם", "₪ למנה"];
  $("pr-l").textContent = what[0]; $("pr-u").textContent = what[1]; $("pr-in").placeholder = String(est);
  $("pr-h").textContent = own ? "משתמשים במחיר שהזנתם." : "ריק? משתמשים בהערכה שלנו, " + money(est) + ".";
  const c = cost(S);
  $("o-total").textContent = money(c.total); $("st-total").textContent = money(c.total);
  $("o-food").textContent = money(c.food); $("o-extra").textContent = money(c.extras); $("o-trip").textContent = money(c.trip);
  $("o-food-sub").textContent = S.type === "club" ? "חבילה לאירוע"
    : S.type === "syn" ? num(c.guests) + " אורחים × " + money(unit) + ", ותרומה"
    : S.type === "home" ? num(c.guests) + " אורחים × " + money(unit)
    : num(S.adults) + " מבוגרים × " + money(unit) + ", " + num(S.kids) + " ילדים × " + money(Math.round(unit * KID / 5) * 5);
  const share = (v) => (c.total ? v / c.total * 100 : 0) + "%";
  $("b-v").style.width = share(c.food); $("b-p").style.width = share(c.extras); $("b-r").style.width = share(c.trip);
  $("o-pp").textContent = c.guests ? money(Math.round(c.total / c.guests)) : "—";
  const month = monthly(c.total, S.have, S.years), haveShare = c.total ? Math.min(1, S.have / c.total) : 0;
  $("o-month").textContent = money(month);
  $("o-months").textContent = num(S.years * 12);
  const now = new Date();
  $("o-date").textContent = new Date(now.getFullYear() + S.years, now.getMonth(), 1).toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  const C = 2 * Math.PI * 84;
  $("arc-i").setAttribute("stroke-dasharray", haveShare * C + " " + C); $("arc-i").style.opacity = haveShare > 0 ? 1 : 0;
  $("pct").textContent = Math.round(haveShare * 100) + "%";
  $("o-when").textContent = c.total > 0 && S.have >= c.total ? "כבר יש לכם את הסכום." : "נשאר לאסוף " + money(Math.max(0, c.total - S.have)) + ".";
}
render();

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => track("signup_click", { place: a.dataset.signup })));
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));
let calcSeen = false, saveSeen = false, topSeen = true, endSeen = false;
const paintSticky = () => $("sticky").classList.toggle("on", calcSeen && !saveSeen && !topSeen && !endSeen);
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
