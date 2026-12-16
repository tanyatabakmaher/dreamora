// Phone view of the down payment tables (extra expenses, ways to buy): one accordion card per row.
// The texts live in the tables; only the short price labels and icons are written here, by row order.
const P = {
  tax: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  scale: '<path d="M12 3v18M7 21h10M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a6 6 0 0 1 3 6"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
  brush: '<path d="M14 4l6 6-8 8-6-6zM6 12l-3 9 9-3"/>',
  home: '<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6"/>',
  build: '<path d="M4 21V5l8-2v18M12 9h8v12M2 21h20M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
};
const TABLES = {
  costs: [["דירה יחידה: פטור עד כ-1.98 מיליון ₪", "tax"], ["0.5% עד 1% + מע\"מ", "scale"], ["1% עד 2% + מע\"מ", "people"], ["כ-6,000 עד 8,000 ₪", "percent"],
    ["כ-4,500 ₪ יחד", "search"], ["מאות עד אלפי ₪", "doc"], ["תלוי בכם", "brush"]],
  ways: [["משלמים ביום החתימה", "home"], ["תשלומים לאורך הבנייה", "build"], ["הנחה של 20% עד 30%", "gift"], ["מימון עד 70%", "swap"]],
};
const svg = (d) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// sums, percents and periods get the card's color
const marked = (text) => text.replace(/(\d[\d,.]*%(?: עד \d[\d,.]*%)?|\d[\d,.]*(?: עד \d[\d,.]*)?(?: מיליון)?(?: ₪| חודשים| שנים))/g, "<strong>$1</strong>");

for (const [band, extra] of Object.entries(TABLES)) {
  const table = document.querySelector(`.band.${band} table.cmp`);
  if (!table) continue;
  const heads = [...table.tHead.rows[0].cells].map((c) => c.textContent.trim());
  const list = document.createElement("div");
  list.className = "tips-acc";
  [...table.tBodies[0].rows].forEach((row, n) => {
    const [pill, icon] = extra[n] || [];
    const id = `tb-${band}-${n}`;
    const item = document.createElement("div");
    item.className = "ta";
    item.style.setProperty("--k", getComputedStyle(row).getPropertyValue("--k") || "#5ccfe6");
    item.innerHTML =
      `<button type="button" class="ta-hd" aria-expanded="false" aria-controls="${id}">` +
      `<span class="ta-ic">${svg(P[icon] || "")}</span>` +
      `<span class="ta-tx"><b>${row.cells[0].innerHTML}</b>${pill ? `<span class="ta-pill">${pill}</span>` : ""}</span>` +
      `<span class="ta-ch">${svg('<path d="M6 9l6 6l6-6"/>')}</span></button>` +
      `<div class="ta-wr"><div class="ta-clip"><div class="ta-bd" id="${id}">` +
      [1, 2].map((i) => `<p><b>${heads[i]}</b><span>${marked(row.cells[i].textContent.trim())}</span></p>`).join("") +
      `</div></div></div>`;
    const button = item.firstElementChild;
    button.addEventListener("click", () => {
      button.setAttribute("aria-expanded", String(item.classList.toggle("open")));
    });
    list.append(item);
  });
  const wrap = table.closest(".table-wrap") || table;
  wrap.classList.add("has-acc");
  wrap.after(list);
}
