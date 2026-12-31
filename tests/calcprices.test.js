/* The "from" prices on the calculators page must equal the cheapest result of the app's own wedding and trip calculators. */
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { cost, TYPE, REGION, SEASON, DAY } from "../app/calculators/wedding/model.js";
import { prep } from "../app/calculators/new-baby/model.js";
import { cost as mcost, preset, MIX } from "../app/calculators/bar-mitzvah/model.js";
import { CITIES, cost as fcost, preset as fpreset } from "../app/calculators/family-trip/model.js";
import { DESTS, gearFor, tripCost } from "../app/calculators/post-army-trip/data.js";

const src = readFileSync(new URL("../app/src/components/CalcsScreen.js", import.meta.url), "utf8");
const price = (id) => Number(new RegExp('id: "' + id + '".*?price: (\\d+)').exec(src)[1]);

let wedding = Infinity;
for (const type in TYPE) for (const region in REGION) for (const season in SEASON) for (const day in DAY) for (const level of [0, 1, 2])
  wedding = Math.min(wedding, cost({ type, region, season, day, level, guests: 20 }).total);
assert.strictEqual(price("wedding"), wedding);
console.log("ok   wedding from-price");

const trip = Math.min(...DESTS.map((d) => tripCost(d.rate[0], 1, d.flights, gearFor(1)).total));
assert.strictEqual(price("trip"), trip);
console.log("ok   trip from-price");

let baby = Infinity;
for (const order of [1, 2, 3]) baby = Math.min(baby, prep({ order, level: 0, tests: 0, mat: 0, course: 0, lact: 0, doula: 0, hotel: 0, birth: 0, car: 0, event: 0 }).total);
assert.strictEqual(price("baby"), baby);
console.log("ok   new-baby from-price");

/* bar/bat mitzvah: the "from" price is a bat mitzvah kiddush, as the calculator shows it when opened */
assert.strictEqual(price("mitzvah"), mcost(preset("bat", "syn", { lv: MIX })).total);
console.log("ok   mitzvah from-price");

/* family trip: the cheapest city on the saving level, for a family of four, as the calculator shows it */
assert.strictEqual(price("family"), Math.min(...CITIES.map((c) => fcost(fpreset(c.id, 0)).total)));
console.log("ok   family trip from-price");
