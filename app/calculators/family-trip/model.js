/* The family trip cost model: flights, baggage, lodging, food, getting around, attractions, insurance and fees for a family abroad.
   Anchors come from 2026 publications (see the sources on the page). Everything that has no published figure is our own estimate and is marked "est" in the data below.
   The three levels, the factors between cities and the season index are our simplification, not quotes. */

/* shekels per dollar and per euro, rounded (late 2026) */
export const FX = { usd: 3.2, eur: 3.5 };
export const BUFFER = 0.1; /* shopping, tips, tourist taxes and small things that are not in any line */

/* who is travelling: a fare factor per kind of passenger, and a "portion" factor for food and attractions (a family of four = 3.4) */
export const FARE = { adult: 1, kid: 0.9, infant: 0.1 };
export const PORTION = { adult: 1, kid: 0.7, infant: 0.15 };
export const FAMILY4 = 2 * PORTION.adult + 2 * PORTION.kid;

/* price index of each month in each region: 0 cheap, 1 regular, 2 high, 3 peak. The Israeli holidays move every year, so months are approximate. */
export const SEASON_FLIGHT = [0.8, 1, 1.25, 1.5];
export const SEASON_STAY = [0.85, 1, 1.15, 1.3];
export const MONTH_NAMES = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
export const SEASON_NAMES = ["זול", "רגיל", "יקר", "שיא"];

export const LODGE = {
  hostel: { n: "אכסנייה", d: "חדר משפחתי פשוט", m: 0.55 },
  apt: { n: "דירה", d: "מטבח, מקום לכולם", m: 1 },
  h3: { n: "מלון 3 כוכבים", d: "חדר משפחתי", m: 1.4 },
  h4: { n: "מלון 4 כוכבים", d: "חדר משפחתי או סוויטה", m: 2.1 },
  h5: { n: "מלון 5 כוכבים", d: "סוויטה או חדר משפחתי גדול", m: 3.4 }
};
/* meals per day. s: the hotel charges this much more for the room. f: the share of the food budget still spent outside.
   Booking.com, a 5-star family room in Crete, May 2027: half board +12% over breakfast, all-inclusive +35% over breakfast. */
export const MEAL = {
  none: { n: "בלי ארוחות", d: "מחיר חדר בלבד", s: 1, f: 1 },
  bb: { n: "ארוחת בוקר", d: "ארוחה אחת ביום", s: 1.08, f: 0.8 },
  hb: { n: "חצי פנסיון", d: "בוקר וערב", s: 1.21, f: 0.55 },
  ai: { n: "הכל כלול", d: "שלוש ארוחות ושתייה", s: 1.46, f: 0.25 }
};
export const FOOD = {
  cook: { n: "מבשלים", d: "בעיקר בדירה", m: 0.6 },
  mix: { n: "מעורב", d: "ארוחה אחת בחוץ ביום", m: 1 },
  rest: { n: "מסעדות", d: "רוב הארוחות בחוץ", m: 1.55 }
};
export const PACE = [{ n: "רגוע", k: 0.5 }, { n: "מקובל", k: 1 }, { n: "עמוס", k: 1.5 }]; /* paid attractions per day */
export const PARK_DAY = 2200; /* a big amusement park, one day, a family of four: "thousands of shekels a day" (Bizportal), the number is ours */

export const MOVE = { walk: { n: "ברגל", d: "בלי תחבורה" }, transit: { n: "תחבורה ציבורית", d: "אוטובוסים, רכבות ומטרו" }, taxi: { n: "מוניות", d: "מונית בכל נסיעה" }, car: { n: "רכב שכור", d: "שכירות, דלק וחניה" } };
export const TAXI = 2.2; /* est: a taxi day costs about 2.2 times the public transport day of the same family, a cab seats four */
export const CAR = { rent: 300, extra: 100, seat: 25 }; /* per day: rental (Bizportal), fuel and parking (est), a child seat (est) */
export const TRANSFERS = 400; /* airport parking or taxi at home, and from the airport there (est) */

/* baggage, per bag and per direction, in dollars: Israir 65, Arkia 60 (checked, 23 kg, bought ahead); trolley 25 (Arkia). Long-haul: the first bag is in the ticket. */
export const BAG = { short: 62, extra: 100, trolley: 25, trolleyThai: 80 };

/* the regions. base: a family of four, price index 1, in shekels. idx: price index by month. */
export const CATS = {
  greece: { n: "יוון וקפריסין", c: "#5ccfe6", h: [1, 3], hrs: "כשעה עד שלוש שעות טיסה", lodge: 450, food: 380, transit: 80, attr: 100, ins: 8, long: false,
    idx: [0, 0, 1, 2, 1, 2, 3, 3, 2, 2, 0, 1], tip: "הכי קרוב, הכי זול, וטוב לתינוקות: טיסה קצרה ובלי הפרשי שעות." },
  easteu: { n: "מזרח אירופה והבלקן", c: "#7be0c0", h: [3.5, 4.5], hrs: "שלוש וחצי עד ארבע שעות טיסה", lodge: 480, food: 330, transit: 70, attr: 80, ins: 8, long: false,
    idx: [0, 0, 1, 2, 1, 1, 3, 3, 1, 2, 0, 1], tip: "ערים מלאות באטרקציות לילדים, ומחירי אוכל ולינה נמוכים מהמערב." },
  caucasus: { n: "קווקז", c: "#f5c26b", h: [3.5, 4.5], hrs: "שלוש וחצי עד ארבע שעות טיסה", lodge: 380, food: 250, transit: 60, attr: 50, ins: 8, long: false,
    idx: [0, 0, 1, 1, 1, 2, 3, 3, 1, 2, 0, 1], tip: "זול מאוד באוכל ובלינה, וטיסות ישירות קצרות." },
  westeu: { n: "מערב ודרום אירופה", c: "#b79cff", h: [4, 5.5], hrs: "ארבע עד חמש וחצי שעות טיסה", lodge: 620, food: 450, transit: 130, attr: 105, ins: 8, long: false,
    idx: [0, 0, 1, 2, 1, 1, 3, 3, 1, 2, 0, 1], tip: "אטרקציות ותחבורה מצוינות, אבל לינה ואוכל ביוקר, במיוחד בלונדון ובשוויץ." },
  gulf: { n: "המפרץ וצפון אפריקה", c: "#c3e88d", h: [3, 5], hrs: "שלוש עד חמש שעות טיסה", lodge: 600, food: 400, transit: 90, attr: 120, ins: 8, long: false,
    idx: [3, 3, 2, 1, 0, 0, 0, 0, 0, 1, 2, 3], tip: "קרוב ובלי הפרשי שעות גדולים. החורף נעים ויקר, והקיץ חם מאוד וזול." },
  usa: { n: "ארצות הברית", c: "#ff9ec7", h: [11, 13], hrs: "אחת עשרה עד שלוש עשרה שעות טיסה", lodge: 1000, food: 600, transit: 150, attr: 140, ins: 12, long: true,
    idx: [1, 0, 0, 3, 1, 1, 3, 3, 1, 2, 1, 2], tip: "טיסה ארוכה ויקרה, ולכן כדאי לפחות עשרה ימים. הרבה קילומטרים, בדרך כלל עם רכב." },
  eastasia: { n: "יפן, סין וקוריאה", c: "#ffb4a2", h: [11, 13], hrs: "אחת עשרה עד שלוש עשרה שעות טיסה", lodge: 750, food: 380, transit: 100, attr: 110, ins: 10, long: true,
    idx: [0, 0, 2, 3, 2, 0, 2, 3, 1, 3, 3, 1], tip: "תחבורה ציבורית מצוינת, אוכל טוב ובטוח לילדים. העונות היקרות: אביב ושלכת." },
  fareast: { n: "דרום-מזרח אסיה", c: "#ffa98a", h: [10, 12], hrs: "עשר עד שתים עשרה שעות טיסה", lodge: 330, food: 160, transit: 70, attr: 60, ins: 10, long: true,
    idx: [3, 2, 1, 2, 0, 0, 1, 1, 0, 1, 2, 3], tip: "זול מאוד ביבשה, אבל טיסה ארוכה. מתאים יותר לילדים בני חמש ומעלה." },
  islands: { n: "איים באוקיינוס ההודי", c: "#8fd0ff", h: [6, 9], hrs: "שש עד תשע שעות טיסה, לרוב עם עצירה", lodge: 900, food: 500, transit: 120, attr: 90, ins: 12, long: true,
    idx: [3, 2, 1, 1, 0, 0, 2, 2, 1, 1, 1, 3], tip: "חופים ושקט. לינה ואוכל יקרים, וכדאי לשים לב לעונת הגשמים." }
};

/* the cities. fu: round-trip fare per adult in dollars at a regular month (src: where it is published; est: our estimate).
   l, d: lodging and food factors against the region. car: a car is the usual way to get around. ai: all-inclusive hotels are common (otherwise they are rare, not missing). */
export const CITIES = [
  { id: "athens", cat: "greece", n: "אתונה", fu: 284, src: "bizportal-1", l: 1, d: 1, car: false, ai: false },
  { id: "thess", cat: "greece", n: "סלוניקי", fu: 300, l: 0.9, d: 0.95, car: false, ai: false },
  { id: "crete", cat: "greece", n: "רודוס וכרתים", fu: 330, l: 0.8, d: 1.05, car: true, ai: true },
  { id: "cyprus", cat: "greece", n: "קפריסין", fu: 250, l: 1.1, d: 1, car: true, ai: true },
  { id: "budapest", cat: "easteu", n: "בודפשט", fu: 215, src: "ice-1", l: 1, d: 1, car: false, ai: false },
  { id: "prague", cat: "easteu", n: "פראג", fu: 310, src: "ice-1", l: 1.1, d: 1.05, car: false, ai: false },
  { id: "bucharest", cat: "easteu", n: "בוקרשט", fu: 400, src: "bizportal-2", l: 0.85, d: 0.9, car: false, ai: false },
  { id: "croatia", cat: "easteu", n: "קרואטיה", fu: 380, l: 1.15, d: 1.05, car: true, ai: false },
  { id: "bulgaria", cat: "easteu", n: "סופיה וחוף בולגריה", fu: 280, l: 0.8, d: 0.85, car: true, ai: true },
  { id: "warsaw", cat: "easteu", n: "ורשה וקרקוב", fu: 332, src: "ynet-1", l: 1, d: 0.95, car: false, ai: false },
  { id: "tbilisi", cat: "caucasus", n: "טביליסי ובטומי", fu: 246, src: "ice-1", l: 1, d: 1, car: false, ai: false },
  { id: "baku", cat: "caucasus", n: "באקו", fu: 390, src: "ynet-1", l: 1.2, d: 1.1, car: false, ai: false },
  { id: "rome", cat: "westeu", n: "רומא", fu: 468, src: "ynet-1", l: 1.15, d: 1, car: false, ai: false },
  { id: "venice", cat: "westeu", n: "ונציה וצפון איטליה", fu: 459, src: "bizportal-2", l: 1.2, d: 1.05, car: true, ai: false },
  { id: "barcelona", cat: "westeu", n: "ברצלונה", fu: 520, l: 1.2, d: 1, car: false, ai: false },
  { id: "paris", cat: "westeu", n: "פריז", fu: 560, l: 1.45, d: 1.15, car: false, ai: false },
  { id: "amsterdam", cat: "westeu", n: "אמסטרדם", fu: 540, l: 1.5, d: 1.1, car: false, ai: false },
  { id: "lisbon", cat: "westeu", n: "ליסבון והאלגרבה", fu: 520, l: 0.95, d: 0.9, car: true, ai: false },
  { id: "madrid", cat: "westeu", n: "מדריד ואנדלוסיה", fu: 500, l: 1, d: 0.95, car: true, ai: false },
  { id: "vienna", cat: "westeu", n: "וינה", fu: 400, l: 1.25, d: 1.05, car: false, ai: false },
  { id: "berlin", cat: "westeu", n: "ברלין", fu: 420, l: 1.1, d: 1, car: false, ai: false },
  { id: "london", cat: "westeu", n: "לונדון", fu: 510, src: "ice-1", l: 1.7, d: 1.2, car: false, ai: false },
  { id: "geneva", cat: "westeu", n: "ז'נבה ושוויץ", fu: 760, src: "bizportal-2", l: 2.1, d: 1.5, car: true, ai: false },
  { id: "nyc", cat: "usa", n: "ניו יורק", fu: 1300, src: "bizportal-3", l: 1.5, d: 1.1, car: false, ai: false, fee: 0 },
  { id: "orlando", cat: "usa", n: "פלורידה ואורלנדו", fu: 1500, l: 0.9, d: 0.9, car: true, ai: false },
  { id: "la", cat: "usa", n: "קליפורניה", fu: 2000, src: "maariv-1", l: 1.2, d: 1, car: true, ai: false },
  { id: "bangkok", cat: "fareast", n: "בנגקוק וצפון תאילנד", fu: 900, src: "trip-report", l: 1, d: 1, car: false, ai: false, fee: 75, thai: true },
  { id: "phuket", cat: "fareast", n: "פוקט וקוסמוי", fu: 900, src: "trip-report", l: 1.3, d: 1.2, car: false, ai: false, fee: 75, thai: true },
  { id: "tokyo", cat: "eastasia", n: "טוקיו", fu: 1250, src: "japan", l: 1.15, d: 1, car: false, ai: false },
  { id: "osaka", cat: "eastasia", n: "אוסקה וקיוטו", fu: 1250, src: "japan", l: 1, d: 0.95, car: false, ai: false },
  { id: "beijing", cat: "eastasia", n: "בייג'ינג", fu: 800, src: "kayak", l: 0.7, d: 0.6, car: false, ai: false },
  { id: "shanghai", cat: "eastasia", n: "שנגחאי", fu: 800, src: "kayak", l: 0.9, d: 0.8, car: false, ai: false },
  { id: "seoul", cat: "eastasia", n: "סיאול", fu: 1100, l: 1, d: 0.9, car: false, ai: false },
  { id: "dubai", cat: "gulf", n: "דובאי", fu: 400, l: 1.1, d: 1.1, car: true, ai: true },
  { id: "abudhabi", cat: "gulf", n: "אבו דאבי", fu: 400, l: 0.95, d: 1, car: true, ai: true },
  { id: "morocco", cat: "gulf", n: "מרוקו", fu: 450, l: 0.65, d: 0.7, car: true, ai: false },
  { id: "vietnam", cat: "fareast", n: "וייטנאם", fu: 950, l: 0.85, d: 0.85, car: false, ai: false },
  { id: "philippines", cat: "fareast", n: "הפיליפינים", fu: 1050, src: "ph", l: 1, d: 1.1, car: false, ai: true },
  { id: "srilanka", cat: "fareast", n: "סרי לנקה", fu: 950, l: 0.9, d: 0.9, car: false, ai: false },
  { id: "seychelles", cat: "islands", n: "סיישל", fu: 800, src: "sey", l: 1.5, d: 1.4, car: true, ai: true },
  { id: "mauritius", cat: "islands", n: "מאוריציוס", fu: 1100, l: 1.1, d: 1, car: true, ai: true },
  { id: "maldives", cat: "islands", n: "המלדיביים", fu: 1100, l: 2.2, d: 1.6, car: false, ai: true }
];
/* a destination of their own: S.custom = { n, fu (dollars per adult), lodge (shekels a night, family room), food (shekels a day, family of four) }, priced against the chosen region */
export function cityOf(id, S) {
  if (id === "custom" && S) {
    const c = S.custom || {}, cat = CATS[S.cat];
    return { id: "custom", cat: S.cat, n: c.n || "היעד שלכם", fu: c.fu || 0, l: (c.lodge || 0) / cat.lodge, d: (c.food || 0) / cat.food, car: false, ai: true, custom: true };
  }
  return CITIES.find((x) => x.id === id);
}
export const customDefaults = (cat) => ({ n: "", fu: Math.round(CITIES.filter((c) => c.cat === cat).reduce((a, c) => a + c.fu, 0) / CITIES.filter((c) => c.cat === cat).length / 10) * 10, lodge: CATS[cat].lodge, food: CATS[cat].food });
export const citiesOf = (cat) => CITIES.filter((c) => c.cat === cat);

/* insurance: a basic policy for ten days in Europe costs 18 to 30 dollars for an adult (TheMarker, Oct 2026); a child pays 90 to 100% of it */
export const INS_KID = 0.93;
/* ESTA, per person, children and infants too (dollars), since October 2026 */
export const ESTA = 40.62;

const r10 = (x) => Math.round(x / 10) * 10;

/* S: { adults, kids, infants, nights, month (0-11), cat, city, lodge, food, car, pace, park, bags, trolleys, have, year (calendar year of the trip) } */
export const payers = (S) => S.adults + S.kids;
export const people = (S) => S.adults + S.kids + S.infants;
export const portions = (S) => S.adults * PORTION.adult + S.kids * PORTION.kid + S.infants * PORTION.infant;
export const rooms = (S) => Math.max(1, Math.ceil(payers(S) / 4));
export const seasonIdx = (S) => CATS[S.cat].idx[S.month];

export function lodgeOk(S, type) {
  const c = cityOf(S.city, S);
  return true;
}
/* a hostel serves breakfast at most, an apartment no meals. half board and all-inclusive are hotel plans. */
export const mealOk = (S, type) => type === "none" || (type === "bb" ? S.lodge !== "apt" : S.lodge !== "apt" && S.lodge !== "hostel");
export const mealRare = (S, type) => type === "ai" && !cityOf(S.city, S).ai;
export const foodOk = (S, type) => type !== "cook" || S.lodge === "hostel" || S.lodge === "apt";
/* a choice that does not fit the city or the lodging falls back to the nearest one that does */
export function fit(S) {
  const o = Object.assign({}, S);
  if (!lodgeOk(o, o.lodge)) o.lodge = "h3";
  if (!mealOk(o, o.meal)) o.meal = "none";
  if (!foodOk(o, o.food)) o.food = "mix";
  return o;
}

export const defaultBags = (S) => Math.max(1, Math.ceil(payers(S) / 2));

/* baggage: checked bags and trolleys (a trolley per passenger with a seat, at most). Long-haul: a bag per passenger is in the ticket. */
export function baggage(S) {
  const city = cityOf(S.city, S), long = CATS[S.cat].long, n = payers(S), tr = Math.min(n, S.trolleys || 0);
  const bagUnit = (long ? BAG.extra : BAG.short) * 2 * FX.usd;
  const bags = long ? Math.max(0, S.bags - n) * bagUnit : S.bags * bagUnit;
  const trUnit = long ? (city.thai ? BAG.trolleyThai * FX.usd : 0) : BAG.trolley * 2 * FX.usd;
  return { bags, trolleys: tr * trUnit, bagUnit, trUnit, long, free: long ? n : 0, max: n };
}

export function cost(input) {
  const S = fit(input), cat = CATS[S.cat], city = cityOf(S.city, S), idx = seasonIdx(S);
  const days = S.nights + 1;
  const fare = city.fu * FX.usd * SEASON_FLIGHT[idx] * (S.adults * FARE.adult + S.kids * FARE.kid + S.infants * FARE.infant);

  const bg = baggage(S), bags = bg.bags + bg.trolleys;

  const lodge = rooms(S) * S.nights * cat.lodge * city.l * LODGE[S.lodge].m * SEASON_STAY[idx] * MEAL[S.meal || "none"].s;
  const food = days * cat.food * city.d * FOOD[S.food].m * MEAL[S.meal || "none"].f * portions(S) / FAMILY4;
  const mv = S.move || (S.car ? "car" : "transit");
  const around = mv === "car"
    ? days * (CAR.rent + CAR.extra + CAR.seat * Math.min(3, S.kids + S.infants))
    : mv === "walk" ? 0
    : mv === "taxi" ? days * cat.transit * TAXI * Math.max(1, Math.ceil(payers(S) / 4))
    : days * cat.transit * Math.max(0.5, payers(S) / 4);
  const attr = days * PACE[S.pace].k * cat.attr * (S.adults * PORTION.adult + S.kids * PORTION.kid)
    + S.park * PARK_DAY * portions(S) / FAMILY4;
  const ins = days * cat.ins * (S.adults + (S.kids + S.infants) * INS_KID);
  const fees = (S.cat === "usa" ? ESTA * FX.usd : city.fee || 0) * people(S) + TRANSFERS;

  const parts = { fare: r10(fare), bags: r10(bags), lodge: r10(lodge), food: r10(food), around: r10(around), attr: r10(attr), ins: r10(ins), fees: r10(fees) };
  const sub = Object.values(parts).reduce((a, b) => a + b, 0);
  const buffer = r10(sub * BUFFER);
  return Object.assign(parts, { buffer, total: sub + buffer, days, rooms: rooms(S), people: people(S), payers: payers(S), idx, S });
}

/* the three levels fill every choice at once. Careful: lodging, food and pace. A car follows the city. */
export const LEVELS = ["חסכוני", "מקובל", "מושקע"];
export function level(l, over) {
  const city = over && over.city ? cityOf(over.city) : null;
  const base = [{ lodge: "apt", meal: "none", food: "cook", pace: 0 }, { lodge: "h3", meal: "none", food: "mix", pace: 1 }, { lodge: "h4", meal: "none", food: "rest", pace: 2 }][l];
  return Object.assign({}, base, { car: city ? (l === 0 ? false : city.car) : false });
}

/* The first state of the calculator and of the tables: a family of four. */
export const NIGHTS = { greece: 5, easteu: 6, caucasus: 6, westeu: 7, gulf: 5, usa: 12, eastasia: 12, fareast: 14, islands: 8 };
/* a regular month (index 1) for each region: May for Europe and the US, March for Thailand */
export const DEFAULT_MONTH = { greece: 4, easteu: 4, caucasus: 4, westeu: 4, gulf: 3, usa: 4, eastasia: 8, fareast: 2, islands: 9 };
export function preset(cityId, lv = 1, over) {
  const city = cityOf(cityId), S = {
    adults: 2, kids: 2, infants: 0, nights: NIGHTS[city.cat], month: DEFAULT_MONTH[city.cat], cat: city.cat, city: cityId,
    park: 0, trolleys: 0, have: 0, year: 2027
  };
  S.bags = defaultBags(S);
  return Object.assign(S, level(lv, { city: cityId }), over);
}
export const monthly = (total, have, months) => Math.max(0, Math.round((total - have) / Math.max(1, months)));

/* the first calculator state: Athens, five nights, a family of four */
export const DEFAULT_CITY = "athens";

/* what the month tiles and the month panel show: the flight for one adult (shekels) and a night in a family room, by month and lodging type */
export function flightAdult(S, month = S.month) { const c = cityOf(S.city, S); return c.fu * FX.usd * SEASON_FLIGHT[CATS[S.cat].idx[month]]; }
export function nightly(S, type = S.lodge, month = S.month) {
  const c = cityOf(S.city, S);
  return rooms(S) * CATS[S.cat].lodge * c.l * LODGE[type].m * SEASON_STAY[CATS[S.cat].idx[month]];
}

/* the country of every city, for the small flags */
export const CC = { athens: "GR", thess: "GR", crete: "GR", cyprus: "CY", budapest: "HU", prague: "CZ", bucharest: "RO", croatia: "HR", bulgaria: "BG", warsaw: "PL",
  tbilisi: "GE", baku: "AZ", rome: "IT", venice: "IT", barcelona: "ES", paris: "FR", amsterdam: "NL", lisbon: "PT", madrid: "ES", vienna: "AT", berlin: "DE", london: "GB", geneva: "CH",
  nyc: "US", orlando: "US", la: "US", bangkok: "TH", phuket: "TH", tokyo: "JP", osaka: "JP", beijing: "CN", shanghai: "CN", seoul: "KR",
  dubai: "AE", abudhabi: "AE", morocco: "MA", vietnam: "VN", philippines: "PH", srilanka: "LK", seychelles: "SC", mauritius: "MU", maldives: "MV" };
/* two letters become a flag: each letter moves to the "regional indicator" block */
export const flag = (cc) => cc ? String.fromCodePoint(...[...cc].map((ch) => 127397 + ch.charCodeAt(0))) : "\u{1F30D}";
export const flagOfCity = (id) => flag(CC[id]);
/* a few flags for each region card: the countries of its cities, without repeats */
export const flagsOfCat = (cat, max = 5) => [...new Set(CITIES.filter((c) => c.cat === cat).map((c) => CC[c.id]))].slice(0, max).map(flag).join("");
