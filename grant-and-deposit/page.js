/* The grant-and-deposit page: how much the release grant and the personal deposit are, and what they can be used for. */
import { money } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { GOALS } from "./goals.js";
import { saveHandoff } from "../app/src/lib/calcHandoff.js";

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
const COLORS = ["d-india", "d-seasia", "d-southam", "d-centam"];
let G = 0, picked = 0; /* chosen goal tab and the option whose picture shows */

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

  paintGoal(grant, dep);
}

/* ---------- what the money covers: one tab per goal ---------- */
const pctOf = (have, need) => Math.min(100, Math.round(have / need * 100));
function paintGoal(grant, dep) {
  const g = GOALS[G], t = TRACKS[S.track], have = g.dep ? grant + dep : grant;
  const what = g.dep ? "המענק והפיקדון יחד של " : "המענק של ";
  $("cover-lead").textContent = what + t.name + " אחרי " + S.months + " חודשים (כ-" + money(have) + ") " + g.lead.replace(/^מענק ופיקדון יחד |^מענק השחרור /, "");
  $("cover").innerHTML = g.options.map((o, i) => {
    const need = g.equity ? Math.round(o.price * g.equity) : o.price, pct = pctOf(have, need);
    return '<li class="' + COLORS[i % 4] + (i === picked ? " on" : "") + '"><button type="button" data-i="' + i + '" aria-pressed="' + (i === picked) + '"><span class="nm">' + o.name + '<small>' + o.sub + (g.equity ? " " + money(o.price) : "") + '</small></span><span class="bar"><i style="width:' + pct + '%"></i></span><b class="num">' + money(need) + " · " + pct + "%</b></button></li>";
  }).join("");
  $("cover-note").innerHTML = g.note; $("cover-cta").textContent = g.cta + " \u2190";
}
function buildGoals() {
  document.querySelectorAll(".cards li[data-g]").forEach((li) => { const on = +li.dataset.g === G; li.classList.toggle("on", on); li.querySelector(".pick").setAttribute("aria-pressed", on); });
}
document.querySelector(".cards").addEventListener("click", (e) => {
  const b = e.target.closest(".pick"); if (!b) return;
  G = +b.closest("li").dataset.g; picked = 0; track("goal_pick", { goal: GOALS[G].id }); buildGoals(); render();
});
$("cover").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-i]"); if (!b) return;
  picked = +b.dataset.i; render();
});
buildGoals();
render();

/* ---------- buttons, sticky bar, layout ---------- */
const still = matchMedia("(prefers-reduced-motion: reduce)");
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => {
  track("signup_click", { place: a.dataset.signup });
  /* only someone who used the calculator: the app then opens it with these numbers */
  saveHandoff("grant", didStart ? S : {}); /* nothing picked yet: still open this calculator in the app, on its own defaults */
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
