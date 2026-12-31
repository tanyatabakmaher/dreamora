/* The down-payment page: how much equity a first apartment needs, what the closing costs are, and when saving reaches it. */
import { money } from "../app/src/lib/format.js";
import { saveHandoff } from "../app/src/lib/calcHandoff.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "down_payment" }, params)); };

/* 2026 single-apartment purchase tax brackets (frozen until January 2028): [upper limit, rate] */
export const TAX = [[1978745, 0], [2347040, 0.035], [6055070, 0.05], [20183565, 0.08], [Infinity, 0.10]];
export const EQUITY = 0.25; /* a bank may finance up to 75% of a single apartment */
export const VAT = 1.18;
export function purchaseTax(price) {
  let tax = 0, lo = 0;
  for (const [hi, rate] of TAX) { if (price > lo) tax += (Math.min(price, hi) - lo) * rate; lo = hi; }
  return Math.round(tax);
}
export function closing(price, contractor, broker) {
  const law = contractor ? 6000 : Math.round(price * 0.0075 * VAT);
  const br = !contractor && broker ? Math.round(price * 0.015 * VAT) : 0;
  const tax = purchaseTax(price), cons = 7500, appr = 4500;
  return { tax, law, broker: br, cons, appr, sum: tax + law + br + cons + appr };
}

export const RATE = 0.049; /* an average fixed, non-indexed rate quoted in 2026 */
export function monthly(amount, years, rate = RATE) { const i = rate / 12, n = years * 12; return Math.round(amount * i / (1 - Math.pow(1 + i, -n))); }
const S = { price: 2000000, have: 0, mon: 3000, contractor: 0, broker: 1, years: 30 };
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const range = (id, key) => $(id).addEventListener("input", (e) => { S[key] = Number(e.target.value); started(); render(); });
range("price-r", "price"); range("have-r", "have"); range("mon-r", "mon");
const seg = (id, key) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; S[key] = Number(b.dataset.v); started(); track(key + "_pick", { v: S[key] }); render(); });
const chips = (id, attr, key) => $(id).addEventListener("click", (e) => { const c = e.target.closest("button"); if (!c) return; S[key] = Number(c.dataset[attr]); started(); track(key + "_chip", { v: S[key] }); render(); });
chips("city-chips", "p", "price"); chips("mon-chips", "m", "mon");
seg("kind", "contractor"); seg("broker", "broker"); seg("years", "years");

const fill = (r, v) => { r.value = v; r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%"); };
function whenText(need) {
  const left = need - S.have;
  if (left <= 0) return "כבר יש לכם את הסכום.";
  const m = Math.ceil(left / S.mon), y = Math.floor(m / 12), r = m % 12;
  const t = [y ? (y === 1 ? "שנה" : y + " שנים") : "", r ? (r === 1 ? "חודש" : r + " חודשים") : ""].filter(Boolean).join(" ו-");
  return "בחיסכון של <b class=\"hl-y\">" + money(S.mon) + "</b> בחודש, בלי ריבית, תגיעו לסכום אחרי כ-<b class=\"hl-m\">" + t + "</b>.";
}
function render() {
  fill($("price-r"), S.price); fill($("have-r"), S.have); fill($("mon-r"), S.mon);
  $("price-v").textContent = money(S.price); $("have-v").textContent = money(S.have); $("mon-v").textContent = money(S.mon);
  document.querySelectorAll("#kind button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S.contractor)));
  document.querySelectorAll("#broker button").forEach((b) => { b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S.broker && !S.contractor)); b.disabled = !!S.contractor; });
  document.querySelectorAll("#years button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S.years)));
  document.querySelectorAll("#city-chips button").forEach((c) => c.setAttribute("aria-pressed", String(Number(c.dataset.p) === S.price)));
  document.querySelectorAll("#mon-chips button").forEach((c) => c.setAttribute("aria-pressed", String(Number(c.dataset.m) === S.mon)));
  const eq = Math.round(S.price * EQUITY), c = closing(S.price, S.contractor, S.broker), total = eq + c.sum;
  $("o-total").textContent = money(total); $("st-total").textContent = money(total);
  $("o-eq").textContent = money(eq); $("o-cl").textContent = money(c.sum);
  const mort = S.price - eq, pay = monthly(mort, S.years);
  $("o-mort").textContent = money(mort); $("o-pay").textContent = money(pay);
  $("o-pay-sub").textContent = "ריבית 4.9% קבועה ל-" + S.years + " שנה. הכנסה נטו משותפת של כ-" + money(pay * 2) + " ומעלה";
  $("o-cl-sub").textContent = "מס רכישה " + money(c.tax) + ", עורך דין " + money(c.law) + (c.broker ? ", מתווך " + money(c.broker) : "") + ", ועוד " + money(c.cons + c.appr) + " יועץ ושמאי";
  $("b-eq").style.width = eq / total * 100 + "%"; $("b-cl").style.width = c.sum / total * 100 + "%";
  $("o-when").innerHTML = whenText(total);
  const left = total - S.have, months = left <= 0 ? 0 : Math.ceil(left / S.mon), now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + months, now.getDate());
  $("o-days").textContent = Math.round((end - now) / 864e5).toLocaleString("en-US");
  $("o-date").textContent = months === 0 ? "היום" : end.toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  /* the ring: what is in hand (blue), what a year of saving adds (mint), the rest is the track */
  const C = 2 * Math.PI * 84, haveShare = Math.min(1, S.have / total), yearShare = Math.min(1 - haveShare, S.mon * 12 / total);
  const arc = (id, from, share) => { const e = $(id); e.setAttribute("stroke-dasharray", share * C + " " + C); e.setAttribute("stroke-dashoffset", String(-from * C)); e.style.opacity = share > 0 ? 1 : 0; };
  arc("arc-i", 0, haveShare); arc("arc-d", haveShare, yearShare);
  $("pct").textContent = Math.round(haveShare * 100) + "%";
  $("lg-i").textContent = money(Math.min(S.have, total)); $("lg-d").textContent = money(Math.round(yearShare * total));
  $("lg-r").textContent = money(Math.max(0, Math.round((1 - haveShare - yearShare) * total)));
}
render();

const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => {
  track("signup_click", { place: a.dataset.signup });
  /* only someone who used the calculator: the app then opens it with these numbers */
  saveHandoff("home", didStart ? S : {}); /* nothing picked yet: still open this calculator in the app, on its own defaults */
}));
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
