import { checkFit } from "../app/src/lib/budgetFit.js";
let fail = 0;
function check(name, cond, info) {
  if (!cond) { fail++; console.log("FAIL", name, info === undefined ? "" : info); }
  else console.log("ok  ", name);
}
const today = new Date(2026, 11, 4);
const g = (id, d) => ({ id, name: id, targetAmount: 100000, initialAmount: 0, monthlyDeposit: d, annualReturnPct: 0, managementFeePct: 0, startDate: "2026-12-01" });
const goals = [g("a", 2500)], s = { pool: 0, saving: 3000, mode: "s" }, ie = { pool: 0, income: 10000, expenses: 7000, saving: 3000, mode: "ie" };
check("no budget, nothing to check", checkFit(null, goals, g("a", 9000), today) === null && checkFit({ saving: 0, income: 0, expenses: 0 }, goals, g("a", 9000), today) === null);
check("lowering a deposit is always fine", checkFit(s, goals, g("a", 2000), today) === null);
let f = checkFit(s, goals, g("a", 2800), today);
check("enough free money: the saving stays", f.kind === "enough" && f.left === 200, f);
f = checkFit(Object.assign({ investTrack: "sp500", investSince: "2026-12-01" }, s), goals, g("a", 2800), today);
check("says how much less goes to the investment", f.invest[0] === 500 && f.invest[1] === 200, f);
f = checkFit(s, goals, g("a", 3300), today);
check("monthly saving: short, the user raises it by at least what is missing", f.kind === "raise" && f.to === 3300 && f.from < f.to && !f.budget, f);
f = checkFit(ie, goals, g("a", 3500), today);
check("income and expenses: short, nothing changed for the user", f.kind === "short" && f.short === 500 && f.required === 3500, f);
f = checkFit(ie, goals, g("b", 800), today);
check("a new goal counts too", f.kind === "short" && f.short === 300, f);
check("a goal of someone else does not count", checkFit(ie, goals, Object.assign(g("c", 9000), { myRole: "edit" }), today) === null);
if (fail) process.exit(1);
