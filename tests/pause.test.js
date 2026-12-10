import assert from "node:assert/strict";
import { computeGoal, pauseGoal, resumeGoal, parseISODate } from "../app/src/lib/calc.js";
import { summarize, stretchPlan } from "../app/src/lib/budget.js";
import { checkFit } from "../app/src/lib/budgetFit.js";

const d = parseISODate;
const goal = { id: "a", name: "A", targetAmount: 30000, initialAmount: 3000, monthlyDeposit: 1000, annualReturnPct: 6, managementFeePct: 0, startDate: "2025-12-04", history: [] };
const budget = { pool: 10000, income: 0, expenses: 0, saving: 1500, mode: "s", investTrack: "" };
const today = d("2026-12-04"), later = d("2027-06-04");

const before = computeGoal(goal, today), paused = pauseGoal(goal, today);
assert.equal(paused.monthlyDeposit, 1000);
assert.ok(Math.abs(computeGoal(paused, today).balance - before.balance) < 1e-6, "pausing changes nothing already saved");
assert.equal(computeGoal(paused, today).targetDate, null);
const grown = computeGoal(paused, later);
assert.ok(Math.abs(grown.balance - before.balance * Math.pow(1.005, 6)) < 1, "keeps earning, no deposits");

const s = summarize(budget, [paused], today);
assert.equal(s.required, 0);
assert.equal(s.allocated, 3000, "the starting amount stays with the goal");
assert.deepEqual(stretchPlan([paused], 0, today), []);

const back = resumeGoal(paused, later);
assert.equal(back.pausedAt, null);
assert.ok(Math.abs(computeGoal(back, later).balance - grown.balance) < 1e-6, "resuming does not rewrite the pause");
assert.ok(computeGoal(back, later).targetDate > before.targetDate, "the target date moves later");

assert.equal(checkFit(budget, [paused], back, later).kind, "enough");
assert.equal(checkFit(Object.assign({}, budget, { saving: 500 }), [paused], back, later).kind, "raise");
assert.equal(checkFit(budget, [paused], { id: "a", name: "A", targetAmount: 30000, initialAmount: 3000, monthlyDeposit: 5000, annualReturnPct: 6, startDate: "2025-12-04" }, today), null, "editing a paused goal asks nothing");
console.log("pause ok");
