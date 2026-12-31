/* The numbers a person filled in on a public calculator page, checked before an in-app calculator uses them (see app/src/lib/calcHandoff.js).
   Anything missing, of the wrong kind or out of range falls back to the calculator's own default; nothing here throws. */
import { DESTS, STYLES } from "../../post-army-trip/data.js";
import { ADDONS, TYPE as MZ_TYPE, REGION as MZ_REGION, STAY } from "../../bar-mitzvah/model.js";
import { CITIES as FT_CITIES, CATS as FT_CATS, LODGE as FT_LODGE, MEAL as FT_MEAL, FOOD as FT_FOOD, MOVE as FT_MOVE, customDefaults as ftCustom, fit as ftFit } from "../../family-trip/model.js";

const has = (o, k) => o !== null && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
const obj = (v) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v : {});
/* a number inside [min, max], on the step when there is one; the default for anything else */
export function clampNum(v, min, max, step, d) {
  if (typeof v !== "number" || !Number.isFinite(v)) return d;
  const x = step ? Math.round((v - min) / step) * step + min : v;
  return Math.min(max, Math.max(min, x));
}
const pick = (v, list, d) => (list.includes(v) ? v : d);

/* limits: { key: { min, max, step? } | { in: [allowed values] } }; only the keys the calculator's defaults have are taken */
export function restoreState(raw, def, limits) {
  const r = obj(raw), out = Object.assign({}, def);
  for (const k of Object.keys(limits)) {
    if (!has(r, k) || !has(def, k)) continue;
    const l = limits[k];
    out[k] = l.in ? pick(r[k], l.in, def[k]) : clampNum(r[k], l.min, l.max, l.step, def[k]);
  }
  return out;
}

export const TRIP_LIMITS = {
  dest: { in: DESTS.map((_, i) => i) }, style: { in: STYLES.map((_, i) => i) }, months: { min: 1, max: 12, step: 1 },
  initial: { min: 0, max: 1e7 }, monthly: { min: 0, max: 1e7 }, until: { min: 1, max: 36, step: 1 }, mode: { in: ["monthly", "date"] }
};
/* flights and gear: flights follow the destination until a number of their own is typed; gear is null until then */
export function restoreTrip(raw, def) {
  const r = obj(raw), out = restoreState(r, def, TRIP_LIMITS);
  out.flights = has(r, "flights") ? clampNum(r.flights, 0, 1e7, 0, DESTS[out.dest].flights) : DESTS[out.dest].flights;
  out.gear = r.gear === null || !has(r, "gear") ? null : clampNum(r.gear, 0, 1e7, 0, null);
  return out;
}

export const GRANT_TRACKS = 5, GRANT_CAP = [32, 24]; /* tracks in page.js; a soldier up to 32 months, a female soldier up to 24 */
export function restoreGrant(raw, def) {
  const r = obj(raw), out = restoreState(r, def, { track: { in: [...Array(GRANT_TRACKS).keys()] }, female: { in: [0, 1] } });
  out.months = clampNum(has(r, "months") ? r.months : def.months, 12, GRANT_CAP[out.female], 1, def.months);
  return out;
}

export const HOME_LIMITS = {
  price: { min: 800000, max: 4000000 }, have: { min: 0, max: 1000000, step: 10000 }, mon: { min: 500, max: 15000, step: 250 },
  contractor: { in: [0, 1] }, broker: { in: [0, 1] }, years: { in: [20, 25, 30] }
};
export const restoreHome = (raw, def) => restoreState(raw, def, HOME_LIMITS);

/* the new-baby page has many buttons and sliders: its limits are read from the page itself (limitsFromPage in the page) */
export function restoreBaby(raw, def, limits) {
  const out = restoreState(raw, def, limits);
  out.mb = Math.max(1, Math.ceil((40 - out.wk) * 7 / 30.44)); /* months of the birth follow the week, as when the slider moves */
  return out;
}

export function restoreMitzvah(raw, def) {
  const r = obj(raw), out = Object.assign({}, def);
  out.kid = pick(r.kid, ["bar", "bat"], def.kid);
  out.type = has(MZ_TYPE, r.type) ? r.type : def.type;
  out.level = pick(r.level, [0, 1, 2], def.level);
  out.region = has(MZ_REGION, r.region) ? r.region : def.region;
  out.trip = pick(r.trip, ["none", "greece", "europe", "usa", "other"], def.trip);
  out.adults = clampNum(r.adults, 0, 300, 5, MZ_TYPE[out.type].adults);
  out.kids = clampNum(r.kids, 0, 200, 5, MZ_TYPE[out.type].kids);
  out.price = clampNum(r.price, 0, 100000, 0, 0);
  out.age = clampNum(r.age, 0, 12, 1, def.age);
  out.have = clampNum(r.have, 0, 100000, 1000, def.have);
  out.own = clampNum(r.own, 0, 80000, 500, def.own);
  out.basket = pick(r.basket, ["mix", "0", "1", "2", ""], def.basket);
  out.days = Object.assign({}, def.days);
  for (const t of Object.keys(STAY)) if (has(obj(r.days), t)) out.days[t] = clampNum(r.days[t], STAY[t].min, STAY[t].max, 1, def.days[t]);
  out.on = {}; out.lv = Object.assign({}, def.lv);
  for (const a of ADDONS) {
    if (typeof obj(r.on)[a.id] === "boolean") out.on[a.id] = r.on[a.id];
    if ([0, 1, 2].includes(obj(r.lv)[a.id])) out.lv[a.id] = r.lv[a.id];
  }
  return out;
}

/* the family trip: the destination, the month and the family, as the public page left them. The cost is always worked out again from these, never taken from the saved numbers. */
export function restoreFamily(raw, def) {
  const r = obj(raw), out = Object.assign({}, def);
  const city = FT_CITIES.find((c) => c.id === r.city);
  if (city) { out.city = city.id; out.cat = city.cat; }
  else if (r.city === "custom" && has(FT_CATS, r.cat)) {
    out.city = "custom"; out.cat = r.cat;
    const cu = obj(r.custom), d = ftCustom(out.cat);
    out.custom = { n: typeof cu.n === "string" ? cu.n.slice(0, 40) : "", fu: clampNum(cu.fu, 0, 5000, 10, d.fu), lodge: clampNum(cu.lodge, 0, 10000, 10, d.lodge), food: clampNum(cu.food, 0, 5000, 10, d.food) };
  }
  out.nights = clampNum(r.nights, 3, 21, 1, def.nights);
  out.month = clampNum(r.month, 0, 11, 1, def.month);
  out.lodge = has(FT_LODGE, r.lodge) ? r.lodge : def.lodge;
  out.meal = has(FT_MEAL, r.meal) ? r.meal : def.meal;
  out.food = has(FT_FOOD, r.food) ? r.food : def.food;
  out.move = has(FT_MOVE, r.move) ? r.move : def.move;
  if (out.move === "car" && out.city !== "custom") { const c = FT_CITIES.find((x) => x.id === out.city); if (!c || !c.car) out.move = "transit"; }
  if (out.city === "custom" && out.move === "car") out.move = "transit";
  out.car = out.move === "car";
  out.pace = pick(r.pace, [0, 1, 2], def.pace);
  out.lv = pick(r.lv, [-1, 0, 1, 2], def.lv);
  out.adults = clampNum(r.adults, 1, 6, 1, def.adults);
  out.kids = clampNum(r.kids, 0, 6, 1, def.kids);
  out.infants = clampNum(r.infants, 0, 3, 1, def.infants);
  out.bagsAuto = r.bagsAuto === false ? false : true;
  out.bags = clampNum(r.bags, 0, 12, 1, def.bags);
  out.trolleys = clampNum(r.trolleys, 0, 12, 1, def.trolleys);
  const f = ftFit(out); out.lodge = f.lodge; out.meal = f.meal; out.food = f.food; /* a meal plan or food choice that does not fit the lodging */
  return out;
}
