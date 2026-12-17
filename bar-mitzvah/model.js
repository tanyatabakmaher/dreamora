/* The bar and bat mitzvah cost model. Ranges come from 2026 publications (see the sources on the page); the three levels and the defaults are our own simplification of them. */

export const LEVELS = ["חסכוני", "מקובל", "מושקע"];
/* price per adult portion (hall, restaurant) or per guest (home), [frugal, usual, lavish] */
export const PORT = { hall: [180, 250, 350], rest: [180, 250, 320], home: [135, 230, 360] };
export const SYN = { guest: [40, 70, 120], gift: [500, 1000, 2500] };
export const CLUB = [5000, 10000, 19000];
export const KID = 0.65;
export const REGION = { c: 1, s: 0.84, p: 0.7 };
export const TYPE = {
  syn: { n: "עלייה לתורה וקידוש", adults: 50, kids: 0 },
  home: { n: "בית או חצר", adults: 35, kids: 15 },
  club: { n: "מועדון", adults: 20, kids: 40 },
  rest: { n: "מסעדה", adults: 45, kids: 15 },
  hall: { n: "אולם או גן", adults: 80, kids: 40 }
};
export const TRIP = { none: 0, greece: 11500, europe: 20000, usa: 55000 };
/* the price above is for `days`; every day more or less changes it by `day` (lodging, food, transport and insurance for a family of four) */
export const STAY = { greece: { days: 5, day: 1500, min: 3, max: 10 }, europe: { days: 7, day: 2000, min: 4, max: 12 }, usa: { days: 12, day: 2600, min: 7, max: 18 } };
export function tripPrice(S) {
  if (S.trip === "other") return S.own || 0;
  const s = STAY[S.trip];
  return s ? TRIP[S.trip] + (((S.days && S.days[S.trip]) || s.days) - s.days) * s.day : 0;
}

export const ADDONS = [
  { id: "dj", n: "די.ג'יי", v: [2500, 4000, 6000] },
  { id: "photo", n: "צילום", v: [2500, 4500, 8000] },
  { id: "magnet", n: "מגנטים", v: [1200, 1500, 2000] },
  { id: "design", n: "עיצוב", v: [2000, 5000, 10000] },
  { id: "attr", n: "אטרקציה", v: [1000, 2000, 4000] },
  { id: "invite", n: "הזמנות", v: [500, 1200, 2500] },
  { id: "clothes", n: "בגדים", g: "bar", v: [500, 1100, 2000] },
  { id: "clothes", n: "שמלה, שיער ואיפור", g: "bat", v: [900, 2000, 3300] },
  { id: "tefillin", n: "תפילין וטלית", g: "bar", v: [1500, 2600, 4500] },
  { id: "lessons", n: "לימוד קריאה בתורה", g: "bar", v: [800, 1800, 3500] },
  { id: "aliyah", n: "קידוש ועלייה לתורה", g: "bar", v: [1500, 2500, 4000] },
  { id: "book", n: "בוק", g: "bat", v: [1750, 2200, 3000] }
];

/* the sample basket of the middle level: save where it is easy to give up, spend on what stays for years */
export const MIX = { design: 0, invite: 0, aliyah: 0, tefillin: 2, book: 2 };

export const addonsFor = (kid) => ADDONS.filter((a) => !a.g || a.g === kid);

export function isDefault(id, type, kid) {
  const base = { hall: ["dj", "photo", "design", "invite", "clothes"], club: ["photo", "clothes"], rest: ["photo", "clothes"], home: ["photo", "clothes"], syn: ["clothes"] }[type];
  if (base.includes(id)) return true;
  if (kid === "bar") return id === "tefillin" || id === "lessons" || (id === "aliyah" && type !== "syn");
  return id === "book" && (type === "hall" || type === "club");
}

const r5 = (x) => Math.round(x / 5) * 5;
export const hasOwn = (S) => S.price > 0;
export const usesRegion = (type) => type === "hall" || type === "rest" || type === "home";

/* one adult portion (hall, restaurant), one guest (home, synagogue) or the club package */
export function unitPrice(S) {
  if (hasOwn(S)) return S.price;
  if (S.type === "club") return CLUB[S.level];
  if (S.type === "syn") return SYN.guest[S.level];
  return r5(PORT[S.type][S.level] * REGION[S.region]);
}

/* S: { kid, type, adults, kids, level, region, price, trip, on: {id: bool}, lv: {id: 0|1|2} } — on and lv override the defaults for one extra */
export function addonState(S, a) {
  const on = S.on && a.id in S.on ? S.on[a.id] : isDefault(a.id, S.type, S.kid);
  const lv = S.lv && a.id in S.lv ? S.lv[a.id] : S.level === 1 && a.id in MIX ? MIX[a.id] : S.level;
  return { on, lv, v: a.v[lv] };
}

export function cost(S) {
  const unit = unitPrice(S), n = S.adults + S.kids;
  let food;
  if (S.type === "hall" || S.type === "rest") food = S.adults * unit + S.kids * r5(unit * KID);
  else if (S.type === "home") food = n * unit;
  else if (S.type === "syn") food = n * unit + SYN.gift[S.level];
  else food = unit;
  let extras = 0;
  for (const a of addonsFor(S.kid)) { const s = addonState(S, a); if (s.on) extras += s.v; }
  const trip = tripPrice(S);
  return { unit, food, extras, trip, total: food + extras + trip, guests: n };
}

export const preset = (kid, type, over) => Object.assign({ kid, type, adults: TYPE[type].adults, kids: TYPE[type].kids, level: 1, region: "c", price: 0, trip: "none" }, over);
export const monthly = (total, have, years) => Math.max(0, Math.round((total - have) / (years * 12)));
