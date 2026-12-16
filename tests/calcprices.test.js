/* The "from" prices on the calculators page must equal the cheapest result of the app's own wedding and trip calculators. */
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { cost, TYPE, REGION, SEASON, DAY } from "../app/calculators/wedding/model.js";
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
