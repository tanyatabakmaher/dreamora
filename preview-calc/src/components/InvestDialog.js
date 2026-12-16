import { track } from "../lib/track.js";
import { fromHTML, esc } from "../lib/dom.js";
import { S } from "../strings.js";
import { TRACKS, trackById } from "../data/tracks.js";
import { netReturnPct, toISODate, parseISODate } from "../lib/calc.js";
import { money, todayDate, fmtDate, durText } from "../lib/format.js";
import { heat, mmYYYY } from "../lib/heat.js";
import { summarize, investmentView, investDeposit, investRoom, closePeriod, investFloor, carryInvestment, isEmptyBudget } from "../lib/budget.js";
import { Field, setFieldError } from "./ui/Field.js";
import { Button, IconButton } from "./ui/Button.js";
import { CalendarIcon, CoinsIcon } from "./ui/Icons.js";
import { createModal } from "./ui/Modal.js";
import { showToast, showSuccess } from "./ui/Toast.js";
import { createBudgetHero } from "./BudgetHero.js";
import { commitRates } from "./RateChange.js";
import { hasOwnRate, baseRate } from "../lib/trackRates.js";

/* "ההשקעה שלי": the dialog behind the investment row of the budget summary. The money that is not allocated to a goal (plus what is left of the monthly saving after the goals) is invested in a track since a date.
   Top: the budget picture fading into the sheet, a panel with the total value big next to two rings (outer: put in vs. interest earned, inner: the monthly deposit out of the monthly saving) and three coloured columns (put in, interest, per month).
   Below, two tabs: "track" (the same track list as the goal flow: risk tag, bar with the net yearly return, average monthly interest on the side, open row = return - fee for this investment only; then the monthly deposit with a - / + stepper (up to what is left of the saving after the goals) and the start date)
   and "history" (the periods in the tracks the user went through). Switching to another track keeps the previous one as a past period.
   o.budgetRepo, o.goals() -> the goals, o.onSaved(budget). open(openerEl).
   The app shows it as a full page: o.toPage() (optional) is what open() does then, and o.page = true builds that page's content (el, load(), save(button), destroy()); o.onState(dirty, busy) tells the page what is not saved yet.
   Page without a budget: the same page, with the banner asking for the budget (o.onBudget()), the tracks dimmed and nothing to save; hasBudget() tells which one it is. load() rejects when the budget cannot be read.
   Wide screens: three columns without tabs, value + deposit + save on the side, then the tracks and the history, each scrolling on its own.
   Phones: the value panel and the tabs stay put, the explanation and the picked tab scroll. */
function fill(t, m) { return Object.keys(m).reduce(function (s, k) { return s.split("{" + k + "}").join(m[k]); }, t); }
function pctOf(v, total) { return total > 0 ? Math.max(0, Math.min(100, v / total * 100)) : 0; }

function rings(size, outer, inner, sw) {
  sw = sw || 8; var h = size / 2, r1 = (size - sw) / 2, r2 = r1 - sw - 3;
  function arc(r, parts) {
    var c = 2 * Math.PI * r, off = 0, out = '<circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" class="bh-track" stroke-width="' + sw + '"/>';
    parts.forEach(function (p) {
      if (p.p <= 0) return;
      var l = c * p.p / 100;
      out += '<circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" class="' + p.cls + '" stroke-width="' + sw + '" stroke-dasharray="' + l.toFixed(1) + " " + (c - l).toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" transform="rotate(-90 ' + h + " " + h + ')"/>';
      off += l;
    });
    return out;
  }
  return '<svg class="bh-rings" viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" aria-hidden="true">' + arc(r1, outer) + (inner ? arc(r2, inner) : "") + "</svg>";
}
function trackRowHtml(t) {
  return '<div class="pln-track" data-id="' + t.id + '"><button type="button" class="pln-trackhead" role="radio" aria-checked="false" aria-expanded="false">' +
    '<span class="pln-radio" aria-hidden="true"></span><span class="pln-namecol"><span class="pln-trackname">' + esc(t.labelHe.length <= 8 ? t.labelHe.replace(/ /g, " ") : t.labelHe) + "</span>" +
    (t.risk ? '<span class="pln-risk r-' + t.risk + '"><span class="pln-sig" aria-hidden="true"><i></i><i></i><i></i></span>' + esc(S["plan.risk." + t.risk]) + "</span>" : "") + "</span>" +
    '<span class="pln-side"><span class="pln-amt iv-amt"><bdi class="pln-amtnum"></bdi><small>' + esc(S["inv.track.perMonth"]) + "</small></span></span></button>" +
    '<div class="pln-bartrack"><i aria-hidden="true"></i><span class="pln-barlbl"></span></div>' +
    '<div class="pln-panel" hidden><div class="pln-eq">' +
    Field({ id: "inv-ret-" + t.id, label: S["plan.track.returnShort"], type: "number", num: true, attrs: 'inputmode="decimal" min="0" max="100" step="any"' }) +
    '<span class="pln-op" aria-hidden="true">−</span>' +
    Field({ id: "inv-fee-" + t.id, label: S["plan.track.feeShort"], type: "number", num: true, attrs: 'inputmode="decimal" min="0" max="10" step="any"' }) +
    '<span class="pln-op" aria-hidden="true">=</span><span class="pln-netchip" aria-live="polite"></span></div>' +
    '<div class="pln-net" hidden></div>' +
    '<div class="pln-eqfoot" hidden><span></span><button type="button" class="pln-link pln-reset">' + esc(S["plan.track.reset"]) + "</button></div>" +
    '<div class="pln-local">' + esc(S["inv.track.local"]) + "</div></div></div>";
}

export function createInvestDialog(o) {
  var root = fromHTML('<div class="sheet planflow inv" data-tab="track" role="dialog" aria-modal="true" aria-labelledby="inv-title">' +
    '<div class="sheet-head"><h2 id="inv-title">' + esc(S["inv.title"]) + "</h2>" + IconButton({ id: "inv-close", label: S["form.close"], glyph: "\u2715" }) + "</div>" +
    '<div class="inv-seg" role="tablist"><i aria-hidden="true"></i>' +
    '<button type="button" role="tab" id="inv-tab-track" data-tab="track" aria-selected="true">' + esc(S["inv.tab.track"]) + "</button>" +
    '<button type="button" role="tab" id="inv-tab-history" data-tab="history" aria-selected="false"></button></div>' +
    '<div class="inv-panes"><section class="inv-pane" id="inv-pane-track"><h3 class="inv-sl">' + esc(S["inv.tracks"]) + "</h3>" +
    '<div class="pln-tracks" id="inv-tracks" role="radiogroup" aria-label="' + esc(S["inv.tracks"]) + '"></div><div class="err" id="inv-track-err" role="alert"></div>' +
    '<div class="inv-led"><div class="inv-fl inv-dep"><span class="inv-ic mn" aria-hidden="true">' + CoinsIcon() + '</span><span class="inv-fl-t">' + esc(S["inv.l.monthly"]) + '<small id="inv-room"></small></span>' +
    '<bdi class="inv-depval" id="inv-depval"></bdi><span class="inv-step"><button type="button" id="inv-dep-minus" aria-label="' + esc(S["inv.dep.less"]) + '">\u2212</button><button type="button" id="inv-dep-plus" aria-label="' + esc(S["inv.dep.more"]) + '">+</button></span></div>' +
    '<label class="inv-fl" for="inv-date"><span class="inv-ic" aria-hidden="true">' + CalendarIcon() + '</span><span class="inv-fl-t">' + esc(S["inv.date"]) + "</span>" +
    '<input class="inv-date" id="inv-date" type="date" aria-label="' + esc(S["inv.date.aria"]) + '"></label></div><div class="err" id="inv-date-err" role="alert"></div>' +
    '<div class="inv-actions">' + Button({ id: "inv-save", label: S["inv.save"], block: true }) + "</div></section>" +
    '<section id="inv-pane-history" class="inv-pane off" inert><h3 class="inv-sl">' + esc(S["inv.hist.title"]) + '</h3><div id="inv-hist"></div></section></div></div>');
  var $ = function (sel) { return root.querySelector(sel); };
  var modal = o.page ? null : createModal({ sheet: root });
  var wide = window.matchMedia("(min-width: 1000px)");
  /* picture + title row (the panel is filled in by paintHero) */
  var hero = createBudgetHero();
  hero.top.appendChild($(".sheet-head")); /* title and close on one row, like the other popups */
  root.insertBefore(hero.el, root.firstChild);
  var panel = hero.el.querySelector(".bh-panel");
  if (o.page) arrange();
  /* The same pieces as in the dialog, as a page (the title and the close button belong to the dialog only).
     Wide screens: three columns. Phones: the value banner and the tabs stay put, the explanation and the picked tab scroll under them. */
  var unwatch = null;
  function arrange() {
    root.className = "planflow inv"; ["role", "aria-modal", "aria-labelledby"].forEach(function (a) { root.removeAttribute(a); });
    hero.top.textContent = "";
    var box = function (cls) { var d = document.createElement("div"); d.className = cls; for (var i = 1; i < arguments.length; i++) d.appendChild(arguments[i]); return d; };
    var track = $("#inv-pane-track"), hist = $("#inv-pane-history"), seg = $(".inv-seg");
    var about = fromHTML('<div class="sv-about"><b>' + esc(S["inv.about.title"]) + "</b><p>" + esc(S["inv.about.text"]) + "</p></div>");
    var tracks = $("#inv-tracks"), trackErr = $("#inv-track-err"), led = $(".inv-led"), dateErr = $("#inv-date-err"), actions = $(".inv-actions"), inv = $("#inv-hist");
    var card = box("sv-card"), side = box("sv-side"), list = box("sv-scroll"), histBox = box("sv-scroll sv-histbox"), body = box("sv-body");
    $(".inv-panes").remove();
    var add = function (host) { for (var i = 1; i < arguments.length; i++) host.appendChild(arguments[i]); };
    function layout() {
      var cols = wide.matches;
      root.classList.toggle("sv-cols", cols); root.classList.toggle("sv-stack", !cols);
      seg.hidden = cols;
      if (cols) {
        add(card, led, dateErr, actions); add(side, hero.el, about, card);
        add(list, tracks, trackErr); add(track, list);
        add(histBox, inv); add(hist, histBox);
        add(root, side, track, hist); body.remove();
        hist.classList.remove("off"); hist.removeAttribute("inert"); track.classList.remove("off"); track.removeAttribute("inert");
      } else {
        add(track, tracks, trackErr, led, dateErr, actions); add(hist, inv);
        add(body, about, track, hist); add(root, hero.el, seg, body);
        side.remove(); card.remove(); list.remove(); histBox.remove();
        setTab(root.dataset.tab);
      }
    }
    layout();
    wide.addEventListener("change", layout);
    unwatch = function () { wide.removeEventListener("change", layout); };
  }

  var none = false, rowBase = 0, STEP = 50, budget = null, today = todayDate(), st = null, view = null, sum = null, room = 0, saving = false;

  /* a deposit picked with the stepper and not saved yet counts from today, like it will once saved */
  function fromToday(b) {
    var goals = o.goals ? o.goals() : [], h = carryInvestment(budget, goals, Object.assign({}, b, { investMonthly: st.deposit >= room ? null : st.deposit }), goals, today);
    return h ? Object.assign({}, b, { investHistory: h }) : b;
  }
  function col(k, label, amount, none) { return '<div class="iv-col"><span class="iv-cl"><i class="iv-d ' + k + '"></i>' + esc(label) + '</span><b class="iv-c ' + k + (none ? " none" : "") + '">' + (none ? "—" : esc(money(amount))) + "</b></div>"; }
  /* what the money earns in a month at a net yearly return (on today's value, or on the free money before a track is chosen) */
  function monthlyInterest(net) { var base = rowBase; return Math.round(base * net / 12 / 100); }
  /* the live part under the ring: the track picked right now (even before saving) as a pill, and the interest it earns per month */
  function paintPill() {
    var pill = $("#iv-pill"), cap = $("#iv-cap"); if (!pill) return;
    var t = st.trackId ? trackById(st.trackId) : null, net = t ? rowNet(t) : null;
    pill.classList.toggle("e", !t);
    pill.textContent = !t ? S["inv.pill.choose"] : net === null ? t.labelHe : fill(S["inv.pill.net"], { name: t.labelHe, pct: String(net) });
    cap.classList.toggle("on", !!t && net !== null);
    cap.innerHTML = t && net !== null ? '<bdi dir="ltr">+' + esc(money(monthlyInterest(net))) + "</bdi> " + esc(S["inv.cap.perMonth"]) : esc(S["inv.cap.idle"]);
  }
  /* One ring (put in = blue, interest earned = gold) with today's value in its middle, the picked track under it, then three columns: put in, interest, monthly deposit (mint). Follows the stepper and the picked track live. */
  /* what the user can change here, to know whether something is not saved yet */
  var clean = "";
  function picks() { return JSON.stringify([st.trackId, st.deposit, st.dateISO, st.edits]); }
  function tell() { if (o.onState) o.onState(picks() !== clean, saving); }
  function setBusy(on, btn) { saving = on; $("#inv-save").disabled = on; if (btn) btn.disabled = on; tell(); }
  /* no budget yet: the banner keeps its rows (so its size), with the three numbers that are missing */
  function paintNoBudget() {
    var item = function (k, label) { return '<button type="button" class="iv-col iv-add"><span class="iv-cl"><i class="iv-d ' + k + '"></i>' + esc(label) + '</span><b class="iv-c ' + k + '" aria-hidden="true">+</b></button>'; };
    panel.hidden = false; panel.classList.add("iv-pan");
    panel.innerHTML = '<div class="iv-top"><div class="bh-ring iv-ring iv-empty">' + rings(64, [], null, 8) + "</div>" +
      '<div class="iv-tot"><span class="iv-tl">' + esc(S["inv.l.free"]) + '</span><b class="iv-big">' + esc(S["inv.none.value"]) + "</b></div></div>" +
      '<div class="iv-sub"><button type="button" class="iv-pill iv-setup">' + esc(S["inv.none.cta"]) + '</button><span class="iv-cap">' + esc(S["inv.none.missing"]) + "</span></div>" +
      '<div class="iv-hl"></div><div class="iv-cols">' + item("i", S["inv.none.pool"]) + item("e", S["inv.none.income"]) + item("m", S["inv.none.expenses"]) + "</div>";
  }
  panel.addEventListener("click", function (ev) { if (none && ev.target.closest("button") && o.onBudget) o.onBudget(); });
  function paintHero() {
    tell();
    if (none) { paintNoBudget(); if ($("#inv-tracks").firstChild) paintTracks(); return; }
    var sv = budget.investTrack ? investmentView(fromToday(budget), sum.unallocated, today, st.deposit) : null;
    rowBase = sv ? sv.value : sum.unallocated; /* the rows show what each track would earn per month on the saved value, so they do not jump around with the picked date */
    var draft = fromToday(draftBudget());
    view = sum.unallocated > 0 || draft.investTrack ? investmentView(draft, sum.unallocated, today, st.deposit) : null;
    var value = view ? view.value : sum.unallocated, put = view ? view.invested : 0, earned = view ? view.earned : 0, ep = pctOf(earned, value);
    panel.hidden = false; panel.classList.add("iv-pan");
    panel.innerHTML = '<div class="iv-top"><div class="bh-ring iv-ring' + (view ? "" : " iv-empty") + '">' + rings(64, view ? [{ p: 100 - ep, cls: "iv-ri" }, { p: ep, cls: "iv-re" }] : [], null, 8) + "</div>" +
      '<div class="iv-tot"><span class="iv-tl">' + esc(view ? S["inv.l.value"] : S["inv.l.free"]) + '</span><b class="iv-big">' + esc(money(value)) + "</b></div></div>" +
      '<div class="iv-sub"><span class="iv-pill" id="iv-pill"></span><span class="iv-cap" id="iv-cap"></span></div>' +
      '<div class="iv-hl"></div>' +
      '<div class="iv-cols">' + col("i", S["inv.l.put"], put) + col("e", S["inv.l.interest"], earned, !view) + col("m", S["inv.l.deposit"], st.deposit) + "</div>";
    paintDeposit(); if ($("#inv-tracks").firstChild) paintTracks(); else paintPill();
  }
  function paintDeposit() {
    $("#inv-depval").textContent = money(st.deposit);
    $("#inv-room").textContent = room > 0 ? fill(S["inv.dep.room"], { amount: money(room) }) : S["inv.dep.none"];
    $("#inv-dep-minus").disabled = st.deposit <= 0; $("#inv-dep-plus").disabled = st.deposit >= room;
  }
  function stepDeposit(dir) { st.deposit = Math.max(0, Math.min(room, (Math.round(st.deposit / STEP) + dir) * STEP)); if (dir > 0 && st.deposit < room && room - st.deposit < STEP) st.deposit = room; paintHero(); }
  $("#inv-dep-minus").addEventListener("click", function () { stepDeposit(-1); });
  $("#inv-dep-plus").addEventListener("click", function () { stepDeposit(1); });

  /* ---- tracks ---- */
  function rowNet(t) {
    var e = st.edits[t.id] || {};
    var ret = "ret" in e ? e.ret : t.defaultReturnPct, fee = "fee" in e ? (e.fee === "" ? 0 : e.fee) : t.defaultFeePct;
    if (ret === null || ret === undefined || !Number.isFinite(ret) || ret < 0 || ret > 100 || !Number.isFinite(fee) || fee < 0 || fee > 10) return null;
    return netReturnPct(ret, fee);
  }
  function row(id) { return $('.pln-track[data-id="' + id + '"]'); }
  function paintTracks() {
    var nets = TRACKS.map(rowNet), mx = Math.max.apply(null, nets.filter(function (n) { return n !== null; }).concat([0]));
    TRACKS.forEach(function (t, i) {
      var el = row(t.id), net = nets[i], sel = t.id === st.trackId, open = t.id === st.openId, e = st.edits[t.id];
      el.classList.toggle("sel", sel); el.classList.toggle("open", open);
      var head = el.querySelector(".pln-trackhead");
      head.setAttribute("aria-checked", String(sel)); head.setAttribute("aria-expanded", String(open));
      el.querySelector(".pln-panel").hidden = !open;
      el.querySelector(".pln-amtnum").textContent = net === null || none ? S["plan.none"] : money(monthlyInterest(net));
      var w = net === null || mx <= 0 ? 0 : Math.max(3, net / mx * 100), col = net === null ? "" : heat(mx > 0 ? (1 - net / mx) * 60 : 0);
      var fillEl = el.querySelector(".pln-bartrack i"); fillEl.style.width = w + "%"; fillEl.style.background = col;
      var lbl = el.querySelector(".pln-barlbl"), inside = w >= 38;
      lbl.hidden = net === null;
      lbl.textContent = (e ? "✎ " : "") + (net === null ? "" : fill(S["inv.track.net"], { pct: String(net) }));
      lbl.classList.toggle("in", inside);
      lbl.style.insetInlineStart = inside ? "10px" : "calc(" + w + "% + 8px)"; lbl.style.insetInlineEnd = "auto";
      var msg = el.querySelector(".pln-net"), retEmpty = $("#inv-ret-" + t.id).value === "";
      msg.hidden = net !== null; msg.textContent = net === null ? (retEmpty ? S["plan.track.needReturn"] : S["plan.track.badValues"]) : "";
      el.querySelector(".pln-netchip").textContent = net === null ? "—" : fill(S["plan.netTag"], { pct: String(net) });
      el.querySelector(".pln-eqfoot").hidden = !e && !hasOwnRate(t.id);
    });
    if (!none) paintPill();
  }
  function buildTracks() {
    $("#inv-tracks").innerHTML = TRACKS.map(trackRowHtml).join("");
    TRACKS.forEach(function (t) {
      var e = st.edits[t.id] || {};
      $("#inv-ret-" + t.id).value = "ret" in e ? (e.ret === null ? "" : e.ret) : (t.defaultReturnPct === null ? "" : t.defaultReturnPct);
      $("#inv-fee-" + t.id).value = "fee" in e ? e.fee : t.defaultFeePct;
    });
  }
  function setDate(iso) { st.dateISO = iso; $("#inv-date").value = iso; $("#inv-date-err").textContent = ""; }
  $("#inv-tracks").addEventListener("click", function (ev) {
    var r = ev.target.closest(".pln-track"); if (!r) return;
    var id = r.dataset.id, t = trackById(id);
    if (ev.target.closest(".pln-reset")) {
      /* back to the app's own numbers; when the user had changed the track before, that is a change to save */
      var to = hasOwnRate(id) ? baseRate(id) : { ret: t.defaultReturnPct, fee: t.defaultFeePct };
      if (hasOwnRate(id)) st.edits[id] = { ret: to.ret, fee: to.fee }; else delete st.edits[id];
      st.touched[id] = true;
      $("#inv-ret-" + id).value = to.ret === null ? "" : to.ret; $("#inv-fee-" + id).value = to.fee;
      paintHero(); return;
    }
    if (!ev.target.closest(".pln-trackhead")) return;
    /* pressing a row selects it and opens it; pressing the open row only closes it */
    if (st.openId === id) st.openId = null;
    else {
      st.openId = id; st.trackId = id; $("#inv-track-err").textContent = "";
      track("track_select", { track_id: id });
      /* a new track starts today unless the user picked a date; going back to the current track brings back its own start */
      if (!st.dateTouched) setDate(budget.investTrack && id === budget.investTrack ? budget.investSince : toISODate(today));
    }
    paintHero();
  });
  $("#inv-tracks").addEventListener("input", function (ev) {
    var m = /^inv-(ret|fee)-(.+)$/.exec(ev.target.id || ""); if (!m) return;
    var id = m[2], t = trackById(id), e = st.edits[id] || (st.edits[id] = {}), val = ev.target.value;
    st.touched[id] = true;
    if (m[1] === "ret") e.ret = val === "" ? null : Number(val); else e.fee = val === "" ? "" : Number(val);
    var sameRet = "ret" in e ? e.ret === t.defaultReturnPct : true, sameFee = "fee" in e ? (e.fee === "" ? 0 : e.fee) === t.defaultFeePct : true;
    if (sameRet && sameFee) delete st.edits[id];
    paintHero();
    if (rowNet(t) === null && val !== "") setFieldError(root, "inv-" + m[1] + "-" + id, m[1] === "ret" ? S["error.returnRange"] : S["error.feeRange"]);
    else { setFieldError(root, "inv-ret-" + id, ""); setFieldError(root, "inv-fee-" + id, ""); }
  });
  $("#inv-date").addEventListener("input", function () { st.dateISO = this.value; st.dateTouched = true; $("#inv-date-err").textContent = ""; paintHero(); });

  /* ---- history ---- */
  function paintHistory() {
    var hv = sum.unallocated > 0 || budget.investTrack ? investmentView(fromToday(budget), sum.unallocated, today, st.deposit) : null, n = hv ? hv.periods.length : 0;
    $("#inv-tab-history").textContent = S["inv.tab.history"];
    var host = $("#inv-hist");
    if (!hv) { host.innerHTML = '<p class="inv-empty">' + esc(S["inv.hist.none"]) + "</p>"; return; }
    host.innerHTML = '<div class="inv-hist">' + hv.periods.map(function (p, i) {
      var when = mmYYYY(p.since) + " " + esc(p.until ? S["inv.hist.to"] + " " + mmYYYY(p.until) : S["inv.hist.until"]);
      /* the same track twice in a row = its numbers changed: say which applied when */
      var twin = [hv.periods[i - 1], hv.periods[i + 1]].some(function (x) { return x && x.trackId === p.trackId; });
      return '<div class="inv-hr' + (p.current ? " cur" : "") + '"><div class="inv-hr-a"><span>' + esc(p.label) + (twin ? " · " + esc(fill(S["inv.track.net"], { pct: String(p.netPct) })) : "") + "</span></div>" +
        '<div class="inv-hr-b">' + when + (p.months > 0 ? " · " + esc(durText(p.months)) : "") + "</div></div>";
    }).join("") + "</div>" + (n < 2 ? '<p class="inv-empty">' + esc(S["inv.hist.empty"]) + "</p>" : "");
  }
  function setTab(t) {
    if (o.page && wide.matches) return; /* both are on the page */
    root.dataset.tab = t;
    ["track", "history"].forEach(function (k) { var pane = $("#inv-pane-" + k); pane.classList.toggle("off", k !== t); if (k !== t) pane.setAttribute("inert", ""); else pane.removeAttribute("inert"); $("#inv-tab-" + k).setAttribute("aria-selected", String(k === t)); });
  }
  $(".inv-seg").addEventListener("click", function (ev) {
    var bt = ev.target.closest("button[data-tab]"); if (!bt) return;
    setTab(bt.dataset.tab);
    var body = $(".sv-body"); if (body) body.scrollTop = 0;
  });

  /* ---- save ---- */
  /* The budget as it would be saved with the track and start date picked now (without the deposit): another track from a later date turns the one before it into a past period, a date on or before the current start replaces it, and a start date typed on or after the current one drops the earlier periods. */
  function compose(id, d) {
    var t = trackById(id), hist = (budget.investHistory || []).slice(), e = st.edits[id], ret = null, fee = null;
    if (e) { ret = "ret" in e ? e.ret : t.defaultReturnPct; fee = "fee" in e ? (e.fee === "" ? 0 : e.fee) : t.defaultFeePct; }
    var next = Object.assign({}, budget);
    if (st.dateTouched && budget.investSince && d >= budget.investSince) hist = []; /* the start date was moved later: what happened before it does not count and is dropped from the history */
    else if (budget.investTrack && budget.investTrack !== id && d > budget.investSince) {
      hist = closePeriod(budget, d, investDeposit(sum, budget)); /* the months until then keep the monthly deposit they had */
    }
    /* the same track keeps what it had: new numbers typed here count from today, once saved */
    if (budget.investTrack === id) { ret = budget.investRet; fee = budget.investFee; }
    next.investTrack = id; next.investSince = d; next.investRet = ret; next.investFee = fee; next.investHistory = hist;
    return next;
  }
  function dateOk(d) {
    var floor = investFloor(budget);
    return !!d && !!parseISODate(d) && d <= toISODate(today) && !(floor && d < floor);
  }
  /* what the hero shows: the saved investment, or the one that picking a track / date / return / fee here would make (while they are valid) */
  function draftBudget() {
    var id = st.trackId;
    if (!id || rowNet(trackById(id)) === null || !dateOk(st.dateISO)) return budget;
    return compose(id, st.dateISO);
  }
  function save(pressed) {
    if (saving) return;
    var id = st.trackId; $("#inv-track-err").textContent = ""; $("#inv-date-err").textContent = "";
    /* the save button is in the title bar, so an error has to bring itself into view (from the history tab too) */
    var dateError = function (text) { setTab("track"); $("#inv-date-err").textContent = text; $("#inv-date-err").scrollIntoView({ block: "center" }); };
    if (!id) { setTab("track"); $("#inv-track-err").textContent = S["inv.err.track"]; $("#inv-tracks").scrollIntoView({ block: "center" }); return; }
    var t = trackById(id);
    if (rowNet(t) === null) { setTab("track"); st.openId = id; paintTracks(); $("#inv-track-err").textContent = S["inv.err.net"]; $("#inv-track-err").scrollIntoView({ block: "center" }); return; }
    var d = st.dateISO, todayISO = toISODate(today);
    var floor = investFloor(budget);
    if (!d || !parseISODate(d) || d > todayISO) { dateError(S["inv.err.date"]); return; }
    if (floor && d < floor) { dateError(fill(S["inv.err.dateFloor"], { date: fmtDate(parseISODate(floor)) })); return; }
    var changes = Object.keys(st.touched).map(function (k) { var def = trackById(k), e = st.edits[k] || {}; return { id: k, ret: "ret" in e ? e.ret : def.defaultReturnPct, fee: "fee" in e ? e.fee : def.defaultFeePct }; });
    var wasSince = budget.investSince, wasTrack = budget.investTrack, next = null;
    var btn = pressed || $("#inv-save"); setBusy(true, btn);
    /* new numbers for a track first (they are the user's, not only this investment's), then the investment itself on top of what that changed */
    commitRates(changes, btn).then(function (res) {
      if (!res.ok) return;
      return (res.changed ? o.budgetRepo.load() : Promise.resolve(budget)).then(function (fresh) {
        budget = Object.assign({}, fresh);
        if (st.touched[id] && budget.investTrack === id) { budget.investRet = null; budget.investFee = null; }
        if (res.changed || st.touched[id]) delete st.edits[id];
        if (!st.dateTouched && wasTrack === id && budget.investSince !== wasSince) d = budget.investSince;
        next = compose(id, d);
        next.investMonthly = st.deposit >= room ? null : st.deposit; /* null = all that is left of the saving */
        return o.budgetRepo.save(next).then(function () {
          track("savings_saved", { track_id: id });
          showSuccess(S["inv.saved"]); if (o.onSaved) o.onSaved(next); if (!o.page) { modal.close(); return; }
          return o.budgetRepo.load().then(function (stored) { budget = stored || next; init(); });
        });
      });
    }).catch(function () { showToast(S["inv.saveFailed"]); }).then(function () { setBusy(false, btn); });
  }
  $("#inv-save").addEventListener("click", function () { save(this); });
  if (!o.page) $("#inv-close").addEventListener("click", function () { modal.close(); });
  root.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && ev.target.tagName === "INPUT" && ev.target.type !== "date") ev.preventDefault(); });

  function init() {
    today = todayDate();
    sum = summarize(budget, o.goals ? o.goals() : [], today);
    room = investRoom(sum);
    st = { deposit: investDeposit(sum, budget), trackId: budget.investTrack || null, openId: null, edits: {}, touched: {}, dateISO: budget.investSince || toISODate(today), dateTouched: false };
    if (budget.investTrack && (budget.investRet !== null && budget.investRet !== undefined || budget.investFee !== null && budget.investFee !== undefined)) {
      var t = trackById(budget.investTrack);
      st.edits[t.id] = { ret: budget.investRet !== null && budget.investRet !== undefined ? budget.investRet : t.defaultReturnPct, fee: budget.investFee !== null && budget.investFee !== undefined ? budget.investFee : t.defaultFeePct };
    }
    saving = false; $("#inv-save").disabled = false; $("#inv-track-err").textContent = ""; $("#inv-date-err").textContent = "";
    $("#inv-date").max = toISODate(today);
    clean = picks();
    buildTracks(); setDate(st.dateISO); paintHero(); paintHistory(); setTab("track");
  }
  function load(then) {
    return o.budgetRepo.load().then(function (bd) {
      if (!bd && !o.page) { showToast(S["inv.loadFailed"]); return; }
      none = o.page && isEmptyBudget(bd) && !(bd && bd.investTrack); budget = bd || { pool: 0, income: 0, expenses: 0, saving: 0, investTrack: "", investSince: "", investHistory: [] };
      root.classList.toggle("sv-nobudget", none); $("#inv-tracks").inert = none;
      init(); if (then) then();
    }).catch(function (e) { if (window.console) console.error(e); if (o.page) throw e; showToast(S["inv.loadFailed"]); });
  }
  if (o.page) return { el: root, hasBudget: function () { return !none; }, load: load, save: save, destroy: function () { if (unwatch) unwatch(); } };
  return {
    open: function (openerEl) {
      if (o.toPage) { o.toPage(); return; }
      load(function () { modal.open(openerEl, null); });
    },
    isOpen: function () { return modal.isOpen(); },
    destroy: function () { modal.destroy(); }
  };
}
