/* The new-baby cost model, in two parts: prep() is everything paid once until the baby is home (pregnancy, preparing for the birth, the birth, equipment and a first celebration), cost() is the first year at home (running costs and income).
   Ranges come from published prices (see the sources on the page); the levels and the reuse shares are our own simplification of them. */

/* one-time purchases before the birth: [frugal or second hand, usual, premium], in shekels. "reuse" is the share still needed when there is already a child at home */
export const ITEMS = [
  { id: "stroller", v: [1200, 3000, 6000], reuse: 0.7, n: "עגלה" },
  { id: "seat", v: [500, 1250, 2500], reuse: 0.6, n: "סלקל וכיסא בטיחות" },
  { id: "bed", v: [600, 1500, 3000], reuse: 0.6, n: "מיטה ומזרן" },
  { id: "furn", v: [400, 900, 2000], reuse: 0.3, n: "שידה והחתלה" },
  { id: "small", v: [800, 1500, 2500], reuse: 0.6, n: "אמבטיה, בקבוקים, מצעים ומוניטור" },
  { id: "clothes", v: [500, 1000, 2000], reuse: 0.6, n: "בגדים ותיק לידה" }
];

/* part 1, by station. Each list is [none or the state basket, then the paid options], in shekels */
export const TESTS = [0, 1500, 4800]; /* only the basket / early scan and nuchal translucency / plus a NIPT blood test (our estimate, about 3,250; the only price list we found is from 2021, so the page says to check a current price) */
export const MAT = [400, 1200, 3000]; /* maternity clothes, vitamins and pillows: basic, usual, invested (our estimate) */
export const COURSE = [0, 300, 1500]; /* none / hospital or health-fund course (200 to 400) / private course (1,000 to 2,000) */
export const DOULA = [0, 4000, 4750]; /* none / a doula for pregnancy and birth (3,500 to 4,600) / the same plus one meeting after the birth (500 to 1,000) */
export const LACT = [0, 200, 650]; /* none / a phone consultation (about 200) / a home visit (450 to 850) */
export const HOTEL = [0, 1900, 7000]; /* none / two nights at a maternity hotel from 950 a night / two nights at a boutique one (6,600 to 7,500) */
export const EVENT = [0, 6000, 12000, 20000]; /* none / modest / usual / large: a brit or another celebration */
export const HOSPITAL = 18350; /* what Bituach Leumi pays the hospital for the birth itself, from April 2026: not our cost */

/* monthly running costs by level */
export const DIAPERS = [250, 375, 500]; /* diapers, wipes and changing pads a month: reusable cloth (our estimate: a starter set spread over the year, washing, wipes) / usual, the middle of the 300 to 450 range in the Bizportal article / brands (our estimate) */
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

/* part 1: the one-time costs until the baby is home. st = the four stations, in order */
export function prep(S) {
  const items = purchases(S);
  const st = [
    TESTS[S.tests] + MAT[S.mat],
    COURSE[S.course] + LACT[S.lact],
    DOULA[S.doula] + HOTEL[S.hotel] + S.birth,
    items + S.car + EVENT[S.event]
  ];
  return { st, items, total: st.reduce((a, b) => a + b, 0), grant: GRANT[S.order] };
}

/* part 2: the first year at home */
export function cost(S) {
  const diapers = DIAPERS[S.dia] * 12, extras = EXTRAS[S.level] * 12, formula = Math.round(FORMULA * FEED[S.feed]) * 12;
  const careMonths = Math.max(0, 12 - S.start), care = CARE[S.care] * careMonths;
  const running = diapers + extras + formula + care;
  /* income: the allowance covers the paid weeks in full, so only unpaid weeks and fewer hours cost money */
  const weekly = S.salary * 12 / 52, unpaid = Math.round(S.unpaid * weekly / 100) * 100;
  const back = (S.paid + S.unpaid) / WEEK, after = Math.max(0, 12 - back);
  const hours = Math.round(S.salary * S.cut / 100 * after / 100) * 100;
  const lost = unpaid + hours;
  const allowance = ALLOWANCE[S.order] * 12;
  const gross = running + lost;
  return { diapers, extras, formula, care, careMonths, running, unpaid, hours, lost, allowance, gross, net: gross - allowance };
}
