/* The "שימו לב" part of a save popup, by what checkFit found. fitHtml() goes into the popup's text; wireFit() runs once it is shown.
   With income and expenses that fall short, the two numbers are edited right there and "yes" stays off until they cover the goals. */
import { S } from "../strings.js";
import { esc } from "../lib/dom.js";
import { fmtAmountInput } from "../lib/format.js";
import { budgetField, numOf } from "./BudgetForm.js";

function fill(t, m) { return Object.keys(m).reduce(function (s, k) { return s.split("{" + k + "}").join(m[k]); }, t); }
function money(n) { return "\u20aa" + Math.round(n).toLocaleString("en-US"); }
function amount(n) { return "<bdi><strong>" + esc(money(n)) + "</strong></bdi>"; }

export function fitHtml(fit, budget) {
  if (!fit) return "";
  var text, extra = "";
  if (fit.kind === "enough") text = fit.invest ? fill(esc(S["fit.enough.invest"]), { to: amount(fit.invest[1]), from: amount(fit.invest[0]) }) : fill(esc(S["fit.enough"]), { left: amount(fit.left) });
  else if (fit.kind === "raise") text = fill(esc(S["fit.raise"]), { from: amount(fit.from), to: amount(fit.to) });
  else {
    text = fill(esc(S["fit.short"]), { short: amount(fit.short) });
    extra = '<span class="bd-form"><span class="bd-ledger">' + budgetField("fit-income", "income", S["bd.income"], "bd-income") + budgetField("fit-expenses", "expenses", S["bd.expenses"], "bd-expenses") +
      '</span></span><span class="fit-state" id="fit-state" role="status"></span>';
  }
  return '<span class="fit"><b class="fit-title">' + esc(S["fit.title"]) + '</b><span class="fit-text">' + text + "</span>" + extra + "</span>";
}

/* -> a function giving the budget to save once the answer is yes (null = the budget stays) */
export function wireFit(fit, budget, body, yes) {
  if (!fit || fit.kind === "enough") return function () { return null; };
  if (fit.kind === "raise") return function () { return fit.budget; };
  var income = body.querySelector("#fit-income"), expenses = body.querySelector("#fit-expenses"), state = body.querySelector("#fit-state");
  income.value = budget.income ? fmtAmountInput(budget.income) : ""; expenses.value = budget.expenses ? fmtAmountInput(budget.expenses) : "";
  function left() { return Math.max(0, numOf(income) - numOf(expenses)); }
  function paint() {
    var short = Math.ceil(fit.required - left()), ok = short <= 0;
    state.textContent = ok ? S["fit.ok"] : fill(S["fit.missing"], { amount: money(short) });
    state.className = "fit-state " + (ok ? "ok" : "neg");
    yes.disabled = !ok;
  }
  [income, expenses].forEach(function (i) { i.addEventListener("input", function () { i.value = fmtAmountInput(i.value); paint(); }); });
  paint();
  return function () { return Object.assign({}, budget, { income: numOf(income), expenses: numOf(expenses), saving: left() }); };
}
