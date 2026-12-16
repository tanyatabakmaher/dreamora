/* The sliding selection pill of the calculators' toggles (.tp-seg), the same movement as the budget page's toggle:
   one <i> that moves under the pressed button. The pages only set aria-pressed on the buttons; this follows it. */
function init(seg) {
  var ind = document.createElement("i");
  ind.className = "seg-ind still";
  ind.setAttribute("aria-hidden", "true");
  var first = true;
  function place() {
    if (ind.parentNode !== seg) seg.insertBefore(ind, seg.firstChild);
    var on = seg.querySelector('button[aria-pressed="true"]');
    if (!on || !on.offsetWidth) { ind.style.opacity = "0"; return; }
    ind.style.opacity = "1";
    ind.style.width = on.offsetWidth + "px";
    ind.style.height = on.offsetHeight + "px";
    ind.style.transform = "translate(" + on.offsetLeft + "px," + on.offsetTop + "px)";
    if (first) { first = false; requestAnimationFrame(function () { requestAnimationFrame(function () { ind.classList.remove("still"); }); }); }
  }
  new MutationObserver(place).observe(seg, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "disabled"] });
  if (window.ResizeObserver) new ResizeObserver(place).observe(seg);
  window.addEventListener("resize", place);
  place();
}
Array.prototype.forEach.call(document.querySelectorAll(".tp-seg"), init);
