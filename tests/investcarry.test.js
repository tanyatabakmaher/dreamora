import { carryInvestment, closePeriod, investFloor, summarize, investmentView } from "../app/src/lib/budget.js";
let fail = 0;
function check(name, cond, info) {
  if (!cond) { fail++; console.log("FAIL", name, info === undefined ? "" : info); }
  else console.log("ok  ", name, info === undefined ? "" : info);
}
const today = new Date(2026, 11, 4), later = new Date(2027, 5, 4);
const goals = d => [{ id: "a", name: "a", targetAmount: 100000, initialAmount: 0, monthlyDeposit: d, annualReturnPct: 0, managementFeePct: 0, startDate: "2025-12-04" }];
const b = { pool: 10000, saving: 3000, investTrack: "sp500", investSince: "2025-12-04", investHistory: [], investMonthly: null };
const value = (x, g, at) => { const s = summarize(x, g, at); return investmentView(x, s.unallocated, at, 3000 - g[0].monthlyDeposit > 0 ? x.saving - g[0].monthlyDeposit : 0); };
const total = (x, g, at) => value(x, g, at).value;
const before = total(b, goals(2000), today);
let h = carryInvestment(b, goals(2000), b, goals(2500), today), n = Object.assign({}, b, { investHistory: h });
check("raising a goal's deposit leaves today's value as it was", Math.abs(total(n, goals(2500), today) - before) < 0.01, [before, total(n, goals(2500), today)]);
check("the period keeps its start date and stays one row", value(n, goals(2500), today).periods.length === 1 && value(n, goals(2500), today).months === 12);
check("only the new deposit counts from today", total(n, goals(2500), later) > before && total(n, goals(2500), later) < total(b, goals(2000), later));
check("the same numbers record nothing", carryInvestment(b, goals(2000), b, goals(2000), today) === null);
const again = carryInvestment(n, goals(2500), n, goals(2800), today);
check("a second change on the same day adds no part", again === null);
const pool = Object.assign({}, b, { pool: 15000 });
h = carryInvestment(b, goals(2000), pool, goals(2000), today); n = Object.assign({}, pool, { investHistory: h });
check("money added today is added as it is, without past interest", Math.abs(total(n, goals(2000), today) - before - 5000) < 0.01, total(n, goals(2000), today) - before);
const back = carryInvestment(n, goals(2000), Object.assign({}, n, { pool: 10000 }), goals(2000), today);
check("taking it back the same day restores the value", Math.abs(total(Object.assign({}, b, { investHistory: back }), goals(2000), today) - before) < 0.01);
const closed = closePeriod(n, "2026-12-04", 1000);
check("switching track closes the period with no open part", closed.every(p => !p.more) && investFloor({ investHistory: closed, investSince: "2026-12-04" }) === "2026-12-04", closed);
const sw = Object.assign({}, n, { investTrack: "money", investSince: "2026-12-04", investHistory: closed, investRet: 0, investFee: 0 });
check("the switch keeps the value, deposits included", Math.abs(total(sw, goals(2000), today) - total(n, goals(2000), today)) < 0.01, [total(n, goals(2000), today), total(sw, goals(2000), today)]);
check("parts do not block an earlier start for another track", investFloor(n) === "");
if (fail) process.exit(1);
