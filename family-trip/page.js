/* The family trip page: what a trip abroad costs by region and city, month, family, lodging, food, car and extras, and the monthly saving until it. */
import { money } from "../app/src/lib/format.js";
import { saveHandoff } from "../app/src/lib/calcHandoff.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { cost, preset, monthly, CATS, citiesOf, cityOf, LODGE, FOOD, PACE, CAR, SEASON_NAMES, MONTH_NAMES, NIGHTS, DEFAULT_MONTH, defaultBags, flightAdult, nightly, FARE, customDefaults, flagOfCity, flagsOfCat, level, fit, lodgeOk, foodOk, rooms } from "./model.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "family_trip" }, params)); };
const num = (v) => v.toLocaleString("en-US");
const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };

const S = Object.assign(preset("athens", 1), { lv: 1, bagsAuto: true });
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const SC = ["s0", "s1", "s2", "s3"];

function pickCity(id) {
  if (id === "custom") {
    /* their own destination: the region stays, the three prices are theirs */
    S.city = "custom"; S.custom = S.custom || customDefaults(S.cat);
    S.car = false; return;
  }
  const c = cityOf(id);
  S.cat = c.cat; S.city = id; S.nights = NIGHTS[c.cat]; S.month = DEFAULT_MONTH[c.cat];
  if (!c.car && S.car) S.car = false;
}
["adults", "kids", "infants", "nights", "bags", "park", "have"].forEach((k) => $(k + "-r").addEventListener("input", (e) => {
  S[k] = Number(e.target.value);
  if (k === "bags") S.bagsAuto = false;
  started(); render();
}));
$("trolley").addEventListener("change", (e) => { S.trolley = e.target.checked; started(); track("trolley_pick", { on: S.trolley }); render(); });

$("cat").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || S.cat === b.dataset.v) return;
  const keep = S.city === "custom"; S.cat = b.dataset.v; if (keep) { S.custom = customDefaults(S.cat); S.nights = NIGHTS[S.cat]; S.month = DEFAULT_MONTH[S.cat]; fillCustom(); } else pickCity(citiesOf(b.dataset.v)[0].id); started(); track("cat_pick", { v: S.cat }); render();
});
$("city").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  pickCity(b.dataset.v); started(); track("city_pick", { v: S.city }); render();
});
$("months").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  S.month = Number(b.dataset.v); started(); track("month_pick", { v: S.month }); render();
});
$("level").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  S.lv = Number(b.dataset.v); Object.assign(S, level(S.lv, { city: S.city }));
  started(); track("level_pick", { v: S.lv }); render();
});
[["lodge", "lodge"], ["food", "food"], ["car", "car"], ["pace", "pace"]].forEach(([id, key]) => $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  S[key] = key === "car" ? b.dataset.v === "1" : key === "pace" ? Number(b.dataset.v) : b.dataset.v;
  S.lv = -1; started(); track(key + "_pick", { v: S[key] }); render();
}));

function fillCustom() { $("cu-n").value = S.custom.n; $("cu-fu").value = S.custom.fu; $("cu-lodge").value = S.custom.lodge; $("cu-food").value = S.custom.food; }
[["cu-n", "n"], ["cu-fu", "fu"], ["cu-lodge", "lodge"], ["cu-food", "food"]].forEach(([id, k]) => $(id).addEventListener("input", (e) => {
  S.custom[k] = k === "n" ? e.target.value : Math.max(0, Number(e.target.value) || 0);
  started(); render();
}));
const payers = () => S.adults + S.kids;
function monthsTo() {
  const now = new Date();
  const y = S.month <= now.getMonth() ? now.getFullYear() + 1 : now.getFullYear();
  return { n: Math.max(1, (y - now.getFullYear()) * 12 + S.month - now.getMonth()), y };
}
const whoText = () => {
  const t = S.adults + S.kids + S.infants, r = rooms(S);
  return num(t) + " " + (t === 1 ? "נוסע" : "נוסעים") + (S.infants ? ", מהם " + (S.infants === 1 ? "תינוק אחד" : S.infants + " תינוקות") : "") + ". " + (r === 1 ? "חדר אחד." : r + " חדרים.");
};

function renderCats() {
  const cat = CATS[S.cat], city = cityOf(S.city, S), own = S.city === "custom";
  $("cat").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === S.cat)));
  const box = $("city-box"); box.style.setProperty("--c", cat.c);
  $("cat-tip").textContent = cat.tip;
  const list = $("city");
  if (list.dataset.cat !== S.cat) {
    list.dataset.cat = S.cat;
    list.innerHTML = citiesOf(S.cat).map((c) => `<button type="button" data-v="${c.id}" aria-pressed="false" style="--c:${cat.c}"><span class="fl" aria-hidden="true">${flagOfCity(c.id)}</span>${c.n}</button>`).join("") + `<button type="button" data-v="custom" class="own" aria-pressed="false" style="--c:${cat.c}"><span class="fl" aria-hidden="true">🌍</span>יעד משלי</button>`;
  }
  list.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === S.city)));
  $("custom-box").hidden = !own;
  if (own && $("cu-fu").value === "") fillCustom();
  if (own) $("cu-h").textContent = "בלי מחיר? אפשר להשאיר את הערך שהוצע, והוא ממוצע האזור.";
  $("city-h").textContent = own ? "" : "טיסה של " + cat.hrs.replace("כ", "כ").toLowerCase() + ". " + (city.car ? "נהוג לשכור רכב." : "אפשר בלי רכב.") + (city.ai ? " יש מלונות הכל כלול." : "");
}
function renderMonths() {
  const cat = CATS[S.cat];
  $("months").innerHTML = MONTH_NAMES.map((name, i) => `<button type="button" class="mc-m ${SC[cat.idx[i]]}" data-v="${i}" aria-pressed="${i === S.month}"><span>${name}</span><em class="mc-l"><i>טיסה</i><b class="num">${money(flightAdult(S, i))}</b></em><em class="mc-l"><i>לינה</i><b class="num">${money(nightly(S, S.lodge, i))}</b></em><small>${SEASON_NAMES[cat.idx[i]]}</small></button>`).join("");
  /* the panel of the chosen month: the flight by passenger and a night in every kind of lodging */
  const m = S.month, k = SC[cat.idx[m]];
  const all = MONTH_NAMES.map((_, i) => flightAdult(S, i));
  const lo = Math.min(...all), hi = Math.max(...all);
  const types = Object.keys(LODGE).filter((t) => lodgeOk(S, t));
  const mx = Math.max(...types.flatMap((t) => MONTH_NAMES.map((_, i) => nightly(S, t, i))));
  const adult = flightAdult(S, m);
  const rows = types.map((t) => `<div class="ft-bar${t === S.lodge ? " on" : ""}"><span>${LODGE[t].n}</span><i><u style="width:${Math.round(nightly(S, t, m) / mx * 100)}%"></u></i><b class="num">${money(nightly(S, t, m))}</b></div>`).join("");
  $("mc-d").className = "mc-d " + k;
  $("mc-d").innerHTML = `<h4>${MONTH_NAMES[m]}: ${SEASON_NAMES[cat.idx[m]]}</h4>
    <div class="ft-dg"><div><h5>טיסה, הלוך וחזור</h5><p><span>מבוגר</span><b class="num">${money(adult)}</b></p>${S.kids ? `<p><span>ילד 2 עד 11</span><b class="num">${money(adult * FARE.kid)}</b></p>` : ""}${S.infants ? `<p><span>תינוק</span><b class="num">${money(adult * FARE.infant)}</b></p>` : ""}<p class="tot"><span>לכולם</span><b class="num">${money(adult * (S.adults + S.kids * FARE.kid + S.infants * FARE.infant))}</b></p></div>
    <div><h5>לינה ללילה, ${rooms(S) === 1 ? "חדר אחד" : rooms(S) + " חדרים"}</h5>${rows}</div></div>
    <p class="ft-gap">הטיסה הזולה ביותר באזור: ${MONTH_NAMES[all.indexOf(lo)]}. היקרה ביותר: ${MONTH_NAMES[all.indexOf(hi)]}. הפער ${money(hi - lo)} לבוגר.</p>`;
}
function renderOptions() {
  const f = fit(S);
  S.lodge = f.lodge; S.food = f.food;
  const city = cityOf(S.city, S);
  const withLv = (o) => cost(Object.assign({}, S, o)).total;
  [0, 1, 2].forEach((l) => { $("lc-" + l).textContent = money(withLv(Object.assign({ lv: l }, level(l, { city: S.city })))); });
  $("level").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S.lv)));
  const mark = (id, current, extra) => $(id).querySelectorAll("button").forEach((b) => {
    const v = b.dataset.v; b.setAttribute("aria-pressed", String(String(current) === v || (id === "car" && ((v === "1") === S.car))));
    const o = extra(v);
    b.disabled = !o.ok;
    b.querySelector(".ft-pr").textContent = o.ok ? (o.diff === 0 ? "הבחירה הנוכחית" : (o.diff > 0 ? "מוסיף " : "חוסך ") + money(Math.abs(o.diff))) : o.why;
  });
  const base = cost(S).total;
  mark("lodge", S.lodge, (v) => ({ ok: lodgeOk(S, v), why: "אין בעיר הזו", diff: lodgeOk(S, v) ? withLv({ lodge: v }) - base : 0 }));
  mark("food", S.food, (v) => ({ ok: foodOk(S, v), why: "רק בדירה או באכסנייה", diff: foodOk(S, v) ? withLv({ food: v }) - base : 0 }));
  mark("car", S.car ? "1" : "0", (v) => ({ ok: true, diff: withLv({ car: v === "1" }) - base }));
  mark("pace", S.pace, (v) => ({ ok: true, diff: withLv({ pace: Number(v) }) - base }));
  $("lodge-h").textContent = S.lodge === "ai" ? "בהכל כלול האוכל כלול במלון. עדיין מחשבים כ-25% לקפה, גלידה ויציאות." : S.lodge === "hostel" ? "אכסנייה עם חדר משפחתי פרטי. אומדן שלנו, כי אין מחיר מקור." : "המחיר ללילה ללא ארוחות, לחדר משפחתי לארבעה.";
  $("car-h").textContent = S.car ? "300 ₪ ליום שכירות, 100 ₪ ליום דלק וחניה, ו-25 ₪ ליום לכיסא בטיחות לכל ילד." : city.car ? "ביעד הזה נהוג לשכור רכב. בלי רכב החישוב מניח תחבורה ציבורית ומוניות." : "בעיר אפשר להסתדר בלי רכב.";
}
function renderBags() {
  const long = CATS[S.cat].long;
  if (S.bagsAuto) S.bags = defaultBags(S);
  const r = $("bags-r"); r.max = Math.max(12, S.bags); fill(r, S.bags);
  $("bags-v").textContent = String(S.bags);
  $("bags-h").textContent = long ? "בטיסה ארוכה המזוודה הראשונה לכל נוסע בדרך כלל כלולה בכרטיס. משלמים רק על מה שמעבר." : "בטיסה קצרה כל מזוודה היא 60 דולר לכיוון בהזמנה מראש, בערך 380 ₪ הלוך וחזור.";
  $("trolley-h").textContent = long ? "בארצות הברית ובמזרח הרחוק בדרך כלל כלול (בתאילנד 80 דולר)." : "25 דולר לכיוון לכל נוסע בארקיע.";
}

function render() {
  fill($("adults-r"), S.adults); fill($("kids-r"), S.kids); fill($("infants-r"), S.infants); fill($("nights-r"), S.nights);
  fill($("park-r"), S.park); fill($("have-r"), S.have);
  $("adults-v").textContent = num(S.adults); $("kids-v").textContent = num(S.kids); $("infants-v").textContent = num(S.infants);
  $("nights-v").textContent = num(S.nights); $("park-v").textContent = num(S.park); $("have-v").textContent = money(S.have);
  $("who-h").textContent = whoText();
  $("nights-h").textContent = S.nights + " לילות, " + (S.nights + 1) + " ימים. " + (CATS[S.cat].long && S.nights < 9 ? "לטיסה ארוכה כדאי לפחות עשרה לילות." : "");
  renderBags(); renderCats();
  const c = cost(S);
  renderOptions(); renderMonths();
  const t = (id, v) => { $(id).textContent = money(v); };
  t("o-total", c.total); t("st-total", c.total);
  t("o-fly", c.fare + c.bags); t("o-stay", c.lodge); t("o-food", c.food); t("o-around", c.around); t("o-attr", c.attr);
  t("o-misc", c.ins + c.fees); t("o-buf", c.buffer);
  $("o-fly-sub").textContent = num(c.payers) + " כרטיסים" + (S.infants ? " ו-" + S.infants + " תינוק" + (S.infants > 1 ? "ות" : "") : "") + ", " + S.bags + " מזוודות";
  $("o-stay-sub").textContent = c.rooms + " " + (c.rooms === 1 ? "חדר" : "חדרים") + " × " + S.nights + " לילות, " + LODGE[S.lodge].n;
  const round = 2 * Math.PI * 84, parts = [["r-fly", c.fare + c.bags], ["r-stay", c.lodge], ["r-rest", c.total - c.fare - c.bags - c.lodge]];
  let off = 0;
  parts.forEach(([id, v]) => {
    const len = c.total ? v / c.total * round : 0;
    $(id).setAttribute("stroke-dasharray", Math.max(0, len - 3) + " " + round);
    $(id).setAttribute("stroke-dashoffset", String(-off));
    off += len;
  });
  const when = monthsTo();
  $("o-pp").textContent = money(Math.round(c.total / c.people));
  $("o-month").textContent = money(monthly(c.total, S.have, when.n));
  $("o-months").textContent = num(when.n);
  $("o-date").textContent = MONTH_NAMES[S.month] + " " + when.y;
  $("o-when").textContent = S.have >= c.total ? "כבר יש לכם את הסכום." : "נשאר לאסוף " + money(Math.max(0, c.total - S.have)) + ".";
}
render();
document.querySelectorAll(".faq details p").forEach((p) => { p.innerHTML = p.innerHTML.replace(/\d{1,3}(,\d{3})+( ₪)?|\d+ ₪/g, "<b class=\"amt\">$&</b>"); });

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => {
  track("signup_click", { place: a.dataset.signup });
  if (didStart) saveHandoff("trip", Object.assign({}, S, { total: cost(S).total, months: monthsTo().n }));
}));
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
document.querySelectorAll(".bz-fold").forEach((d) => d.addEventListener("toggle", () => { if (d.open) track("table_open", { v: d.id }); }));
