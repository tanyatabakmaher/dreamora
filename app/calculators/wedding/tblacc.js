// Phone view of the wedding tables (venue types, extra expenses, wedding types): one accordion card per row.
// The texts live in the tables; only the short price labels and icons are written here, by row order.
const P = {
  hall: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 10h.01M15 10h.01"/>',
  tree: '<path d="M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4"/>',
  star: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.7 6.7 19.6l1.1-6L3.4 9.4l6-.8z"/>',
  home: '<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  flower: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5a3 3 0 1 0-3-3M12 9.5a3 3 0 1 1 3-3M9.5 12a3 3 0 1 0-3 3M14.5 12a3 3 0 1 1 3 3M12 14.5V21"/>',
  glass: '<path d="M5 4h14l-7 8zM12 12v8M8 20h8"/>',
  dress: '<path d="M9 3l3 3 3-3M9 3l1 7-5 11h14L14 10l1-7M10 10h4"/>',
  brush: '<path d="M14 4l6 6-8 8-6-6zM6 12l-3 9 9-3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  plane: '<path d="M10 14L3 11l1-2 8 1 5-6c2-2 4 0 2 2l-6 5 1 8-2 1-3-7-4 3v3l-2-4z"/>',
};
const TABLES = {
  halls: [["200 עד 350 ₪ למנה", "hall"], ["300 עד 550 ₪ למנה", "tree"], ["500 עד 900 ₪ ומעלה למנה", "star"], ["250 עד 600 ₪ למנה + השכרה", "home"]],
  costs: [["10,000 עד 20,000 ₪", "camera"], ["5,000 עד 15,000 ₪", "music"], ["5,000 עד 18,000 ₪", "flower"], ["עד כ-15,000 ₪", "glass"], ["שמלה 4,000 עד 12,000 ₪", "dress"],
    ["1,500 עד 5,000 ₪", "brush"], ["הזמנות 1,000 עד 3,000 ₪", "mail"], ["אגרת רישום 844 ₪", "doc"], ["2,000 עד 7,000 ₪", "gift"]],
  types: [["90,000 עד 150,000 ₪", "hall"], ["130,000 עד 220,000 ₪", "tree"], ["15,000 עד 50,000 ₪", "home"], ["378 עד 540 ₪ למנה", "sun"], ["2,000 עד 3,000 ₪ לאורח", "plane"]],
};
const svg = (d) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// sums, percents and guest counts get the card's color
const marked = (text) => text.replace(/(\d[\d,]*(?: עד (?:כ-)?\d[\d,]*)?(?: ₪(?: ומעלה)?(?: למנה| לאורח)?|%| אורחים| מנות))/g, "<strong>$1</strong>");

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
