/* What the grant and the deposit can be set against: four goals, each with a few real-life examples and their price in ILS.
   Prices are published figures, collected in December 2026; each goal names its sources. "dep: true" means the personal deposit may be used for it within the first five years
   (studies, and buying a home; driving lessons are covered too, but a car and a trip are not). */
import { DESTS, tripCost, gearFor } from "../post-army-trip/data.js";

const trip = DESTS.map((d, i) => ({
  name: d.name, sub: "", price: tripCost(d.rate[1], 4, d.flights, gearFor(4)).total,
  img: ["../post-army-trip/pics/india.webp", "../post-army-trip/pics/seasia.webp", "../post-army-trip/pics/southam.webp", "../post-army-trip/pics/centam.webp"][i],
  alt: ["הודו ונפאל", "דרום מזרח אסיה", "דרום אמריקה", "מרכז אמריקה"][i], cls: ["d-india", "d-seasia", "d-southam", "d-centam"][i],
}));

export const GOALS = [
  {
    id: "trip", tab: "הטיול הגדול", dep: false, cls: "d-seasia",
    lead: "מענק השחרור מול טיול של 4 חודשים בסגנון ממוצע, כולל טיסות.",
    options: trip,
    note: 'עלות הטיול היא הערכה שלנו. ב<a href="../post-army-trip/">מחשבון הטיול אחרי צבא</a> אפשר לשנות יעד, סגנון ומשך. את הטיול אי אפשר לממן מהפיקדון בחמש השנים הראשונות.',
    cta: "לתכנן את הטיול",
  },
  {
    id: "car", tab: "רכב", dep: false, cls: "d-southam",
    lead: "מענק השחרור מול מחיר רכב חדש, כפי שפרסמו היבואנים ב-2026. הפיקדון אינו מיועד לרכב, אבל מותר להשתמש בו לשיעורי נהיגה.",
    options: [
      { name: "פיאט גרנדה פנדה", sub: "עירונית קטנה, החל מ-", price: 119000, img: "../landing/pics/people/car.webp", alt: "חברים ליד מכונית אדומה" },
      { name: "דאצ'יה דאסטר הייבריד", sub: "קרוסאובר היברידי, החל מ-", price: 149990, img: "../landing/pics/people/car.webp", alt: "חברים ליד מכונית אדומה" },
      { name: "קיה נירו הייבריד", sub: "משפחתית היברידית, החל מ-", price: 176900, img: "../landing/pics/people/car.webp", alt: "חברים ליד מכונית אדומה" },
      { name: "יונדאי טוסון הייבריד", sub: "רכב פנאי משפחתי, החל מ-", price: 189990, img: "../landing/pics/people/car.webp", alt: "חברים ליד מכונית אדומה" },
    ],
    note: 'מחירי "החל מ-" של הדגמים החדשים לפי פרסומי היבואנים ב-2026, למשל <a href="https://www.auto.co.il/articles/car-news/local-news/fiat-grande-panda-2026/" target="_blank" rel="noopener">פיאט גרנדה פנדה</a> ו<a href="https://www.cartube.co.il/מחירון-רכב-חדש" target="_blank" rel="noopener">מחירון Cartube</a>. המחיר בפועל תלוי בגימור, במבצעים ובמימון, ורכב משומש עולה פחות.',
    cta: "לחסוך לרכב",
  },
  {
    id: "home", tab: "דירה", dep: true, equity: 0.25, cls: "d-centam",
    lead: "מענק ופיקדון יחד מול ההון העצמי לדירת 2.5 עד 3 חדרים, בערך 25% ממחיר הדירה (בדירה ראשונה הבנק יכול לממן עד 75%).",
    options: [
      { name: "באר שבע", sub: "דירת 2.5 עד 3 חדרים, ממוצע", price: 831000, img: "../landing/pics/people/home.webp", alt: "משפחה בחצר הבית" },
      { name: "חיפה", sub: "דירת 2.5 עד 3 חדרים, ממוצע", price: 1310000, img: "../landing/pics/people/home.webp", alt: "משפחה בחצר הבית" },
      { name: "פתח תקווה", sub: "דירת 2.5 עד 3 חדרים, ממוצע", price: 1950000, img: "../landing/pics/people/home.webp", alt: "משפחה בחצר הבית" },
      { name: "תל אביב", sub: "דירת 2.5 עד 3 חדרים, ממוצע", price: 3910000, img: "../landing/pics/people/home.webp", alt: "משפחה בחצר הבית" },
    ],
    note: 'מחיר ממוצע של דירות 2.5 עד 3 חדרים לפי עסקאות אפריל עד יוני 2026, נתוני הלמ"ס כפי שמפורסמים ב-Hoomy. ממוצע עיר מסתיר פערים גדולים בין שכונות. מעבר להון העצמי יש הוצאות נלוות.',
    cta: "לחסוך להון עצמי",
  },
  {
    id: "study", tab: "לימודים", dep: true, cls: "d-india",
    lead: "מענק ופיקדון יחד מול עלות הלימודים. שכר לימוד אפשר לשלם מהפיקדון.",
    options: [
      { name: "קורס מקצועי: פיתוח WEB", sub: "כ-300 שעות, אמצע הטווח 7,020 עד 16,200", price: 11600, img: "../landing/pics/people/studies.webp", alt: "בוגרים זורקים כובעי סיום" },
      { name: "הנדסאי, שנתיים", sub: "שכר לימוד בסיסי, מ-7,150 לשנה", price: 14300, img: "../landing/pics/people/studies.webp", alt: "בוגרים זורקים כובעי סיום" },
      { name: "תואר באוניברסיטה, 3 שנים", sub: "שכר לימוד כ-12,168 לשנה ועוד תשלומים נלווים", price: 39800, img: "../landing/pics/people/studies.webp", alt: "בוגרים זורקים כובעי סיום" },
      { name: "תואר באוניברסיטה פרטית, 3 שנים", sub: "רייכמן, כ-51,200 עד 52,300 לשנה", price: 153600, img: "../landing/pics/people/studies.webp", alt: "בוגרים זורקים כובעי סיום" },
    ],
    note: 'מחירים משוערים. קורס WEB: אמצע הטווח לפי <a href="https://www.d.co.il/priceList-8190/" target="_blank" rel="noopener">דפי זהב</a>. הנדסאי: שנתיים לפי שכר לימוד בסיסי של <a href="https://meyda.education.gov.il/files/Kid/file/academic/Practical.pdf" target="_blank" rel="noopener">משרד החינוך</a> (מחיר שנה אחרת, בפועל גבוה יותר). אוניברסיטת תל אביב 2026-27: 12,168 בשנה ועוד 1,104 נלווים, כפול 3 שנים. רייכמן: <a href="https://www.runi.ac.il/media/vcmbhedw/%D7%AA%D7%A7%D7%A0%D7%95%D7%9F-%D7%A9%D7%9B%D7%A8-%D7%9C%D7%99%D7%9E%D7%95%D7%93-2026-27.pdf" target="_blank" rel="noopener">תקנון 2026-27</a>, תעריף שנה א׳ כפול 3. מלגות והנחות יכולות להוריד את העלות.',
    cta: "לחסוך ללימודים",
  },
];
