/* The numbers carried from the public trip, grant, home, baby and mitzvah pages are checked and held in range. */
import assert from "node:assert";
import { restoreState, restoreTrip, restoreGrant, restoreHome, restoreBaby, restoreMitzvah, restoreFamily, clampNum } from "../app/calculators/shared/lib/restore.js";
import { DESTS } from "../app/calculators/post-army-trip/data.js";
import { preset, ADDONS, cost } from "../app/calculators/bar-mitzvah/model.js";
import { preset as fpreset, cost as fcost } from "../app/calculators/family-trip/model.js";

assert.strictEqual(clampNum(120, 0, 100, 10, 5), 100); assert.strictEqual(clampNum(-3, 0, 100, 10, 5), 0); assert.strictEqual(clampNum(47, 0, 100, 10, 5), 50);
for (const bad of ["x", NaN, Infinity, null, undefined, {}, [], true]) assert.strictEqual(clampNum(bad, 0, 100, 1, 7), 7);
const junk = [null, undefined, 5, "x", [], { __proto__: { dest: 1 } }, { dest: "1", months: "6" }];
console.log("ok   clampNum");

/* trip */
const T = { dest: 2, style: 1, months: 4, flights: DESTS[2].flights, gear: null, initial: 8000, mode: "monthly", monthly: 2000, until: 12 };
const t = restoreTrip({ dest: 0, style: 2, months: 9, flights: 6100, gear: 3000, initial: 15000, mode: "date", monthly: 1500, until: 20 }, T);
assert.deepStrictEqual(t, { dest: 0, style: 2, months: 9, flights: 6100, gear: 3000, initial: 15000, mode: "date", monthly: 1500, until: 20 });
assert.deepStrictEqual(restoreTrip({ dest: 1 }, T).flights, DESTS[1].flights); /* flights follow the destination until typed */
assert.strictEqual(restoreTrip({ dest: 1, gear: null }, T).gear, null);
const tb = restoreTrip({ dest: 99, style: -1, months: 500, flights: "a", gear: -5, initial: 1e12, mode: "x", monthly: -1, until: 0 }, T);
assert.deepStrictEqual(tb, { dest: 2, style: 1, months: 12, flights: DESTS[2].flights, gear: 0, initial: 1e7, mode: "monthly", monthly: 0, until: 1 });
junk.forEach((j) => assert.deepStrictEqual(restoreTrip(j, T), T));
console.log("ok   trip");

/* grant */
const G = { track: 0, female: 0, months: 32 };
assert.deepStrictEqual(restoreGrant({ track: 3, female: 1, months: 20 }, G), { track: 3, female: 1, months: 20 });
assert.strictEqual(restoreGrant({ female: 1, months: 32 }, G).months, 24); /* a female soldier serves up to 24 */
assert.strictEqual(restoreGrant({ months: 3 }, G).months, 12);
assert.deepStrictEqual(restoreGrant({ track: 9, female: 2 }, G), G);
junk.forEach((j) => assert.deepStrictEqual(restoreGrant(j, G), G));
console.log("ok   grant");

/* home */
const H = { price: 2000000, have: 0, mon: 3000, contractor: 0, broker: 1, years: 30 };
assert.deepStrictEqual(restoreHome({ price: 1650000, have: 250000, mon: 4500, contractor: 1, broker: 0, years: 20 }, H), { price: 1650000, have: 250000, mon: 4500, contractor: 1, broker: 0, years: 20 });
assert.deepStrictEqual(restoreHome({ price: 1, have: 1e12, mon: 1, contractor: 2, broker: "1", years: 15 }, H), { price: 800000, have: 1000000, mon: 500, contractor: 0, broker: 1, years: 30 });
junk.forEach((j) => assert.deepStrictEqual(restoreHome(j, H), H));
console.log("ok   home");

/* baby: limits come from the page, so here they are written out */
const B = { order: 1, level: 1, wk: 14, mb: 6, have: 0, mon: 2000, paid: 15, unpaid: 0 };
const L = { order: { in: [1, 2, 3] }, level: { in: [0, 1, 2] }, wk: { min: 4, max: 39, step: 1 }, have: { min: 0, max: 100000, step: 1000 }, mon: { min: 250, max: 10000, step: 250 }, paid: { in: [8, 15] }, unpaid: { min: 0, max: 11, step: 1 } };
const b = restoreBaby({ order: 2, wk: 30, have: 50000, mon: 3000, paid: 8, unpaid: 7, mb: 99, evil: 1 }, B, L);
assert.deepStrictEqual(b, { order: 2, level: 1, wk: 30, mb: 3, have: 50000, mon: 3000, paid: 8, unpaid: 7 }); /* mb follows wk, unknown keys are dropped */
assert.deepStrictEqual(restoreBaby({ order: 7, wk: 100, have: -1, paid: 9 }, B, L), Object.assign({}, B, { wk: 39, mb: 1 }));
junk.forEach((j) => assert.deepStrictEqual(restoreBaby(j, B, L), B));
console.log("ok   baby");

/* mitzvah */
const basket = (v) => Object.fromEntries(ADDONS.map((a) => [a.id, v === "mix" ? 1 : Number(v)]));
const M = Object.assign(preset("bar", "hall"), { on: {}, lv: basket("mix"), basket: "mix", days: { greece: 5, europe: 7, usa: 12 }, own: 15000, age: 10, years: 3, have: 0 });
const mz = restoreMitzvah({ kid: "bat", type: "club", level: 2, region: "s", trip: "europe", adults: 60, kids: 30, price: 250, age: 9, have: 20000, own: 20000, basket: "2", days: { europe: 9 }, on: { dj: true, photo: false, nope: true }, lv: { dj: 2, photo: 7 } }, M);
assert.strictEqual(mz.kid, "bat"); assert.strictEqual(mz.type, "club"); assert.strictEqual(mz.level, 2); assert.strictEqual(mz.region, "s"); assert.strictEqual(mz.trip, "europe");
assert.strictEqual(mz.adults, 60); assert.strictEqual(mz.kids, 30); assert.strictEqual(mz.price, 250); assert.strictEqual(mz.age, 9); assert.strictEqual(mz.have, 20000); assert.strictEqual(mz.own, 20000); assert.strictEqual(mz.basket, "2");
assert.deepStrictEqual(mz.days, { greece: 5, europe: 9, usa: 12 }); assert.deepStrictEqual(mz.on, { dj: true, photo: false }); assert.strictEqual(mz.lv.dj, 2); assert.strictEqual(mz.lv.photo, M.lv.photo);
const mb = restoreMitzvah({ kid: "x", type: "__proto__", level: 5, region: "constructor", trip: "moon", adults: -1, kids: 1e9, price: -1, age: 99, have: "a", days: { greece: 99, europe: 0 }, on: 5, lv: [] }, M);
assert.strictEqual(mb.kid, "bar"); assert.strictEqual(mb.type, "hall"); assert.strictEqual(mb.level, 1); assert.strictEqual(mb.region, "c"); assert.strictEqual(mb.trip, "none");
assert.strictEqual(mb.adults, 0); assert.strictEqual(mb.kids, 200); assert.strictEqual(mb.price, 0); assert.strictEqual(mb.age, 12); assert.strictEqual(mb.have, 0); assert.deepStrictEqual(mb.days, { greece: 10, europe: 4, usa: 12 }); assert.deepStrictEqual(mb.on, {});
junk.forEach((j) => { const r = restoreMitzvah(j, M); assert.deepStrictEqual(r, M); });
assert.ok(Number.isFinite(cost(restoreMitzvah({ type: "syn", kid: "bat", on: { dj: true } }, M)).total)); /* the result always prices */
console.log("ok   mitzvah");

/* family trip */
const F = Object.assign(fpreset("athens", 1), { lv: 1, bagsAuto: true }); F.move = "transit";
const fm = restoreFamily({ city: "rome", nights: 9, month: 6, lodge: "h4", meal: "hb", food: "rest", move: "taxi", pace: 2, lv: -1, adults: 3, kids: 1, infants: 1, bags: 4, bagsAuto: false, trolleys: 2, evil: 1 }, F);
assert.strictEqual(fm.city, "rome"); assert.strictEqual(fm.cat, "westeu"); assert.strictEqual(fm.nights, 9); assert.strictEqual(fm.month, 6); assert.strictEqual(fm.lodge, "h4"); assert.strictEqual(fm.meal, "hb");
assert.strictEqual(fm.move, "taxi"); assert.strictEqual(fm.adults, 3); assert.strictEqual(fm.infants, 1); assert.strictEqual(fm.bags, 4); assert.strictEqual(fm.bagsAuto, false); assert.strictEqual(fm.evil, undefined);
const fb = restoreFamily({ city: "__proto__", cat: "x", nights: 99, month: -4, lodge: "palace", meal: "x", move: "rocket", pace: 9, lv: 7, adults: 0, kids: 99, infants: 9, bags: -1, trolleys: 1e9 }, F);
assert.strictEqual(fb.city, "athens"); assert.strictEqual(fb.nights, 21); assert.strictEqual(fb.month, 0); assert.strictEqual(fb.lodge, "h3"); assert.strictEqual(fb.move, "transit"); assert.strictEqual(fb.adults, 1); assert.strictEqual(fb.kids, 6); assert.strictEqual(fb.infants, 3);
const fc = restoreFamily({ city: "custom", cat: "usa", custom: { n: "x".repeat(99), fu: 99999, lodge: -5, food: "a" }, move: "car" }, F);
assert.strictEqual(fc.city, "custom"); assert.strictEqual(fc.custom.n.length, 40); assert.strictEqual(fc.custom.fu, 5000); assert.strictEqual(fc.custom.lodge, 0); assert.strictEqual(fc.move, "transit");
assert.strictEqual(restoreFamily({ city: "paris", lodge: "apt", meal: "hb" }, F).meal, "none"); /* a hotel meal plan does not fit an apartment */
junk.forEach((j) => assert.deepStrictEqual(restoreFamily(j, F), F));
for (const st of [fm, fb, fc]) assert.ok(Number.isFinite(fcost(st).total) && fcost(st).total > 0); /* the result always prices */
console.log("ok   family trip");

/* a limit table only takes keys the defaults have */
assert.deepStrictEqual(restoreState({ a: 5, z: 1 }, { a: 1 }, { a: { min: 0, max: 3 }, z: { min: 0, max: 9 } }), { a: 3 });
console.log("ok   restoreState");
