/* The numbers filled in on a public calculator page travel through sign-up: saved once, checked, used once, never sent twice. */
import assert from "node:assert";
const mem = {};
globalThis.window = { localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } };
const { saveHandoff, handoffCalc, takeHandoff, clearHandoff } = await import("../app/src/lib/calcHandoff.js");
const { restore } = await import("../app/calculators/wedding/model.js");
const KEY = "keepi_calc_handoff", IDS = ["home", "wedding", "trip"];
const DEF = { type: "hall", region: "c", season: "p", day: "thu", level: 1, guests: 250, price: 0, have: 0, mon: 5000 };

saveHandoff("wedding", { guests: 120 });
assert.strictEqual(handoffCalc(IDS), "wedding"); assert.strictEqual(handoffCalc(IDS), null); /* sent once */
assert.strictEqual(mem[KEY], undefined);
console.log("ok   sent once, then forgotten");

saveHandoff("wedding", { guests: 120 }); handoffCalc(IDS);
assert.deepStrictEqual(takeHandoff("wedding"), { guests: 120 }); assert.strictEqual(takeHandoff("wedding"), null);
console.log("ok   calculator takes the numbers once");

saveHandoff("wedding", { guests: 1 }); assert.strictEqual(takeHandoff("trip"), null); assert.strictEqual(mem[KEY], undefined);
saveHandoff("nope", {}); assert.strictEqual(handoffCalc(IDS), null);
console.log("ok   other calculator or unknown id: nothing");

mem[KEY] = JSON.stringify({ v: 1, calc: "wedding", at: Date.now() - 8 * 864e5, state: {} }); assert.strictEqual(handoffCalc(IDS), null);
mem[KEY] = JSON.stringify({ v: 1, calc: "wedding", at: Date.now() + 5 * 864e5, state: {} }); assert.strictEqual(handoffCalc(IDS), null);
for (const bad of ["{", "null", "[]", '{"v":2}', '{"v":1,"calc":"wedding","at":1}', '{"v":1,"calc":"wedding","at":' + Date.now() + ',"state":5}']) { mem[KEY] = bad; assert.strictEqual(handoffCalc(IDS), null); }
console.log("ok   old, future and damaged data are ignored");

const w = globalThis.window; globalThis.window = undefined;
saveHandoff("wedding", {}); assert.strictEqual(handoffCalc(IDS), null); assert.strictEqual(takeHandoff("wedding"), null); clearHandoff();
globalThis.window = { get localStorage() { throw new Error("blocked"); } };
saveHandoff("wedding", {}); assert.strictEqual(handoffCalc(IDS), null);
globalThis.window = w;
console.log("ok   no storage: nothing happens, nothing throws");

assert.deepStrictEqual(restore({ type: "small", region: "s", season: "w", day: "mid", level: 2, guests: 120, price: 400, have: 40000, mon: 3000 }, DEF), { type: "small", region: "s", season: "w", day: "mid", level: 2, guests: 120, price: 400, have: 40000, mon: 3000 });
assert.deepStrictEqual(restore(null, DEF), DEF); assert.deepStrictEqual(restore("x", DEF), DEF); assert.deepStrictEqual(restore({}, DEF), DEF);
const bad = restore({ type: "__proto__", region: "constructor", season: 7, day: {}, level: 9, guests: "abc", price: -5, have: 1e12, mon: 0 }, DEF);
assert.deepStrictEqual(bad, Object.assign({}, DEF, { have: 300000, mon: 500 })); /* bad choices fall back; numbers are held inside the sliders */
assert.strictEqual(restore({ guests: 9999 }, DEF).guests, 600); assert.strictEqual(restore({ guests: 1 }, DEF).guests, 20);
assert.strictEqual(restore({ type: "dest" }, DEF).guests, 40); /* no guests given: the type's own default */
console.log("ok   wedding numbers are checked and held in range");
