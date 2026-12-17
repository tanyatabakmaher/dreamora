/* "מי אנחנו": the cookie bar and the footer year. */
import { mountCookieBar } from "../app/src/components/CookieBar.js";
mountCookieBar();
const y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();
