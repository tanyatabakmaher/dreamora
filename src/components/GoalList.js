import { track } from "../lib/track.js";
import { fromHTML, esc } from "../lib/dom.js";
import { todayDate } from "../lib/format.js";
import { S } from "../strings.js";
import { Gauge } from "./Gauge.js";
import { GoalCard } from "./GoalCard.js";
import { Button } from "./ui/Button.js";
import { filterGoals, isShared } from "../lib/share.js";
import { LockIcon, UsersIcon, GlobeIcon, SearchIcon, CloseIcon, CheckIcon, PlusIcon } from "./ui/Icons.js";
var DISC_CATS = ["travel", "car", "home", "gift", "baby", "grad"], DISC_TILT = [-3, 2.5, -1.5, 3, -2.5, 1.5];
var FILTER_ICONS = { private: LockIcon, shared: UsersIcon, public: GlobeIcon };
/* The grid of goal cards, or the empty state, with a filter row (all / private / shared) when o.canShare() is true or any goal is shared. render(goals) redraws; events go out through onAdd / onEdit(goal, element). */
export function createGoalList(o) {
  var el = fromHTML('<main id="main"></main>');
  var goals = [], others = [], filter = "all", query = "", found = null, searching = false, seq = 0, timer = 0; /* query / found: the public-goals search text and its server results (null = no search, show the random list) */ /* others = public goals of other users, shown under the public filter only */
  /* Shown until the first load finishes, so the empty state never flashes for someone who has goals. */
  function showLoader() {
    el.innerHTML = '<section class="goals-loader" role="status" aria-live="polite"><div class="gl-stack" aria-hidden="true">' +
      '<span class="gl-pol gl-p1"><i></i></span><span class="gl-pol gl-p2"><i></i></span><span class="gl-pol gl-p3"><i></i></span></div>' +
      '<p class="gl-text">' + S["loading.goals"] + '</p><div class="gl-dots" aria-hidden="true"><span></span><span></span><span></span></div></section>';
  }
  showLoader();
  function findGoal(id) { return goals.find(function (g) { return g.id === id; }) || others.find(function (g) { return g.id === id; }); }
  function canDiscover() { return !!(o.canDiscover && o.canDiscover()); }
  function resetSearch() { query = ""; found = null; searching = false; seq++; clearTimeout(timer); }
  function cardsHTML(list) { var today = todayDate(); return '<div class="grid">' + list.map(function (g) { return GoalCard(g, today, o.viewer && o.viewer()); }).join("") + "</div>"; }
  /* The results area under the search card: the random list, the matches, a short "searching" line or the no-results state. */
  function resultsHTML() {
    var list = found === null ? others : found;
    if (searching && found === null) return '<p class="disc-empty" role="presentation">' + esc(S["disc.searching"]) + "</p>";
    if (list.length) return cardsHTML(list);
    if (query) return '<div class="filter-empty disc-empty"><p>' + esc(S["disc.empty"].replace("{q}", query)) + '</p><button type="button" class="disc-link" data-disc="clear">' + esc(S["disc.clear"]) + "</button></div>";
    return emptyPublicHTML();
  }
  function emptyPublicHTML() {
    return '<section class="empty"><div class="gauge">' + Gauge({ pct: 0, bare: true, id: "empty" }) + "</div><h2>" + S["filter.empty.public.title"] + "</h2><p>" +
      S["filter.empty.public.subtitle"] + "</p>" + Button({ label: S["filter.empty.public.cta"], attrs: 'data-action="add" data-mode="public"' }) + "</section>";
  }
  /* The "no goals yet" state of the "all" view: three polaroids, the message and a large create button (a link scrolls to the public goals below when there are some). */
  function heroHTML() {
    var pics = ["goal-1", "goal-5", "goal-4"].map(function (n) { return '<img src="pics/icons/' + n + '.webp" alt="" draggable="false">'; }).join("");
    return '<section class="empty empty-hero"><div class="hero-pols" aria-hidden="true">' + pics + '</div><div class="hero-text"><h2>' + esc(S["home.hero.title"]) + "</h2><p>" + esc(S["home.hero.subtitle"]) + "</p></div>" +
      '<div class="hero-cta">' + Button({ label: S["home.empty.cta"], icon: PlusIcon(), attrs: 'data-action="add"' }) +
      (others.length ? '<button type="button" class="hero-link" data-scroll=".inspire">' + esc(S["home.hero.inspire"]) + " ↓</button>" : "") + "</div></section>";
  }
  /* An empty "all" view (no goals of the user's own) shows a few public goals of others as inspiration, with a link to the public filter. */
  function inspireHTML() {
    var pick = others.slice(0, 3);
    if (!pick.length) return "";
    return '<section class="inspire" aria-labelledby="inspire-title"><div class="inspire-head"><h2 id="inspire-title">' + esc(S["home.inspire.title"]) + '</h2>' +
      '<button type="button" class="disc-link" data-filter="public">' + esc(S["home.inspire.more"]) + "</button></div>" + cardsHTML(pick) + "</section>";
  }
  /* Phones only (CSS hides it from 640px): the empty "all" view starts with a two-step card, replacing the budget banner and the empty state.
     o.onboard() -> null (budget state not known yet) or { hasBudget, saving, pool }. Step 1 is the budget, step 2 the first goal (locked until there is a budget). */
  function onboardHTML() {
    var st = o.onboard && o.onboard();
    if (!st) return "";
    function sh(n) { return "₪" + Math.round(n).toLocaleString("he-IL"); }
    var amounts = [];
    if (st.saving > 0) amounts.push('<b class="onb-dep">' + sh(st.saving) + "</b> " + esc(S["onb.perMonth"]));
    if (st.pool > 0) amounts.push('<b class="onb-ini">' + sh(st.pool) + "</b> " + esc(S["onb.initial"]));
    var step1 = st.hasBudget
      ? '<li class="onb-step done"><span class="onb-n" aria-hidden="true">' + CheckIcon() + '</span><div class="onb-t"><strong>' + esc(S["onb.budget.done"]) + "</strong>" + (amounts.length ? "<span>" + amounts.join(" · ") + "</span>" : "") +
        '</div><button type="button" class="onb-link" data-action="budget">' + esc(S["onb.edit"]) + "</button></li>"
      : '<li class="onb-step"><span class="onb-n" aria-hidden="true">1</span><div class="onb-t"><strong>' + esc(S["onb.budget.title"]) + "</strong><span>" + esc(S["onb.budget.sub"]) + "</span></div>" +
        Button({ label: S["onb.budget.cta"], attrs: 'data-action="budget"' }) + "</li>";
    var step2 = st.hasBudget
      ? '<li class="onb-step"><span class="onb-n" aria-hidden="true">2</span><div class="onb-t"><strong>' + esc(S["onb.goal.title"]) + "</strong><span>" + esc(S["onb.goal.sub"]) + "</span></div>" +
        Button({ label: S["onb.goal.cta"], attrs: 'data-action="add"' }) + "</li>"
      : '<li class="onb-step locked"><span class="onb-n" aria-hidden="true">2</span><div class="onb-t"><strong>' + esc(S["onb.goal.title"]) + "</strong><span>" + esc(S["onb.goal.locked"]) + '</span></div><span class="onb-lock" aria-hidden="true">' + LockIcon() + "</span></li>";
    return '<section class="onb" aria-labelledby="onb-title"><h2 id="onb-title">' + esc(S[st.hasBudget ? "onb.title.budget" : "onb.title.start"]) + '</h2><ol class="onb-steps">' + step1 + step2 + "</ol></section>";
  }
  function liveText() {
    if (found === null) return "";
    return found.length ? S["disc.count"].replace("{n}", String(found.length)) : S["disc.count.none"];
  }
  function discoverHTML() {
    var cats = DISC_CATS.map(function (k, i) {
      var cap = S["disc.cat." + k], on = query === cap;
      return '<li class="disc-cat"><button type="button" class="disc-pol" data-cat="' + esc(cap) + '" aria-pressed="' + String(on) + '" style="--tilt:' + DISC_TILT[i] + 'deg">' +
        '<img src="pics/welcome/collage/' + k + '.webp" alt="" loading="lazy"><span class="disc-cap">' + esc(cap) + "</span></button></li>";
    }).join("");
    return '<section class="disc" role="search" aria-labelledby="disc-title"><h2 id="disc-title" class="disc-title">' + esc(S["disc.title"]) + '</h2><p class="disc-sub">' + esc(S["disc.subtitle"]) + "</p>" +
      '<div class="disc-field"><span class="disc-ico" aria-hidden="true">' + SearchIcon() + '</span><label class="disc-sr" for="disc-input">' + esc(S["disc.label"]) + "</label>" +
      '<input id="disc-input" class="disc-input" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="' + esc(S["disc.placeholder"]) + '" value="' + esc(query) + '">' +
      '<button type="button" class="disc-x" data-disc="clear" aria-label="' + esc(S["disc.clear"]) + '"' + (query ? "" : " hidden") + ">" + CloseIcon() + "</button></div>" +
      '<ul class="disc-cats" aria-label="' + esc(S["disc.cats"]) + '">' + cats + "</ul>" +
      '<p class="disc-live" role="status" aria-live="polite">' + esc(liveText()) + "</p></section>";
  }
  function paintResults() {
    var box = el.querySelector(".disc-results"); if (!box) return;
    box.innerHTML = resultsHTML();
    var live = el.querySelector(".disc-live"); if (live) live.textContent = liveText();
    Array.prototype.forEach.call(el.querySelectorAll(".disc-pol"), function (b) { b.setAttribute("aria-pressed", String(!!query && b.dataset.cat === query)); });
    var x = el.querySelector(".disc-x"); if (x) x.hidden = !query;
  }
  /* Run the search for the current text now (shortcuts and clearing) or after the typing pause. */
  function runSearch() {
    clearTimeout(timer);
    var q = query.trim(), mine = ++seq;
    if (!q) { found = null; searching = false; paintResults(); return; }
    searching = true; paintResults();
    Promise.resolve(o.searchOthers ? o.searchOthers(q) : []).then(function (r) { return r || []; }, function () { return []; }).then(function (r) {
      if (mine !== seq) return;
      found = r; searching = false; paintResults();
    });
  }
  function setQuery(text, now) {
    query = text;
    if (now) runSearch(); else { clearTimeout(timer); timer = setTimeout(runSearch, 300); var x = el.querySelector(".disc-x"); if (x) x.hidden = !query; }
  }
  function render(list) {
    goals = list;
    function emptyHTML(f) {
      if (!f || f === "all") return heroHTML();
      var k = f && f !== "all" ? "filter.empty." + f : "home.empty", cta = f && f !== "all" ? "filter.empty." + f + ".cta" : "home.empty.cta";
      return '<section class="empty"><div class="gauge">' + Gauge({ pct: 0, bare: true, id: "empty" }) + "</div><h2>" + S[k + ".title"] + "</h2><p>" +
        S[k + ".subtitle"] + "</p>" + Button({ label: S[cta], attrs: 'data-action="add"' + (f === "private" || f === "shared" || f === "public" ? ' data-mode="' + (f === "shared" ? "friends" : f) + '"' : "") }) + "</section>";
    }
    var showFilter = (o.canShare && o.canShare()) || canDiscover() || goals.some(isShared) || goals.some(function (g) { return g.isPublic; }) || others.length > 0;
    if (!showFilter) filter = "all";
    var onb = !goals.length && filter === "all" ? onboardHTML() : "";
    function put(html) { el.innerHTML = onb + html; if (onb) el.setAttribute("data-onb", ""); else el.removeAttribute("data-onb"); }
    if (!goals.length && !others.length && !showFilter) { put(emptyHTML()); return; }
    var today = todayDate();
    var discover = filter === "public" && canDiscover();
    var shown = filter === "public" ? others : filterGoals(goals, filter); /* "public" = other people's public goals only (the user's own public goals are in "all") */
    var chips = showFilter ? '<div class="filter-row" role="group" aria-label="' + S["filter.aria"] + '">' + ["all", "private", "shared", "public"].map(function (k) {
      return '<button type="button" class="filter-chip' + (filter === k ? " on" : "") + '" data-filter="' + k + '" aria-pressed="' + String(filter === k) + '">' + (FILTER_ICONS[k] ? '<span class="filter-ico" aria-hidden="true">' + FILTER_ICONS[k]() + "</span>" : "") + S["filter." + k] + "</button>";
    }).join("") + "</div>" : "";
    if (discover) { put(chips + discoverHTML() + '<div class="disc-results">' + resultsHTML() + "</div>"); return; }
    put(chips + (shown.length ? '<div class="grid">' + shown.map(function (g) { return GoalCard(g, today, o.viewer && o.viewer()); }).join("") + "</div>"
      : filter === "all" && !goals.length && others.length ? emptyHTML(filter) + inspireHTML() : emptyHTML(filter)));
  }
  /* Bring a goal's card into view and flash it briefly (no flash with reduced motion). Returns false if the goal is not shown. */
  function reveal(id) {
    var card = el.querySelector('.card[data-id="' + String(id).replace(/"/g, "") + '"]');
    if (!card && filter !== "all") { filter = "all"; render(goals); card = el.querySelector('.card[data-id="' + String(id).replace(/"/g, "") + '"]'); } /* a filtered-out goal: show everything */
    if (!card) return false;
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    if (!calm) { card.classList.add("flash"); setTimeout(function () { card.classList.remove("flash"); }, 1500); }
    card.focus({ preventScroll: true });
    return true;
  }
  el.addEventListener("click", function (ev) {
    var f = ev.target.closest("[data-filter]");
    if (f) { track("goal_filter", { filter: f.dataset.filter }); filter = f.dataset.filter; resetSearch(); render(goals); var again = el.querySelector('[data-filter="' + filter + '"]'); if (again) again.focus(); return; }
    var dc = ev.target.closest("[data-disc]");
    if (dc) { setQuery("", true); var inp = el.querySelector(".disc-input"); if (inp) { inp.value = ""; inp.focus(); } return; }
    var cat = ev.target.closest(".disc-pol");
    if (cat) { var cap = cat.dataset.cat, off = query === cap; setQuery(off ? "" : cap, true); var inp2 = el.querySelector(".disc-input"); if (inp2) inp2.value = off ? "" : cap; return; }
    var sc = ev.target.closest("[data-scroll]");
    if (sc) { var tgt = el.querySelector(sc.dataset.scroll), calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; if (tgt && tgt.scrollIntoView) tgt.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }); return; }
    var bud = ev.target.closest('[data-action="budget"]');
    if (bud) { if (o.onBudget) o.onBudget(bud); return; }
    var add = ev.target.closest('[data-action="add"]');
    if (add) { o.onAdd(add); return; }
    var del = ev.target.closest('[data-action="delete"]');
    if (del) { ev.stopPropagation(); var dc = del.closest(".card"); if (o.onDelete && dc) o.onDelete(findGoal(dc.dataset.id), del); return; }
    var pause = ev.target.closest('[data-action="pause"]');
    if (pause) { ev.stopPropagation(); var pc = pause.closest(".card"); if (o.onPause && pc) o.onPause(findGoal(pc.dataset.id), pause); return; }
    var card = ev.target.closest(".card");
    if (card) o.onEdit(findGoal(card.dataset.id), card);
  });
  el.addEventListener("input", function (ev) {
    if (!ev.target.classList || !ev.target.classList.contains("disc-input")) return;
    setQuery(ev.target.value, false);
    Array.prototype.forEach.call(el.querySelectorAll(".disc-pol"), function (b) { b.setAttribute("aria-pressed", String(!!query && b.dataset.cat === query)); });
  });
  el.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var card = ev.target.closest(".card");
    if (card && ev.target === card) { ev.preventDefault(); o.onEdit(findGoal(card.dataset.id), card); }
  });
  function setOthers(list) { others = list || []; render(goals); }
  return { el: el, render: render, setOthers: setOthers, reveal: reveal, showLoader: showLoader };
}
