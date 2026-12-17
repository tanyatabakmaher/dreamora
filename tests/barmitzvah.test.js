/* The numbers written in the bar mitzvah page (intro, tables, FAQ, first state of the calculator) must be the ones the calculator gives. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cost, preset, monthly } from "../bar-mitzvah/model.js";

const html = readFileSync(new URL("../bar-mitzvah/index.html", import.meta.url), "utf8");
const n = (v) => v.toLocaleString("en-US");
const has = (text) => assert.ok(html.includes(text), "missing in page: " + text);

for (const kid of ["bar", "bat"]) {
  const table = html.split(`class="ev ev-${kid}"`)[1].split("</table>")[0];
  for (const type of ["syn", "home", "club", "rest", "hall"]) {
    const [a, b, c] = [0, 1, 2].map((level) => n(cost(preset(kid, type, { level })).total));
    assert.ok(table.includes(`>${a}</td><td data-l="מקובל" class="num"><b>${b}</b></td><td data-l="מושקע" class="num">${c}</td>`), `${kid} ${type}: ${a} ${b} ${c}`);
  }
}
for (const [adults, kids] of [[40, 20], [55, 25], [80, 40], [105, 55], [135, 65]]) {
  const bar = cost(preset("bar", "hall", { adults, kids })), bat = cost(preset("bat", "hall", { adults, kids }));
  has(`<td class="num">${n(bar.food)}</td><td class="num tot"><b>${n(bar.total)}</b></td><td class="num">${n(bat.total)}</td>`);
}
for (const region of ["c", "s", "p"]) {
  const body = html.split(`<tbody data-r="${region}"`)[1].split("</tbody>")[0];
  has(`<small>מנה ${cost(preset("bar", "hall", { region })).unit} ₪</small>`);
  for (const [adults, kids] of [[40, 20], [55, 25], [80, 40], [105, 55], [135, 65]]) {
    const bar = cost(preset("bar", "hall", { adults, kids, region })), bat = cost(preset("bat", "hall", { adults, kids, region }));
    assert.ok(body.includes(`<td class="num">${n(bar.food)}</td><td class="num tot"><b>${n(bar.total)}</b></td><td class="num">${n(bat.total)}</td>`), `${region} ${adults + kids}`);
  }
}
const bar = cost(preset("bar", "hall")).total, bat = cost(preset("bat", "hall")).total;
for (const years of [1, 2, 3, 5]) has(`<td class="num">${n(monthly(bar, 0, years))}</td><td class="num">${n(monthly(bat, 0, years))}</td>`);
has(`id="o-total">${n(bar)} ₪`);
has(`id="o-month">${n(monthly(bar, 0, 3))} ₪`);

/* the visible questions and the structured data say the same */
const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
const faq = ld["@graph"].find((g) => g["@type"] === "FAQPage").mainEntity;
assert.ok(faq.length >= 10 && faq.length <= 15);
for (const q of faq) has(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`);
console.log("barmitzvah ok");
