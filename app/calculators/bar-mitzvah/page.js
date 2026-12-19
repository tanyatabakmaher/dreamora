/* The app's copy of the bar and bat mitzvah calculator: what the celebration costs by type, guests, level and extras, and the monthly saving until it. */
import { money } from "../shared/lib/format.js";
import { restoreMitzvah } from "../shared/lib/restore.js";
import { takeHandoff } from "../../src/lib/calcHandoff.js";
import { cost, preset, monthly, addonsFor, addonState, unitPrice, usesRegion, hasOwn, ADDONS, MIX, TYPE, KID, STAY, tripPrice , isDefault } from "./model.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "bar_mitzvah" }, params)); };
const num = (v) => v.toLocaleString("en-US");

/* the extras keep their own levels: choosing the food never changes them */
const basket = (v) => Object.fromEntries(ADDONS.map((a) => [a.id, v === "mix" ? MIX[a.id] ?? 1 : Number(v)]));
const DEFAULTS = Object.assign(preset("bar", "hall"), { on: {}, lv: basket("mix"), basket: "mix", days: { greece: 5, europe: 7, usa: 12 }, own: 15000, age: 10, years: 3, have: 0 });
/* someone who came from the public bar and bat mitzvah page: their numbers, once */
let carried = null;
try { carried = takeHandoff("mitzvah"); } catch (e) {}
const S = carried ? Object.assign(restoreMitzvah(carried, DEFAULTS), { years: DEFAULTS.years }) : DEFAULTS;
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };

["kid", "type", "level", "region", "trip"].forEach((key) => $(key).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  if (key === "type") { openOnly(b.closest(".ta")); if (S.type === b.dataset.v) return; }
  S[key] = key === "level" ? Number(b.dataset.v) : b.dataset.v;
  if (key === "type") { S.adults = TYPE[S.type].adults; S.kids = TYPE[S.type].kids; S.price = 0; S.on = {}; $("pr-in").value = ""; }
  if (key === "kid") S.on = {};
  started(); track(key + "_pick", { v: S[key] }); render();
}));
$("days-r").addEventListener("input", (e) => { S.days[S.trip] = Number(e.target.value); started(); render(); });
$("own-r").addEventListener("input", (e) => { S.own = Number(e.target.value); started(); render(); });
["age", "adults", "kids", "have"].forEach((key) => $(key + "-r").addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); }));
$("pr-in").addEventListener("input", (e) => { S.price = Math.max(0, Number(e.target.value) || 0); started(); render(); });
/* the table of extras: tick what is included, press a price to pick its level */
const rows = [...document.querySelectorAll(".needs tr[data-row]")];
$("basket").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  S.basket = b.dataset.v; S.lv = basket(S.basket); started(); track("basket_pick", { v: S.basket }); render();
});
rows.forEach((r) => {
  const id = r.dataset.row;
  r.querySelector(".ck-in").addEventListener("change", (e) => { S.on[id] = e.target.checked; started(); track("extra_pick", { item: id, on: S.on[id] }); render(); });
  r.querySelectorAll(".pc").forEach((b) => b.addEventListener("click", () => { S.on[id] = true; S.lv[id] = Number(b.dataset.l); S.basket = ""; started(); track("extra_pick", { item: id, level: S.lv[id] }); render(); }));
});

/* the cards of the places: all closed at first, one open at a time */
function openOnly(item) {
  const open = !item.classList.contains("open");
  item.parentElement.querySelectorAll(".ta").forEach((x) => {
    const on = x === item && open;
    x.classList.toggle("open", on);
    x.querySelector(".ta-hd").setAttribute("aria-expanded", String(on));
  });
}
/* what the estimate counts for a kind of event */
const included = (type, kid) => "אוכל ומקום" + (type === "syn" ? " ותרומה לבית הכנסת" : "") + ". תוספות: " +
  addonsFor(kid).filter((a) => isDefault(a.id, type, kid)).map((a) => a.n).join(", ") + ".";
/* the table by kind of event is one card per row on a phone, with the same explanation as above */
const ORDER = ["syn", "home", "club", "rest", "hall"];
["bar", "bat"].forEach((kid) => {
  const box = document.querySelector(".ev.ev-" + kid);
  const list = document.createElement("div");
  list.className = "bz-acc ev-acc";
  [...box.querySelector("tbody").rows].forEach((row, n) => {
    const type = ORDER[n], from = $("type").querySelector(`.ta[data-t="${type}"]`);
    const item = from.cloneNode(true), id = `ev-${kid}-${type}`;
    item.classList.remove("open");
    const hd = item.querySelector(".ta-hd");
    hd.removeAttribute("data-v"); hd.removeAttribute("aria-pressed");
    hd.setAttribute("aria-expanded", "false"); hd.setAttribute("aria-controls", id);
    item.querySelector(".ta-tx b").textContent = row.cells[0].textContent;
    item.querySelector(".ta-tx small").textContent = row.cells[1].textContent + " אורחים";
    const pill = item.querySelector(".ta-pill"); pill.removeAttribute("id"); pill.textContent = row.cells[3].textContent + " ₪";
    const body = item.querySelector(".ta-bd"); body.id = id;
    item.querySelector(".ta-in").textContent = included(type, kid);
    body.insertAdjacentHTML("afterbegin", `<div class="ta-three">${[2, 3, 4].map((i, l) => `<span class="l${l}"><small>${row.cells[i].dataset.l}</small><strong>${row.cells[i].textContent}</strong></span>`).join("")}</div>`);
    hd.addEventListener("click", () => openOnly(item));
    list.append(item);
  });
  const wrap = box.querySelector(".table-wrap");
  wrap.classList.add("has-acc");
  wrap.after(list);
});

function renderExtras() {
  const fit = addonsFor(S.kid);
  rows.forEach((r) => {
    const a = fit.find((x) => x.id === r.dataset.row && (!r.dataset.kid || x.g === r.dataset.kid));
    r.hidden = !a;
    if (!a) return;
    const s = addonState(S, a);
    r.classList.toggle("off", !s.on);
    r.querySelector(".ck-in").checked = s.on;
    r.querySelectorAll(".pc").forEach((b) => b.setAttribute("aria-pressed", String(s.on && Number(b.dataset.l) === s.lv)));
  });
  document.querySelectorAll("#basket button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === S.basket)));
}
/* the price written on each choice card, with everything else as it is now */
function renderCards() {
  $("type").querySelectorAll(".ta").forEach((x) => { x.querySelector(".ta-in").textContent = included(x.dataset.t, S.kid); });
  Object.keys(TYPE).forEach((type) => {
    const t = type === S.type ? S : Object.assign({}, S, { type, adults: TYPE[type].adults, kids: TYPE[type].kids, price: 0, on: {}, trip: "none" });
    $("tg-" + type).textContent = num(t.adults + t.kids);
    $("tc-" + type).textContent = money(cost(t).total - (type === S.type ? cost(S).trip : 0));
  });
  const u = S.type === "club" ? "לחבילה" : S.type === "syn" || S.type === "home" ? "לאורח" : "למנה";
  [0, 1, 2].forEach((level) => { $("lc-" + level).textContent = money(unitPrice(Object.assign({}, S, { level, price: 0 }))); });
  document.querySelectorAll(".lc-u").forEach((e) => { e.textContent = u; });
}

const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };
/* the child's age decides how long there is: a bar mitzvah at 13, a bat mitzvah at 12 */
function renderAge() {
  const boy = S.kid === "bar", at = boy ? 13 : 12, r = $("age-r");
  r.max = at - 1;
  S.age = Math.min(S.age, at - 1);
  S.years = at - S.age;
  fill(r, S.age);
  $("age-l").textContent = boy ? "בן כמה הילד?" : "בת כמה הילדה?";
  $("age-v").textContent = String(S.age);
  $("age-h").textContent = (boy ? "בר" : "בת") + " המצווה בעוד " + (S.years === 1 ? "שנה" : S.years === 2 ? "שנתיים" : S.years + " שנים") + ".";
}
const TRIPN = { none: "בלי טיול", greece: "יוון או קפריסין", europe: "לונדון, פריז או רומא", usa: "ארה\"ב עם פארקים", other: "יעד אחר" };
function renderTrip() {
  const st = STAY[S.trip], d = st && S.days[S.trip];
  $("tc").className = "bz-tc t-" + S.trip;
  $("tc-n").textContent = TRIPN[S.trip];
  $("tc-s").textContent = st ? d + " ימים" : S.trip === "other" ? "אתם קובעים את הסכום" : "נשארים בבית";
  $("tc-p").textContent = money(tripPrice(S));
  $("tc-dw").hidden = !st; $("tc-ow").hidden = S.trip !== "other";
  if (st) { const r = $("days-r"); r.min = st.min; r.max = st.max; fill(r, d); $("days-v").textContent = String(d); }
  fill($("own-r"), S.own);
}
function render() {
  renderTrip();
  renderAge();
  ["kid", "type", "level", "region", "trip"].map($).forEach((g) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(String(S[g.id]) === b.dataset.v))));
  fill($("adults-r"), S.adults); fill($("kids-r"), S.kids); fill($("have-r"), S.have);
  $("adults-v").textContent = num(S.adults); $("kids-v").textContent = num(S.kids); $("have-v").textContent = money(S.have);
  const own = hasOwn(S), unit = unitPrice(S), est = unitPrice(Object.assign({}, S, { price: 0 }));
  document.querySelectorAll("#region button").forEach((b) => { b.disabled = own || !usesRegion(S.type); });
  const what = S.type === "club" ? ["מחיר חבילה שקיבלתם", "₪ לחבילה"] : S.type === "syn" ? ["מחיר קידוש לאורח", "₪ לאורח"] : S.type === "home" ? ["מחיר לאורח שקיבלתם", "₪ לאורח"] : ["מחיר מנה שקיבלתם", "₪ למנה"];
  $("pr-l").textContent = what[0]; $("pr-u").textContent = what[1]; $("pr-in").placeholder = String(est);
  $("pr-h").textContent = own ? "משתמשים במחיר שהזנתם." : "ריק? משתמשים בהערכה שלנו, " + money(est) + ".";
  const c = cost(S);
  $("o-total").textContent = money(c.total);
  if (window.frameElement) window.frameElement.dataset.total = money(c.total);
  $("o-food").textContent = money(c.food); $("o-extra").textContent = money(c.extras); $("o-trip").textContent = money(c.trip);
  $("o-food-sub").textContent = S.type === "club" ? "חבילה לאירוע"
    : S.type === "syn" ? num(c.guests) + " אורחים × " + money(unit) + ", ותרומה"
    : S.type === "home" ? num(c.guests) + " אורחים × " + money(unit)
    : num(S.adults) + " מבוגרים × " + money(unit) + ", " + num(S.kids) + " ילדים × " + money(Math.round(unit * KID / 5) * 5);
  /* the ring: one arc for each part of the total */
  const round = 2 * Math.PI * 84;
  let off = 0;
  [["r-food", c.food], ["r-extra", c.extras], ["r-trip", c.trip]].forEach(([id, v]) => {
    const len = c.total ? v / c.total * round : 0;
    $(id).setAttribute("stroke-dasharray", Math.max(0, len - 3) + " " + round);
    $(id).setAttribute("stroke-dashoffset", String(-off));
    off += len;
  });
  $("o-pp").textContent = c.guests ? money(Math.round(c.total / c.guests)) : "—";
  const month = monthly(c.total, S.have, S.years);
  $("o-month").textContent = money(month);
  renderExtras(); renderCards();
  $("o-months").textContent = num(S.years * 12);
  const now = new Date();
  $("o-date").textContent = new Date(now.getFullYear() + S.years, now.getMonth(), 1).toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  $("o-when").textContent = c.total > 0 && S.have >= c.total ? "כבר יש לכם את הסכום." : "נשאר לאסוף " + money(Math.max(0, c.total - S.have)) + ".";
}
render();
/* amounts in the answers stand out, as in the other pages; the text itself stays the same as in the structured data */
document.querySelectorAll(".faq details p").forEach((p) => { p.innerHTML = p.innerHTML.replace(/\d{1,3}(,\d{3})+( ₪)?|\d+ ₪/g, "<b class=\"amt\">$&</b>"); });

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));

/* "create a goal from this calculation": the app (the page around this frame) gets the numbers and opens its goal form with them. The monthly amount is the one written on the page. */
const goalData = () => { const total = cost(S).total; return { calc: "mitzvah", kid: S.kid, target: total, initial: S.have, monthly: monthly(total, S.have, S.years), months: S.years * 12 }; };
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-goal]") || !window.frameElement) return;
  track("calc_goal_click");
  window.frameElement.dispatchEvent(new window.parent.CustomEvent("calc-goal", { detail: goalData() }));
});

/* a link to another calculator opens it in the app, not inside this frame */
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-app]");
  if (!a || !window.frameElement) return;
  e.preventDefault();
  window.parent.location.hash = "#/calculators/" + a.dataset.app;
});

/* the summary stays in view on a wide screen: the frame does not scroll, so it follows the app page's scroll */
if (window.frameElement) {
  const host = window.parent, frame = window.frameElement, card = document.querySelector(".bz-sum"), grid = $("calc-card");
  const follow = () => {
    if (!frame.isConnected) return;
    let y = 0;
    document.documentElement.classList.toggle("short", host.innerHeight < 780);
    if (matchMedia("(min-width: 1024px)").matches) {
      const bar = host.document.querySelector(".cx-bar"), gap = (bar ? bar.getBoundingClientRect().bottom : 140) + 12;
      const top = frame.getBoundingClientRect().top + grid.getBoundingClientRect().top;
      y = Math.max(0, Math.min(gap - top, grid.offsetHeight - card.offsetHeight));
    }
    card.style.top = y + "px";
  };
  host.addEventListener("scroll", follow, { passive: true });
  host.addEventListener("resize", follow);
  if (window.ResizeObserver) new ResizeObserver(follow).observe(grid);
  window.addEventListener("pagehide", () => { host.removeEventListener("scroll", follow); host.removeEventListener("resize", follow); });
  follow();
}

$("p-guests") && document.querySelectorAll(".bz-fold").forEach((d) => d.addEventListener("toggle", () => { if (d.open) track("table_open", { v: d.id }); }));

/* one table for guests and region: the tabs swap the region, a row shows its monthly saving */
{
  const table = $("g-tbl"), reg = $("g-reg");
  let region = "c", row = 2;
  const show = () => {
    table.querySelectorAll("tbody").forEach((t) => {
      t.hidden = t.dataset.r !== region;
      [...t.rows].forEach((r, i) => r.classList.toggle("on", i === row));
    });
    reg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.r === region)));
    const cells = table.querySelector(`tbody[data-r="${region}"]`).rows[row].cells;
    const value = (i) => Number(cells[i].textContent.replace(/,/g, ""));
    $("g-sel").textContent = `${parseInt(cells[0].textContent, 10)} אורחים, ${reg.querySelector(`[data-r="${region}"]`).firstChild.textContent}. לחסוך בחודש במשך 3 שנים:`;
    $("g-mbar").textContent = money(monthly(value(2), 0, 3));
    $("g-mbat").textContent = money(monthly(value(3), 0, 3));
  };
  reg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { region = b.dataset.r; show(); } });
  table.addEventListener("click", (e) => { const r = e.target.closest("tbody tr"); if (r) { row = r.sectionRowIndex; show(); } });
}
