// Phone view of "when is it cheap to marry": accordion cards built from the tips list.
// The texts live in the list; only the short labels are written here, matched by the tip's title.
const tips = document.querySelector(".band.cheap ul.six");
if (tips) {
  const short = {
    "אמצע השבוע": "כ-14,000 ₪ פחות ל-250 מנות",
    "חורף": "כ-19,000 ₪ פחות ל-250 מנות",
    "שישי בצהריים": "לא תמיד זול יותר",
    "גמישות בתאריך": "שואלים על תאריכים פנויים",
    "אותה הצעה, כמה תאריכים": "אותן מנות, תאריכים שונים",
    "שעות וכללים": "חופה, שעת סיום, כשרות",
  };
  // sums and portion counts get the card's color
  const marked = (text) => text.replace(/(\d[\d,]*(?: עד \d[\d,]*)? ₪(?: למנה)?|\d+ מנות)/g, "<strong>$1</strong>");
  const chevron = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6l6-6"/></svg>';
  const list = document.createElement("div");
  list.className = "tips-acc";
  [...tips.children].forEach((li, n) => {
    const title = li.querySelector("b").textContent.trim();
    const item = document.createElement("div");
    item.className = "ta";
    item.style.setProperty("--k", li.style.getPropertyValue("--k"));
    item.innerHTML =
      `<button type="button" class="ta-hd" aria-expanded="false" aria-controls="ta-${n}">` +
      `<span class="ta-ic">${li.querySelector("svg").outerHTML}</span>` +
      `<span class="ta-tx"><b>${title}</b>${short[title] ? `<span class="ta-pill">${short[title]}</span>` : ""}</span>` +
      `<span class="ta-ch">${chevron}</span></button>` +
      `<div class="ta-wr"><div class="ta-clip"><div class="ta-bd" id="ta-${n}">${marked(li.querySelector(".ds").textContent)}</div></div></div>`;
    const button = item.firstElementChild;
    button.addEventListener("click", () => {
      button.setAttribute("aria-expanded", String(item.classList.toggle("open")));
    });
    list.append(item);
  });
  tips.after(list);
}
