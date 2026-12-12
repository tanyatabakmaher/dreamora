/* The grant-and-deposit page: how much the release grant and the personal deposit are, and what they can be used for. */
import { money } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { DESTS, tripCost, gearFor } from "../post-army-trip/data.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "grant_deposit" }, params)); };

/* Monthly rates in ILS, as published by the Ministry of Defense Discharged Soldiers Agency for October 2026 (indexed to the CPI, so they move). [grant, deposit] per month of service. */
export const RATES_MONTH = "אוקטובר 2026";
export const TRACKS = [
  { name: "לוחם/ת", grant: 687.61, dep: 994.41 },
  { name: "תומך/ת לחימה", grant: 572.60, dep: 828.67 },
  { name: "עורפי או שירות לאומי-אזרחי", grant: 457.58, dep: 662.94 },
  { name: "מסלול אזרחי ביניים", grant: 343.80, dep: 497.27 },
  { name: "מסלול אזרחי מפוצל", grant: 228.79, dep: 331.51 },
];
const MIN_MONTHS = 12, CAP = [32, 24]; /* a soldier: up to 32 months, a female soldier: up to 24 */
const S = { track: 0, female: 0, months: 32 };
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };

$("tracks").innerHTML = TRACKS.map((t, i) => '<button type="button" data-i="' + i + '" aria-pressed="false">' + t.name + "</button>").join("");
$("tracks").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; S.track = Number(b.dataset.i); started(); track("track_pick", { track: S.track }); render(); });
$("gender").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; S.female = Number(b.dataset.f); started(); render(); });
$("months-r").addEventListener("input", (e) => { S.months = Number(e.target.value); started(); render(); });

const monthsText = (n) => n + " חודשים";
const tripTotal = (d) => tripCost(d.rate[1], 4, d.flights, gearFor(4)).total; /* 4 months, average style: the same estimate as the trip page */

function render() {
  const cap = CAP[S.female], r = $("months-r");
  S.months = Math.min(cap, Math.max(MIN_MONTHS, S.months));
  r.max = cap; r.value = S.months;
  r.style.setProperty("--p", (S.months - MIN_MONTHS) / (cap - MIN_MONTHS) * 100 + "%");
  $("months-v").textContent = monthsText(S.months);
  document.querySelectorAll("#tracks button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.i) === S.track)));
  document.querySelectorAll("#gender button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.f) === S.female)));

  const t = TRACKS[S.track], grant = Math.round(t.grant * S.months), dep = Math.round(t.dep * S.months), total = grant + dep;
  $("o-grant").textContent = money(grant); $("o-dep").textContent = money(dep); $("o-total").textContent = money(total);
  $("st-total").textContent = money(total);
  $("b-grant").style.width = (grant / total * 100) + "%"; $("b-dep").style.width = (dep / total * 100) + "%";

  /* how much of a four-month trip the grant alone pays for */
  $("cover-lead").textContent = "המענק של " + t.name + " אחרי " + S.months + " חודשים (כ-" + money(grant) + ") מול טיול של 4 חודשים בסגנון ממוצע, כולל טיסות.";
  $("cover").innerHTML = DESTS.map((d, i) => {
    const cost = tripTotal(d), pct = Math.round(grant / cost * 100);
    return '<li class="' + ["d-india", "d-seasia", "d-southam", "d-centam"][i] + '"><span class="nm">' + d.name + '</span><span class="bar"><i style="width:' + Math.min(100, pct) + '%"></i></span><b class="num">' + money(cost) + " · " + Math.min(100, pct) + "%</b></li>";
  }).join("");
}
render();

/* ---------- buttons, sticky bar, layout ---------- */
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
