/* The app's copy of the family trip calculator: what a trip abroad costs by region and city, month, family, lodging, food, car and extras, and the monthly saving until it. */
import { money } from "../shared/lib/format.js";
import { restoreFamily } from "../shared/lib/restore.js";
import { takeHandoff } from "../../src/lib/calcHandoff.js";
import { cost, preset, monthly, CATS, citiesOf, cityOf, LODGE, MEAL, mealOk, mealRare, FOOD, PACE, CAR, MOVE, baggage, SEASON_NAMES, MONTH_NAMES, NIGHTS, DEFAULT_MONTH, defaultBags, flightAdult, nightly, FARE, customDefaults, flagOfCity, flagsOfCat, level, fit, lodgeOk, foodOk, rooms } from "./model.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "family_trip" }, params)); };
const num = (v) => v.toLocaleString("en-US");
const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };

const DEFAULTS = Object.assign(preset("athens", 1), { lv: 1, bagsAuto: true });
DEFAULTS.move = DEFAULTS.car ? "car" : "transit";
/* someone who came from the public family trip page: their numbers, once */
let carried = null;
try { carried = takeHandoff("family"); } catch (e) {}
const S = carried ? restoreFamily(carried, DEFAULTS) : DEFAULTS;
if (carried && Object.keys(carried).length) document.getElementById("dest").classList.remove("untouched");
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const SC = ["s0", "s1", "s2", "s3"];

function pickCity(id) {
  if (id === "custom") {
    /* their own destination: the region stays, the three prices are theirs */
    S.city = "custom"; S.custom = S.custom || customDefaults(S.cat);
    if (S.move === "car") S.move = "transit"; S.car = false; return;
  }
  const c = cityOf(id);
  S.cat = c.cat; S.city = id; S.nights = NIGHTS[c.cat]; S.month = DEFAULT_MONTH[c.cat];
  if (!c.car && S.move === "car") S.move = "transit";
  S.car = S.move === "car";
}
["adults", "kids", "infants", "nights"].forEach((k) => $(k + "-r").addEventListener("input", (e) => {
  S[k] = Number(e.target.value);
  started(); render();
}));
$("bagrows").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-k]"); if (!b) return;
  const d = Number(b.dataset.d), bg = baggage(S);
  if (b.dataset.k === "bags") { S.bags = Math.max(0, Math.min(12, S.bags + d)); S.bagsAuto = false; }
  else S.trolleys = Math.max(0, Math.min(bg.max, (S.trolleys || 0) + d));
  started(); track(b.dataset.k + "_pick", { v: b.dataset.k === "bags" ? S.bags : S.trolleys }); render();
});

$("cat").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  $("dest").classList.remove("untouched");
  if (S.cat === b.dataset.v) { $("dest").classList.toggle("shut"); render(); return; }
  $("dest").classList.remove("shut");
  const keep = S.city === "custom"; S.cat = b.dataset.v; if (keep) { S.custom = customDefaults(S.cat); S.nights = NIGHTS[S.cat]; S.month = DEFAULT_MONTH[S.cat]; fillCustom(); } else pickCity(citiesOf(b.dataset.v)[0].id); started(); track("cat_pick", { v: S.cat }); render();
});
$("city").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  pickCity(b.dataset.v); started(); track("city_pick", { v: S.city }); $("dest").classList.remove("untouched");
  if (S.city !== "custom" && matchMedia("(max-width: 599px)").matches) $("dest").classList.add("shut");
  render();
});
$("months").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  S.month = Number(b.dataset.v); started(); track("month_pick", { v: S.month }); render();
});
// on a phone the lodging cards are an accordion: the chosen one opens, tapping it again closes it
$("lodge").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  if (b.dataset.v === S.lodge) { $("lodge").classList.toggle("shut"); render(); } else $("lodge").classList.remove("shut");
}, true);
[["lodge", "lodge"], ["meal", "meal"], ["food", "food"], ["car", "move"], ["pace", "pace"]].forEach(([id, key]) => $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  S[key] = key === "pace" ? Number(b.dataset.v) : b.dataset.v;
  S.car = S.move === "car"; S.lv = -1; started(); track(key + "_pick", { v: S[key] }); render();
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
  const dest = $("dest"), cats = [...$("cat").querySelectorAll("button")], at = cats.findIndex((b) => b.dataset.v === S.cat);
  dest.style.setProperty("--at", String(at * 2 + 1));
  cats.forEach((b, i) => {
    const on = i === at, sel = b.querySelector(".ft-sel");
    b.setAttribute("aria-expanded", String(on && !dest.classList.contains("shut")));
    sel.textContent = "";
    if (!on) return;
    if (!own) { const f = document.createElement("span"); f.className = "fl"; f.textContent = flagOfCity(S.city); sel.append(f); }
    sel.append(own ? ((S.custom && S.custom.n) || "יעד משלכם") : city.n);
  });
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
  $("city-h").textContent = own ? "" : "טיסה של " + cat.hrs.replace("כ", "כ").toLowerCase() + ". " + (city.car ? "נהוג לשכור רכב." : "אפשר בלי רכב.") + "";
}
const SEAS_OF = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0];
const SEAS_ICON = ["M12 2v20M4.9 7l14.2 10M19.1 7 4.9 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5", "M12 21v-8M12 13c-4 0-6-3-6-6 4 0 6 2 6 6zM12 13c4 0 6-3 6-6-4 0-6 2-6 6z", "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19", "M5 19C5 10 10 5 20 4c0 10-5 15-14 15zM5 19l8-8"];
const SEAS_COL = ["#8fd0ff", "#c3e88d", "#f5c26b", "#ffb4a2"];
const LV_COL = ["#7be0c0", "#f5c26b", "#ff9a7a", "#ff6b7f"];
const dots = (lv) => `<span class="dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<u style="background:${i <= lv ? LV_COL[lv] : "rgba(255,255,255,.18)"}"></u>`).join("")}</span>`;
function renderMonths() {
  const cat = CATS[S.cat];
  $("months").innerHTML = MONTH_NAMES.map((name, i) => { const lv = cat.idx[i], se = SEAS_OF[i];
    return `<button type="button" class="ft-mc" data-v="${i}" aria-pressed="${i === S.month}" aria-label="${name}, חודש ${SEASON_NAMES[lv]}"><span class="mn"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${SEAS_COL[se]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SEAS_ICON[se]}"/></svg>${name}</span>${dots(lv)}</button>`; }).join("");
  const m = S.month, lv = cat.idx[m];
  const all = MONTH_NAMES.map((_, i) => flightAdult(S, i));
  const lo = Math.min(...all), hi = Math.max(...all);
  const adult = flightAdult(S, m);
  const fare = adult * (S.adults + S.kids * FARE.kid + S.infants * FARE.infant);
  $("mc-fl").style.setProperty("--k", LV_COL[lv]);
  $("mc-fl").innerHTML = `<span class="ft-fi" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5a2.1 2.1 0 0 0-3-3L13 8 4.8 6.2 3 8l6.5 3.5-3 3-3-.5L2 15.5l4 1.5 1.5 4 1.5-1.5-.5-3 3-3L15.5 22z"/></svg></span>
    <span class="ft-ft"><small>טיסה לבוגר, הלוך וחזור</small><b class="num">${money(adult)}</b><small>לכל הנוסעים <strong class="ft-hl">${money(fare)}</strong></small></span>
    <span class="ft-sb"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SEAS_ICON[SEAS_OF[m]]}"/></svg>חודש ${SEASON_NAMES[lv]}</span>
    <p class="ft-gap">הטיסה הזולה ביותר באזור: ${MONTH_NAMES[all.indexOf(lo)]}. היקרה ביותר: ${MONTH_NAMES[all.indexOf(hi)]}. הפער <strong class="ft-hl">${money(hi - lo)}</strong> לבוגר.</p>`;
}
function renderOptions() {
  const f = fit(S);
  S.lodge = f.lodge; S.meal = f.meal; S.food = f.food;
  const city = cityOf(S.city, S);
  const withLv = (o) => cost(Object.assign({}, S, o)).total;
  const mark = (id, current, extra) => $(id).querySelectorAll("button").forEach((b) => {
    const v = b.dataset.v; b.setAttribute("aria-pressed", String(String(current) === v || (id === "car" && ((v === "1") === S.car))));
    const o = extra(v);
    b.disabled = !o.ok;
    b.querySelector(".ft-pr").textContent = o.ok ? (o.diff === 0 ? "הבחירה הנוכחית" : (o.diff > 0 ? "מוסיף " : "חוסך ") + money(Math.abs(o.diff))) : o.why;
  });
  const base = cost(S).total;
  const rm = rooms(S), okTypes = Object.keys(LODGE).filter((t) => lodgeOk(S, t));
  const maxTot = Math.max(...okTypes.map((t) => nightly(S, t, S.month) * S.nights));
  $("lodge").querySelectorAll("button").forEach((b) => {
    const t = b.dataset.v, ok = lodgeOk(S, t), n1 = nightly(S, t, S.month);
    b.querySelector(".ft-tot").textContent = ok ? money(n1 * S.nights) : "—";
    b.querySelector(".ft-nc span").textContent = S.nights + " לילות";
    b.querySelector(".ft-nc").style.visibility = ok ? "visible" : "hidden";
    b.querySelector(".ft-lbar span").style.width = ok ? Math.round(n1 * S.nights / maxTot * 100) + "%" : "0%";
    b.querySelector(".ft-nt2").innerHTML = ok ? "<strong class=\"ft-hl\">" + money(n1) + "</strong> ללילה, " + (rm === 1 ? "חדר אחד" : rm + " חדרים") : "";
  });
  $("lodge-t").textContent = "איפה ישנים? המחיר לכל השהות, " + MONTH_NAMES[S.month];
  const ppl = S.adults + S.kids + S.infants;
  $("stay-chips").innerHTML = [["M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z", S.nights + " לילות"], ["M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 21a7 7 0 0 1 14 0", ppl + " נפשות"], ["M4 20V4h10v16M14 8h5v12M10 12h.01", rm === 1 ? "חדר אחד" : rm + " חדרים"]]
    .map(([p, t]) => `<span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>${t}</span>`).join("");
  $("lodge").querySelectorAll("button").forEach((b) => b.setAttribute("aria-expanded", String(b.dataset.v === S.lodge && !$("lodge").classList.contains("shut"))));
  mark("lodge", S.lodge, (v) => ({ ok: lodgeOk(S, v), why: "אין בעיר הזו", diff: lodgeOk(S, v) ? withLv({ lodge: v }) - base : 0 }));
  const days = cost(S).days, c0 = cost(Object.assign({}, S, { meal: "none" }));
  const paintRows = (id, current, vals) => {
    const max = Math.max(...Object.values(vals).filter((x) => x != null));
    $(id).querySelectorAll("button").forEach((b) => {
      const v = b.dataset.v, t = vals[v];
      b.hidden = t == null; b.disabled = false;
      b.setAttribute("aria-pressed", String(v === current));
      if (t == null) return;
      b.querySelector(".ft-pr").textContent = t === 0 ? "חינם" : money(t);
      b.querySelector(".ft-pd").textContent = t === 0 ? "" : money(t / days) + " ליום";
      b.querySelector(".ft-fb i").style.width = (t === 0 ? 2 : Math.max(4, Math.round(t / max * 100))) + "%";
    });
  };
  const mealVals = {};
  Object.keys(MEAL).forEach((m) => { if (mealOk(S, m)) { const a = cost(Object.assign({}, S, { meal: m })); mealVals[m] = a.food + (a.lodge - c0.lodge); } });
  paintRows("meal", S.meal, mealVals);
  $("meal-h").textContent = mealRare(S, S.meal) ? "הכל כלול לא נפוץ ביעד הזה, ובדרך כלל מוצאים אותו במעט מלונות." : S.meal === "none" ? "המחיר למעלה הוא חדר בלבד. עם ארוחות בוקר המחיר עולה קצת, והאוכל בחוץ יורד." : "המחיר כולל את התוספת של המלון, ומנכה את מה שלא צריך לקנות בחוץ.";
  const foodVals = {};
  Object.keys(FOOD).forEach((f) => { if (foodOk(S, f)) foodVals[f] = cost(Object.assign({}, S, { food: f })).food; });
  paintRows("food", S.food, foodVals);
  const moveVals = {}, paceVals = {};
  Object.keys(MOVE).forEach((m) => { moveVals[m] = cost(Object.assign({}, S, { move: m, car: m === "car" })).around; });
  paintRows("car", S.move, moveVals);
  PACE.forEach((_, i) => { paceVals[i] = cost(Object.assign({}, S, { pace: i })).attr; });
  paintRows("pace", String(S.pace), paceVals);
  $("lodge-h").textContent = S.lodge === "hostel" ? "אכסנייה עם חדר משפחתי פרטי. אומדן שלנו, כי אין מחיר מקור." : S.lodge === "h5" ? "המחיר משתנה מאוד בין מלונות 5 כוכבים, פי שניים עד חמישה בעיר אחת. זה אומדן אמצע." : "המחיר ללילה ללא ארוחות, לחדר משפחתי לארבעה.";
  $("car-h").textContent = S.move === "car" ? "300 ₪ ליום שכירות, 100 ₪ ליום דלק וחניה, ו-25 ₪ ליום לכיסא בטיחות לכל ילד." : S.move === "walk" ? "בלי תחבורה. מתאים לעיר קטנה או למלון במרכז. הנסיעה מהשדה כלולה בנפרד." : S.move === "taxi" ? "אומדן שלנו: כשלוש נסיעות ביום, מונית אחת לכל ארבעה נוסעים." : city.car ? "ביעד הזה נהוג לשכור רכב. תחבורה ציבורית ומוניות יוצאות זול יותר, אבל מגבילות." : "בעיר אפשר להסתדר בלי רכב.";
}
function renderBags() {
  if (S.bagsAuto) S.bags = defaultBags(S);
  const bg = baggage(S); S.trolleys = Math.min(S.trolleys || 0, bg.max);
  $("bags-v").textContent = String(S.bags); $("tr-v").textContent = String(S.trolleys);
  const hl = (v) => "<strong class=\"ft-hl\">" + money(v) + "</strong>";
  $("bags-c").innerHTML = bg.long ? (S.bags <= bg.free ? "כלולה בכרטיס, עד " + bg.free : "כלולה עד " + bg.free + ", כל נוספת " + hl(bg.bagUnit)) : S.bags === 0 ? "בלי מזוודות" : S.bags + " × " + money(bg.bagUnit) + " = " + hl(bg.bags);
  $("tr-c").innerHTML = bg.long && !bg.trUnit ? "בדרך כלל כלול בכרטיס" : S.trolleys === 0 ? hl(bg.trUnit) + " לנוסע" : S.trolleys + " × " + money(bg.trUnit) + " = " + hl(bg.trolleys);
  document.querySelectorAll("#bagrows button").forEach((b) => { const k = b.dataset.k, v = k === "bags" ? S.bags : S.trolleys, d = Number(b.dataset.d); b.disabled = d < 0 ? v <= 0 : (k === "bags" ? v >= 12 : v >= bg.max); });
}

function render() {
  fill($("adults-r"), S.adults); fill($("kids-r"), S.kids); fill($("infants-r"), S.infants); fill($("nights-r"), S.nights);
  $("adults-v").textContent = num(S.adults); $("kids-v").textContent = num(S.kids); $("infants-v").textContent = num(S.infants);
  $("nights-v").textContent = num(S.nights);
  $("who-h").textContent = whoText();
  $("nights-h").textContent = S.nights + " לילות, " + (S.nights + 1) + " ימים. " + (CATS[S.cat].long && S.nights < 9 ? "לטיסה ארוכה כדאי לפחות עשרה לילות." : "");
  renderBags(); renderCats();
  const c = cost(S);
  renderOptions(); renderMonths();
  const t = (id, v) => { $(id).textContent = money(v); };
  t("o-total", c.total);
  if (window.frameElement) window.frameElement.dataset.total = money(c.total);
  t("o-fly", c.fare + c.bags); t("o-stay", c.lodge); t("o-food", c.food); t("o-around", c.around); t("o-attr", c.attr);
  t("o-misc", c.ins + c.fees); t("o-buf", c.buffer);
  $("o-fly-sub").textContent = num(c.payers) + " כרטיסים" + (S.infants ? " ו-" + S.infants + " תינוק" + (S.infants > 1 ? "ות" : "") : "") + ", " + S.bags + " מזוודות";
  $("o-stay-sub").textContent = c.rooms + " " + (c.rooms === 1 ? "חדר" : "חדרים") + " × " + S.nights + " לילות, " + LODGE[S.lodge].n + (S.meal !== "none" ? ", " + MEAL[S.meal].n : "");
  const round = 2 * Math.PI * 84, parts = [["r-fly", c.fare + c.bags], ["r-stay", c.lodge], ["r-food", c.food], ["r-around", c.around], ["r-attr", c.attr], ["r-misc", c.ins + c.fees], ["r-buf", c.buffer]];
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
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));

/* "create a goal from this calculation": the app (the page around this frame) gets the numbers and opens its goal form with them. The monthly amount is the one written on the page. */
const goalData = () => {
  const c = cost(S), n = monthsTo().n, city = cityOf(S.city, S);
  return { calc: "family", target: c.total, initial: S.have, monthly: monthly(c.total, S.have, n), months: n, nights: S.nights, dest: S.city === "custom" ? ((S.custom && S.custom.n) || "") : city.n };
};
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

document.querySelectorAll(".bz-fold").forEach((d) => d.addEventListener("toggle", () => { if (d.open) track("table_open", { v: d.id }); }));
