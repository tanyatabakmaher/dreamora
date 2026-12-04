/* The text of the pause / continue popup: the goal, what happens to the money each month, and (when continuing without enough free money) the "שימו לב" part. */
import { S } from "../strings.js";
import { esc } from "../lib/dom.js";
import { computeGoal } from "../lib/calc.js";
import { fmtDate } from "../lib/format.js";
import { summarize, investRoom } from "../lib/budget.js";
import { fitHtml } from "./FitCheck.js";

function money(n) { return "\u20aa" + Math.round(n).toLocaleString("en-US"); }
function row(label, from, to) { return '<span class="fu-cf-row"><span>' + esc(label) + "</span><span>" + (from ? "<del><bdi>" + esc(from) + "</bdi></del> \u2190 " : "") + "<b><bdi>" + esc(to) + "</bdi></b></span></span>"; }
function picture(g) { return g.image ? '<img src="' + esc(g.image) + '" alt="">' : '<span aria-hidden="true">' + esc(g.emoji || "🎯") + "</span>"; }

/* goal = as it is now, next = after the change; budget may be null (then the free-money row is left out) */
export function pauseHtml(goal, next, goals, budget, fit, today) {
  var resume = !!goal.pausedAt, now = computeGoal(goal, today), after = computeGoal(next, today);
  var sub = resume ? esc(S["fu.cf.date"]) + " " + (after.targetDate ? fmtDate(after.targetDate) : "—")
    : "<bdi>" + esc(S["pause.deposit"].replace("{amount}", money(goal.monthlyDeposit || 0))) + "</bdi>";
  var rows = row(S[resume ? "resume.invest" : "pause.back"], "", (resume ? "" : "+ ") + money(goal.monthlyDeposit || 0));
  if (budget && budget.saving > 0) {
    var changed = goals.map(function (g) { return g.id === goal.id ? next : g; });
    var b = fit && fit.kind === "raise" ? fit.budget : budget;
    /* with income and expenses that fall short, the amount depends on what is typed below */
    if (!(fit && fit.kind === "short")) rows += row(S["pause.free"], money(investRoom(summarize(budget, goals, today))), money(investRoom(summarize(b, changed, today))));
  }
  rows += row(S[resume ? "resume.kept" : "pause.kept"], "", money(now.balance));
  return '<span class="fu-cf-goal"><span class="fu-pic">' + picture(goal) + "</span><span><b>" + esc(goal.name) + "</b><span>" + sub + "</span></span></span>" +
    '<span class="fu-cf-rows">' + rows + "</span>" + (fit && fit.kind !== "enough" ? fitHtml(fit, budget) : "") +
    '<span class="fu-cf-note">' + esc(S[resume ? "resume.note" : "pause.note"]) + "</span>";
}
