// Phone view of the grant vs deposit comparison: one accordion card per question.
// Built from the table, so the texts and amounts live in one place (the table).
const table = document.querySelector(".band.diff table.cmp");
if (table) {
  const icon = (d) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const rows = [...table.tBodies[0].rows];
  const text = (row, i) => row.cells[i].textContent.trim();
  const sum = (row) => [1, 2].reduce((t, i) => t + Number(text(row, i).replace(/[^\d]/g, "")), 0);
  const cards = [
    { color: "#5ccfe6", short: () => "כסף חופשי מול חיסכון נפרד", icon: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01"/>' },
    { color: "#f5c26b", short: () => "מענק: תוך 60 יום", icon: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 11h16"/>' },
    { color: "#ff9ec7", short: () => "כל שימוש מול שש מטרות", icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>' },
    { color: "#b79cff", short: () => "הפיקדון נפתח לכל שימוש", icon: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>' },
    { color: "#7be0c0", title: "כמה מקבלים", short: (row) => `${text(row, 0)}: כ-${sum(row).toLocaleString("en-US")} ₪`, icon: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3 3 7 3s7-1.3 7-3"/>' },
  ];
  const list = document.createElement("div");
  list.className = "diff-acc";
  rows.forEach((row, n) => {
    const c = cards[n];
    if (!c) return;
    const card = document.createElement("div");
    card.className = "da";
    card.style.setProperty("--k", c.color);
    card.innerHTML =
      `<button type="button" class="da-hd" aria-expanded="false" aria-controls="da-${n}">` +
      `<span class="da-ic">${icon(c.icon)}</span>` +
      `<span class="da-tx"><b>${c.title || text(row, 0)}</b><span class="da-pill">${c.short(row)}</span></span>` +
      `<span class="da-ch">${icon('<path d="M6 9l6 6l6-6"/>')}</span></button>` +
      `<div class="da-wr"><div class="da-clip"><div class="da-bd" id="da-${n}">` +
      `<p><b class="da-grant">מענק שחרור</b><span>${text(row, 1)}</span></p>` +
      `<p><b class="da-dep">פיקדון אישי</b><span>${text(row, 2)}</span></p></div></div></div>`;
    const button = card.firstElementChild;
    button.addEventListener("click", () => {
      const open = card.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
    });
    list.append(card);
  });
  table.closest(".table-wrap").after(list);
}
