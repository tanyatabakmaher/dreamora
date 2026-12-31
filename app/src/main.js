import { trackScreen } from "./lib/track.js";
import { CONFIG } from "./config.js";
import { S } from "./strings.js";
import { createAuth } from "./services/auth.js";
import { createGoalsRepo } from "./services/goalsRepo.js";
import { createSharingApi } from "./services/sharingApi.js";
import { createNotificationsRepo } from "./services/notificationsRepo.js";
import { createAuthScreen } from "./components/AuthScreen.js";
import { createConsentScreen } from "./components/ConsentScreen.js";
import { createFarewellScreen } from "./components/FarewellScreen.js";
import { showToast } from "./components/ui/Toast.js";
import { createGoalsScreen } from "./components/GoalsScreen.js";
import { createBudgetScreen } from "./components/BudgetScreen.js";
import { createBudgetDialog } from "./components/BudgetDialog.js";
import { createFutureScreen } from "./components/FutureScreen.js";
import { createCalcsScreen } from "./components/CalcsScreen.js";
import { createSavingsScreen } from "./components/SavingsScreen.js";
import { createBudgetRepo } from "./services/budgetRepo.js";
import { createTrackRatesRepo } from "./services/trackRatesRepo.js";
import { carryingBudgetRepo, carryingGoalsRepo } from "./services/investCarry.js";
import { setupRates, loadRates, resetRates } from "./components/RateChange.js";
import { handoffCalc } from "./lib/calcHandoff.js";

import { mountCookieBar } from "./components/CookieBar.js";

var root = document.getElementById("app");
mountCookieBar();
var auth = createAuth(CONFIG);
var current = null;
/* every screen saves through these: what the investment had until today is recorded before a change of the budget or a goal */
function plainGoals() { return createGoalsRepo(CONFIG); }
function plainBudget() { return createBudgetRepo(CONFIG); }
function goalsRepo() { return carryingGoalsRepo(plainGoals, plainBudget); }
function budgetRepo() { return carryingBudgetRepo(plainBudget, plainGoals); }
setupRates({ goals: function () { return createGoalsRepo(CONFIG); }, budget: function () { return createBudgetRepo(CONFIG); }, rates: function () { return createTrackRatesRepo(CONFIG); } });

/* Every page of the menu has its own address (after "#/"), so a refresh stays on it and the browser's back button moves between pages.
   Only "#/..." is ours: the sign-in links use what follows "#" for their own keys. */
var signedIn = false;
function setAddress(hash, replace) {
  if (window.location.hash === hash || (!hash && window.location.hash.indexOf("#/") !== 0)) return;
  try { history[replace ? "replaceState" : "pushState"](null, "", window.location.pathname + window.location.search + hash); } catch (e) {}
}
/* the page the address asks for; anything else is the goals */
function route() {
  var hash = window.location.hash, calc = hash.indexOf("#/calculators/") === 0 ? hash.slice(14) : "";
  if (calc) { showCalcs(calc); return; }
  var page = { "#/budget": showBudget, "#/what-if": showFuture, "#/savings": showSavings, "#/calculators": showCalcs }[hash];
  (page || showApp)();
}
window.addEventListener("popstate", function () { if (signedIn) route(); });

function mount(screen) {
  if (current) current.destroy();
  current = screen;
  root.appendChild(screen.el);
  window.scrollTo(0, 0);
}
function showAuth(initialError, initialMode) {
  signedIn = false;
  setAddress("", true);
  trackScreen("auth");
  mount(createAuthScreen({ auth: auth, demo: CONFIG.mode !== "supabase", initialError: initialError, initialMode: initialMode, onAuthed: enter }));
}
/* Signing out leads to the site's home page. The installed app stays on its own sign-in screen (the home page would only send it back),
   and so does a sign-out after a loading failure (stay), so the message is seen. */
function logout(stay) {
  resetRates();
  try { window.sessionStorage.removeItem("budget_prompted"); } catch (e) {}
  auth.signOut().then(function () {
    var installed = window.navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (stay === true || installed) showAuth(); else window.location.replace("../");
  }).catch(function () { showToast(S["error.signOutFailed"]); });
}
/* the account was deleted: nothing of it is left, so reset and say goodbye */
function accountDeleted() {
  resetRates();
  try { window.sessionStorage.removeItem("budget_prompted"); } catch (e) {}
  signedIn = false; setAddress("", true);
  trackScreen("account_deleted");
  mount(createFarewellScreen({ onBack: function () { showAuth(); } }));
}
function showApp() {
  setAddress("");
  trackScreen("goals");
  mount(createGoalsScreen({
    repo: goalsRepo(),
    notifRepo: createNotificationsRepo(CONFIG),
    sharing: createSharingApi(CONFIG), /* null in demo mode: invitations are never simulated locally */
    auth: auth,
    budgetRepo: budgetRepo(),
    onBudget: showBudget,
    onFuture: showFuture,
    onCalcs: showCalcs,
    onSavingsPage: showSavings,
    onLogout: logout, onDeleted: accountDeleted
  }));
}

/* Right after sign-in: anyone with no budget yet (new or existing user) sees a "התקציב שלי" sheet over the goals once per browser session. */
/* the user's own track numbers come first: every screen calculates with them */
function enter() {
  /* the current terms must be approved first: a new account recorded it at sign-up, anyone else sees the approval screen once */
  auth.getConsent().then(function (ok) {
    if (ok) { enterApp(); return; }
    trackScreen("consent");
    mount(createConsentScreen({ accept: function () { return auth.acceptTerms(); }, onDone: enterApp, onCancel: logout }));
  }).catch(function () { showToast(S["load.failed"]); logout(true); });
}
function enterApp() {
  loadRates().catch(function () { showToast(S["load.failed"]); }).then(start);
}
function start() {
  signedIn = true;
  /* came from a public calculator page: open that calculator (it picks up the numbers); a page address of its own is left alone */
  if (window.location.hash.indexOf("#/") !== 0) {
    var carried = null;
    try { carried = handoffCalc(CALC_IDS); } catch (e) {}
    if (carried) setAddress("#/calculators/" + carried, true);
  }
  var seen = false;
  try { seen = window.sessionStorage.getItem("budget_prompted") === "1"; } catch (e) {}
  if (seen) { route(); return; }
  var repo = budgetRepo();
  repo.load().then(function (b) {
    try { window.sessionStorage.setItem("budget_prompted", "1"); } catch (e) {}
    var home = window.location.hash.indexOf("#/") !== 0; /* the sheet belongs over the goals only */
    route();
    if (!b && home) createBudgetDialog({ budgetRepo: repo, onDone: function (saved) {
      /* the goals page under the sheet was drawn before there was a budget */
      if (saved && current && current.budgetSaved) current.budgetSaved();
    } }).open();
  }).catch(function () { route(); });
}

function showBudget() {
  setAddress("#/budget");
  trackScreen("budget");
  mount(createBudgetScreen({ repo: goalsRepo(), budgetRepo: budgetRepo(), auth: auth, notifRepo: createNotificationsRepo(CONFIG), sharing: createSharingApi(CONFIG), onLogout: logout, onDeleted: accountDeleted, onBack: showApp, onFuture: showFuture, onCalcs: showCalcs, onSavingsPage: showSavings }));
}

function showFuture() {
  setAddress("#/what-if");
  trackScreen("what_if");
  mount(createFutureScreen({ repo: goalsRepo(), budgetRepo: budgetRepo(), auth: auth, notifRepo: createNotificationsRepo(CONFIG), sharing: createSharingApi(CONFIG), onLogout: logout, onDeleted: accountDeleted, onBack: showApp, onBudget: showBudget, onCalcs: showCalcs, onSavingsPage: showSavings }));
}

function showSavings() {
  setAddress("#/savings");
  trackScreen("savings");
  mount(createSavingsScreen({ repo: goalsRepo(), budgetRepo: budgetRepo(), auth: auth, notifRepo: createNotificationsRepo(CONFIG), sharing: createSharingApi(CONFIG), onLogout: logout, onDeleted: accountDeleted, onBack: showApp, onBudget: showBudget, onFuture: showFuture, onCalcs: showCalcs }));
}

var CALC_IDS = ["home", "wedding", "trip", "grant", "baby", "mitzvah", "family"];
function showCalcs(id) {
  var calc = typeof id === "string" && CALC_IDS.indexOf(id) >= 0 ? id : "";
  setAddress(calc ? "#/calculators/" + calc : "#/calculators");
  trackScreen(calc ? "calculators/" + calc : "calculators");
  mount(createCalcsScreen({ calc: calc, repo: goalsRepo(), budgetRepo: budgetRepo(), onOpen: showCalcs, onCalcs: showCalcs, auth: auth, notifRepo: createNotificationsRepo(CONFIG), sharing: createSharingApi(CONFIG), onLogout: logout, onDeleted: accountDeleted, onBack: showApp, onBudget: showBudget, onFuture: showFuture, onSavingsPage: showSavings }));
}

/* An email link that was already used or has expired comes back with an error in the address. */
var linkError = null;
if (/error_code=otp_expired|error=access_denied/.test(window.location.hash)) {
  linkError = S["auth.err.linkUsed"];
  try { history.replaceState(null, "", window.location.pathname); } catch (e) {}
}

/* the landing page's buttons arrive as "#signup" or "#login": open that form (someone already signed in goes to the goals) */
var entry = (/^#(signup|login)$/.exec(window.location.hash) || [])[1];
if (entry) { try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) {} }

var recovery = /type=recovery/.test(window.location.hash); /* read before the client clears the address */
if (linkError) showAuth(linkError);
else if (recovery) auth.getSession().then(function (s) {
  try { history.replaceState(null, "", window.location.pathname); } catch (e) {}
  if (s) showAuth(null, "newpw"); else showAuth(S["auth.err.linkUsed"]);
}).catch(function () { showAuth(); });
else auth.getSession().then(function (s) { if (s) enter(); else showAuth(null, entry); }).catch(function () { showAuth(); });
