// Merges "איך מגיעים להון עצמי?" and the "מה חשוב לדעת" steps into three category columns.
// All text is read from the existing lists in the HTML. On a phone every item starts closed.
const ideas = document.querySelector(".band.ideas");
const when = document.querySelector(".band.when");
const six = ideas?.querySelectorAll("ul.six > li");
const steps = when?.querySelectorAll("ol.steps > li");

const ICONS = {
  save: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  army: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  bank: '<path d="M3 21h18M4 10h16L12 4zM6 10v8M10 10v8M14 10v8M18 10v8"/>',
  warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  tag: '<path d="M3 12V3h9l9 9-9 9zM8 8h.01"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
};

if (six?.length === 6 && steps?.length === 4) {
  const title = (li) => li.querySelector("b").textContent;
  const body = (li) => li.querySelector("b").nextElementSibling.innerHTML;
  const item = (li) => [title(li), body(li)];
  const bank = body(steps[0]).replace("שנמוכה מהשוק.", "שנמוכה מהשוק, לזכאים שאין להם דירה.");
  const gift = `${body(steps[1])} אם ההורים נותנים הלוואה ולא מתנה, המשכנתא שתאושר תהיה קטנה יותר.`;
  const groups = [
    ["כסף שמצטבר להון", "#5ccfe6", [
      ["save", "#3fc1de", item(six[0])],
      ["army", "#7ed8ec", [title(six[1]), body(steps[3])]],
      ["gift", "#bdeaf5", [title(steps[1]), gift]],
    ]],
    ["הלוואות", "#b79cff", [
      ["bank", "#a988ff", [title(steps[0]), bank]],
      ["warn", "#d3c3ff", item(steps[2])],
    ]],
    ["מקטינים את הסכום שצריך", "#f5c26b", [
      ["tag", "#f2b552", item(six[4])],
      ["pin", "#f9dba3", item(six[5])],
    ]],
  ];

  const wide = matchMedia("(min-width: 600px)").matches;
  let n = 0;
  const row = ([icon, color, [name, html]], open) => {
    const id = `eqm-${++n}`;
    return `<div class="eqm-item${open ? " open" : ""}" style="--k:${color}">
      <h4><button type="button" aria-expanded="${open}" aria-controls="${id}">
        <span class="eqm-ic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[icon]}</svg></span>
        <span class="eqm-name">${name}</span><span class="eqm-sign" aria-hidden="true"></span>
      </button></h4>
      <div class="eqm-bd" id="${id}"><div><p>${html}</p></div></div>
    </div>`;
  };

  const box = document.createElement("div");
  box.className = "eqm";
  box.innerHTML = `<h3 class="eqm-sub">${when.querySelector("h2").textContent}</h3>
    <div class="eqm-cols">${groups.map(([name, color, items]) => `<div class="eqm-col" style="--g:${color}">
      <h3><i aria-hidden="true"></i>${name}</h3>${items.map((it, i) => row(it, wide && i === 0)).join("")}</div>`).join("")}</div>`;
  ideas.querySelector("ul.six").after(box);
  const extra = when.querySelector("p.next");
  if (extra) {
    const copy = extra.cloneNode(true);
    copy.classList.add("eqm-next");
    ideas.append(copy);
  }
  box.addEventListener("click", (e) => {
    const btn = e.target.closest("button[aria-controls]");
    if (!btn) return;
    const open = btn.closest(".eqm-item").classList.toggle("open");
    btn.setAttribute("aria-expanded", open);
  });
  ideas.classList.add("merged");
  when.classList.add("merged");
}
