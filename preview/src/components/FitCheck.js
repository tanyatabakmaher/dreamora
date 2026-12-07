/* The "שימו לב" part of a save popup, by what checkFit found. fitHtml() goes into the popup's text; wireFit() runs once it is shown.
   When the budget falls short, its numbers (the monthly saving, or income and expenses) are edited right there and "yes" stays off until they cover the goals. */
import { S } from "../strings.js";
import { esc } from "../lib/dom.js";
import { fmtAmountInput } from "../lib/format.js";
import { budgetField, numOf } from "./BudgetForm.js";

function fill(t, m) { return Object.keys(m).reduce(function (s, k) { return s.split("{" + k + "}").join(m[k]); }, t); }
function money(n) { return "\u20aa" + Math.round(n).toLocaleString("en-US"); }
/* kind: m = the monthly deposit / saving (mint), v = money still free or invested (violet), r = what is missing (red) */
function amount(n, kind) { return "<bdi><strong" + (kind ? ' class="fit-amt k-' + kind + '"' : "") + ">" + esc(money(n)) + "</strong></bdi>"; }

export function fitHtml(fit, budget) {
  if (!fit) return "";
  var text, extra = "", fields = "";
  if (fit.kind === "enough") text = fit.invest ? fill(esc(S["fit.enough.invest"]), { to: amount(fit.invest[1], "v"), from: amount(fit.invest[0], "v") }) : fill(esc(S["fit.enough"]), { left: amount(fit.left, "v") });
  else if (fit.kind === "raise") {
    text = fill(esc(S["fit.raise"]), { from: amount(fit.from, "m"), to: amount(fit.to, "m"), short: amount(fit.to - fit.from, "r") });
    fields = budgetField("fit-saving", "income", S["fit.saving"], "bd-income");
  } else {
    text = fill(esc(S["fit.short"]), { short: amount(fit.short, "r") });
    fields = budgetField("fit-income", "income", S["bd.income"], "bd-income") + budgetField("fit-expenses", "expenses", S["bd.expenses"], "bd-expenses");
  }
  if (fields) extra = '<span class="bd-form"><span class="bd-ledger">' + fields + '</span></span><span class="fit-state" id="fit-state" role="status"></span>';
  return '<span class="fit"><b class="fit-title">' + esc(S["fit.title"]) + '</b><span class="fit-text">' + text + "</span>" + extra + "</span>";
}

/* -> a function giving the budget to save once the answer is yes (null = the budget stays) */
export function wireFit(fit, budget, body, yes) {
  if (!fit || fit.kind === "enough") return function () { return null; };
  var state = body.querySelector("#fit-state"), raise = fit.kind === "raise";
  function field(id, value) { var i = body.querySelector(id); i.value = value ? fmtAmountInput(value) : ""; return i; }
  var inputs = raise ? [field("#fit-saving", fit.from)] : [field("#fit-income", budget.income), field("#fit-expenses", budget.expenses)];
  function left() { return raise ? numOf(inputs[0]) : Math.max(0, numOf(inputs[0]) - numOf(inputs[1])); }
  function paint() {
    var short = Math.ceil((raise ? fit.to : fit.required) - left()), ok = short <= 0;
    state.textContent = ok ? S["fit.ok"] : fill(S["fit.missing"], { amount: money(short) });
    state.className = "fit-state " + (ok ? "ok" : "neg");
    yes.disabled = !ok;
  }
  inputs.forEach(function (i) { i.addEventListener("input", function () { i.value = fmtAmountInput(i.value); paint(); }); });
  paint();
  return function () {
    if (raise) return Object.assign({}, budget, { saving: left(), savingManual: left() });
    return Object.assign({}, budget, { income: numOf(inputs[0]), expenses: numOf(inputs[1]), saving: left() });
  };
}
