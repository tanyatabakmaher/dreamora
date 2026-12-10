import { test } from "node:test";
import assert from "node:assert/strict";
import { applyRates, planRateChanges, realChanges } from "../app/src/lib/trackRates.js";
import { computeGoal } from "../app/src/lib/calc.js";
import { investmentView } from "../app/src/lib/budget.js";
import { trackById } from "../app/src/data/tracks.js";

const today = new Date(2026, 11, 4);
const goal = (o) => Object.assign({ id: "a", targetAmount: 100000, initialAmount: 10000, monthlyDeposit: 1000, trackId: "sp500", annualReturnPct: 10, managementFeePct: 0.6, startDate: "2025-12-04" }, o);

test("only real, valid changes count", () => {
  applyRates({});
  assert.equal(realChanges([{ id: "sp500", ret: 10, fee: 0.6 }, { id: "equity", ret: "", fee: 1 }, { id: "bonds", ret: 200, fee: 0 }]).length, 0);
  assert.deepEqual(realChanges([{ id: "sp500", ret: "8", fee: "" }]), [{ id: "sp500", ret: 8, fee: 0 }]);
});
test("the user's numbers become the track's, and can go back", () => {
  applyRates({ sp500: { ret: 8, fee: 0.5 } });
  assert.equal(trackById("sp500").defaultReturnPct, 8);
  applyRates({});
  assert.equal(trackById("sp500").defaultReturnPct, 10);
});
test("goals on the track move from today, what was saved stays", () => {
  applyRates({});
  const list = [goal(), goal({ id: "b", trackId: "equity", annualReturnPct: 9 }), goal({ id: "c", myRole: "edit" })];
  const plan = planRateChanges([{ id: "sp500", ret: 8, fee: 0.6 }], list, null, today);
  assert.deepEqual(plan.goals.map((g) => g.id), ["a"]);
  const before = computeGoal(list[0], today), after = computeGoal(plan.goals[0], today);
  assert.ok(Math.abs(before.balance - after.balance) < 0.01);
  assert.ok(after.months > before.months);
});
test("the investment keeps its value, deposits included, and earns at the new return from today", () => {
  applyRates({});
  const b = { pool: 50000, saving: 1000, investTrack: "sp500", investSince: "2025-12-04", investRet: null, investFee: null, investHistory: [{ trackId: "sp500", since: "2025-01-04", until: "2025-06-04", ret: null, fee: null }, { trackId: "equity", since: "2025-06-04", until: "2025-12-04", ret: null, fee: null }] };
  const before = investmentView(b, 50000, today, 1000);
  const plan = planRateChanges([{ id: "sp500", ret: 8, fee: 0.6 }], [], b, today);
  applyRates({ sp500: { ret: 8, fee: 0.6 } });
  const after = investmentView(plan.budget, 50000, today, 1000);
  assert.ok(Math.abs(before.value - after.value) < 0.01);
  assert.ok(Math.abs(before.invested - after.invested) < 0.01);
  assert.equal(after.netPct, 7.4);
  const later = new Date(2027, 11, 4);
  assert.ok(investmentView(plan.budget, 50000, later, 1000).value > after.value);
  applyRates({});
});
