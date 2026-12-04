/* Does a goal's new monthly deposit fit the monthly saving? Pure.
   -> null (nothing to check: no budget, or the deposit does not go up), or
      { kind: "enough", left, invest: [before, after] | null }  the saving covers it, the budget stays;
      { kind: "raise", from, to, budget }                       "חיסכון חודשי": the saving goes up by what is missing;
      { kind: "short", required, short }                        income and expenses: the user has to change them first. */
import { depositOf } from "./calc.js";
import { summarize, investDeposit, budgetGoals } from "./budget.js";

export function checkFit(budget, goals, goal, today) {
  if (!budget || !(budget.saving > 0 || budget.income > 0 || budget.expenses > 0)) return null;
  var list = goals || [], old = list.filter(function (g) { return g.id === goal.id; })[0];
  if (goal.fromOthers || (goal.myRole && goal.myRole !== "owner") || (old && old.myRole && old.myRole !== "owner")) return null;
  if (!(Number(depositOf(Object.assign({}, old, goal))) > (old ? Number(depositOf(old)) || 0 : 0))) return null;
  var next = old ? list.map(function (g) { return g.id === goal.id ? Object.assign({}, g, goal) : g; }) : list.concat([goal]);
  if (!budgetGoals(next, today).some(function (g) { return g.id === goal.id; })) return null;
  var a = summarize(budget, list, today), z = summarize(budget, next, today), short = z.required - z.saving;
  if (short <= 0) {
    var from = investDeposit(a, budget), to = investDeposit(z, budget);
    return { kind: "enough", left: -short, invest: budget.investTrack && from !== to ? [from, to] : null };
  }
  if (budget.mode !== "ie") return { kind: "raise", from: z.saving, to: z.required, budget: Object.assign({}, budget, { saving: z.required, savingManual: z.required }) };
  return { kind: "short", required: z.required, short: short };
}
