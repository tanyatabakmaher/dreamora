// Phone view of "when does the money arrive": a timeline accordion, built from the steps list
// (the texts live in the list; only the short labels are written here).
const steps = document.querySelector(".band.when ol.steps");
if (steps) {
  const short = ["הנתונים מופיעים באזור האישי", "מימוש רק למטרות מוכרות", "המענק מגיע לבנק", "היתרה עוברת לחשבון"];
  const colors = ["#5ccfe6", "#7be0c0", "#5fb0ff", "#b79cff"];
  const chevron = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6l6-6"/></svg>';
  const list = document.createElement("div");
  list.className = "when-acc";
  [...steps.children].forEach((li, n) => {
    const item = document.createElement("div");
    item.className = "wa";
    item.style.setProperty("--k", colors[n % colors.length]);
    item.innerHTML =
      `<button type="button" class="wa-hd" aria-expanded="false" aria-controls="wa-${n}">` +
      `<span class="wa-n">${n + 1}</span>` +
      `<span class="wa-tx"><b>${li.querySelector("b").innerHTML}</b>${short[n] ? `<span class="wa-pill">${short[n]}</span>` : ""}</span>` +
      `<span class="wa-ch">${chevron}</span></button>` +
      `<div class="wa-wr"><div class="wa-clip"><div class="wa-bd" id="wa-${n}">${li.querySelector("span").innerHTML}</div></div></div>`;
    const button = item.firstElementChild;
    button.addEventListener("click", () => {
      const open = item.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
    });
    list.append(item);
  });
  steps.after(list);
}
