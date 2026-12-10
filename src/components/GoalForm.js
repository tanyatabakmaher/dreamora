import { esc, fromHTML, uid } from "../lib/dom.js";
import { diffMembers, hasChanges, permissionsOf } from "../lib/share.js";
import { toISODate, netReturnPct, parseISODate } from "../lib/calc.js";
import { todayDate, fmtAmountInput, parseAmount, money } from "../lib/format.js";
import { S } from "../strings.js";
import { TRACKS, EMOJI_SUGGESTED, trackById } from "../data/tracks.js";
import { Field, setFieldError } from "./ui/Field.js";
import { Button, IconButton } from "./ui/Button.js";
import { createModal } from "./ui/Modal.js";
import { IconPicker, wireIconPicker } from "./IconPicker.js";
import { updatePlanSummary } from "./PlanSummary.js";
import { createTrackPicker } from "./TrackPicker.js";
import { PRESET_ICONS } from "../data/presetIcons.js";
import { createSharingSection } from "./SharingSection.js";
import { createBudgetHero } from "./BudgetHero.js";
import { commitRates } from "./RateChange.js";

/* Create / edit a goal in a bottom sheet. onSave(goal, sharingDiff|null) may return a promise when sharing changed (the dialog then waits and stays open on failure),
   onDelete(goal, openerEl, closeForm). o.sharing = true shows the sharing section; o.ownEmail() gives the signed-in email. open(goal|null, openerEl). */
var IDS = { name: "gf-name", target: "gf-target", initial: "gf-initial", monthly: "gf-monthly", ret: "gf-return", fee: "gf-fee", start: "gf-start" };
var AMOUNTS = ["gf-target", "gf-initial", "gf-monthly"];
var ORDER = ["name", "target", "initial", "monthly", "ret", "fee", "start"];

export function createGoalForm(o) {
  var form = fromHTML('<form class="sheet" novalidate role="dialog" aria-modal="true" aria-labelledby="gf-title">' +
    '<div class="sheet-head"><h2 id="gf-title"></h2>' + IconButton({ id: "gf-close", label: S["form.close"], glyph: "✕" }) + "</div>" +
    Field({ id: IDS.name, label: S["form.name"], attrs: 'maxlength="40" autocomplete="off" placeholder="' + esc(S["form.name.placeholder"]) + '"' }) +
    IconPicker() +
    '<div class="row2">' +
    Field({ id: IDS.target, label: S["form.target"], type: "text", num: true, attrs: 'inputmode="decimal" autocomplete="off"' }) +
    Field({ id: IDS.initial, label: S["form.initial"], type: "text", num: true, attrs: 'inputmode="decimal" autocomplete="off"' }) + "</div>" +
    Field({ id: IDS.monthly, label: S["form.monthly"], type: "text", num: true, attrs: 'inputmode="decimal" autocomplete="off"' }) +
    '<input type="hidden" id="gf-track">' +
    '<div id="gf-track-slot"></div><div class="err" id="gf-track-err" role="alert"></div>' +
    '<div class="hint" id="gf-track-hint" style="margin: 6px 0 14px;" hidden></div>' +
    Field({ id: IDS.start, label: S["form.startDate"], type: "date", num: true }) +
    '<div id="gf-sharing-slot"></div><p class="hint" id="gf-readonly" hidden>' + esc(S["share.readonly"]) + "</p>" +
    '<div class="summary" id="gf-summary" aria-live="polite"></div>' +
    '<div class="actions pln-actions">' + Button({ id: "gf-save", type: "submit", label: S["form.save"], grow: true }) +
    Button({ id: "gf-cancel", variant: "ghost", label: S["form.cancel"] }) +
    Button({ id: "gf-delete", variant: "danger", label: S["action.delete"], hidden: true }) + "</div></form>");
  var $ = function (id) { return form.querySelector("#" + id); };
  var modal = createModal({ sheet: form });
  /* Picture behind the title row plus how much of the free budget this goal uses (o.avail(excludeGoalId) -> numbers, or null without a budget). */
  var hero = createBudgetHero();
  hero.top.appendChild(form.querySelector(".sheet-head"));
  form.insertBefore(hero.el, form.firstChild);
  /* Return and fee live in the selected track's open row: return - fee = net. */
  var eq = fromHTML('<div class="pln-eq">' +
    Field({ id: IDS.ret, label: S["plan.track.returnShort"], type: "number", num: true, attrs: 'inputmode="decimal" min="0" max="100" step="any"' }) +
    '<span class="pln-op" aria-hidden="true">\u2212</span>' +
    Field({ id: IDS.fee, label: S["plan.track.feeShort"], type: "number", num: true, attrs: 'inputmode="decimal" min="0" max="10" step="any"' }) +
    '<span class="pln-op" aria-hidden="true">=</span><span class="pln-netchip" id="gf-netchip" aria-live="polite"></span></div>');
  var tracks = createTrackPicker({ eq: eq, onSelect: function (id) { selectTrack(id); } });
  $("gf-track-slot").appendChild(tracks.el);
  var picker = wireIconPicker(form, EMOJI_SUGGESTED, function () { hero.setImage(picker.get().image); refresh(); });
  var sharing = o.sharing ? createSharingSection({ ownEmail: function () { return o.ownEmail ? o.ownEmail() : ""; } }) : null;
  if (sharing) $("gf-sharing-slot").appendChild(sharing.el);
  var perms = permissionsOf(null);
  var over = false; /* the goal asks for more than the budget has free: it cannot be saved */
  var state = null, attempted = false, touched = {}, editingNow = false;

  function num(v) { return v === "" || v === null || v === undefined ? NaN : Number(parseAmount(v)); }
  function read() {
    return {
      name: $(IDS.name).value.trim(), target: num($(IDS.target).value),
      initial: $(IDS.initial).value === "" ? 0 : num($(IDS.initial).value),
      monthly: num($(IDS.monthly).value), ret: num($(IDS.ret).value), fee: $(IDS.fee).value === "" ? 0 : num($(IDS.fee).value), start: $(IDS.start).value
    };
  }
  function validate(v) {
    var e = {};
    if (!v.name) e.name = S["error.required"];
    if ($(IDS.target).value === "") e.target = S["error.required"];
    else if (!(v.target > 0) || v.target > 1e9) e.target = S["error.positiveNumber"];
    if (!(v.initial >= 0)) e.initial = S["error.positiveNumber"];
    if ($(IDS.monthly).value === "") e.monthly = S["error.required"];
    else if (!(v.monthly >= 0)) e.monthly = S["error.positiveNumber"];
    if (!$("gf-track").value) e.track = S["form.track.required"]; /* a new goal starts with no track: the user picks one */
    if ($(IDS.ret).value === "") e.ret = S["error.required"];
    else if (!(v.ret >= 0 && v.ret <= 100)) e.ret = S["error.returnRange"];
    if (!(v.fee >= 0 && v.fee <= 10)) e.fee = S["error.feeRange"];
    if (!v.start) e.start = S["error.required"];
    return e;
  }
  function paintTitle() {
    var n = $(IDS.name).value.trim();
    $("gf-title").textContent = n || (editingNow ? S["form.title.edit"] : S["form.title.create"]);
  }
  /* under the amount fields: what is still free (grey), and by how much it is exceeded (red). */
  function paintMeter(id, has, avail, overAmt) {
    var wrap = form.querySelector("#" + id + "-field"), m = wrap.querySelector(".over-meter");
    if (!has) { if (m) m.hidden = true; wrap.classList.remove("over"); return; }
    if (!m) {
      m = fromHTML('<div class="over-meter"></div>');
      var anchor = wrap.querySelector(".err");
      wrap.insertBefore(m, anchor);
    }
    m.hidden = false;
    m.innerHTML = '<span class="om-av">' + S["form.avail"].replace("{amount}", "<bdi>" + esc(money(avail)) + "</bdi>") + "</span>" +
      (overAmt > 0 ? '<b class="om-over">' + S["bh.over"].replace("{amount}", "<bdi>" + esc(money(overAmt)) + "</bdi>") + "</b>" : "");
    wrap.classList.toggle("over", overAmt > 0);
  }
  function refresh() {
    var v = read(), errs = validate(v);
    paintTitle();
    ORDER.forEach(function (k) { setFieldError(form, IDS[k], errs[k] && (attempted || touched[k]) ? errs[k] : ""); });
    $("gf-track-err").textContent = errs.track && attempted ? errs.track : "";
    var core = !errs.target && !errs.initial && !errs.monthly && !errs.ret && !errs.fee && !errs.start;
    var net = core || (!errs.ret && !errs.fee) ? netReturnPct(v.ret, v.fee) : "";
    var x = hero.update(o.avail ? o.avail(state && state.id) : null, v.initial, v.monthly);
    paintMeter(IDS.initial, x.has, x.availI, x.overI);
    paintMeter(IDS.monthly, x.has, x.availM, x.overM);
    /* an existing goal can still be renamed or lowered: only raising an amount over the budget blocks it. A paused goal and someone else's goal do not count. */
    var counts = !!state && !state.pausedAt && perms.canEdit && (!state.myRole || state.myRole === "owner");
    over = counts && ((x.initial && (!editingNow || v.initial > (state.initialAmount || 0))) || (x.monthly && (!editingNow || v.monthly > (state.monthlyDeposit || 0))));
    $("gf-save").disabled = over;
    $("gf-netchip").textContent = net === "" ? "\u2014" : S["plan.netTag"].replace("{pct}", String(net));
    var tr = trackById($("gf-track").value), start = v.start ? parseISODate(v.start) : todayDate();
    tracks.paint({ selectedId: $("gf-track").value, ready: !errs.target && !errs.initial && !errs.monthly && v.target > 0, T: v.target, P: v.initial, PMT: v.monthly, start: start,
      ret: errs.ret || errs.fee ? NaN : v.ret, fee: v.fee, edited: tr.defaultReturnPct !== v.ret || tr.defaultFeePct !== v.fee });
    return { errs: errs, plan: updatePlanSummary($("gf-summary"), v, core, { image: picker.get().image, emoji: picker.get().emoji, trackId: $("gf-track").value }) };
  }
  function trackHint() {
    var h = $("gf-track-hint");
    if (state.trackId === "age50") { h.textContent = S["track.hint.age50"]; h.hidden = false; } else h.hidden = true;
  }

  form.addEventListener("input", function (ev) {
    if (AMOUNTS.indexOf(ev.target.id) >= 0) {
      var el = ev.target, pos = el.selectionStart, before = el.value, digitsBefore = before.slice(0, pos).replace(/[^\d.]/g, "").length, f = fmtAmountInput(before), n = 0, np = f.length;
      for (var j = 0; j < f.length; j++) { if (n === digitsBefore) { np = j; break; } if (/[\d.]/.test(f[j])) n++; }
      if (n === digitsBefore && np === f.length && digitsBefore === 0) np = 0;
      el.value = f; try { el.setSelectionRange(np, np); } catch (e) {}
    }
    ORDER.forEach(function (k) { if (IDS[k] === ev.target.id) touched[k] = true; });
    refresh();
  });
  function selectTrack(id) {
    $("gf-track").value = id; state.trackId = id;
    var t = trackById(id);
    $(IDS.ret).value = t.defaultReturnPct === null ? "" : t.defaultReturnPct;
    $(IDS.fee).value = t.defaultFeePct;
    trackHint(); refresh();
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    attempted = true;
    var r = refresh();
    if (over) return;
    var first = ORDER.find(function (k) { return r.errs[k] && !(r.errs.track && (k === "ret" || k === "fee")); });
    if (!first && r.errs.track) { $("gf-track-slot").scrollIntoView({ block: "center" }); return; }
    if (first) { if (first === "ret" || first === "fee") tracks.open($("gf-track").value); $(IDS[first]).focus(); return; }
    if (!r.plan || r.plan.status === "unreachable" || r.plan.status === "tooFar") { $("gf-summary").scrollIntoView({ block: "nearest" }); return; }
    if (!perms.canEdit) return;
    var v = read(), icon = picker.get();
    var diff = sharing && perms.canManageSharing ? diffMembers(sharing.getSaved(), sharing.getDraft()) : null;
    var goal = {
      id: state.id, name: v.name, emoji: icon.emoji, image: icon.image, targetAmount: v.target, initialAmount: v.initial,
      monthlyDeposit: v.monthly, isPublic: sharing && perms.canManageSharing ? sharing.isPublic() : !!state.isPublic, trackId: $("gf-track").value, annualReturnPct: v.ret, managementFeePct: v.fee, startDate: v.start, createdAt: state.createdAt
    };
    /* numbers typed here belong to the track, for every goal on it */
    var changes = touched.ret || touched.fee ? [{ id: goal.trackId, ret: v.ret, fee: v.fee }] : [];
    var btn = $("gf-save"); btn.disabled = true;
    /* a deposit that does not fit the budget is settled first */
    (o.checkFit ? o.checkFit(goal, btn) : Promise.resolve({ ok: true, budget: null })).then(function (fit) {
    if (!fit.ok) { btn.disabled = false; return; }
    return commitRates(changes, btn).then(function (done) {
      if (!done.ok) { btn.disabled = false; return; }
      return (done.changed && o.onRates ? o.onRates() : Promise.resolve()).then(function () {
        var res = o.onSave(goal, diff && hasChanges(diff) ? diff : null, fit.budget);
        if (res && typeof res.then === "function") {
          sharing.setError("");
          res.then(function () { modal.close(); }, function () { btn.disabled = false; sharing.setError(S["share.error.saveFailed"]); });
          return;
        }
        modal.close();
      });
    });
    });
  });
  $("gf-close").addEventListener("click", function () { modal.close(); });
  $("gf-cancel").addEventListener("click", function () { modal.close(); });
  $("gf-delete").addEventListener("click", function () { o.onDelete(state, this, function () { modal.close(); }); });

  return {
    open: function (goal, openerEl, presetMode) {
      attempted = false; touched = {};
      var editing = !!goal; editingNow = editing;
      state = JSON.parse(JSON.stringify(goal || {
        id: uid(), name: "", emoji: EMOJI_SUGGESTED[0], image: PRESET_ICONS[0].src, targetAmount: "", initialAmount: "", monthlyDeposit: "",
        trackId: "", annualReturnPct: "", managementFeePct: "", startDate: toISODate(todayDate()), createdAt: new Date().toISOString()
      }));
      $(IDS.name).value = state.name;
      $(IDS.target).value = fmtAmountInput(state.targetAmount);
      $(IDS.initial).value = state.initialAmount === 0 ? "" : fmtAmountInput(state.initialAmount);
      $(IDS.monthly).value = fmtAmountInput(state.monthlyDeposit);
      $("gf-track").value = state.trackId; tracks.open(null);
      $(IDS.ret).value = state.annualReturnPct === null || state.annualReturnPct === "" ? "" : state.annualReturnPct;
      $(IDS.fee).value = state.managementFeePct === undefined || state.managementFeePct === null ? 0 : state.managementFeePct;
      $(IDS.start).value = state.startDate;
      picker.set({ emoji: state.emoji, image: state.image });
      hero.setImage(state.image);
      perms = permissionsOf(editing ? state : null);
      Array.prototype.forEach.call(form.querySelectorAll("input:not([type=file]), select#gf-track"), function (i) { if (!i.closest(".sharing")) i.disabled = !perms.canEdit; });
      picker.setDisabled(!perms.canEdit); tracks.setDisabled(!perms.canEdit);
      $("gf-save").hidden = !perms.canEdit;
      $("gf-readonly").hidden = perms.canEdit;
      if (sharing) { sharing.set(editing ? state.members : [], perms.canManageSharing, editing && !!state.isPublic, editing ? null : presetMode); sharing.el.hidden = !perms.canManageSharing && !(state.members && state.members.length); }
      $("gf-delete").hidden = !editing || !perms.canDelete;
      trackHint();
      refresh();
      modal.open(openerEl, perms.canEdit ? "#" + IDS.name : "#gf-close");
    },
    isOpen: function () { return modal.isOpen(); },
    destroy: function () { modal.destroy(); }
  };
}
