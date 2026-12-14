/* The new-baby cost model. Ranges come from 2026 publications (see the sources on the page); the levels and the reuse shares are our own simplification of them. */

/* one-time purchases before the birth: [frugal or second hand, usual, premium], in shekels. "reuse" is the share still needed when there is already a child at home */
export const ITEMS = [
  { id: "stroller", v: [1200, 3000, 6000], reuse: 0.7, n: "עגלה" },
  { id: "seat", v: [500, 1250, 2500], reuse: 0.6, n: "סלקל וכיסא בטיחות" },
  { id: "bed", v: [600, 1500, 3000], reuse: 0.6, n: "מיטה ומזרן" },
  { id: "furn", v: [400, 900, 2000], reuse: 0.3, n: "שידה והחתלה" },
  { id: "small", v: [800, 1500, 2500], reuse: 0.6, n: "אמבטיה, בקבוקים, מצעים ומוניטור" },
  { id: "clothes", v: [500, 1000, 2000], reuse: 0.6, n: "בגדים ותיק לידה" }
];

/* monthly running costs by level */
export const DIAPERS = [300, 375, 450];
export const EXTRAS = [100, 250, 450];
export const FORMULA = 400; /* a month of formula for a baby fed only on it; the share is chosen: 0, a half, all */
export const FEED = [0, 0.5, 1];

/* childcare per month: 0 at home or with grandparents, a subsidised daycare (our estimate of the parents' share), a private daycare, a private nanny */
export const CARE = [0, 1800, 5500, 9900];

/* Bituach Leumi 2026 */
export const GRANT = { 1: 2103, 2: 946, 3: 631 };
export const ALLOWANCE = { 1: 173, 2: 219, 3: 219 };
export const WEEK = 4.345;

export function purchases(S) {
  let sum = 0;
  for (const it of ITEMS) sum += Math.round(it.v[S.level] * (S.order === 1 ? 1 : it.reuse) / 50) * 50;
  return sum;
}

export function cost(S) {
  const items = purchases(S), before = items + S.car + S.birth;
  const diapers = DIAPERS[S.level] * 12, extras = EXTRAS[S.level] * 12, formula = Math.round(FORMULA * FEED[S.feed]) * 12;
  const careMonths = Math.max(0, 12 - S.start), care = CARE[S.care] * careMonths;
  const running = diapers + extras + formula + care;
  /* income: the allowance covers the paid weeks in full, so only unpaid weeks and fewer hours cost money */
  const weekly = S.salary * 12 / 52, unpaid = Math.round(S.unpaid * weekly / 100) * 100;
  const back = (S.paid + S.unpaid) / WEEK, after = Math.max(0, 12 - back);
  const hours = Math.round(S.salary * S.cut / 100 * after / 100) * 100;
  const lost = unpaid + hours;
  const grant = GRANT[S.order], allowance = ALLOWANCE[S.order] * 12, offsets = grant + allowance;
  const gross = before + running + lost;
  return { items, before, diapers, extras, formula, care, careMonths, running, unpaid, hours, lost, grant, allowance, offsets, gross, net: gross - offsets };
}
