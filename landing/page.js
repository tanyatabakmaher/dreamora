// Landing page logic. Calculations, tracks, goal cards, formats and styles come from the app itself.
import { TRACKS, trackById } from "../app/src/data/tracks.js";
import { monthsToGoal, milestoneMonth, balanceAfter, netReturnPct, addMonths } from "../app/src/lib/calc.js";
import { fmtAmountInput, parseAmount, money, todayDate, durText, fmtDate } from "../app/src/lib/format.js";
import { S as T } from "../app/src/strings.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "landing" }, params)); };
const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
const monthName = (d) => MONTHS[d.getMonth()] + " " + d.getFullYear();
const mmyy = (d) => String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();

const DREAMS = [
  { img: "travel", avs: "friends", photo: "travel", pos: 54, alt: "חברים חוגגים בחוף טרופי", label: "הטיול הגדול", name: "הטיול הגדול", icon: 0, target: 30000, initial: 5000, monthly: 1500 },
  { img: "ring", avs: "couple", photo: "wedding", pos: 28, alt: "זוג מאורס צוחק, עם טבעת", label: "חתונה", name: "החתונה שלנו", icon: 5, target: 80000, initial: 15000, monthly: 2500 },
  { img: "car", avs: "couple", photo: "car", pos: 45, alt: "זוג צעיר עם רכב אדום בטיילת", label: "רכב", name: "הרכב הבא", icon: 4, target: 60000, initial: 10000, monthly: 1500 },
  { img: "home", avs: "couple", photo: "home", pos: 55, alt: "משפחה משחקת עם כלב בחצר הבית", label: "דירה", name: "הון עצמי לדירה", icon: 3, target: 200000, initial: 50000, monthly: 3500 },
  { img: "grad", avs: "trio", photo: "studies", pos: 34, alt: "בוגרים זורקים כובעים בקמפוס", label: "לימודים", name: "לימודים", icon: 2, target: 40000, initial: 5000, monthly: 1000 },
  { img: "gift", avs: "friends", photo: "other", pos: 42, alt: "חברים פותחים מתנה במרפסת", label: "משהו אחר", name: "החלום שלי", icon: 9, target: 10000, initial: 1000, monthly: 500 },
];
const CHOICES = TRACKS.filter((t) => t.defaultReturnPct !== null);
const S = { dream: 0, target: 30000, monthly: 1500, initial: 5000, track: null }; // no track until the visitor picks one
let result = null, plan = null, didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const netOf = (id) => !id ? 0 : netReturnPct(trackById(id).defaultReturnPct, trackById(id).defaultFeePct);
const solve = (monthly, id) => monthsToGoal(S.target, S.initial, monthly, netOf(id));

/* ---------- inputs ---------- */
const FIELDS = ["target", "monthly", "initial"];
function paintRange(f) {
  const r = $(f + "-r"), v = Math.min(Number(r.max), Math.max(Number(r.min), S[f]));
  r.value = v;
  r.style.setProperty("--p", (v - r.min) / (r.max - r.min) * 100 + "%");
}
function setInputs() { FIELDS.forEach((f) => { $(f).value = fmtAmountInput(S[f]); paintRange(f); }); }
FIELDS.forEach((f) => {
  $(f + "-r").addEventListener("input", (e) => { S[f] = Number(e.target.value); $(f).value = fmtAmountInput(S[f]); paintRange(f); started(); render(); });
  $(f).addEventListener("input", (e) => {
    e.target.value = fmtAmountInput(e.target.value);
    S[f] = Math.min(1e8, Number(parseAmount(e.target.value)) || 0); paintRange(f); started(); render();
  });
});

$("dreams").innerHTML = DREAMS.map((d, i) =>
  '<li><button type="button" class="dream" data-i="' + i + '" aria-pressed="false"><img src="app/pics/welcome/collage/' + d.img + '.webp" alt="" width="420" height="420"><span>' + d.label + "</span></button></li>").join("");
function setDream(i) {
  const d = DREAMS[i];
  const slot = OTHERS.indexOf(i);
  if (slot >= 0) OTHERS[slot] = S.dream; // the previous dream takes its place
  else if (OTHERS.includes(S.dream)) OTHERS[OTHERS.indexOf(S.dream)] = (S.dream + 1) % DREAMS.length;
  $("guide-line").hidden = i !== 0;
  S.dream = i; S.initial = d.initial; S.target = d.target; S.monthly = d.monthly;
  document.querySelectorAll(".dream").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.i) === i)));
  slide("r-img", d, i);
  $("r-name").textContent = d.name;
  setInputs(); paintHero(); render();
}
$("dreams").addEventListener("click", (ev) => {
  const b = ev.target.closest(".dream"); if (!b) return;
  setDream(Number(b.dataset.i)); started(); track("dream_pick", { dream: DREAMS[S.dream].label });
});

/* ---------- the two big pictures slide to the next one; all of them are fetched ahead so there is no wait ---------- */
const photoSrc = (d) => "landing/pics/people/" + d.photo + ".webp";
const loaded = new Map();
function preload(d) {
  if (!loaded.has(d.photo)) {
    const im = new Image(); im.src = photoSrc(d);
    loaded.set(d.photo, (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => im));
  }
  return loaded.get(d.photo);
}
addEventListener("load", () => DREAMS.forEach(preload));
const wanted = {};
function slide(id, d, index) {
  const cur = $(id), box = cur.parentNode, src = photoSrc(d);
  wanted[id] = src;
  if (cur.getAttribute("src") === src) { cur.dataset.i = index; return; }
  preload(d).then(() => {
    const old = $(id);
    if (wanted[id] !== src || old.getAttribute("src") === src) return; // a later choice won
    const im = old.cloneNode();
    im.src = src; im.alt = d.alt; im.style.objectPosition = id === "r-img" ? "50% " + d.pos + "%" : "";
    im.dataset.i = index;
    [...box.children].forEach((c) => { if (c !== old) c.remove(); });
    old.removeAttribute("id"); box.appendChild(im);
    if (!im.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { old.remove(); return; }
    if (id === "hp-bg") { // the top picture only fades: less movement next to the headline
      im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-in-out" }).onfinish = () => old.remove();
      return;
    }
    // the dreams are listed right to left, so a later one comes in from the left
    const dir = index > Number(old.dataset.i || 0) ? -1 : 1, t = { duration: 480, easing: "cubic-bezier(.25,.8,.3,1)" };
    im.animate([{ transform: "translateX(" + dir * 100 + "%)" }, { transform: "none" }], t);
    old.animate([{ transform: "none" }, { transform: "translateX(" + -dir * 100 + "%)" }], t).onfinish = () => old.remove();
  });
}

/* ---------- the hero picture follows the chosen dream ---------- */
const AVS = { friends: ["#7F9CFF|נ", "#79E3C8|ע", "#EBCB88|+2"], couple: ["#7F9CFF|נ", "#79E3C8|ע"], trio: ["#7F9CFF|נ", "#79E3C8|ע", "#EBCB88|ט"] };
const OTHERS = [1, 2]; // the two dreams shown as small pictures
function paintHero() {
  const d = DREAMS[S.dream];
  slide("hp-bg", d, S.dream);
  $("hp-name").textContent = d.name;
  $("hp-avs").innerHTML = AVS[d.avs].map((a) => { const [c, t] = a.split("|"); return '<i style="--c:' + c + '">' + t + "</i>"; }).join("");
  document.querySelectorAll(".hp-pol").forEach((b, i) => {
    const o = DREAMS[OTHERS[i]];
    b.dataset.i = OTHERS[i]; b.setAttribute("aria-label", "לבחור: " + o.label);
    b.firstElementChild.src = "app/pics/welcome/collage/" + o.img + ".webp";
  });
}
document.querySelectorAll(".hp-pol").forEach((b) => b.addEventListener("click", () => {
  setDream(Number(b.dataset.i)); started(); track("dream_pick", { dream: DREAMS[S.dream].label, from: "hero" });
}));

/* ---------- tracks ---------- */
$("tracks").innerHTML = CHOICES.map((t) =>
  '<button type="button" class="tk" role="radio" data-id="' + t.id + '"><span class="tk-name">' + t.labelHe.replace(/&/g, "&amp;") + "</span>" +
  '<span class="pln-risk r-' + t.risk + '">' + T["plan.risk." + t.risk] + "</span>" +
  '<b class="num tk-date"></b><small>' + netOf(t.id) + "% נטו בשנה</small></button>").join("");
$("tracks").addEventListener("click", (ev) => {
  const b = ev.target.closest(".tk"); if (!b) return;
  S.track = b.dataset.id; started(); track("track_pick", { track: S.track });
  render();
});

/* ---------- "a little more each month" ---------- */
$("boosts").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-add]"); if (!b) return;
  S.monthly += Number(b.dataset.add); setInputs(); started(); track("boost"); render();
});

/* ---------- rings, as in the app: what the target is made of, and when each quarter is reached ---------- */
const GRAD = (id) => '<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="200" y1="0" x2="0" y2="200"><stop offset="0" stop-color="var(--aurora-1)"/><stop offset=".5" stop-color="var(--aurora-2)"/><stop offset="1" stop-color="var(--aurora-3)"/></linearGradient></defs>';
const circle = (r, sw, cls, extra) => '<circle class="' + cls + '" cx="100" cy="100" r="' + r + '" fill="none" stroke-width="' + sw + '"' + (extra || "") + "/>";
function arcs(r, parts) {
  const c = 2 * Math.PI * r, gap = parts.filter((p) => p.share > 0).length > 1 ? 3.5 : 0;
  let off = 0, out = "";
  parts.forEach((p) => {
    if (p.share <= 0) return;
    const l = c * p.share, d = Math.max(1.5, l - gap);
    out += circle(r, p.sw, p.cls, ' stroke-dasharray="' + d.toFixed(1) + " " + (c - d).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 100 100)"');
    off += l;
  });
  return out;
}
// The ring looks one year ahead (or to the goal date if it is sooner), so every slider visibly moves it.
function drawWay(net) {
  const T = S.target || 1, got = S.initial >= T;
  const n = plan && plan.n > 0 && plan.n < 12 ? plan.n : 12;
  const dep = S.monthly * n, bal = balanceAfter(S.initial, S.monthly, net, n), int = Math.max(0, bal - S.initial - dep);
  const a = Math.min(1, S.initial / T), b = Math.min(1 - a, dep / T), c = Math.min(1 - a - b, int / T);
  const pct = got || (plan && plan.n <= n) ? 100 : Math.floor(Math.min(1, bal / T) * 100);
  const top = got ? "כבר יש לכם" : "בעוד " + (n === 12 ? "שנה" : durText(n));
  const when = got ? "היעד אצלכם!" : plan ? "100% ב" + monthName(addMonths(todayDate(), plan.n)) : "";
  $("way").innerHTML = '<div class="ring-box"><svg class="big-ring" viewBox="0 0 200 200" role="img" aria-label="' + top + " " + pct + ' אחוזים מהמטרה">' +
    circle(84, 17, "track") + arcs(84, [{ share: a, cls: "s-i", sw: 17 }, { share: b, cls: "s-d", sw: 17 }, { share: S.track ? c : 0, cls: "s-r", sw: 25 }]) +
    '</svg><div class="ring-mid"><span>' + top + '</span><b class="num">' + pct + "%</b><span>מהמטרה</span></div></div>" +
    '<p class="way-when">' + when + "</p>";
  const year = n === 12;
  $("s-initial").textContent = money(S.initial);
  $("s-deposits").textContent = money(dep);
  document.querySelector(".k-d span").textContent = year ? "תוסיפו בשנה" : "תוסיפו בדרך";
  document.querySelector(".k-r span").textContent = year ? "ריבית בשנה" : "ריבית שנצברת";
  if (S.track) $("s-interest").textContent = money(int);
  else $("s-interest").innerHTML = '<button type="button" class="pick">בחרו מסלול</button>';
}
function drawMiles(net) {
  $("miles").innerHTML = [25, 50, 75, 100].map((m) => {
    const reached = S.target > 0 && S.initial >= S.target * m / 100;
    const k = plan ? milestoneMonth(m, S.target, S.initial, S.monthly, net) : null;
    const when = reached ? "✓ כבר שם" : k !== null && k > 0 ? mmyy(addMonths(todayDate(), k)) : "—";
    return '<li class="' + (reached ? "got" : "") + '"><div class="mini"><svg viewBox="0 0 200 200" aria-hidden="true">' + GRAD("mg" + m) +
      circle(86, 22, "track") + circle(86, 22, "", ' stroke="url(#mg' + m + ')" stroke-linecap="round" stroke-dasharray="' + (2 * Math.PI * 86 * m / 100).toFixed(1) + ' 999" transform="rotate(-90 100 100)"') +
      '</svg><b class="num">' + m + "%</b></div><span>" + when + "</span></li>";
  }).join("");
}

/* ---------- render everything from the state ---------- */
function render() {
  const start = todayDate(), net = netOf(S.track);
  const r = S.target > 0 ? solve(S.monthly, S.track) : { status: "unreachable" };
  result = null; plan = null;
  let date = "—", dur = "בחרו סכום והפקדה", days = "—", st = "—";
  if (r.status === "achieved") { date = "כבר היום!"; dur = "הסכום שיש לכם מכסה את היעד"; days = "0"; st = "היום"; }
  else if (r.status === "ok") {
    const end = addMonths(start, r.months);
    date = monthName(end); dur = "בעוד " + durText(r.months); days = Math.round((end - start) / 86400000).toLocaleString("he-IL"); st = mmyy(end);
    plan = { n: r.months, net }; result = { monthly: S.monthly, months: r.months };
  } else if (S.target > 0) { dur = r.status === "tooFar" ? "יותר מ-50 שנה. נסו להפקיד יותר" : "צריך להפקיד משהו בחודש כדי להגיע"; }
  if (!S.track && plan) dur += ", בלי ריבית";
  $("r-date").textContent = date; $("r-dur").textContent = dur; $("r-days").textContent = days; $("st-date").textContent = st;

  drawWay(net);
  const have = S.target > 0 ? Math.min(100, Math.floor(S.initial / S.target * 100)) : 0;
  $("hp-fill").style.width = have + "%"; $("hp-pct").textContent = have + "% מהדרך"; $("hp-target").textContent = "יעד " + money(S.target);
  drawMiles(net);

  $("boosts").innerHTML = [200, 500, 1000].map((add) => {
    const b = solve(S.monthly + add, S.track);
    let txt = "מגיעים ליעד", sub = "";
    if (plan && b.status === "ok") { const diff = plan.n - b.months; txt = diff > 0 ? durText(diff) : "אותו חודש"; sub = diff > 0 ? "מוקדם יותר" : ""; }
    else if (b.status === "ok") sub = "ב-" + mmyy(addMonths(start, b.months));
    return '<button type="button" data-add="' + add + '"><b>+' + money(add) + "</b><span>" + txt + "</span><small>" + sub + "</small></button>";
  }).join("");

  document.querySelectorAll(".tk").forEach((el) => {
    const m = solve(S.monthly, el.dataset.id);
    el.setAttribute("aria-checked", String(el.dataset.id === S.track));
    el.querySelector(".tk-date").textContent = m.status === "ok" ? mmyy(addMonths(start, m.months)) : m.status === "achieved" ? "היום" : "—";
  });
}
paintHero();
$("s-interest").addEventListener("click", (ev) => { if (ev.target.closest(".pick")) { $("where").scrollIntoView({ behavior: "smooth", block: "center" }); } });
setDream(0);

/* ---------- the action buttons go straight to the sign-up page of the app ---------- */
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => track("signup_click", { place: a.dataset.signup, track: S.track })));

/* ---------- the tracks: beside the sliders on a wide screen; after the way to the goal on a phone,
   so the order is: choose amounts, see the result, choose a track, create ---------- */
const wide = matchMedia("(min-width: 900px)");
function placeTracks() { if (wide.matches) $("calc-form").appendChild($("where")); else $("calc-card").appendChild($("where")); }
wide.addEventListener("change", placeTracks);
placeTracks();

/* ---------- smooth jumps and the sticky bar ---------- */
function go(id) { $(id).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
let calcSeen = false, saveSeen = false, topSeen = true, endSeen = false;
function paintSticky() { $("sticky").classList.toggle("on", calcSeen && !saveSeen && !topSeen && !endSeen); }
if ("IntersectionObserver" in window) {
  new IntersectionObserver((es) => { calcSeen = es[0].isIntersecting; paintSticky(); }, { rootMargin: "0px 0px -30% 0px" }).observe($("calc-card"));
  new IntersectionObserver((es) => { saveSeen = es[0].isIntersecting; paintSticky(); }).observe($("save"));
  new IntersectionObserver((es) => { endSeen = es[0].isIntersecting; paintSticky(); }).observe(document.querySelector(".closing .btn"));
  new IntersectionObserver((es) => { topSeen = es[0].isIntersecting; paintSticky(); }).observe($("r-date"));
}
$("year").textContent = new Date().getFullYear();

/* ---------- cookie consent and Google Analytics: the app's own bar and the same saved choice ---------- */
let viewSent = false;
const pageView = () => { if (!viewSent && window.gtag) { viewSent = true; track("page_view"); } };
mountCookieBar();
pageView();
document.addEventListener("click", (e) => {
  if (e.target.closest(".cookie-yes")) pageView();
});
document.querySelectorAll(".top-login, .menu-login, .hero-cta").forEach((a) => a.addEventListener("click", () => track("login_click")));
