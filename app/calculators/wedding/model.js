/* The wedding cost model. Ranges come from 2026 publications (see the sources on the page); the multipliers are our own simplification of them. */

/* price of one portion in a standard hall in the centre, on a Thursday in peak season; the other regions are a share of it */
export const REGION = { c: 1, s: 0.83, p: 0.69 };
export const SEASON = { w: 0.8, m: 0.9, p: 1 };
export const DAY = { mid: 0.85, fri: 0.92, thu: 1 };
export const VAT = 1.18;

/* wedding types: price per portion, a share of the production and personal items, default guests */
export const TYPE = {
  hall: { port: 380, prod: 1, per: 1, guests: 250 },
  garden: { port: 490, prod: 1.1, per: 1, guests: 250 },
  small: { port: 300, prod: 0.2, per: 0.4, guests: 60 },
  dest: { flat: 2500, prod: 0.15, per: 0.8, guests: 40 }
};

/* [frugal, usual, lavish], in shekels */
export const ITEMS = [
  { id: "photo", g: "prod", v: [8000, 12000, 18000], n: "צילום סטילס ווידאו" },
  { id: "music", g: "prod", v: [5000, 8000, 15000], n: "מוזיקה, די.ג'יי או להקה" },
  { id: "design", g: "prod", v: [5000, 10000, 18000], n: "עיצוב, פרחים וחופה" },
  { id: "bar", g: "prod", v: [3000, 8000, 15000], n: "בר, תאורה והגברה" },
  { id: "fun", g: "prod", v: [2000, 4000, 7000], n: "אטרקציות, חינה ורווקות" },
  { id: "attire", g: "per", v: [6000, 10000, 20000], n: "שמלה וחליפה" },
  { id: "beauty", g: "per", v: [1500, 3500, 5000], n: "איפור ושיער" },
  { id: "rings", g: "per", v: [5000, 9000, 15000], n: "טבעות, הזמנות והסעות" },
  { id: "rite", g: "per", v: [2000, 3000, 3500], n: "רבנות, רישום וטקס" }
];

/* a price the couple got from a hall replaces the estimate */
export const hasOwn = (S) => S.price >= 50;
export function portionPrice(S) {
  if (hasOwn(S)) return S.price;
  const t = TYPE[S.type];
  if (t.flat) return t.flat;
  return Math.round(t.port * REGION[S.region] * SEASON[S.season] * DAY[S.day]);
}

export function cost(S) {
  const t = TYPE[S.type], port = portionPrice(S), venue = port * S.guests;
  let prod = 0, per = 0;
  for (const it of ITEMS) {
    const v = Math.round(it.v[S.level] * (it.g === "prod" ? t.prod : t.per) / 100) * 100;
    if (it.g === "prod") prod += v; else per += v;
  }
  const total = venue + prod + per;
  return { port, venue, prod, per, total, perPortion: Math.round(total / S.guests) };
}

/* the same wedding on a winter Sunday to Wednesday: how much would it save */
export function saving(S) {
  if (S.type === "dest" || hasOwn(S)) return 0;
  const alt = cost(Object.assign({}, S, { season: "w", day: "mid" }));
  return Math.max(0, cost(S).total - alt.total);
}

export function offerTotal(price, minPortions, guests, withVat) {
  return Math.round(price * Math.max(minPortions || 0, guests) * (withVat ? 1 : VAT));
}
