/* The calculators hub: cookie bar, footer year and which calculator or sign-up button was chosen. */
import { mountCookieBar } from "../app/src/components/CookieBar.js";
const track = (name, params) => { if (window.gtag) window.gtag("event", name, Object.assign({ screen_name: "calculators_hub" }, params)); };
mountCookieBar();
const y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-calc]"); if (c) track("calc_open", { v: c.dataset.calc });
  const s = e.target.closest("[data-signup]"); if (s) track("signup_click", { v: s.dataset.signup });
});
