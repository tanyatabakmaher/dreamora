/* The new-baby page: what a baby costs before the birth and in the first year, what the state returns, and how much to save a month. */
import { money } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { cost } from "./model.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "new_baby" }, params)); };

const S = { order: 1, level: 1, car: 0, birth: 0, mb: 6, have: 0, mon: 1500, feed: 1, care: 2, start: 6, salary: 12000, paid: 15, unpaid: 0, cut: 0 };
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const range = (id, key) => $(id).addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); });
range("car-r", "car"); range("birth-r", "birth"); range("mb-r", "mb"); range("have-r", "have"); range("mon-r", "mon");
range("start-r", "start"); range("sal-r", "salary"); range("unp-r", "unpaid"); range("cut-r", "cut");
const seg = (id, key) => $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || b.disabled) return;
  S[key] = Number(b.dataset.v);
  /* a partial entitlement means 7 of the 15 weeks of leave are unpaid; the full one has none by default */
  if (key === "paid") S.unpaid = S.paid === 8 ? 7 : 0;
  started(); track(key + "_pick", { v: S[key] }); render();
});
seg("order", "order"); seg("level", "level"); seg("feed", "feed"); seg("care", "care"); seg("paid", "paid");

const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };
const pressed = (id, key) => document.querySelectorAll("#" + id + " button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S[key])));
const num = (n) => Math.round(n).toLocaleString("en-US");
const monthsWord = (m) => (m === 1 ? "חודש" : m === 2 ? "חודשיים" : m + " חודשים");

function render() {
  fill($("car-r"), S.car); fill($("birth-r"), S.birth); fill($("mb-r"), S.mb); fill($("have-r"), S.have); fill($("mon-r"), S.mon);
  fill($("start-r"), S.start); fill($("sal-r"), S.salary); fill($("unp-r"), S.unpaid); fill($("cut-r"), S.cut);
  $("car-v").textContent = money(S.car); $("birth-v").textContent = money(S.birth); $("mb-v").textContent = monthsWord(S.mb);
  $("have-v").textContent = money(S.have); $("mon-v").textContent = money(S.mon);
  $("start-v").textContent = "בן " + monthsWord(S.start); $("sal-v").textContent = money(S.salary);
  $("unp-v").textContent = S.unpaid + " שבועות"; $("cut-v").textContent = S.cut + "%";
  ["order", "level", "feed", "care", "paid"].forEach((k) => pressed(k, k));
  /* no childcare when the baby stays at home */
  $("start-r").disabled = S.care === 0;

  const c = cost(S), total = c.gross;
  $("o-total").textContent = money(total); $("st-total").textContent = money(c.before);
  $("o-before").textContent = money(c.before); $("o-run").textContent = money(c.running); $("o-lost").textContent = money(c.lost);
  $("b-b").style.width = total ? c.before / total * 100 + "%" : "0"; $("b-r").style.width = total ? c.running / total * 100 + "%" : "0"; $("b-l").style.width = total ? c.lost / total * 100 + "%" : "0";
  $("o-before-sub").textContent = "ציוד " + money(c.items) + (c.before > c.items ? ", רכב והוצאות לידה " + money(c.before - c.items) : "");
  $("o-run-sub").textContent = "חיתולים, האכלה ושונות " + money(c.diapers + c.extras + c.formula) + (c.care ? ", מסגרת " + money(c.care) + " ל-" + monthsWord(c.careMonths) : ", בלי מסגרת בשנה הראשונה");
  $("o-lost-sub").textContent = c.lost ? "שבועות ללא תשלום " + money(c.unpaid) + (c.hours ? ", צמצום משרה " + money(c.hours) : "") : "דמי הלידה מחליפים את השכר בשבועות המשולמים";
  $("o-off").textContent = money(c.offsets);
  $("o-off-sub").textContent = "מענק לידה " + money(c.grant) + " וקצבת ילדים " + money(c.allowance) + " ב-12 חודשים";
  $("o-net").textContent = money(c.net);
  $("o-net-sub").textContent = "בממוצע " + money(Math.round(c.net / 12)) + " בחודש בשנה הראשונה, כולל מה שצריך לפני הלידה.";

  /* saving up to the birth */
  const need = c.before, saved = S.mon * S.mb, haveShare = need ? Math.min(1, S.have / need) : 1, saveShare = need ? Math.min(1 - haveShare, saved / need) : 0;
  const covered = Math.min(1, haveShare + saveShare), short = Math.max(0, need - S.have - saved);
  const C = 2 * Math.PI * 84;
  const arc = (id, from, share) => { const e = $(id); e.setAttribute("stroke-dasharray", share * C + " " + C); e.setAttribute("stroke-dashoffset", String(-from * C)); e.style.opacity = share > 0 ? 1 : 0; };
  arc("arc-i", 0, haveShare); arc("arc-d", haveShare, saveShare);
  $("pct").textContent = Math.round(covered * 100) + "%";
  $("lg-i").textContent = money(Math.min(S.have, need)); $("lg-d").textContent = money(Math.round(saveShare * need));
  $("lg-r").textContent = money(Math.round(short));
  const now = new Date(), due = new Date(now.getFullYear(), now.getMonth() + S.mb, now.getDate()), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  $("o-days").textContent = num(Math.max(1, Math.round((due - today) / 864e5)));
  $("o-date").textContent = due.toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  $("o-when").innerHTML = short <= 0
    ? "בחיסכון של <b class=\"hl-m\">" + money(S.mon) + "</b> בחודש תגיעו לסכום <b class=\"hl-y\">לפני הלידה</b>."
    : "בחיסכון של <b class=\"hl-m\">" + money(S.mon) + "</b> בחודש יחסרו לכם <b class=\"hl-y\">" + money(Math.round(short)) + "</b> עד הלידה.";
  const perMonth = Math.max(0, Math.ceil((need - S.have) / S.mb / 50) * 50);
  const yearly = Math.max(0, Math.ceil((c.running + c.lost - c.offsets) / 12 / 50) * 50);
  $("o-need").innerHTML = perMonth > 0 ? "כדי לכסות את הכול עד הלידה צריך לשים בצד <b>" + money(perMonth) + "</b> בחודש. אחרי הלידה, השנה הראשונה מוסיפה בממוצע <b>" + money(yearly) + "</b> בחודש." : "הציוד מכוסה. אחרי הלידה, השנה הראשונה מוסיפה בממוצע <b>" + money(yearly) + "</b> בחודש.";
  const a = (id, v) => { const el = $(id); if (el) el.textContent = v; };
}
render();

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => track("signup_click", { place: a.dataset.signup })));
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $(a.dataset.go).scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); }));
let calcSeen = false, saveSeen = false, topSeen = true, endSeen = false;
function paintSticky() { $("sticky").classList.toggle("on", calcSeen && !saveSeen && !topSeen && !endSeen); }
if ("IntersectionObserver" in window) {
  new IntersectionObserver((es) => { calcSeen = es[0].isIntersecting; paintSticky(); }, { rootMargin: "0px 0px -30% 0px" }).observe($("calc-card"));
  new IntersectionObserver((es) => { saveSeen = es[0].isIntersecting; paintSticky(); }).observe($("save"));
  new IntersectionObserver((es) => { endSeen = es[0].isIntersecting; paintSticky(); }).observe(document.querySelector(".closing .btn"));
  new IntersectionObserver((es) => { topSeen = es[0].isIntersecting; paintSticky(); }).observe(document.querySelector(".intro .hero-cta"));
}
$("year").textContent = new Date().getFullYear();
mountCookieBar();
let viewSent = false;
const pageView = () => { if (!viewSent && window.gtag) { viewSent = true; track("page_view"); } };
pageView();
document.addEventListener("click", (e) => { if (e.target.closest(".cookie-yes")) pageView(); });
