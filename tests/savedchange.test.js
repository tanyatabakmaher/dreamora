import { savedChange } from "../app/src/lib/budget.js";
let fail = 0;
function check(name, cond, info) {
  if (!cond) { fail++; console.log("FAIL", name, info === undefined ? "" : info); }
  else console.log("ok  ", name);
}
const today = new Date(2026, 11, 4);
const g = (id, d) => ({ id, name: id, targetAmount: 100000, initialAmount: 0, monthlyDeposit: d, annualReturnPct: 0, managementFeePct: 0, startDate: "2026-12-01" });
const goals = [g("a", 3700)];
const b = (saving) => ({ pool: 0, income: 0, expenses: 0, saving, mode: "s" });
let c = savedChange(b(4000), b(4500), goals, today);
check("raised saving: diff and both numbers", c && c.diff === 500 && c.from.saving === 4000 && c.to.saving === 4500 && c.from.left === 300 && c.to.left === 800, c);
check("covered goals", c.status === "fits" && c.gap === 0, c);
c = savedChange(b(4000), b(3000), goals, today);
check("lowered saving: negative diff, short by the gap", c.diff === -1000 && c.status === "over" && c.gap === 700, c);
check("nothing changed: no popup", savedChange(b(4000), Object.assign(b(4000), { pool: 500 }), goals, today) === null);
c = savedChange(null, b(4000), goals, today);
check("first budget: no before", c && c.from === null && c.to.saving === 4000, c);
check("empty after and no before: no popup", savedChange(null, b(0), goals, today) === null);
if (fail) process.exit(1);
