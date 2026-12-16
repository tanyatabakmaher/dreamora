import { S } from "../strings.js";

/* A page opens in one piece: the app bar stays, the polaroid loader shows, and the page's content is built out of sight.
   done() waits (a short while at most) for the pictures, then shows the whole page at once. Use after the screen element exists and has its header. */
export function pageLoader(root, textKey) {
  var box = document.createElement("section");
  box.className = "goals-loader pg-loader"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
  box.innerHTML = '<div class="gl-stack" aria-hidden="true"><span class="gl-pol gl-p1"><i></i></span><span class="gl-pol gl-p2"><i></i></span><span class="gl-pol gl-p3"><i></i></span></div>' +
    '<p class="gl-text">' + S[textKey || "loading.page"] + '</p><div class="gl-dots" aria-hidden="true"><span></span><span></span><span></span></div>';
  root.classList.add("pg-loading");
  var first = root.firstElementChild;
  root.insertBefore(box, first && first.classList.contains("appbar") ? first.nextSibling : root.firstChild);
  var finished = false;
  function pics() {
    var wait = Array.prototype.filter.call(root.querySelectorAll("img"), function (i) { return !i.complete; }).map(function (i) {
      return new Promise(function (r) { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); });
    });
    return Promise.race([Promise.all(wait), new Promise(function (r) { setTimeout(r, 1500); })]);
  }
  return {
    done: function () {
      if (finished) return; finished = true;
      pics().then(function () {
        box.remove(); root.classList.remove("pg-loading"); root.classList.add("pg-in");
        setTimeout(function () { root.classList.remove("pg-in"); }, 400);
      });
    }
  };
}
