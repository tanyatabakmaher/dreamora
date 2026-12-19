/* The new-baby page, in two parts: what a baby costs until it is home (pregnancy, the birth, equipment) and the first year at home (running costs and income). */
import { money } from "../shared/lib/format.js";
import { cost, prep, purchases } from "./model.js";
import { takeHandoff } from "../../src/lib/calcHandoff.js";
import { restoreBaby } from "../shared/lib/restore.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "new_baby" }, params)); };

const DEFAULTS = { order: 1, level: 1, car: 0, birth: 0, wk: 14, mb: 6, have: 0, mon: 2000, tests: 1, mat: 1, course: 1, doula: 0, lact: 1, hotel: 0, event: 0, feed: 1, dia: 1, care: 2, start: 6, salary: 12000, paid: 15, unpaid: 0, cut: 0 };
/* the limits of every button and slider are the page's own: what the buttons offer and the sliders' ends */
function limitsFromPage() {
  const l = {};
  ["order", "level", "tests", "mat", "course", "doula", "lact", "hotel", "event", "feed", "dia", "care", "paid"].forEach((k) => { l[k] = { in: [...document.querySelectorAll("#" + k + " button")].map((b) => Number(b.dataset.v)) }; });
  ["car-r:car", "birth-r:birth", "have-r:have", "mon-r:mon", "start-r:start", "sal-r:salary", "unp-r:unpaid", "cut-r:cut", "wk-r:wk"].forEach((p) => {
    const [id, key] = p.split(":"), r = document.getElementById(id);
    l[key] = { min: Number(r.min), max: Number(r.max), step: Number(r.step) || 1 };
  });
  return l;
}
/* someone who came from the public new-baby page: their numbers, once */
let carried = null;
try { carried = takeHandoff("baby"); } catch (e) {}
let S;
try { S = carried ? restoreBaby(carried, DEFAULTS, limitsFromPage()) : Object.assign({}, DEFAULTS); } catch (e) { S = Object.assign({}, DEFAULTS); }
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const range = (id, key) => $(id).addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); });
["car-r:car", "birth-r:birth", "have-r:have", "mon-r:mon", "start-r:start", "sal-r:salary", "unp-r:unpaid", "cut-r:cut"].forEach((p) => { const [id, key] = p.split(":"); range(id, key); });
const mbOf = (wk) => Math.max(1, Math.ceil((40 - wk) * 7 / 30.44));
$("wk-r").addEventListener("input", (e) => { S.wk = Number(e.target.value); S.mb = mbOf(S.wk); started(); render(); });
const SEGS = ["order", "level", "tests", "mat", "course", "doula", "lact", "hotel", "event", "feed", "dia", "care", "paid"];
SEGS.forEach((k) => $(k).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  S[k] = Number(b.dataset.v);
  /* a partial entitlement means 7 of the 15 weeks of leave are unpaid; the full one has none by default */
  if (k === "paid") S.unpaid = S.paid === 8 ? 7 : 0;
  started(); track(k + "_pick", { v: S[k] }); render();
}));

/* the four stations of part 1: one panel at a time, with the subtotal on each tab */
function openStation(i, user) {
  document.querySelectorAll(".stn").forEach((t) => t.setAttribute("aria-selected", String(Number(t.dataset.st) === i)));
  document.querySelectorAll(".st-panel").forEach((p, n) => { p.hidden = n !== i; });
  if (user) { started(); track("station_open", { v: i }); }
}
document.querySelectorAll(".stn").forEach((t) => t.addEventListener("click", () => openStation(Number(t.dataset.st), true)));
document.querySelectorAll("[data-next]").forEach((b) => b.addEventListener("click", () => openStation(Number(b.dataset.next), true)));

const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };
const PRICE = /(ההערכה כאן\s+)?((?:כ-)?\d[\d,]*(?: עד \d[\d,]*)?[\s\u00a0\u200f]*₪)/g;
const rich = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(PRICE, (m, est, pr) => est ? est + '<b class="est">' + pr + "</b>" : "<b>" + pr + "</b>");
const pressed = (id) => { const sel = document.querySelectorAll("#" + id + " button"); let h = ""; sel.forEach((b) => { const on = Number(b.dataset.v) === S[id]; b.setAttribute("aria-pressed", String(on)); if (on && b.dataset.h) h = b.dataset.h; }); const el = document.querySelector('[data-for="' + id + '"]'); if (el) el.innerHTML = rich(h); };
const num = (n) => Math.round(n).toLocaleString("en-US");
const monthsWord = (m) => (m === 1 ? "חודש" : m === 2 ? "חודשיים" : m + " חודשים");
const RC = 2 * Math.PI * 84;
function ringSet(prefix, vals) {
  const tot = vals.reduce((a, b) => a + Math.max(0, b), 0) || 1, nz = vals.filter((v) => v > 0).length, gap = nz > 1 ? 3 : 0;
  let from = 0;
  vals.forEach((v, i) => { const e = $(prefix + i), share = Math.max(0, v) / tot, len = Math.max(0, share * RC - gap);
    e.setAttribute("stroke-dasharray", len + " " + RC); e.setAttribute("stroke-dashoffset", String(-(from * RC + gap / 2))); e.style.opacity = share > 0 ? 1 : 0; from += share; });
}
const pct = (v, t) => (t ? v / t * 100 + "%" : "0");

function render() {
  [["car-r", "car"], ["birth-r", "birth"], ["wk-r", "wk"], ["have-r", "have"], ["mon-r", "mon"], ["start-r", "start"], ["sal-r", "salary"], ["unp-r", "unpaid"], ["cut-r", "cut"]].forEach(([id, k]) => fill($(id), S[k]));
  $("car-v").textContent = money(S.car); $("birth-v").textContent = money(S.birth); $("wk-track").style.setProperty("--p", S.wk / 40 * 100 + "%"); $("wk-b").textContent = "שבוע " + S.wk; $("wk-r").setAttribute("aria-valuetext", "שבוע " + S.wk);
  $("have-v").textContent = money(S.have); $("mon-v").textContent = money(S.mon);
  $("start-v").textContent = "בן " + monthsWord(S.start); $("sal-v").textContent = money(S.salary);
  $("unp-v").textContent = S.unpaid + " שבועות"; $("cut-v").textContent = S.cut + "%";
  SEGS.forEach(pressed);
  /* no childcare when the baby stays at home */
  $("start-r").disabled = S.care === 0;
  $("h-level").textContent = "ציוד ברמה הזאת: " + money(purchases(S)) + " (הרשימה המפורטת למטה בדף).";

  /* part 1 */
  const p = prep(S), need = p.total;
  p.st.forEach((v, i) => { $("sv-" + i).textContent = money(v); $("a-r" + i).textContent = money(v); });
  ringSet("a-g", p.st);
  $("a-total").textContent = money(need);
  if (window.frameElement) window.frameElement.dataset.total = money(need); $("br-sum").textContent = money(need);
  $("p-grant").textContent = money(p.grant);

  const c = cost(S);
  const saved = S.mon * S.mb, haveShare = need ? Math.min(1, S.have / need) : 1, saveShare = need ? Math.min(1 - haveShare, saved / need) : 0;
  const covered = Math.min(1, haveShare + saveShare), short = Math.max(0, need - S.have - saved);
  const C = 2 * Math.PI * 84;
  const arc = (id, from, share) => { const e = $(id); e.setAttribute("stroke-dasharray", share * C + " " + C); e.setAttribute("stroke-dashoffset", String(-from * C)); e.style.opacity = share > 0 ? 1 : 0; };
  arc("arc-i", 0, haveShare); arc("arc-d", haveShare, saveShare);
  $("pct").textContent = Math.round(covered * 100) + "%";
  $("mc-pct").textContent = Math.round(covered * 100) + "%"; $("mc-fill").style.width = Math.round(covered * 100) + "%";
  $("lg-i").textContent = money(Math.min(S.have, need)); $("lg-d").textContent = money(Math.round(saveShare * need));
  $("lg-r").textContent = money(Math.round(short));
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), wkLeft = 40 - S.wk, due = new Date(today.getTime() + wkLeft * 7 * 86400000);
  const mY = (d) => d.toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  const left = Math.max(0, need - S.have), mths = left <= 0 ? 0 : Math.ceil(left / S.mon);
  const reach = new Date(now.getFullYear(), now.getMonth() + mths, now.getDate());
  const word = (n) => n === 1 ? "חודש" : n === 2 ? "חודשיים" : n + " חודשים";
  $("o-pre").textContent = mths === 0 ? "כבר" : "עוד";
  $("o-days").textContent = mths === 0 ? "✓" : mths > 120 ? "10+" : num(mths);
  $("o-unit").textContent = mths === 0 ? "יש הכול" : mths > 120 ? "שנים" : mths === 1 ? "חודש" : "חודשים";
  $("o-date").textContent = mths === 0 ? "היום" : mths > 120 ? "—" : mY(reach);
  $("o-due").textContent = mY(due);
  $("wk-left").innerHTML = wkLeft === 1 ? "שבוע אחד" : wkLeft + " <small>שבועות</small>"; $("wk-due").innerHTML = due.toLocaleDateString("he-IL", { day: "numeric", month: "long" }) + " <small>" + due.getFullYear() + "</small>";
  const gap = Math.abs(mths - S.mb);
  $("o-when").innerHTML = mths === 0
    ? "יש כבר בצד את כל הסכום, <b class=\"hl-y\">" + word(S.mb) + " לפני הלידה</b>."
    : mths > 120 ? "בחיסכון של <b class=\"hl-m\">" + money(S.mon) + "</b> בחודש ייקח יותר מ-10 שנים להגיע לסכום."
    : mths <= S.mb
      ? "בחיסכון של <b class=\"hl-m\">" + money(S.mon) + "</b> בחודש הסכום המלא יהיה בצד ב<b class=\"hl-y\">" + mY(reach) + "</b>" + (gap ? ", " + word(gap) + " לפני הלידה." : ", ממש לפני הלידה.")
      : "בחיסכון של <b class=\"hl-m\">" + money(S.mon) + "</b> בחודש הסכום המלא יהיה בצד רק ב<b class=\"hl-y\">" + mY(reach) + "</b>, " + word(gap) + " אחרי הלידה. עד הלידה יחסרו <b class=\"hl-y\">" + money(Math.round(short)) + "</b>.";
  const perMonth = Math.max(0, Math.ceil((need - S.have) / S.mb / 50) * 50);
  const yearly = Math.max(0, Math.ceil(c.net / 12 / 50) * 50);
  $("o-need").innerHTML = perMonth > 0 ? "כדי לכסות הכול עד שהתינוק בבית צריך לשים בצד <b>" + money(perMonth) + "</b> בחודש." : "החלק הראשון מכוסה.";

  /* part 2 */
  const food = c.diapers + c.extras + c.formula, sal12 = S.salary * 12, mat = Math.min(sal12, Math.round(sal12 * S.paid / 52)), work = Math.max(0, sal12 - mat - c.lost);
  const careName = (document.querySelector("#care [aria-pressed=true]") || {}).textContent || "מסגרת";
  ringSet("b-g", [c.diapers, c.formula + c.extras, c.care]); ringSet("i-g", [work, mat, c.lost]);
  $("o-total").textContent = money(c.running); $("e-dia").textContent = money(c.diapers); $("e-food").textContent = money(c.formula + c.extras);
  $("e-care-n").textContent = c.care ? careName + ", " + monthsWord(c.careMonths) : "בלי מסגרת בשנה הראשונה"; $("e-care").textContent = money(c.care);
  $("i-mid").textContent = money(c.lost); $("i-work").textContent = money(work); $("i-mat").textContent = money(mat); $("i-lostv").textContent = money(c.lost);
  $("o-run").textContent = money(c.running); $("o-lost").textContent = money(c.lost);
  $("o-lost-sub").innerHTML = rich(c.lost ? "שבועות ללא תשלום " + money(c.unpaid) + (c.hours ? ", צמצום משרה " + money(c.hours) : "") : "דמי הלידה מחליפים את השכר בשבועות המשולמים, אז לא נפגע שכר.");
  $("unp-h").innerHTML = rich("כל שבוע ללא תשלום עולה כ-" + money(Math.round(S.salary * 12 / 52 / 10) * 10) + " משכר של " + money(S.salary) + " בחודש.");
  $("cut-h").innerHTML = rich(S.cut ? "צמצום של " + S.cut + "% אחרי החזרה עולה כ-" + money(c.hours) + " בשנה הראשונה." : "בלי צמצום, השכר אחרי החזרה לעבודה נשמר במלואו.");
  $("o-off").textContent = money(c.allowance); $("o-net").textContent = money(c.net);
  $("o-net-sub").innerHTML = rich("בממוצע " + money(Math.round(c.net / 12)) + " בחודש.");
  $("t-a").textContent = money(need); $("t-b").textContent = money(c.net); $("t-all").textContent = money(need + c.net);
  { const net = Math.max(0, c.net), sh = need / ((need + net) || 1) * 100;
    $("t-bar").style.setProperty("--p", sh + "%"); $("t-s1").hidden = !(need > 0);
    $("t-bar").setAttribute("aria-label", "עד הלידה " + money(need) + ", השנה הראשונה " + money(c.net) + ", ביחד " + money(need + c.net)); }
  $("t-line").innerHTML = "בשנה הראשונה בבית: <b class=\"hl-m\">" + money(Math.round(c.net / 12)) + "</b> בחודש בממוצע.";
  $("t-note").innerHTML = rich(yearly > 0 ? "ועוד " + money(perMonth) + " בחודש עד הלידה, כדי להגיע אליה מוכנים." : "");
}
/* "create a goal from this calculation": the app (the page around this frame) gets the numbers of the pressed button and opens its goal form with them */
function goalData(kind) {
  const need = prep(S).total, c = cost(S), basket = Number(($("nb-total") || {}).textContent?.replace(/\D/g, "")) || 0;
  const target = { birth: need, total: need + Math.max(0, c.net), items: basket, cushion: c.lost, car: S.car }[kind];
  /* what the visitor already has and saves a month belongs to the two calculators only, not to the side goals lower on the page */
  const main = kind === "birth" || kind === "total";
  return { calc: "baby_" + kind, target: target || 0, initial: main ? S.have : 0, monthly: main ? S.mon : 0 };
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-goal]");
  if (!b || !window.frameElement) return;
  track("calc_goal_click", { place: b.dataset.goal });
  window.frameElement.dispatchEvent(new window.parent.CustomEvent("calc-goal", { detail: goalData(b.dataset.goal) }));
});

openStation(0, false);
render();

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));
/* personal equipment basket: tick items, press a price to pick its level */
(() => {
  const rows = [...document.querySelectorAll(".needs tr[data-row]")];
  if (!rows.length) return;
  const MUST = [1, 5];
  const NAMES = ["עגלה", "סלקל", "מיטה", "שידה", "אמבטיה", "בגדים"];
  const price = rows.map((r) => [...r.querySelectorAll(".pc")].map((b) => Number(b.textContent.replace(/,/g, ""))));
  const START = [1, 2, 1, 0, 0, 1];
  const E = rows.map((_, i) => ({ on: true, lv: START[i] }));
  const bar = $("nb-bar");
  function paint() {
    let total = 0, n = 0;
    bar.innerHTML = "";
    rows.forEach((r, i) => {
      const e = E[i];
      r.classList.toggle("off", !e.on);
      r.querySelector(".ck-in").checked = e.on;
      r.querySelectorAll(".pc").forEach((b) => b.setAttribute("aria-pressed", String(e.on && Number(b.dataset.l) === e.lv)));
      if (!e.on) return;
      const v = price[i][e.lv]; total += v; n++;
      const s = document.createElement("span"); s.style.flex = String(v); s.style.background = r.dataset.k; bar.appendChild(s);
    });
    $("nb-total").textContent = money(total);
    $("nb-n").textContent = n === rows.length ? "הסל שלך, כל " + n + " הפריטים" : "הסל שלך, " + n + " מתוך " + rows.length + " פריטים";
    const miss = MUST.filter((i) => !E[i].on).map((i) => NAMES[i]);
    const m = $("nb-must");
    m.className = "nb-must " + (miss.length ? "warn" : "ok");
    m.textContent = miss.length ? "חסר בסל: " + miss.join(", ") : "החובה מכוסה";
  }
  rows.forEach((r, i) => {
    r.querySelector(".ck-in").addEventListener("change", (ev) => { E[i].on = ev.target.checked; paint(); track("needs_basket", { item: i, on: E[i].on }); });
    r.querySelectorAll(".pc").forEach((b) => b.addEventListener("click", () => { E[i].on = true; E[i].lv = Number(b.dataset.l); paint(); track("needs_basket", { item: i, level: E[i].lv }); }));
  });
  paint();
})();

/* phone accordions: table rows, the three card lists and long notes. They apply only on phones and only when this script runs, so the content stays plain without it */
(function () {
  const mq = matchMedia("(max-width: 599px)");
  document.documentElement.classList.add("js-acc");
  const CHEV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6l6 -6"/></svg>';
  const flip = (el, btn) => { const on = !el.classList.contains("open"); el.classList.toggle("open", on); if (btn) btn.setAttribute("aria-expanded", String(on)); };
  document.querySelectorAll(".cmp").forEach((t) => t.querySelectorAll("tbody tr").forEach((tr, i) => {
    const btn = tr.querySelector(".rw-ch");
    if (i === 0) { tr.classList.add("open"); btn.setAttribute("aria-expanded", "true"); }
    tr.addEventListener("click", (e) => {
      if (!mq.matches) return;
      const td = e.target.closest("td");
      if (td && !(t.classList.contains("acc-p") && td === tr.querySelector("td"))) return;
      flip(tr, btn);
    });
  }));
  document.querySelectorAll(".six").forEach((ul) => ul.querySelectorAll("li").forEach((li, i) => {
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "rw-ch"; btn.setAttribute("aria-label", "הצגת הפרטים"); btn.setAttribute("aria-expanded", i === 0 ? "true" : "false"); btn.innerHTML = CHEV;
    li.appendChild(btn); if (i === 0) li.classList.add("open");
    li.addEventListener("click", (e) => { if (!mq.matches || e.target.closest(".ds")) return; flip(li, btn); });
  }));
  document.querySelectorAll(".note, .disc").forEach((p) => {
    if (p.textContent.length < 120) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "note-tg"; b.setAttribute("aria-expanded", "false");
    b.innerHTML = "<span>" + (p.classList.contains("disc") ? "איך חישבנו והסתייגויות" : "מקורות והסתייגויות") + "</span>" + CHEV;
    p.classList.add("acc-note"); p.before(b);
    b.addEventListener("click", () => flip(p, b));
  });
})();
