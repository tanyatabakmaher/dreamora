import { esc } from "../../lib/dom.js";

/* Success: a message in the middle of the screen that leaves by itself. With a goal it is a taped polaroid of the goal, otherwise a small pill.
   It never blocks: a tap anywhere closes it and still does what it does. */
var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
var okTimer, okEl;
function closeSuccess() { clearTimeout(okTimer); document.removeEventListener("pointerdown", closeSuccess, true); if (okEl) okEl.className = "ok-pop"; if (okEl) okEl.innerHTML = ""; }
export function showSuccess(text, goal) {
  if (!okEl) { okEl = document.createElement("div"); okEl.className = "ok-pop"; okEl.setAttribute("role", "status"); document.body.appendChild(okEl); }
  closeSuccess();
  var ok = '<span class="ok-mark">' + CHECK + "</span>";
  var pic = goal && (goal.image ? '<img src="' + esc(String(goal.image).replace(/^pics\/icons\/(goal-\d+\.webp)$/, "pics/cards/$1")) + '" alt="">' : '<span class="ok-emoji" aria-hidden="true">' + esc(goal.emoji || "🎯") + "</span>");
  okEl.innerHTML = goal
    ? '<div class="ok-photo"><span class="ok-tape" aria-hidden="true"></span><div class="ok-pic">' + pic + ok + "</div><b>" + esc(text) + "</b><span>" + esc(goal.name) + "</span></div>"
    : '<div class="ok-pill">' + ok + "<b><i>" + esc(text) + "</i></b></div>";
  okEl.className = "ok-pop show " + (goal ? "with-photo" : "plain");
  document.addEventListener("pointerdown", closeSuccess, true);
  okTimer = setTimeout(closeSuccess, goal ? 2800 : 2200);
}

/* One shared toast element: <div class="toast" id="toast" role="status" hidden>. */
var timer;
/* kind: "error" (default) or "success". */
export function showToast(text, kind) {
  var el = document.getElementById("toast");
  if (!el) return;
  el.textContent = text; el.hidden = false;
  el.classList.toggle("success", kind === "success");
  clearTimeout(timer);
  timer = setTimeout(function () { el.hidden = true; }, 6000);
}
