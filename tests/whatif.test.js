import * as c from "../app/src/lib/calc.js";
import { project, compare } from "../app/src/lib/whatif.js";
let fail = 0;
function check(name, cond, info) {
  if (!cond) { fail++; console.log("FAIL", name, info === undefined ? "" : info); }
  else console.log("ok  ", name, info === undefined ? "" : info);
}
const today = new Date(2026, 11, 3);
const g = { id: "a", targetAmount: 40000, initialAmount: 8000, monthlyDeposit: 900, annualReturnPct: 10, managementFeePct: 0.7, startDate: "2025-10-01" };
const now = c.computeGoal(g, today), base = project(g, today, null);
check("no change = the card's own target date", base.months === now.months, [base.months, now.months]);
check("extra deposit is earlier", compare(g, today, { type: "extra", value: 300 }).diff > 0);
check("one-time sum is earlier", compare(g, today, { type: "lump", value: 5000 }).diff > 0);
check("skipping months is later", compare(g, today, { type: "skip", value: 3 }).diff < 0);
check("lower return track is not earlier", compare(g, today, { type: "track", value: { defaultReturnPct: 3.25, defaultFeePct: 0 } }).diff <= 0);
const saved = c.changePlan(g, today, { monthlyDeposit: 1200 }), after = c.computeGoal(saved, today);
check("saving a new deposit keeps today's balance", Math.abs(after.balance - now.balance) < 0.01, [after.balance, now.balance]);
check("saving keeps the interest so far", Math.abs(after.interest - now.interest) < 0.01);
check("saved date = the date the game showed", after.months === compare(g, today, { type: "extra", value: 300 }).next.months);
check("a second change the same month adds no period", c.changePlan(saved, today, { monthlyDeposit: 1000 }).history.length === saved.history.length);
check("the original goal is not touched", g.history === undefined && g.monthlyDeposit === 900);
const later = c.computeGoal(saved, new Date(2027, 0, 3));
check("one month on, the new deposit is used", Math.abs(later.balance - c.balanceAfter(now.balance, 1200, 9.3, 1)) < 0.01);
const lumped = c.addLump(g, today, 5000), l = c.computeGoal(lumped, today);
check("a one-time sum joins the balance today", Math.abs(l.balance - now.balance - 5000) < 0.01);
check("a one-time sum adds no interest for the past", Math.abs(l.interest - now.interest) < 0.01);
check("saved lump date = the date the game showed", l.months === compare(g, today, { type: "lump", value: 5000 }).next.months);
check("two lumps the same month add up", c.lumpTotal(c.addLump(lumped, today, 1000)) === 6000);
check("a new deposit after a lump keeps it", c.lumpTotal(c.changePlan(lumped, today, { monthlyDeposit: 1200 })) === 5000);
const young = c.addLump(Object.assign({}, g, { startDate: "2026-12-01" }), today, 5000);
check("a lump in the first month counts", c.computeGoal(young, today).balance === 13000);
if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("all passed");
