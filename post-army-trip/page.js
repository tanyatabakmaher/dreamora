/* The post-army-trip page: what the trip costs, and how long it takes to save for it. */
import { addMonths, monthsToGoal, milestoneMonth, requiredDeposit } from "../app/src/lib/calc.js";
import { fmtAmountInput, parseAmount, money, todayDate, durText } from "../app/src/lib/format.js";
import { mountCookieBar } from "../app/src/components/CookieBar.js";
import { DESTS, STYLES, gearFor, tripCost } from "./data.js";
import { saveHandoff } from "../app/src/lib/calcHandoff.js";

const $ = (id) => document.getElementById(id);
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "post_army_trip" }, params)); };
const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
const monthName = (d) => MONTHS[d.getMonth()] + " " + d.getFullYear();
const mmyy = (d) => String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
const monthsText = (n) => (n === 1 ? "חודש" : n === 2 ? "חודשיים" : n + " חודשים");

/* gear is null until the visitor types a number of their own: until then it follows the length of the trip */
const S = { dest: 2, style: 1, months: 4, flights: DESTS[2].flights, gear: null, initial: 8000, mode: "monthly", monthly: 2000, until: 12 };
let didStart = false;
const started = () => { if (!didStart) { didStart = true; track("calc_start"); } };
const cost = (d = S.dest) => tripCost(DESTS[d].rate[S.style], S.months, d === S.dest ? S.flights : DESTS[d].flights, S.gear === null ? gearFor(S.months) : S.gear);

/* ---------- inputs ---------- */
$("dests").innerHTML = DESTS.map((d, i) => '<li><button type="button" class="dest" data-i="' + i + '" aria-pressed="false"><img src="pics/' + d.id + '.webp" alt="" width="240" height="180"><b>' + d.name + '</b><span><i class="num"></i> לחודש</span></button></li>').join("");
$("styles").innerHTML = STYLES.map((s, i) => '<button type="button" data-i="' + i + '" aria-pressed="false">' + s + "</button>").join("");
$("dests").addEventListener("click", (e) => {
  const b = e.target.closest(".dest"); if (!b) return;
  S.dest = Number(b.dataset.i); S.flights = DESTS[S.dest].flights; started(); track("dream_pick", { dream: DESTS[S.dest].id }); render();
});
$("styles").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; S.style = Number(b.dataset.i); started(); render(); });
$("modes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; S.mode = b.dataset.mode; started(); track("mode_pick", { mode: S.mode }); render(); });

function paintRange(id, v) {
  const r = $(id + "-r"); r.value = Math.min(Number(r.max), Math.max(Number(r.min), v));
  r.style.setProperty("--p", (r.value - r.min) / (r.max - r.min) * 100 + "%");
}
["months", "until"].forEach((f) => $(f + "-r").addEventListener("input", (e) => { S[f] = Number(e.target.value); started(); render(); }));
["initial", "monthly", "flights", "gear"].forEach((f) => {
  if ($(f + "-r")) $(f + "-r").addEventListener("input", (e) => { S[f] = Number(e.target.value); started(); render(); });
  $(f).addEventListener("input", (e) => {
    e.target.value = fmtAmountInput(e.target.value);
    S[f] = Math.min(1e7, Number(parseAmount(e.target.value)) || 0); started(); render();
  });
});
const setText = (id, v) => { if (document.activeElement !== $(id)) $(id).value = fmtAmountInput(v); };

/* ---------- movement: the picture slides as on the home page, the bars glide to their new place ---------- */
const still = matchMedia("(prefers-reduced-motion: reduce)");
const loaded = new Map();
function preload(d) {
  if (!loaded.has(d.photo)) { const im = new Image(); im.src = d.photo; loaded.set(d.photo, (im.decode ? im.decode() : Promise.resolve()).catch(() => {})); }
  return loaded.get(d.photo);
}
addEventListener("load", () => DESTS.forEach(preload));
let wanted = 2;
function slide(index) {
  if (wanted === index) return;
  wanted = index;
  const d = DESTS[index];
  preload(d).then(() => {
    if (wanted !== index) return; /* a later choice won */
    const old = $("r-img"), box = old.parentNode, im = old.cloneNode();
    im.src = d.photo; im.alt = d.alt; im.style.objectPosition = "50% " + d.pos + "%";
    [...box.children].forEach((c) => { if (c !== old) c.remove(); });
    const from = Number(old.dataset.i);
    im.dataset.i = index; old.removeAttribute("id"); box.appendChild(im);
    if (still.matches || !im.animate) { old.remove(); return; }
    const dir = index > from ? -1 : 1, t = { duration: 480, easing: "cubic-bezier(.25,.8,.3,1)" };
    im.animate([{ transform: "translateX(" + dir * 100 + "%)" }, { transform: "none" }], t);
    old.animate([{ transform: "none" }, { transform: "translateX(" + -dir * 100 + "%)" }], t).onfinish = () => old.remove();
  });
}
let frame = 0, goingTo = null;
function stopGlide(finish) {
  if (!frame) return;
  cancelAnimationFrame(frame); frame = 0;
  if (finish) { Object.assign(S, goingTo); render(); }
}
function glide(to, ms) {
  stopGlide(true);
  if (still.matches) { Object.assign(S, to); render(); return; }
  const from = {}, t0 = performance.now();
  Object.keys(to).forEach((k) => { from[k] = S[k]; });
  goingTo = to;
  const step = (now) => {
    const x = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - x, 3);
    Object.keys(to).forEach((k) => { S[k] = Math.round(from[k] + (to[k] - from[k]) * e); });
    render();
    frame = x < 1 ? requestAnimationFrame(step) : 0;
  };
  frame = requestAnimationFrame(step);
}
/* a touch anywhere in the calculator ends a movement that is still running */
["pointerdown", "keydown"].forEach((ev) => $("calculator").addEventListener(ev, () => stopGlide(true), true));

/* ---------- rings, as on the home page ---------- */
const GRAD = (id) => '<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="200" y1="0" x2="0" y2="200"><stop offset="0" stop-color="var(--aurora-1)"/><stop offset=".35" stop-color="var(--aurora-2)"/><stop offset=".7" stop-color="var(--aurora-3)"/><stop offset="1" stop-color="var(--aurora-4)"/></linearGradient></defs>';
const circle = (r, sw, cls, extra) => '<circle class="' + cls + '" cx="100" cy="100" r="' + r + '" fill="none" stroke-width="' + sw + '"' + (extra || "") + "/>";
let drawn = false; /* the rings fill up when they first come into view */
$("way").innerHTML = '<div class="ring-box"><svg class="big-ring" viewBox="0 0 200 200" aria-hidden="true">' + GRAD("ag") + circle(84, 17, "track") +
  circle(84, 17, "arc s-i", ' id="arc-i" transform="rotate(-90 100 100)"') + circle(84, 17, "arc s-d", ' id="arc-d" transform="rotate(-90 100 100)"') +
  '</svg><div class="ring-mid"><span id="ring-h"></span><b class="num" id="pct"></b><span>מהטיול</span></div></div><p class="way-when" id="way-when"></p>';
$("miles").innerHTML = [25, 50, 75, 100].map((m) => '<li id="mile-' + m + '"><div class="mini"><svg viewBox="0 0 200 200" aria-hidden="true">' + GRAD("mg" + m) + circle(86, 22, "track") +
  circle(86, 22, "fill", ' stroke="url(#mg' + m + ')" stroke-linecap="round" transform="rotate(-90 100 100)"') + '</svg><b class="num">' + m + "%</b></div><span></span></li>").join("");

/* ---------- render ---------- */
function render() {
  const c = cost(), T = c.total, got = S.initial >= T, byDate = S.mode === "date", start = todayDate();
  /* monthly deposit and number of months until the money is there; no interest: the term is short */
  let monthly = S.monthly, n = null;
  if (byDate) { n = S.until; monthly = got ? 0 : requiredDeposit(T, S.initial, 0, n).deposit; }
  else if (!got) { const r = monthsToGoal(T, S.initial, S.monthly, 0); if (r.status === "ok") n = r.months; }
  if (got) n = 0;
  const end = n ? addMonths(start, n) : null;

  document.querySelectorAll(".dest").forEach((b) => {
    const i = Number(b.dataset.i);
    b.setAttribute("aria-pressed", String(i === S.dest));
    b.querySelector("i").textContent = money(DESTS[i].rate[S.style]);
  });
  // on phones the destinations scroll sideways: bring the chosen card into view only when it is cut off (scrolls the row, never the page)
  const row = $("dests"), on = row.querySelector('.dest[aria-pressed="true"]');
  if (on && row.scrollWidth > row.clientWidth) {
    const r = row.getBoundingClientRect(), c = on.getBoundingClientRect();
    if (c.left < r.left + 4) row.scrollLeft -= r.left + 12 - c.left;
    else if (c.right > r.right - 4) row.scrollLeft += c.right - r.right + 12;
  }
  document.querySelectorAll("#styles button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.i) === S.style)));
  document.querySelectorAll("#modes button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === S.mode)));
  $("monthly-ctl").hidden = byDate; $("until-ctl").hidden = !byDate;
  $("months-v").textContent = monthsText(S.months); $("until-v").textContent = "בעוד " + monthsText(S.until);
  paintRange("months", S.months); paintRange("until", S.until); paintRange("initial", S.initial); paintRange("monthly", S.monthly);
  setText("initial", S.initial); setText("monthly", S.monthly); setText("flights", S.flights); setText("gear", c.gear);

  const when = got ? "אפשר כבר לטוס!" : end ? monthName(end) : "—";
  $("r-name").textContent = byDate ? "כדי לטוס ל" + DESTS[S.dest].short + " ב" + monthName(end || start) : "טיסה ל" + DESTS[S.dest].short;
  $("r-date").textContent = byDate && !got ? money(monthly) + " בחודש" : when;
  $("r-dur").textContent = monthsText(S.months) + " · " + money(T) + (!byDate && n ? " · בעוד " + durText(n) : "");
  $("cost-total").textContent = money(T);
  $("cost-living").textContent = money(c.living);
  $("cost-living-lbl").textContent = "מחיה: " + monthsText(S.months) + " × " + money(DESTS[S.dest].rate[S.style]);
  $("cost-extra").textContent = money(c.extra);
  $("st-label").textContent = byDate ? "להפריש בחודש" : "אפשר לטוס";
  $("st-date").textContent = byDate ? money(monthly) : n === 0 ? "היום" : end ? mmyy(end) : "—";

  /* the price table follows the length, the style and every change made above */
  document.querySelectorAll(".prices tbody tr").forEach((tr) => {
    const i = Number(tr.dataset.i);
    tr.classList.toggle("on", i === S.dest);
    tr.querySelectorAll("td[data-s]").forEach((td) => { td.textContent = money(DESTS[i].rate[Number(td.dataset.s)]).replace(/\s?₪/, ""); td.classList.toggle("pick", Number(td.dataset.s) === S.style); });
    tr.querySelector(".tot b").textContent = money(cost(i).total);
  });
  document.querySelectorAll(".prices thead [data-s]").forEach((th) => th.classList.toggle("pick", Number(th.dataset.s) === S.style));
  $("tot-h").textContent = monthsText(S.months) + ", הכול כלול*";
  $("tot-style").textContent = "סגנון " + STYLES[S.style];
  slide(S.dest);
  $("tile-date-lbl").textContent = byDate ? "טסים ב" : "אפשר לטוס";
  $("tile-date").textContent = n === 0 ? "היום" : end ? mmyy(end) : "—";
  $("tile-days").textContent = money(T);
  const dd = n === null ? null : n === 0 ? 0 : Math.round((end - start) / 864e5);
  $("r-days").textContent = dd === null ? "—" : dd.toLocaleString("en-US");
  $("tile-dep").textContent = money(monthly);
  const parts = { living: c.living, flights: c.flights, gear: c.gear, extra: c.extra };
  Object.keys(parts).forEach((k) => { document.querySelector(".split .c-" + k).style.width = (T ? parts[k] / T * 100 : 0) + "%"; });

  /* the ring: what is in hand by the end of the horizon (a year, or the chosen flight date): the starting amount (blue) and the monthly deposits (mint) */
  const H = byDate ? S.until : 12, len = 2 * Math.PI * 84;
  const hi = T > 0 ? Math.min(1, S.initial / T) : 0, hd = T > 0 ? Math.min(1 - hi, monthly * H / T) : 0, have = hi + hd;
  const lack = Math.max(0, T - S.initial - monthly * H);
  $("arc-i").style.strokeDasharray = (drawn ? hi * len : 0).toFixed(1) + " " + len.toFixed(1);
  $("arc-d").style.strokeDasharray = (drawn ? hd * len : 0).toFixed(1) + " " + len.toFixed(1);
  $("arc-d").style.strokeDashoffset = (-hi * len).toFixed(1);
  $("arc-i").style.opacity = hi > 0 ? 1 : 0; $("arc-d").style.opacity = hd > 0 ? 1 : 0;
  $("ring-h").textContent = H === 12 ? "בעוד שנה" : "בעוד " + monthsText(H);
  $("pct").textContent = Math.floor(have * 100 + 1e-6) + "%";
  $("way-when").textContent = lack === 0 ? "הטיול מכוסה" : "יחסר עוד " + money(lack);
  [25, 50, 75, 100].forEach((m) => {
    const li = $("mile-" + m), reached = S.initial >= T * m / 100;
    const k = !reached && n ? milestoneMonth(m, T, S.initial, monthly, 0) : null;
    li.classList.toggle("got", reached);
    li.querySelector("span").textContent = reached ? "✓ כבר שם" : k !== null && k > 0 ? mmyy(addMonths(start, k)) : "—";
    li.querySelector(".fill").style.strokeDasharray = (drawn ? 2 * Math.PI * 86 * m / 100 : 0).toFixed(1) + " 999";
  });

  /* "a little more": sooner in the monthly mode; in the date mode, what the other destinations would take */
  if (byDate) {
    $("boost-h").textContent = "ובמקום אחר?";
    $("boosts").innerHTML = DESTS.map((d, i) => [d, i]).filter(([, i]) => i !== S.dest).map(([d, i]) => {
      const need = requiredDeposit(cost(i).total, S.initial, 0, S.until).deposit;
      return '<button type="button" data-dest="' + i + '"><b>' + d.name + "</b><span>" + money(need) + "</span><small>בחודש</small></button>";
    }).join("");
  } else {
    $("boost-h").textContent = "ואם עוד קצת בחודש?";
    $("boosts").innerHTML = [200, 500, 1000].map((add) => {
      const r = got ? null : monthsToGoal(T, S.initial, S.monthly + add, 0);
      let txt = "מגיעים ליעד", sub = "";
      if (r && r.status === "ok" && n) { const diff = n - r.months; txt = diff > 0 ? durText(diff) : "אותו חודש"; sub = diff > 0 ? "מוקדם יותר" : ""; }
      else if (r && r.status === "ok") sub = "ב-" + mmyy(addMonths(start, r.months));
      return '<button type="button" data-add="' + add + '"><b>+' + money(add) + "</b><span>" + txt + "</span><small>" + sub + "</small></button>";
    }).join("");
  }
}
document.querySelector(".prices tbody").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-i]"); if (!b) return;
  S.dest = Number(b.dataset.i); S.flights = DESTS[S.dest].flights; started(); track("dream_pick", { dream: DESTS[S.dest].id, place: "table" }); render();
  $("calculator").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
});
$("boosts").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.add) { stopGlide(true); track("boost"); started(); glide({ monthly: S.monthly + Number(b.dataset.add) }, 600); return; }
  else { S.dest = Number(b.dataset.dest); S.flights = DESTS[S.dest].flights; track("dream_pick", { dream: DESTS[S.dest].id }); }
  started(); render();
});
render();

/* ---------- buttons, sticky bar, layout ---------- */
document.querySelectorAll("[data-signup]").forEach((a) => a.addEventListener("click", () => {
  track("signup_click", { place: a.dataset.signup });
  /* only someone who used the calculator: the app then opens it with these numbers */
  saveHandoff("trip", didStart ? S : {}); /* nothing picked yet: still open this calculator in the app, on its own defaults */
}));
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => $(b.dataset.go).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })));
/* the cost breakdown: beside the sliders on a wide screen; after the way to the goal on a phone */
const wide = matchMedia("(min-width: 900px)");
function place() { if (wide.matches) $("calc-form").appendChild($("where")); else $("calc-card").appendChild($("where")); }
wide.addEventListener("change", place);
place();
/* first time the calculator is on screen: the bars sweep up to their values and the rings fill */
function welcome() {
  drawn = true;
  if (didStart || still.matches) { render(); return; }
  const to = { months: S.months, monthly: S.monthly, initial: S.initial };
  Object.assign(S, { months: 1, monthly: 100, initial: 0 });
  render();
  glide(to, 1400);
}
if ("IntersectionObserver" in window) {
  const seen = new IntersectionObserver((es) => { if (es[0].isIntersecting) { seen.disconnect(); welcome(); } }, { threshold: 0.6 });
  seen.observe($("calc-form").querySelector(".ctl"));
} else welcome();
/* the knobs pulse until the first touch, so it is clear that they move */
$("calc-card").classList.add("idle");
["pointerdown", "keydown"].forEach((ev) => $("calculator").addEventListener(ev, () => $("calc-card").classList.remove("idle"), { once: true }));
let calcSeen = false, saveSeen = false, topSeen = true, endSeen = false;
function paintSticky() { $("sticky").classList.toggle("on", calcSeen && !saveSeen && !topSeen && !endSeen); }
if ("IntersectionObserver" in window) {
  new IntersectionObserver((es) => { calcSeen = es[0].isIntersecting; paintSticky(); }, { rootMargin: "0px 0px -30% 0px" }).observe($("calc-card"));
  new IntersectionObserver((es) => { saveSeen = es[0].isIntersecting; paintSticky(); }).observe($("save"));
  new IntersectionObserver((es) => { endSeen = es[0].isIntersecting; paintSticky(); }).observe(document.querySelector(".closing .btn"));
  new IntersectionObserver((es) => { topSeen = es[0].isIntersecting; paintSticky(); }).observe($("r-date"));
}
$("year").textContent = new Date().getFullYear();
mountCookieBar();
let viewSent = false;
const pageView = () => { if (!viewSent && window.gtag) { viewSent = true; track("page_view"); } };
pageView();
document.addEventListener("click", (e) => { if (e.target.closest(".cookie-yes")) pageView(); });

// arrows next to "where to?": slide the destination row by about one card at a time (phones only; they are hidden on desktop)
{
  const row = $("dests"), prev = $("d-prev"), next = $("d-next");
  const sync = () => {
    const max = row.scrollWidth - row.clientWidth, x = Math.abs(row.scrollLeft);
    prev.disabled = x < 2;
    next.disabled = x > max - 2;
  };
  const go = (dir) => row.scrollBy({ left: dir * row.clientWidth * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  prev.addEventListener("click", () => go(1));
  next.addEventListener("click", () => go(-1));
  row.addEventListener("scroll", sync, { passive: true });
  addEventListener("resize", sync);
  sync();
  requestAnimationFrame(sync);
}
