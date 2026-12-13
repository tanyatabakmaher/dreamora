import { footerHtml } from "./Footer.js";
import { pageLoader } from "./PageLoader.js";
import { track } from "../lib/track.js";
import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { money, todayDate, durText } from "../lib/format.js";
import { fill } from "./BudgetForm.js";
import { summarize, budgetGoals, isEmptyBudget } from "../lib/budget.js";
import { checkFit } from "../lib/budgetFit.js";
import { fitHtml, wireFit } from "./FitCheck.js";
import { computeGoal, changePlan, addLump, lumpTotal, netReturnPct, addMonths, toISODate } from "../lib/calc.js";
import { compare, project } from "../lib/whatif.js";
import { TRACKS, trackById } from "../data/tracks.js";
import { Button } from "./ui/Button.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { createInvestDialog } from "./InvestDialog.js";
import { createConfirm } from "./ConfirmDialog.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast, showSuccess } from "./ui/Toast.js";
import { createPageHelp } from "./PageHelp.js";

/* "מה אם?" (the "future" screen): a full page opened from the menu. Everything saved so far, then a "what if" game: pick a question, set it with the bar, tap a goal on the timeline.
   Only that goal moves. A new deposit or track can be saved to the goal (from today on). o = the same services as the budget page, plus o.onBack() and o.onBudget(). */
var TYPES = [
  { id: "extra", min: 0, max: 2000, step: 10, value: 0, unit: "fu.perMonth" },
  { id: "lump", min: 0, max: 50000, step: 100, value: 0, unit: "fu.once" },
  { id: "track" }
];
function monthYear(d) { return String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear(); }
function picture(g) { return g.image ? '<img src="' + esc(String(g.image).replace(/^pics\/icons\/(goal-\d+\.webp)$/, "pics/cards/$1")) + '" alt="">' : '<span aria-hidden="true">' + esc(g.emoji || "🎯") + "</span>"; }

/* Shown dimmed behind the "set a budget" card to a user with no goals yet. Never saved, never counted. */
function samples() {
  var t = todayDate();
  return [
    { id: "sample-1", name: S["fu.sample.trip"], image: "pics/icons/goal-1.webp", emoji: "✈️", targetAmount: 15000, initialAmount: 2000, monthlyDeposit: 600, trackId: "equity", annualReturnPct: 9, managementFeePct: 0.6, startDate: toISODate(addMonths(t, -8)) },
    { id: "sample-2", name: S["fu.sample.car"], image: "pics/icons/goal-5.webp", emoji: "🚗", targetAmount: 60000, initialAmount: 5000, monthlyDeposit: 1500, trackId: "age50", annualReturnPct: 6.5, managementFeePct: 0.55, startDate: toISODate(addMonths(t, -2)) },
    { id: "sample-3", name: S["fu.sample.home"], image: "pics/icons/goal-4.webp", emoji: "🏠", targetAmount: 200000, initialAmount: 20000, monthlyDeposit: 2500, trackId: "age50", annualReturnPct: 6.5, managementFeePct: 0.55, startDate: toISODate(addMonths(t, -4)) }
  ];
}

/* In the no-budget preview a goal without a picture borrows one from the collection (a copy: nothing is saved). */
var PHOTO_FOR = { "✈️": 1, "🚗": 5, "🏠": 4 };
function withPhoto(g) { return g.image ? g : Object.assign({}, g, { image: "pics/icons/goal-" + (PHOTO_FOR[g.emoji] || 10) + ".webp" }); }

export function createFutureScreen(o) {
  var el = fromHTML('<div class="fu-page"><div class="wrap fu-wrap"><div class="titlebar has-save"><div class="title-help"><h1 id="fu-title" tabindex="-1">' + esc(S["fu.title"]) + '</h1><button type="button" class="help-btn" id="fu-help" aria-haspopup="dialog" aria-label="' + esc(S["help.aria"]) + '">?</button></div>' +
    '<div class="top-save fu-topsave"><span class="dirty-note" role="status" hidden><i aria-hidden="true"></i>' + esc(S["bd.dirty"]) + '</span><div id="fu-top-act"></div></div></div><section class="fu-hero"><div class="fu-total" id="fu-total"></div></section>' +
    '<div id="fu-body"></div></div>' + footerHtml() + "</div>");
  var q = function (s) { return el.querySelector(s); };
  var profile = { name: "", email: "", photo: null, phone: "" }, notifications = [];
  var profileDialog = createProfileDialog({
    auth: o.auth, onDeleted: o.onDeleted,
    save: function (p) { return o.auth.updateProfile(p); },
    onSaved: function (p) { profile = p; header.setProfile(p); }
  });
  var notifScreen = createNotificationsScreen({
    onOpen: function (n) {
      notifications = markRead(notifications, n.id); refreshBell();
      o.notifRepo.markRead(n.id).catch(function () { showToast(S["notif.failed"]); });
      notifScreen.close(); o.onBack();
    },
    onRespond: function (n, accept) {
      if (!o.sharing) return;
      o.sharing.respond(n.id, accept).then(function (goalId) {
        notifications = notifications.map(function (x) {
          return x.id === n.id ? Object.assign({}, x, { read: true, payload: Object.assign({}, x.payload, { state: accept && goalId ? "accepted" : "declined" }) }) : x;
        });
        refreshBell(); notifScreen.update(notifications, todayDate());
        if (accept && goalId) { notifScreen.close(); o.onBack(); }
      }).catch(function () { showToast(S["notif.failed"]); notifScreen.update(notifications, todayDate()); });
    },
    onMarkAll: function () {
      notifications = markAllRead(notifications); refreshBell(); notifScreen.update(notifications, todayDate());
      o.notifRepo.markAllRead().catch(function () { showToast(S["notif.failed"]); });
    }
  });
  function refreshBell() { header.setUnread(unreadCount(notifications)); }
  var header = createAppHeader({
    current: "future",
    onGoals: function () { o.onBack(); },
    onBudget: function () { o.onBudget(); },
    onCalcs: function () { if (o.onCalcs) o.onCalcs(); },
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onSavings: function (opener) { invest.open(opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  var pageLoad = pageLoader(el);
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); }).catch(function () {});
  o.notifRepo.load().then(function (n) { notifications = n; refreshBell(); }).catch(function () {});
  var touched = false; /* the user moved the bar and has not saved it */
  var tried = {}; /* "what if" is reported once per kind in a visit, not on every step of a slider */
  function trackTry() { if (!tried[type]) { tried[type] = true; track("whatif_try", { kind: type }); } }
  var locked = false, loaded = false; /* locked = no budget: the page is a dimmed preview under a card that leads to the budget */
  var goals = [], budget = null, destroyed = false, type = "extra", selected = null, trackId = null;
  var values = {}; TYPES.forEach(function (t) { values[t.id] = t.value; });
  var invest = createInvestDialog({ toPage: o.onSavingsPage, budgetRepo: o.budgetRepo, goals: function () { return goals; }, onSaved: function (b) { budget = b; o.repo.load().then(function (g) { goals = g || []; render(); }); } });
  var confirm = createConfirm({ title: S["fu.confirm.title"], body: "", yes: S["fu.confirm.yes"], no: S["fu.confirm.no"], variant: "primary" });

  /* wide screens: the filters and the save button sit beside the total, and the goals are a row of picture cards */
  var wide = window.matchMedia("(min-width: 1000px)");
  function relayout() { if (loaded) render(); }
  function def() { return TYPES.filter(function (t) { return t.id === type; })[0]; }
  /* Money can only be added up to what the selected goal still misses to reach its full target, so those two bars end there. */
  function maxFor() { return Math.max(0, Math.ceil(computeGoal(current(), todayDate()).remaining)); }
  function barEnd() { var d = def(); return Math.ceil(maxFor() / d.step) * d.step; }
  function thumb() { return values[type] >= maxFor() ? barEnd() : values[type]; }
  function active() {
    var list = own();
    /* with no budget, example goals fill the row up to three */
    return locked ? list.map(withPhoto).concat(samples().slice(list.length)) : list;
  }
  function own() {
    var today = todayDate();
    return budgetGoals(goals, today).filter(function (g) { return !g.pausedAt; }).map(function (g) { return { g: g, date: project(g, today, null).date }; })
      .sort(function (a, b) { return (a.date ? a.date.getTime() : Infinity) - (b.date ? b.date.getTime() : Infinity); }).map(function (x) { return x.g; });
  }
  function current() { return active().filter(function (g) { return g.id === selected; })[0]; }
  function scenario() { return { type: type, value: type === "track" ? chosen() : values[type] }; }
  /* The personal track exists only if the user already set one up (on a goal or on the investment): its return and fee, or null. */
  function personal() {
    var g = current(), own = [g].concat(goals).filter(function (x) { return x && x.trackId === "custom" && x.annualReturnPct !== null && x.annualReturnPct !== undefined; })[0];
    var set = trackById("custom");
    if (set.defaultReturnPct !== null) return { ret: set.defaultReturnPct, fee: set.defaultFeePct || 0 };
    if (own) return { ret: own.annualReturnPct, fee: own.managementFeePct || 0 };
    if (budget && budget.investTrack === "custom" && budget.investRet !== null && budget.investRet !== undefined) return { ret: budget.investRet, fee: budget.investFee || 0 };
    return null;
  }
  /* The numbers used for a track: the goal's own for its current track, the user's for the personal one, else the track's defaults. */
  function rates(id) {
    var g = current(), t = trackById(id);
    if (id === g.trackId) return { ret: g.annualReturnPct, fee: g.managementFeePct || 0 };
    return id === "custom" ? personal() : { ret: t.defaultReturnPct, fee: t.defaultFeePct || 0 };
  }
  function netOf(id) { var r = rates(id); return netReturnPct(r.ret, r.fee); }
  /* the tracks on the bar, from the lowest net yearly return to the highest */
  function scale() {
    return TRACKS.filter(function (t) { return t.id !== "custom" || personal(); }).map(function (t) { return t.id; })
      .sort(function (a, b) { return netOf(a) - netOf(b); });
  }
  function trackFor(id) { var r = rates(id); return { id: id, labelHe: trackById(id).labelHe, defaultReturnPct: r.ret, defaultFeePct: r.fee }; }
  function chosen() { return trackFor(trackId); }
  /* picking the goal's own track changes nothing */
  function sameTrack() { return type === "track" && trackId === current().trackId; }
  function amountText() { return (type === "extra" ? "+ " : "") + money(values[type]); }

  function render() {
    locked = isEmptyBudget(budget);
    var today = todayDate(), list = active();
    el.classList.toggle("fu-locked", locked);
    var total = summarize(budget || { pool: 0, saving: 0 }, goals, today).accrued;
    q("#fu-total").innerHTML = "<span>" + esc(S["fu.total"]) + "<small>" + esc(fill(S["fu.count"], { n: own().length })) + '</small></span><b class="num">' + money(total) + "</b>";
    var old_ = q(".fu-lock"); if (old_) old_.remove(); /* the budget card is the first thing under the title, above the total */
    if (locked) q(".fu-hero").insertAdjacentHTML("beforebegin", lockHtml());
    el.classList.toggle("fu-none", !list.length);
    if (!list.length) {
      q("#fu-top-act").innerHTML = ""; q(".dirty-note").hidden = true;
      q("#fu-body").innerHTML = ghostHtml();
      q("#fu-back").addEventListener("click", function () { o.onBack(); });
      return;
    }
    if (!current()) selected = list[0].id;
    if (!trackId) trackId = current().trackId; /* the bar opens on the goal's own track */
    var many = wide.matches, h = '<div class="fu-card">' + (many ? '<div class="fu-bar">' : "") + '<div class="fu-seg" role="group" aria-label="' + esc(S["fu.whatif"]) + '">' + TYPES.map(function (t) {
      return '<button type="button" data-type="' + t.id + '" aria-pressed="' + (t.id === type) + '">' + esc(S["fu." + t.id]) + "</button>";
    }).join("") + "</div>" + (many ? "</div>" : "") + '<div class="fu-box">';
    if (type === "track") {
      var ids = scale();
      h += '<div class="fu-pick"><button type="button" class="fu-arrow" data-step="-1" aria-label="' + esc(S["fu.lower"]) + '">' + chevron("M9 5l7 7-7 7") + '</button><div><b id="fu-tname"></b><small id="fu-tinfo"></small></div>' +
        '<button type="button" class="fu-arrow" data-step="1" aria-label="' + esc(S["fu.higher"]) + '">' + chevron("M15 5l-7 7 7 7") + "</button></div>" +
        '<div class="fu-scale"><span class="fu-dots" aria-hidden="true">' + ids.map(function (id, i) {
          return '<i class="' + (id === current().trackId ? "now" : "") + '" style="right:' + (i / (ids.length - 1) * 100) + '%"></i>';
        }).join("") + '</span><input type="range" dir="ltr" id="fu-trange" min="0" max="' + (ids.length - 1) + '" step="1" value="' + ids.indexOf(trackId) + '" aria-label="' + esc(S["fu.track"]) + '"></div>' +
        '<div class="fu-ends"><span>' + esc(S["fu.lower"]) + "</span><span>" + esc(S["fu.higher"]) + '</span></div><p class="fu-risk">' + esc(S["fu.risk"]) + "</p>";
    } else {
      var d = def();
      values[type] = Math.min(values[type], maxFor());
      h += '<div class="fu-amount"><b class="num fu-val" id="fu-val" role="button" tabindex="0" title="' + esc(S["fu.typeAmount"]) + '" aria-label="' + esc(S["fu.typeAmount"]) + '"></b> <span>' + esc(S[d.unit]) + "</span></div>" +
        '<input type="range" dir="ltr" id="fu-range" min="' + d.min + '" max="' + barEnd() + '" step="' + d.step + '" value="' + thumb() + '" aria-label="' + esc(S["fu." + type]) + '">';
    }
    h += '</div></div><h2>' + esc(S["fu.pick"]) + '</h2><div class="fu-scroll" id="fu-scroll"><ol class="fu-line" id="fu-line"></ol></div>' + '<p class="fu-note">' + esc(S["fu.note"]) + "</p>";
    var old = q("#fu-scroll"), at = old ? old.scrollTop : 0; /* the list stays where the user scrolled it */
    q("#fu-body").innerHTML = h;
    paint();
    if (locked) Array.prototype.forEach.call(el.querySelectorAll("#fu-body > .fu-card, #fu-body > h2, #fu-body > .fu-scroll, #fu-body > .fu-note"), function (x) { x.setAttribute("inert", ""); });
    q("#fu-scroll").scrollTop = at;
  }
  /* No goals yet: the real what-if card, faded and untouchable, with an invitation to make the first goal on top of it. */
  function ghostHtml() {
    return '<div class="fu-ghost"><div class="fu-card" inert aria-hidden="true"><div class="fu-bar"><div class="fu-seg">' + TYPES.map(function (t) {
      return '<button type="button" tabindex="-1" aria-pressed="' + (t.id === "extra") + '">' + esc(S["fu." + t.id]) + "</button>";
    }).join("") + '</div></div><div class="fu-box"><div class="fu-amount"><b class="num fu-val">+ ' + money(600) + '</b> <span>' + esc(S["fu.perMonth"] || "בחודש") + '</span></div><input type="range" dir="ltr" min="0" max="100" value="35" tabindex="-1"></div></div>' +
      '<div class="fu-ghost-ov"><p>' + esc(S["fu.ghost.title"]) + "</p>" + Button({ id: "fu-back", label: S["fu.ghost.cta"] }) + "</div></div>";
  }
  function lockHtml() {
    return '<div class="fu-lock"><div class="fu-lockcard"><img src="pics/budget-bg.jpg" alt=""><p><b>' + esc(S["fu.lock.title"]) + "</b>" + esc(S["fu.lock.sub"]) + "</p></div>" +
      Button({ id: "fu-budget", label: S["fu.lock.cta"] }) + "</div>";
  }
  function chevron(d) { return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }

  /* The selected goal: dates, how much less (or more) time is left, the road to the target, and what the plan is made of. */
  function selectedCard(g, today) {
    var r = compare(g, today, sameTrack() ? null : scenario()), name = trackById(g.trackId).labelHe;
    var k = computeGoal(g, today).k, left = r.base.date ? r.base.months - k : 0;
    var diff = r.next.status === "achieved" ? left : r.diff;
    var changed = diff !== 0, pct = "", road = '<i style="width:100%"></i>', /* u = what changes (starts on the right), i = the rest */ mid = "", end = r.base.date;
    if (r.next.status === "achieved") mid = S["fu.now"];
    else if (!r.next.date) mid = S["fu.never"];
    else if (diff === 0) mid = S["fu.same"];
    else if (diff !== null) mid = fill(S[diff > 0 ? "fu.less" : "fu.more"], { t: durText(Math.abs(diff)) });
    /* Tracks show where the goal stands: the share of its whole time (start to arrival) that has already passed. Arriving sooner raises it, later lowers it. */
    if (type === "track") {
      if (r.next.status !== "achieved" && r.next.date && r.next.months > 0) {
        var part = Math.min(100, Math.round(k / r.next.months * 100));
        pct = '<span class="fu-pct"><b class="num">' + part + "%</b><small>" + esc(S["fu.passed"]) + "</small></span>";
        road = '<u style="width:' + part + '%"></u><i style="width:' + (100 - part) + '%"></i>';
        if (!diff) mid = fill(S["fu.remain"], { t: durText(r.next.months - k) });
        end = r.next.date;
      }
    } else if (diff && left > 0) {
      var n = Math.abs(diff), share = Math.min(100, Math.round(n / left * 100)); /* the bar shows the same share as the number, earlier or later */
      pct = '<span class="fu-pct"><b class="num">' + share + "%</b><small>" + esc(S[diff > 0 ? "fu.lessTime" : "fu.moreTime"]) + "</small></span>";
      road = '<u style="width:' + share + '%"></u><i style="width:' + (100 - share) + '%"></i>';
      if (diff < 0) end = r.next.date;
    }
    function chip(kind, label, now, next) { return '<span class="c-' + kind + '">' + esc(label) + " " + (next ? "<del>" + esc(now) + "</del> ← <b>" + esc(next) + "</b>" : "<b>" + esc(now) + "</b>") + "</span>"; }
    var chips = chip("t", S["fu.chip.track"], name, type === "track" && trackId !== g.trackId && !sameTrack() ? trackById(trackId).labelHe : "") +
      chip("i", S["fu.chip.initial"], money(g.initialAmount || 0)) + (lumpTotal(g) ? chip("i", S["fu.chip.added"], money(lumpTotal(g))) : "") +
      chip("m", S["fu.chip.monthly"], money(g.monthlyDeposit || 0), type === "extra" && values.extra > 0 ? money((g.monthlyDeposit || 0) + values.extra) : "");
    if (type === "lump" && values.lump > 0) chips += chip("i", S["fu.once"], "+ " + money(values.lump));
    /* what is still missing follows the amount on the bar, like the date does */
    var miss = Math.max(0, Math.ceil(computeGoal(g, today).remaining)), added = type === "track" ? 0 : Math.min(values[type], miss);
    return '<span class="fu-top"><span class="fu-pic">' + picture(g) + '</span><span class="fu-text"><b>' + esc(g.name) + '</b><span class="fu-dates">' +
      (changed && r.base.date ? '<del class="num">' + monthYear(r.base.date) + "</del>" : "") + '<span class="fu-date num">' + (r.next.date ? monthYear(r.next.date) : "—") + "</span></span></span>" + pct + "</span>" +
      '<span class="fu-money"><span>' + esc(S["fu.target"]) + ' <b class="num">' + money(g.targetAmount) + "</b></span><span>" + esc(S["fu.missing"]) + " " + (added ? '<del class="num">' + money(miss) + "</del> " : "") + '<b class="num">' + money(miss - added) + "</b></span></span>" +
      '<span class="fu-road" aria-hidden="true">' + road + '</span><span class="fu-way"><span>' + esc(S["fu.today"]) + "</span><b>" + esc(mid) + '</b><span class="num">' + (end ? monthYear(end) : "—") + "</span></span>" +
      '<span class="fu-chips">' + chips + "</span>";
  }

  /* Only the parts that follow the bar: the amount or track, the goals and the save button (the bar itself stays in place while dragging). */
  function paint() {
    var today = todayDate(), d = def(), range = q("#fu-range"), trange = q("#fu-trange");
    if (range) {
      q("#fu-val").textContent = amountText();
      range.value = thumb();
      range.style.setProperty("--p", (barEnd() > d.min ? (Number(range.value) - d.min) / (barEnd() - d.min) * 100 : 0) + "%");
      range.setAttribute("aria-valuetext", amountText() + " " + S[d.unit]);
    }
    if (trange) {
      var g0 = current(), ids = scale(), i = ids.indexOf(trackId), name = trackById(trackId).labelHe, rt = rates(trackId);
      q("#fu-tname").textContent = name;
      var info = fill(S["fu.rates"], { net: String(netOf(trackId)), ret: String(rt.ret), fee: String(rt.fee) });
      if (!sameTrack()) info += " · " + fill(S["fu.nowTrack"], { name: trackById(g0.trackId).labelHe, pct: String(netOf(g0.trackId)) });
      q("#fu-tinfo").textContent = info;
      trange.value = i;
      trange.setAttribute("aria-valuetext", name + ", " + info);
      el.querySelector('[data-step="-1"]').disabled = i === 0;
      el.querySelector('[data-step="1"]').disabled = i === ids.length - 1;
    }
    var at = q("#fu-scroll").scrollTop;
    var list = active(), rowOf = Math.floor(list.map(function (g) { return g.id; }).indexOf(selected) / 3); /* wide screens: three to a row */
    q("#fu-line").innerHTML = list.map(function (g, n) {
      var on = g.id === selected, inner;
      if (on) inner = selectedCard(g, today);
      else {
        var date = project(g, today, null).date;
        inner = '<span class="fu-pic">' + picture(g) + '</span><span class="fu-text"><b>' + esc(g.name) + '</b><span class="fu-dates"><span class="fu-date num">' + (date ? monthYear(date) : "—") + "</span><span>· " + esc(trackById(g.trackId).labelHe) + "</span></span></span>";
      }
      if (wide.matches) inner = '<span class="fu-ph">' + picture(g) + '</span><span class="fu-in">' + inner + "</span>";
      return '<li class="' + (on ? "on" : Math.floor(n / 3) === rowOf ? "beside" : "") + '"><button type="button" data-goal="' + esc(g.id) + '" aria-pressed="' + on + '">' + inner + "</button></li>";
    }).join("");
    fit();
    q("#fu-scroll").scrollTop = at;
    var act = q("#fu-top-act"), canSave = !locked && ((type === "extra" && values.extra > 0) || (type === "lump" && values.lump > 0) || (type === "track" && !sameTrack()));
    q(".dirty-note").hidden = !(canSave && touched);
    act.innerHTML = canSave ? Button({ id: "fu-save", label: S[!wide.matches ? "bd.save" : type === "track" ? "fu.saveTrack" : type === "lump" ? "fu.saveLump" : "fu.save"] }) : "";
  }
  /* With more than three goals only the list scrolls, in a window as tall as three of them (the selected one and two closed ones); the rest of the page stays put. */
  function fit() {
    var box = q("#fu-scroll"); if (!box) return;
    var items = Array.prototype.slice.call(box.querySelectorAll("li")), on = box.querySelector("li.on"), pad = parseFloat(getComputedStyle(box).paddingTop) || 0;
    /* wide screens: rows of three, the window reaches the bottom of the screen; narrow: three goals high */
    var many = !!on && items.length > 3;
    box.classList.toggle("many", many);
    if (!many) { box.style.maxHeight = ""; q("#fu-line").style.removeProperty("--row"); return; }
    if (wide.matches) {
      /* every row is as high as the one with the open card, so choosing a goal never changes heights */
      var list = q("#fu-line"); list.style.removeProperty("--row");
      var h = on.offsetHeight; list.style.setProperty("--row", h + "px");
      /* the goals take all the height left on the screen (never less than one row), and scroll inside it */
      var one = Math.ceil(h + 2 * pad); box.style.maxHeight = one + "px";
      var free = Math.floor(window.innerHeight - (el.querySelector(".foot").getBoundingClientRect().bottom + window.scrollY));
      if (free > 0) box.style.maxHeight = one + free + "px";
      return;
    }
    var closed = items.filter(function (li) { return li !== on; }), gap = parseFloat(getComputedStyle(q("#fu-line")).rowGap) || 0;
    box.style.maxHeight = Math.ceil(on.offsetHeight + closed[0].offsetHeight + closed[1].offsetHeight + 2 * gap + 2 * pad) + "px";
  }
  /* the selected goal is fully inside the window */
  function reveal() {
    var box = q("#fu-scroll"), on = box.querySelector("li.on"); if (!on) return;
    var b = box.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (r.top < b.top + 4) box.scrollTop -= b.top + 4 - r.top;
    else if (r.bottom > b.bottom - 4) box.scrollTop += r.bottom - (b.bottom - 4);
  }
  /* what saving would change: the goal after it, and the budget after it (null = the budget stays as it is) */
  function plan(today) {
    var g = current(), t = type === "track" ? chosen() : null, v = values[type], next, b = null;
    if (type === "track") next = changePlan(g, today, { trackId: t.id, annualReturnPct: Number(t.defaultReturnPct), managementFeePct: Number(t.defaultFeePct) });
    else if (type === "lump") { next = addLump(g, today, v); if (budget) b = Object.assign({}, budget, { pool: budget.pool + v }); }
    else {
      next = changePlan(g, today, { monthlyDeposit: g.monthlyDeposit + v });
    }
    next.notifiedMilestonePct = g.notifiedMilestonePct;
    return { goal: next, budget: b };
  }
  function row(label, from, to) {
    return "<span class=\"fu-cf-row\"><span>" + esc(label) + "</span><span>" + (from ? "<del><bdi>" + esc(from) + "</bdi></del> ← " : "") + "<b><bdi>" + esc(to) + "</bdi></b></span></span>";
  }
  function popup(today, p) {
    var g = current(), r = compare(g, today, scenario()), rows, note = S["fu.confirm.from"];
    if (type === "track") {
      var t = chosen();
      rows = (t.id !== g.trackId ? row(S["fu.chip.track"], trackById(g.trackId).labelHe, t.labelHe) : row(S["fu.chip.track"], "", t.labelHe)) +
        row(S["fu.cf.return"], netReturnPct(g.annualReturnPct, g.managementFeePct) + "%", netReturnPct(t.defaultReturnPct, t.defaultFeePct) + "%");
      note += " " + S["fu.cf.noPromise"];
    } else if (type === "lump") {
      rows = row(S["fu.cf.lumpGoal"], "", "+ " + money(values.lump)) + (p.budget ? row(S["fu.cf.pool"], money(budget.pool), money(p.budget.pool)) : "");
    } else {
      rows = row(S["fu.cf.deposit"], money(g.monthlyDeposit), money(p.goal.monthlyDeposit));
    }
    return '<span class="fu-cf-goal"><span class="fu-pic">' + picture(g) + "</span><span><b>" + esc(g.name) + "</b><span>" + esc(S["fu.cf.date"]) + " " +
      (r.base.date && r.diff !== 0 ? '<del class="num">' + monthYear(r.base.date) + "</del> " : "") + '<b class="num">' + (r.next.date ? monthYear(r.next.date) : "—") + "</b></span></span></span>" +
      '<span class="fu-cf-rows k-' + (type === "track" ? "v" : type === "lump" ? "i" : "m") + '">' + rows + "</span>" + fitHtml(p.fit, budget) + '<span class="fu-cf-note">' + esc(note) + "</span>";
  }

  function save(opener) {
    var today = todayDate(), p = plan(today), toSave = null;
    p.fit = type === "extra" ? checkFit(budget, goals, p.goal, today) : null;
    confirm.ask(opener, { title: S["fu.cf.title." + type], html: popup(today, p), onShow: function (body, yesButton) { toSave = wireFit(p.fit, budget, body, yesButton); } }).then(function (yes) {
      if (!yes || destroyed) return;
      p.budget = p.budget || toSave();
      o.repo.save(p.goal).then(function () {
        goals = goals.map(function (x) { return x.id === p.goal.id ? p.goal : x; });
        return (p.budget ? o.budgetRepo.save(p.budget) : Promise.resolve()).then(function () { return o.budgetRepo.load(); }).then(function (b) { budget = b; });
      }).then(function () {
        track("whatif_saved", { kind: type });
        values.extra = 0; values.lump = 0; type = "extra"; trackId = null; touched = false; render();
        showSuccess(S["fu.saved"], p.goal);
      }).catch(function () { render(); showToast(S["save.failed"]); });
    });
  }

  /* Another goal: the card that closes and the card that opens change height smoothly, and the new details fade in. */
  function cards() { return Array.prototype.slice.call(el.querySelectorAll("#fu-line button")); }
  function choose(id) {
    var before = {};
    cards().forEach(function (c) { before[c.dataset.goal] = { w: c.parentNode.getBoundingClientRect().width, h: c.offsetHeight, o: getComputedStyle(c).opacity }; });
    trackId = null; selected = id; render();
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reveal();
    if (wide.matches) return widen(id, before, still);
    cards().forEach(function (c) {
      if (c.dataset.goal === id) c.focus({ preventScroll: true });
      var was = before[c.dataset.goal], h = c.offsetHeight;
      if (still || !c.animate || !was || was.h === h) return;
      var timing = { duration: 360, easing: "cubic-bezier(0.22, 0.8, 0.3, 1)" };
      c.style.overflow = "hidden";
      c.animate([{ height: was.h + "px", opacity: was.o }, { height: h + "px", opacity: getComputedStyle(c).opacity }], timing).onfinish = function () { c.style.overflow = ""; };
      Array.prototype.forEach.call(c.children, function (part, i) {
        if (i || c.dataset.goal !== id) part.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 60, easing: "ease-out", fill: "backwards" });
      });
    });
  }
  /* wide screens: cards stay in their row and only their widths change, so nothing moves up or down and the list does not scroll */
  function widen(id, before, still) {
    cards().forEach(function (c) {
      if (c.dataset.goal === id) c.focus({ preventScroll: true });
      var li = c.parentNode, was = before[c.dataset.goal], w = li.getBoundingClientRect().width, inner = c.querySelector(".fu-in");
      if (still || !li.animate || !was || Math.abs(was.w - w) < 1) return;
      var timing = { duration: 480, easing: "cubic-bezier(0.22, 0.8, 0.3, 1)" };
      inner.style.width = inner.offsetWidth + "px"; /* the details keep their final width while the card opens, so the lines do not wrap */
      li.animate([{ flexBasis: was.w + "px" }, { flexBasis: w + "px" }], timing).onfinish = function () { inner.style.width = ""; };
      inner.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 120, easing: "ease-out", fill: "backwards" });
    });
  }
  /* The bars run from right to left in every browser: a left-to-right slider, mirrored (see future.css), with the side arrows swapped to match. */
  el.addEventListener("keydown", function (ev) {
    var r = ev.target;
    if (r.type !== "range" || (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight")) return;
    ev.preventDefault();
    if (ev.key === "ArrowLeft") r.stepUp(); else r.stepDown();
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  el.addEventListener("click", function (ev) {
    if (ev.target.closest("#fu-budget")) { o.onBudget(); return; }
    var b = ev.target.closest("#fu-body button"); if (!b) return;
    if (b.dataset.type) { type = b.dataset.type; trackId = null; touched = false; render(); q('[data-type="' + type + '"]').focus(); }
    else if (b.dataset.step) { trackTry(); touched = true; var ids = scale(); trackId = ids[ids.indexOf(trackId) + Number(b.dataset.step)]; paint(); if (b.disabled) q("#fu-trange").focus(); }
    else if (b.dataset.goal && b.dataset.goal !== selected) choose(b.dataset.goal);
    else if (b.id === "fu-save") save(b);
  });
  q("#fu-top-act").addEventListener("click", function (ev) { var b = ev.target.closest("#fu-save"); if (b) save(b); });
  /* A tap on the amount turns it into a field, so the number can be typed; it is held to the same ceiling as the bar. */
  function editAmount() {
    var b = q("#fu-val"); if (!b || b.querySelector("input")) return;
    var d = def(), inp = document.createElement("input"), done = false;
    inp.type = "text"; inp.inputMode = "numeric"; inp.dir = "ltr"; inp.className = "fu-val-in"; inp.value = String(values[type] || 0);
    inp.setAttribute("aria-label", S["fu.typeAmount"]);
    b.textContent = ""; b.appendChild(inp); inp.focus(); inp.select();
    function finish(commit) {
      if (done) return; done = true;
      if (commit) {
        var n = parseInt(inp.value.replace(/[^\d]/g, ""), 10);
        if (!isNaN(n)) { trackTry(); touched = true; values[type] = Math.max(d.min, Math.min(n, maxFor())); }
      }
      paint(); b.focus();
    }
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); finish(true); } else if (ev.key === "Escape") { ev.stopPropagation(); finish(false); } });
    inp.addEventListener("blur", function () { finish(true); });
  }
  el.addEventListener("click", function (ev) { if (ev.target.closest("#fu-val")) editAmount(); });
  el.addEventListener("keydown", function (ev) { if ((ev.key === "Enter" || ev.key === " ") && ev.target.id === "fu-val") { ev.preventDefault(); editAmount(); } });
  el.addEventListener("input", function (ev) { if (/^fu-t?range$/.test(ev.target.id)) { trackTry(); touched = true; } if (ev.target.id === "fu-range") { values[type] = Math.min(Number(ev.target.value), maxFor()); paint(); }
    else if (ev.target.id === "fu-trange") { trackId = scale()[Number(ev.target.value)]; paint(); } });

  var help = createPageHelp({ tabs: [
    { tab: "help.tab.play", empty: "help.play.none", example: "play", source: function () { return q(".fu-card"); }, items: [
      { text: "help.play.question", at: [".fu-seg"], x: 0.5, y: 0.001 },
      { text: "help.play.value", at: [".fu-amount", ".fu-pick > div"], x: 0.12 },
      { text: "help.play.bar", at: ["input[type=range]"], x: 0.5 }] },
    { tab: "help.tab.result", empty: "help.result.none", example: "result", cls: "fu-line fu-help", source: function () { return q("#fu-line li.on"); }, items: [
      { text: "help.result.date", at: [".fu-date"], x: -0.2 },
      { text: "help.result.share", at: [".fu-pct"], x: 1.15, y: 0.3 },
      { text: "help.result.road", at: [".fu-road"], x: 0.5 },
      { text: "help.result.plan", at: [".fu-chips"], x: 0.02 }] }
  ] });
  q("#fu-help").addEventListener("click", function () { help.open(this); });
  window.addEventListener("resize", fit);
  wide.addEventListener("change", relayout);
  if (document.fonts) document.fonts.ready.then(function () { if (!destroyed) fit(); });

  Promise.all([o.budgetRepo.load(), o.repo.load()]).then(function (r) {
    if (destroyed) return;
    budget = r[0]; goals = r[1] || []; loaded = true; render(); pageLoad.done();
  }).catch(function () { pageLoad.done(); if (!destroyed) showToast(S["bd.loadFailed"]); });
  setTimeout(function () { var t = q("#fu-title"); if (t) t.focus(); }, 0);
  return { el: el, destroy: function () { destroyed = true; window.removeEventListener("resize", fit); wide.removeEventListener("change", relayout); help.destroy(); confirm.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
