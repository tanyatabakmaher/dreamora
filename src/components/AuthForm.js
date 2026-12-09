import { track } from "../lib/track.js";
import { fromHTML } from "../lib/dom.js";
import { S } from "../strings.js";
import { Field, setFieldError } from "./ui/Field.js";
import { PasswordField, wirePasswordToggle } from "./ui/PasswordField.js";
import { Button, IconButton } from "./ui/Button.js";
import { Message, showMessage, hideMessage } from "./ui/Message.js";
import { BRAND_NAME } from "../brand.js";

/* Sign-in / sign-up form with a Google option. auth = auth service, demo = show the demo notice. */
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Header collage: overlapping tilted picture cards covering the whole banner, the travel picture bigger in the middle. Positions are in design units (300 wide); CSS maps them with --u so it scales with the screen. */
var COLLAGE = ["laptop", "gym", "grad", "sprout", "gift", "car", "ring", "baby", "home"], COLLAGE_ROT = [-6, 4, -3, 6, -5, 3];
function collageHTML() {
  var h = "", n = 0;
  function card(img, c, r) {
    var off = r % 2 ? -50 : 0;
    h += '<img class="ac-card" loading="lazy" src="pics/welcome/collage/' + img + '.webp" alt="" style="left:calc(' + (c * 100 + off - 12) + ' * var(--u));top:calc(' + (-26 + r * 92) + ' * var(--u));transform:rotate(' + COLLAGE_ROT[n % COLLAGE_ROT.length] + 'deg);z-index:' + (1 + (n % 3)) + '">';
    n++;
  }
  [0, 1, 2, 3, -1, 4].forEach(function (c) { for (var r = 0; r < 3; r++) card(COLLAGE[(n * 4 + r) % COLLAGE.length], c, r); });
  /* two more rows below, only seen when the banner is tall (tall phones): the banner takes the height the form leaves */
  [0, 1, 2, 3, -1, 4].forEach(function (c) { for (var r = 3; r < 5; r++) card(COLLAGE[(n * 4 + r) % COLLAGE.length], c, r); });
  return h + '<img class="ac-card ac-center" src="pics/welcome/collage/travel.webp" alt="">';
}
/* Wide screens (popup): a pile of big polaroids over a sunrise gradient instead of the phone collage. Hidden by CSS on phones. */
var PILE = [["home", 60, 34, 170, -12], ["laptop", 170, 10, 170, 7], ["grad", 285, 40, 170, -6], ["car", 395, 6, 170, 9], ["travel", 230, 80, 190, -3], ["ring", 10, 96, 130, 8], ["gym", 470, 96, 130, -9]];
function pileHTML() {
  return '<div class="auth-pile" aria-hidden="true">' + PILE.map(function (c, i) {
    return '<img class="ap-card" loading="lazy" src="pics/welcome/collage/' + c[0] + '.webp" alt="" style="left:' + c[1] + 'px;top:' + c[2] + 'px;width:' + c[3] + 'px;transform:rotate(' + c[4] + 'deg);z-index:' + (i + 1) + '">';
  }).join("") + "</div>";
}
export function createAuthForm(o) {
  /* Layout: a collage header of the three goal pictures (back button + Keepi logo over it) with the form sheet rising over its bottom edge. */
  var el = fromHTML('<section class="auth-view auth-form-view"><div class="auth-hero"><div class="auth-collage" aria-hidden="true"><div class="ac-stage">' + collageHTML() + '</div></div>' + pileHTML() +
    '<img class="auth-hero-logo" src="pics/welcome/keepi-logo-dark.webp" alt="' + BRAND_NAME + '" width="720" height="241"></div>' +
    '<div class="auth-sheet"><div class="auth-handle" aria-hidden="true"></div>' +
    IconButton({ id: "af-back", label: S["auth.back.aria"], glyph: "✕" }).replace('class="icon-btn"', 'class="icon-btn auth-back"') +
    '<form class="auth-form" novalidate><div class="auth-sent-ic" id="af-sent-ic" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></div><h2 id="af-title" tabindex="-1"></h2><p class="auth-sub" id="af-sub"></p><p class="auth-sent-text" id="af-sent-text" hidden></p>' +
    Message({ kind: "info", id: "af-demo", hidden: !o.demo }) +
    Field({ id: "af-name", label: S["auth.name"], attrs: 'autocomplete="name" maxlength="40" placeholder="' + S["auth.name.placeholder"] + '"' }) +
    Field({ id: "af-email", label: S["auth.email"], type: "email", attrs: 'autocomplete="email" dir="ltr" placeholder="name@example.com"' }) +
    Field({ id: "af-code", label: S["auth.code.label"], hidden: true, attrs: 'inputmode="numeric" autocomplete="one-time-code" dir="ltr" maxlength="6" placeholder="••••••" style="text-align:center;letter-spacing:0.5em;font-size:24px"' }) +
    PasswordField({ id: "af-pw", label: S["auth.password"], hint: S["auth.password.hint"] }) +
    Button({ id: "af-forgot", variant: "link", label: S["auth.forgot"], extraClass: "auth-forgot" }) +
    PasswordField({ id: "af-pw2", label: S["auth.password2"], autocomplete: "new-password" }) +
    '<label class="terms-check" id="af-terms-row" hidden><input type="checkbox" id="af-terms"><span class="terms-box" aria-hidden="true"></span><span class="terms-text">' + S["auth.terms.label"] + "</span></label>" +
    Message({ kind: "error", id: "af-err" }) + Button({ id: "af-exists-login", variant: "link", label: S["auth.err.existsLogin"], extraClass: "auth-exists" }) + Message({ kind: "info", id: "af-info" }) +
    Button({ id: "af-submit", type: "submit", label: "", block: true }) +
    '<div class="divider-or" id="af-or" aria-hidden="true">' + S["auth.or"] + "</div>" +
    '<div class="actions-stack" id="af-actions">' + Button({ id: "af-google", variant: "ghost", label: S["auth.google"], block: true }) + "</div>" +
    '<p class="fine" id="af-fine">' + S["auth.fine"] + "</p>" +
    '<p class="fine auth-consent" id="af-consent">' + S["auth.consent"] + "</p>" +
    '<p class="swap" id="af-swap-row"><span id="af-swap-text"></span>' + Button({ id: "af-swap", variant: "link", label: "" }) + "</p>" +
    '<p class="swap auth-sent-signup" id="af-sent-change" hidden>' + S["auth.sent.wrong"] + " " + Button({ id: "af-sent-ch", variant: "link", label: S["auth.sent.change"] }) + '</p>' +
    '<p class="swap auth-sent-signup" id="af-sent-signup" hidden>' + S["auth.sent.nohave"] + " " + Button({ id: "af-sent-su", variant: "link", label: S["auth.sent.signup"] }) + "</p></form></div></section>");
  var $ = function (id) { return el.querySelector("#" + id); };
  var mode = "login";
  wirePasswordToggle(el, "af-pw"); wirePasswordToggle(el, "af-pw2");
  /* live checklist under the password: shown when the field is focused or typed in (sign-up and new password), each rule turns green when met */
  var RULES = [["pwr.len", function (p) { return p.length >= 8; }], ["pwr.upper", function (p) { return /[A-Z]/.test(p); }], ["pwr.lower", function (p) { return /[a-z]/.test(p); }],
    ["pwr.digit", function (p) { return /[0-9]/.test(p); }], ["pwr.symbol", function (p) { return /[!@#$%^&*()_+\-=\[\]{};':"\\|<>?,.\/`~]/.test(p); }]];
  $("af-pw-field").insertAdjacentHTML("afterend", '<p class="pw-rules" id="af-pw-rules" hidden aria-live="polite"></p>');
  function showRules() {
    var box = $("af-pw-rules"), p = $("af-pw").value, missing = [];
    if (mode !== "signup" && mode !== "newpw") { box.hidden = true; return; }
    RULES.forEach(function (r) { if (!r[1](p)) missing.push(S[r[0]]); });
    box.hidden = false; box.classList.toggle("all-ok", !missing.length);
    box.textContent = missing.length ? S["pwr.title"] + " " + missing.join(", ") : S["pwr.done"];
  }
  $("af-pw").addEventListener("input", showRules); $("af-pw").addEventListener("focus", showRules);
  /* live match line under the confirm field: red when different, green when equal, so a mismatch is never discovered only after clicking submit */
  $("af-pw2-field").insertAdjacentHTML("afterend", '<p class="pw-rules" id="af-pw2-match" hidden aria-live="polite"></p>');
  function showMatch() {
    var box = $("af-pw2-match"), a = $("af-pw").value, b = $("af-pw2").value;
    if ((mode !== "signup" && mode !== "newpw") || !b) { box.hidden = true; return; }
    var ok = a === b; box.hidden = false; box.classList.toggle("all-ok", ok);
    box.textContent = ok ? S["pwm.ok"] : S["auth.err.pwMismatch"];
  }
  $("af-pw").addEventListener("input", showMatch); $("af-pw2").addEventListener("input", showMatch);
  if (o.demo) showMessage($("af-demo"), S["auth.demoNote"]);

  function clear() {
    setFieldError(el, "af-email", ""); setFieldError(el, "af-pw", ""); setFieldError(el, "af-pw2", "");
    hideMessage($("af-err")); hideMessage($("af-info")); $("af-exists-login").hidden = true;
  }
  var sheet = el.querySelector(".auth-sheet"), sentEmail = "";
  /* sign-up stays off until the terms are ticked */
  function syncSubmit() { $("af-submit").disabled = mode === "signup" && !$("af-terms").checked; }
  $("af-terms").addEventListener("change", syncSubmit);
  function setMode(m) {
    var wasLogin = mode === "login" || mode === "signup", special = m === "reset" || m === "sent" || m === "newpw" || m === "code";
    /* reset / check-email keep the height the sheet had when it opened, so the popup does not shrink */
    if (special && wasLogin && sheet.offsetHeight) sheet.style.minHeight = sheet.offsetHeight + "px";
    if (!special) sheet.style.minHeight = "";
    mode = m; clear();
    el.dataset.mode = m;
    var su = m === "signup", rs = m === "reset", st = m === "sent", np = m === "newpw", cd = m === "code", cred = m === "login" || su;
    stopWait(); $("af-code-field").hidden = !cd;
    var desk = window.matchMedia && window.matchMedia("(min-width: 768px)").matches; /* the popup on wide screens has its own sign-up wording; phones keep theirs */
    $("af-title").textContent = cd ? S["auth.title.code"] : su ? S[desk ? "auth.title.signupDesk" : "auth.title.signup"] : rs ? S["auth.title.reset"] : st ? S["auth.title.sent"] : np ? S["auth.title.newpw"] : S["auth.title.login"];
    $("af-submit").textContent = cd ? S["auth.code.confirm"] : su ? S["auth.signup"] : rs ? S["auth.reset.send"] : st ? S["auth.backToLogin"].replace("→ ", "") : np ? S["auth.newpw.save"] : S["auth.login"];
    $("af-sub").textContent = cd ? S["auth.sub.code"].replace("{email}", "\u2066" + sentEmail + "\u2069") : su ? S[desk ? "auth.sub.signupDesk" : "auth.sub.signup"] : rs ? S["auth.sub.reset"] : np ? S["auth.sub.newpw"] : S["auth.sub.login"];
    $("af-sub").hidden = st;
    $("af-sent-signup").hidden = !st; $("af-sent-change").hidden = !(st || cd);
    $("af-sent-ic").hidden = !st; $("af-sent-text").hidden = !st;
    if (st) $("af-sent-text").textContent = S["auth.sent.text"].replace("{email}", sentEmail);
    $("af-name-field").hidden = !su; $("af-pw-hint").hidden = !(su || np);
    $("af-email-field").hidden = !(cred || rs);
    $("af-pw-field").hidden = !(cred || np);
    $("af-pw2-field").hidden = !(su || np);
    $("af-forgot").hidden = m !== "login";
    $("af-or").hidden = !cred; $("af-actions").hidden = !cred; $("af-fine").hidden = !cred; $("af-consent").hidden = m !== "login"; $("af-terms-row").hidden = !su; syncSubmit();
    $("af-swap-row").hidden = false;
    $("af-fine").textContent = desk ? S["auth.fineDesk"] : S["auth.fine"];
    $("af-demo").hidden = !(o.demo && cred);
    $("af-pw").setAttribute("autocomplete", su || np ? "new-password" : "current-password");
    $("af-pw-rules").hidden = true; $("af-pw2-match").hidden = true;
    $("af-pw").placeholder = su || np ? S["auth.password.hint"] : ""; /* phones hide the hint line below the field, the placeholder says the same */
    if (cred) {
      $("af-swap-text").textContent = su ? S["auth.haveAccount"] : S["auth.noAccount"];
      $("af-swap").textContent = su ? S["auth.login"] : S["auth.welcome.signup"];
    } else {
      $("af-swap-text").textContent = cd ? S["auth.code.noget"] : "";
      $("af-swap").textContent = cd ? S["auth.code.resend"] : st ? S["auth.sent.resend"] : S["auth.backToLogin"];
      $("af-swap-row").hidden = np;
    }
  }
  /* the "send again" link of the code screen waits 60 seconds after each send (the server allows one a minute) */
  var waitTimer = 0;
  function stopWait() { clearInterval(waitTimer); waitTimer = 0; var b = $("af-swap"); if (b) { b.disabled = false; b.hidden = false; } }
  function startWait() {
    stopWait(); var left = 60, b = $("af-swap"), t = $("af-swap-text");
    function tick() {
      if (left <= 0) { stopWait(); b.hidden = false; t.textContent = S["auth.code.noget"]; return; }
      b.hidden = true; t.textContent = S["auth.code.wait"].replace("{s}", String(left)); left--;
    }
    tick(); waitTimer = setInterval(tick, 1000);
  }
  function toCode(email) { sentEmail = email; setMode("code"); startWait(); $("af-code").value = ""; $("af-code").focus(); }
  /* the same rule the Supabase project enforces (Auth > Email > Password requirements): 8+ characters with a lowercase letter, an uppercase letter, a digit and a symbol */
  function pwBad(p) { return p.length < 8 || !/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p) || !/[!@#$%^&*()_+\-=\[\]{};':"\\|<>?,.\/`~]/.test(p); }
  function friendly(e) {
    var m = ((e && e.message) || "").toLowerCase();
    if (m.indexOf("password") > -1 && (m.indexOf("weak") > -1 || m.indexOf("should") > -1 || m.indexOf("known") > -1)) return S["auth.err.pwWeak"];
    if (m.indexOf("invalid login") > -1) return S["auth.err.invalid"];
    if (m.indexOf("already") > -1) return S["auth.err.exists"];
    if (m.indexOf("rate") > -1) return S["auth.err.rate"];
    return S["auth.err.generic"];
  }
  function altFail(e) {
    if (e && e.demo) showMessage($("af-info"), S["auth.info.demoOnly"]);
    else showMessage($("af-err"), friendly(e));
  }

  $("af-back").addEventListener("click", o.onBack);
  $("af-swap").addEventListener("click", function () {
    if (mode === "sent") { sendReset(true); return; }
    if (mode === "code") {
      o.auth.resendCode(sentEmail).then(function () { clear(); showMessage($("af-info"), S["auth.code.resent"]); startWait(); }).catch(function (e) { showMessage($("af-err"), friendly(e)); });
      return;
    }
    setMode(mode === "login" ? "signup" : mode === "signup" ? "login" : "login"); $("af-title").focus();
  });
  $("af-sent-ch").addEventListener("click", function () { if (mode === "code") { setMode("signup"); $("af-email").focus(); } else { setMode("reset"); $("af-email").focus(); } });
  $("af-code").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); if (this.value.length === 6 && el.querySelector("form").requestSubmit) el.querySelector("form").requestSubmit(); });
  $("af-exists-login").hidden = true;
  $("af-exists-login").addEventListener("click", function () { var em = $("af-email").value; setMode("login"); $("af-email").value = em; $("af-pw").value = ""; $("af-pw2").value = ""; $("af-pw").focus(); });
  $("af-sent-su").addEventListener("click", function () { setMode("signup"); $("af-title").focus(); });
  $("af-forgot").addEventListener("click", function () {
    /* the email is already typed in the sign-in form: send the link right away; otherwise ask for it */
    if (EMAIL_RE.test($("af-email").value.trim())) { sendReset(false); return; }
    setMode("reset"); $("af-title").focus();
  });
  function sendReset(again) {
    var email = again ? sentEmail : $("af-email").value.trim();
    if (!EMAIL_RE.test(email)) { setFieldError(el, "af-email", S["auth.err.email"]); return; }
    var btn = $("af-submit"); btn.disabled = true;
    o.auth.resetPassword(email).then(function () {
      sentEmail = email;
      if (again) { clear(); showMessage($("af-info"), S["auth.sent.resent"]); }
      else { setMode("sent"); $("af-title").focus(); }
    }).catch(function (e) { if (again) showMessage($("af-err"), friendly(e)); else altFail(e); })
      .then(function () { btn.disabled = false; });
  }
  el.querySelector("form").addEventListener("submit", function (ev) {
    ev.preventDefault(); clear();
    if (mode === "reset") { sendReset(false); return; }
    if (mode === "sent") { setMode("login"); $("af-title").focus(); return; }
    if (mode === "code") {
      var code = $("af-code").value.trim();
      if (!/^\d{6}$/.test(code)) { setFieldError(el, "af-code", S["auth.err.code"]); return; }
      var cb = $("af-submit"); cb.disabled = true;
      o.auth.verifyCode(sentEmail, code).then(function (r) {
        if (r && r.session) { track("sign_up_verified", { method: "code" }); $("af-pw").value = ""; $("af-pw2").value = ""; o.onAuthed(); }
        else showMessage($("af-err"), S["auth.err.codeWrong"]);
      }).catch(function () { setFieldError(el, "af-code", S["auth.err.codeWrong"]); }).then(function () { cb.disabled = false; });
      return;
    }
    if (mode === "newpw") {
      var np1 = $("af-pw").value;
      if (pwBad(np1)) { setFieldError(el, "af-pw", S["auth.err.pwShort"]); return; }
      if (np1 !== $("af-pw2").value) { setFieldError(el, "af-pw2", S["auth.err.pwMismatch"]); return; }
      var nb = $("af-submit"); nb.disabled = true;
      o.auth.updatePassword(np1).then(function () { $("af-pw").value = ""; $("af-pw2").value = ""; o.onAuthed(); })
        .catch(function (e) { showMessage($("af-err"), friendly(e)); }).then(function () { nb.disabled = false; });
      return;
    }
    if (mode === "signup" && !$("af-terms").checked) return;
    var email = $("af-email").value.trim(), pw = $("af-pw").value, name = $("af-name").value.trim(), ok = true;
    if (!EMAIL_RE.test(email)) { setFieldError(el, "af-email", S["auth.err.email"]); ok = false; }
    if (!pw) { setFieldError(el, "af-pw", S["auth.err.pwRequired"]); ok = false; }
    else if (mode === "signup" && pwBad(pw)) { setFieldError(el, "af-pw", S["auth.err.pwShort"]); ok = false; }
    if (mode === "signup" && pw && pw !== $("af-pw2").value) { setFieldError(el, "af-pw2", S["auth.err.pwMismatch"]); ok = false; }
    if (!ok) { var bad = el.querySelector(".field.invalid input"); if (bad) bad.focus(); return; }
    var btn = $("af-submit"), idleLabel = btn.textContent; btn.disabled = true;
    btn.textContent = S[mode === "signup" ? "auth.busy.signup" : "auth.busy.login"]; btn.setAttribute("aria-busy", "true"); /* sending the email can take a few seconds */
    (mode === "signup" ? o.auth.signUp(name, email, pw) : o.auth.signIn(email, pw)).then(function (r) {
      if (mode === "signup" || (r && r.session)) track(mode === "signup" ? "sign_up" : "login", { method: "email" });
      if (r && r.session) { $("af-pw").value = ""; $("af-pw2").value = ""; o.onAuthed(); }
      else if (mode === "signup") toCode(email);
      else showMessage($("af-info"), S["auth.info.confirmEmail"]);
    }).catch(function (e) {
      /* someone who signed up but never entered the code: send a new one and ask for it */
      if (mode === "login" && /not confirmed/i.test((e && e.message) || "")) { o.auth.resendCode(email).catch(function () {}); toCode(email); return; }
      showMessage($("af-err"), friendly(e));
      /* the address is already registered: a one-tap way to the login form, email kept */
      $("af-exists-login").hidden = !(mode === "signup" && /already/i.test((e && e.message) || ""));
    })
      .then(function () { btn.removeAttribute("aria-busy"); if (btn.textContent === S["auth.busy.signup"] || btn.textContent === S["auth.busy.login"]) btn.textContent = idleLabel; btn.disabled = false; syncSubmit(); });
  });
  $("af-google").addEventListener("click", function () { clear(); track("login", { method: "google" }); o.auth.oauth("google").catch(altFail); });


  setMode("login");
  return {
    el: el, setMode: setMode,
    focus: function () { $("af-title").focus(); },
    reset: function () { el.querySelector("form").reset(); setMode("login"); },
    destroy: function () { stopWait(); },
    showError: function (text) { showMessage($("af-err"), text); }
  };
}
