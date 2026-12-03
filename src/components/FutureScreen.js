import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { money, todayDate, durText } from "../lib/format.js";
import { fill } from "./BudgetForm.js";
import { summarize, budgetGoals } from "../lib/budget.js";
import { computeGoal, changePlan, addLump, lumpTotal, netReturnPct } from "../lib/calc.js";
import { compare, project } from "../lib/whatif.js";
import { TRACKS, trackById } from "../data/tracks.js";
import { Button } from "./ui/Button.js";
import { createAppHeader } from "./AppHeader.js";
import { createProfileDialog } from "./ProfileDialog.js";
import { createNotificationsScreen } from "./NotificationsScreen.js";
import { createInvestDialog } from "./InvestDialog.js";
import { createConfirm } from "./ConfirmDialog.js";
import { markRead, markAllRead, unreadCount } from "../lib/notifications.js";
import { showToast } from "./ui/Toast.js";

/* "העתיד שלי": a full page opened from the menu. Everything saved so far, then a "what if" game: pick a question, set it with the bar, tap a goal on the timeline.
   Only that goal moves. A new deposit or track can be saved to the goal (from today on). o = the same services as the budget page, plus o.onBack() and o.onBudget(). */
var TYPES = [
  { id: "extra", min: 0, max: 2000, step: 50, value: 300, unit: "fu.perMonth" },
  { id: "lump", min: 0, max: 50000, step: 500, value: 5000, unit: "fu.once" },
  { id: "skip", min: 1, max: 12, step: 1, value: 1, unit: "fu.months" },
  { id: "track" }
];
/* the tracks on the bar, from the lowest net yearly return to the highest */
var SCALE = TRACKS.filter(function (t) { return t.id !== "custom"; }).map(function (t) { return { t: t, net: netReturnPct(t.defaultReturnPct, t.defaultFeePct) }; })
  .sort(function (a, b) { return a.net - b.net; });
function scaleIndex(id) { for (var i = 0; i < SCALE.length; i++) if (SCALE[i].t.id === id) return i; return -1; }
function monthYear(d) { return String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear(); }
function picture(g) { return g.image ? '<img src="' + esc(String(g.image).replace(/^pics\/icons\/(goal-\d+\.webp)$/, "pics/cards/$1")) + '" alt="">' : '<span aria-hidden="true">' + esc(g.emoji || "🎯") + "</span>"; }

export function createFutureScreen(o) {
  var el = fromHTML('<div class="fu-page"><div class="wrap fu-wrap"><section class="fu-hero"><h1 id="fu-title" tabindex="-1">' + esc(S["fu.title"]) + '</h1><div class="fu-total" id="fu-total"></div></section>' +
    '<div id="fu-body"></div></div><footer class="foot">' + S["disclaimer"] + "</footer></div>");
  var q = function (s) { return el.querySelector(s); };
  var profile = { name: "", email: "", photo: null, phone: "" }, notifications = [];
  var profileDialog = createProfileDialog({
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
    onNotifications: function (opener) {
      if (notifScreen.isOpen()) { notifScreen.close(); return; }
      notifScreen.open(notifications, todayDate(), opener, Math.max(0, Math.round(header.el.getBoundingClientRect().bottom)));
    },
    onProfile: function (opener) { profileDialog.open(profile, opener); },
    onSavings: function (opener) { invest.open(opener); },
    onLogout: function () { o.onLogout(); }
  });
  el.insertBefore(header.el, el.firstChild);
  o.auth.getProfile().then(function (p) { profile = p; header.setProfile(p); }).catch(function () {});
  o.notifRepo.load().then(function (n) { notifications = n; refreshBell(); }).catch(function () {});
  var goals = [], budget = null, destroyed = false, type = "extra", selected = null, trackId = null;
  var edits = {}, editing = false; /* the user's own return / fee per track, for this goal; whether the two fields are open */
  var values = {}; TYPES.forEach(function (t) { values[t.id] = t.value; });
  var invest = createInvestDialog({ budgetRepo: o.budgetRepo, goals: function () { return goals; }, onSaved: function (b) { budget = b; render(); } });
  var confirm = createConfirm({ title: S["fu.confirm.title"], body: "", yes: S["fu.confirm.yes"], no: S["fu.confirm.no"], variant: "primary" });

  function def() { return TYPES.filter(function (t) { return t.id === type; })[0]; }
  function active() {
    var today = todayDate();
    return budgetGoals(goals, today).map(function (g) { return { g: g, date: project(g, today, null).date }; })
      .sort(function (a, b) { return (a.date ? a.date.getTime() : Infinity) - (b.date ? b.date.getTime() : Infinity); }).map(function (x) { return x.g; });
  }
  function current() { return active().filter(function (g) { return g.id === selected; })[0]; }
  function scenario() { return { type: type, value: type === "track" ? chosen() : values[type] }; }
  /* The picked track with the numbers used for it: what the user typed, else the goal's own (for its current track), else the track's defaults. */
  function rates(id) {
    var g = current(), t = trackById(id), own = id === g.trackId, e = edits[id] || {};
    return { ret: "ret" in e ? e.ret : own ? g.annualReturnPct : t.defaultReturnPct, fee: "fee" in e ? e.fee : own ? g.managementFeePct || 0 : t.defaultFeePct || 0 };
  }
  function chosen() { var r = rates(trackId); return { id: trackId, labelHe: trackById(trackId).labelHe, defaultReturnPct: r.ret, defaultFeePct: r.fee }; }
  function valid() { var r = rates(trackId); return r.ret !== null && r.ret !== "" && r.ret >= 0 && r.ret <= 100 && r.fee !== "" && r.fee >= 0 && r.fee <= 10; }
  /* nothing to change: the goal's own track with its own numbers, or numbers that are not filled in yet */
  function sameTrack() {
    if (type !== "track") return false;
    var g = current(), r = rates(trackId);
    return !valid() || (trackId === g.trackId && Number(r.ret) === Number(g.annualReturnPct) && Number(r.fee) === Number(g.managementFeePct || 0));
  }
  function amountText() { var v = values[type]; return type === "skip" ? String(v) : (type === "extra" ? "+ " : "") + money(v); }

  function render() {
    var today = todayDate(), list = active();
    var total = summarize(budget || { pool: 0, saving: 0 }, goals, today).accrued;
    q("#fu-total").innerHTML = "<span>" + esc(S["fu.total"]) + "<small>" + esc(fill(S["fu.count"], { n: list.length })) + '</small></span><b class="num">' + money(total) + "</b>";
    if (!list.length) {
      q("#fu-body").innerHTML = '<p class="fu-empty">' + esc(S["fu.empty"]) + "</p>" + Button({ id: "fu-back", label: S["fu.toGoals"], block: true });
      q("#fu-back").addEventListener("click", function () { o.onBack(); });
      return;
    }
    if (!current()) selected = list[0].id;
    if (!trackId) trackId = TRACKS.filter(function (t) { return t.id !== current().trackId && t.id !== "custom"; })[0].id;
    var h = '<div class="fu-card"><div class="fu-seg" role="group" aria-label="' + esc(S["fu.whatif"]) + '">' + TYPES.map(function (t) {
      return '<button type="button" data-type="' + t.id + '" aria-pressed="' + (t.id === type) + '">' + esc(S["fu." + t.id]) + "</button>";
    }).join("") + '</div><div class="fu-box">';
    if (type === "track") {
      var cur = scaleIndex(current().trackId);
      h += '<div class="fu-pick"><button type="button" class="fu-arrow" data-step="-1" aria-label="' + esc(S["fu.lower"]) + '">' + chevron("M9 5l7 7-7 7") + '</button><div><b id="fu-tname"></b><small id="fu-tinfo"></small></div>' +
        '<button type="button" class="fu-arrow" data-step="1" aria-label="' + esc(S["fu.higher"]) + '">' + chevron("M15 5l-7 7 7 7") + "</button></div>" +
        '<div class="fu-scale"><span class="fu-dots" aria-hidden="true">' + SCALE.map(function (x, i) {
          return '<i class="' + (i === cur ? "now" : "") + '" style="right:' + (i / (SCALE.length - 1) * 100) + '%"></i>';
        }).join("") + '</span><input type="range" dir="ltr" id="fu-trange" min="0" max="' + (SCALE.length - 1) + '" step="1" value="' + scaleIndex(trackId) + '" aria-label="' + esc(S["fu.track"]) + '"></div>' +
        '<div class="fu-ends"><span>' + esc(S["fu.lower"]) + "</span><span>" + esc(S["fu.higher"]) + "</span></div>" +
        '<div class="fu-own"><button type="button" data-custom aria-pressed="' + (trackId === "custom") + '">' + esc(trackById("custom").labelHe) + '</button><button type="button" data-edit aria-expanded="' + (editing || trackId === "custom") + '">' + esc(S["fu.edit"]) + "</button></div>" +
        (editing || trackId === "custom" ? '<div class="fu-fields">' + numberField("fu-ret", S["plan.track.returnShort"], 100) + numberField("fu-fee", S["plan.track.feeShort"], 10) + "</div>" : "") + '<p class="fu-risk">' + esc(S["fu.risk"]) + "</p>";
    } else {
      var d = def();
      h += '<div class="fu-amount"><b class="num" id="fu-val"></b> <span>' + esc(S[d.unit]) + "</span></div>" +
        '<input type="range" dir="ltr" id="fu-range" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + values[type] + '" aria-label="' + esc(S["fu." + type]) + '">';
    }
    h += '</div></div><h2>' + esc(S["fu.pick"]) + '</h2><ol class="fu-line" id="fu-line"></ol><div id="fu-act"></div><p class="fu-note">' + esc(S["fu.note"]) + "</p>";
    q("#fu-body").innerHTML = h;
    paint();
  }
  function numberField(id, label, max) { return '<label for="' + id + '"><span>' + esc(label) + '</span><input type="number" id="' + id + '" inputmode="decimal" min="0" max="' + max + '" step="any"></label>'; }
  function chevron(d) { return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }

  /* The selected goal: dates, how much less (or more) time is left, the road to the target, and what the plan is made of. */
  function selectedCard(g, today) {
    var r = compare(g, today, sameTrack() ? null : scenario()), name = trackById(g.trackId).labelHe;
    var k = computeGoal(g, today).k, left = r.base.date ? r.base.months - k : 0;
    var diff = r.next.status === "achieved" ? left : r.diff, later = diff < 0 || !r.next.date;
    var changed = diff !== 0, pct = "", road = '<i style="width:100%"></i>', mid = "", end = r.base.date;
    if (r.next.status === "achieved") mid = S["fu.now"];
    else if (!r.next.date) mid = S["fu.never"];
    else if (diff === 0) mid = S["fu.same"];
    else if (diff !== null) mid = fill(S[diff > 0 ? "fu.less" : "fu.more"], { t: durText(Math.abs(diff)) });
    if (diff && left > 0) {
      var n = Math.abs(diff), share = Math.min(100, Math.round(n / left * 100)), mark = diff > 0 ? share : n / (left + n) * 100;
      pct = '<span class="fu-pct"><b class="num">' + share + "%</b><small>" + esc(S[diff > 0 ? "fu.lessTime" : "fu.moreTime"]) + "</small></span>";
      road = '<u style="width:' + mark + '%"></u><i style="width:' + (100 - mark) + '%"></i>';
      if (diff < 0) end = r.next.date;
    }
    function chip(label, now, next) { return "<span>" + esc(label) + " " + (next ? "<del>" + esc(now) + "</del> ← <b>" + esc(next) + "</b>" : "<b>" + esc(now) + "</b>") + "</span>"; }
    var chips = chip(S["fu.chip.track"], name, type === "track" && trackId !== g.trackId && !sameTrack() ? trackById(trackId).labelHe : "") +
      chip(S["fu.chip.initial"], money(g.initialAmount || 0)) + (lumpTotal(g) ? chip(S["fu.chip.added"], money(lumpTotal(g))) : "") +
      chip(S["fu.chip.monthly"], money(g.monthlyDeposit || 0), type === "extra" && values.extra > 0 ? money((g.monthlyDeposit || 0) + values.extra) : "");
    if (type === "lump" && values.lump > 0) chips += chip(S["fu.once"], "+ " + money(values.lump));
    if (type === "skip") chips += chip(S["fu.skip"], String(values.skip));
    return '<span class="fu-top"><span class="fu-pic">' + picture(g) + '</span><span class="fu-text"><b>' + esc(g.name) + '</b><span class="fu-dates">' +
      (changed && r.base.date ? '<del class="num">' + monthYear(r.base.date) + "</del>" : "") + '<span class="fu-date num">' + (r.next.date ? monthYear(r.next.date) : "—") + "</span></span></span>" + pct + "</span>" +
      '<span class="fu-road' + (later ? " later" : "") + '" aria-hidden="true">' + road + '</span><span class="fu-way"><span>' + esc(S["fu.today"]) + "</span><b>" + esc(mid) + '</b><span class="num">' + (end ? monthYear(end) : "—") + "</span></span>" +
      '<span class="fu-chips">' + chips + "</span>";
  }

  /* Only the parts that follow the bar: the amount or track, the goals and the save button (the bar itself stays in place while dragging). */
  function paint() {
    var today = todayDate(), d = def(), range = q("#fu-range"), trange = q("#fu-trange");
    if (range) {
      q("#fu-val").textContent = amountText();
      range.style.setProperty("--p", ((values[type] - d.min) / (d.max - d.min) * 100) + "%");
      range.setAttribute("aria-valuetext", amountText() + " " + S[d.unit]);
    }
    if (trange) {
      var g0 = current(), i = scaleIndex(trackId), name = trackById(trackId).labelHe, rt = rates(trackId);
      q("#fu-tname").textContent = name;
      var info = valid() ? fill(S["fu.rates"], { net: String(netReturnPct(rt.ret, rt.fee)), ret: String(rt.ret), fee: String(rt.fee) }) : S["fu.needReturn"];
      if (!sameTrack() && valid()) info += " · " + fill(S["fu.nowTrack"], { name: trackById(g0.trackId).labelHe, pct: String(netReturnPct(g0.annualReturnPct, g0.managementFeePct)) });
      q("#fu-tinfo").textContent = info;
      if (i >= 0) trange.value = i;
      trange.parentNode.classList.toggle("off", i < 0); /* a personal track is not on the bar */
      trange.setAttribute("aria-valuetext", name + ", " + info);
      [["#fu-ret", rt.ret], ["#fu-fee", rt.fee]].forEach(function (x) { var f = q(x[0]); if (f && f !== document.activeElement) f.value = x[1] === null ? "" : x[1]; });
      el.querySelector('[data-step="-1"]').disabled = i === 0;
      el.querySelector('[data-step="1"]').disabled = i === SCALE.length - 1;
    }
    q("#fu-line").innerHTML = active().map(function (g) {
      var on = g.id === selected, inner;
      if (on) inner = selectedCard(g, today);
      else {
        var date = project(g, today, null).date;
        inner = '<span class="fu-pic">' + picture(g) + '</span><span class="fu-text"><b>' + esc(g.name) + '</b><span class="fu-dates"><span class="fu-date num">' + (date ? monthYear(date) : "—") + "</span><span>· " + esc(trackById(g.trackId).labelHe) + "</span></span></span>";
      }
      return '<li class="' + (on ? "on" : "") + '"><button type="button" data-goal="' + esc(g.id) + '" aria-pressed="' + on + '">' + inner + "</button></li>";
    }).join("");
    var act = q("#fu-act"), canSave = (type === "extra" && values.extra > 0) || (type === "lump" && values.lump > 0) || (type === "track" && !sameTrack());
    act.innerHTML = canSave ? Button({ id: "fu-save", label: S[type === "track" ? "fu.saveTrack" : type === "lump" ? "fu.saveLump" : "fu.save"], block: true }) : "";
  }
  /* what saving would change: the goal after it, and the budget after it (null = the budget stays as it is) */
  function plan(today) {
    var g = current(), t = type === "track" ? chosen() : null, v = values[type], next, b = null;
    if (type === "track") next = changePlan(g, today, { trackId: t.id, annualReturnPct: Number(t.defaultReturnPct), managementFeePct: Number(t.defaultFeePct) });
    else if (type === "lump") { next = addLump(g, today, v); if (budget) b = Object.assign({}, budget, { pool: budget.pool + v }); }
    else {
      next = changePlan(g, today, { monthlyDeposit: g.monthlyDeposit + v });
      /* with income and expenses the monthly saving is what is left of them, so it is not ours to raise */
      if (budget && budget.mode !== "ie") b = Object.assign({}, budget, { saving: budget.saving + v, savingManual: budget.saving + v });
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
      rows = row(S["fu.cf.deposit"], money(g.monthlyDeposit), money(p.goal.monthlyDeposit)) + (p.budget ? row(S["fu.cf.saving"], money(budget.saving), money(p.budget.saving)) : "");
      if (budget && !p.budget) {
        var sum = summarize(budget, goals, today), left = Math.round(sum.saving - sum.required - values.extra);
        note = fill(S[left >= 0 ? "fu.confirm.fits" : "fu.confirm.over"], { amount: Math.abs(left).toLocaleString("he-IL") }) + " " + note;
      }
    }
    return '<span class="fu-cf-goal"><span class="fu-pic">' + picture(g) + "</span><span><b>" + esc(g.name) + "</b><span>" + esc(S["fu.cf.date"]) + " " +
      (r.base.date && r.diff !== 0 ? '<del class="num">' + monthYear(r.base.date) + "</del> " : "") + '<b class="num">' + (r.next.date ? monthYear(r.next.date) : "—") + "</b></span></span></span>" +
      '<span class="fu-cf-rows">' + rows + '</span><span class="fu-cf-note">' + esc(note) + "</span>";
  }

  function save(opener) {
    var today = todayDate(), p = plan(today);
    confirm.ask(opener, { title: S["fu.cf.title." + type], html: popup(today, p) }).then(function (yes) {
      if (!yes || destroyed) return;
      o.repo.save(p.goal).then(function () {
        goals = goals.map(function (x) { return x.id === p.goal.id ? p.goal : x; });
        return p.budget ? o.budgetRepo.save(p.budget).then(function () { budget = p.budget; }) : null;
      }).then(function () {
        values.extra = 0; values.lump = 0; type = "extra"; trackId = null; edits = {}; editing = false; render();
        showToast(S["fu.saved"], "success");
      }).catch(function () { render(); showToast(S["save.failed"]); });
    });
  }

  /* Another goal: the card that closes and the card that opens change height smoothly, and the new details fade in. */
  function cards() { return Array.prototype.slice.call(el.querySelectorAll("#fu-line button")); }
  function choose(id) {
    var before = {};
    cards().forEach(function (c) { before[c.dataset.goal] = { h: c.offsetHeight, o: getComputedStyle(c).opacity }; });
    trackId = null; edits = {}; editing = false; selected = id; render();
    var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  /* The bars run from right to left in every browser: a left-to-right slider, mirrored (see future.css), with the side arrows swapped to match. */
  el.addEventListener("keydown", function (ev) {
    var r = ev.target;
    if (r.type !== "range" || (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight")) return;
    ev.preventDefault();
    if (ev.key === "ArrowLeft") r.stepUp(); else r.stepDown();
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  el.addEventListener("click", function (ev) {
    var b = ev.target.closest("#fu-body button"); if (!b) return;
    if (b.dataset.type) { type = b.dataset.type; render(); q('[data-type="' + type + '"]').focus(); }
    else if (b.dataset.step) { var at = scaleIndex(trackId); trackId = SCALE[at < 0 ? 0 : at + Number(b.dataset.step)].t.id; if (at < 0) render(); else paint(); if (b.disabled) q("#fu-trange").focus(); }
    else if (b.hasAttribute("data-custom")) { trackId = "custom"; render(); q("#fu-ret").focus(); }
    else if (b.hasAttribute("data-edit")) { editing = !(editing || trackId === "custom"); render(); q("[data-edit]").focus(); }
    else if (b.dataset.goal && b.dataset.goal !== selected) choose(b.dataset.goal);
    else if (b.id === "fu-save") save(b);
  });
  el.addEventListener("input", function (ev) { if (ev.target.id === "fu-range") { values[type] = Number(ev.target.value); paint(); }
    else if (ev.target.id === "fu-trange") { var was = trackId; trackId = SCALE[Number(ev.target.value)].t.id; if (was === "custom") { render(); q("#fu-trange").focus(); } else paint(); }
    else if (ev.target.id === "fu-ret" || ev.target.id === "fu-fee") {
      var key = ev.target.id === "fu-ret" ? "ret" : "fee", e = edits[trackId] || (edits[trackId] = {});
      e[key] = ev.target.value === "" ? (key === "ret" ? null : 0) : Number(ev.target.value); paint();
    } });

  Promise.all([o.budgetRepo.load(), o.repo.load()]).then(function (r) {
    if (destroyed) return;
    budget = r[0]; goals = r[1] || []; render();
  }).catch(function () { if (!destroyed) showToast(S["bd.loadFailed"]); });
  setTimeout(function () { var t = q("#fu-title"); if (t) t.focus(); }, 0);
  return { el: el, destroy: function () { destroyed = true; confirm.destroy(); notifScreen.destroy(); profileDialog.destroy(); header.destroy(); el.remove(); } };
}
