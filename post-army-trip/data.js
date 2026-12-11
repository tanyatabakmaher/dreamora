/* Monthly living cost per person in ILS, without flights: [frugal, average, comfortable].
   Our own estimate (December 2026), built on published ranges and on kamabizbazti.com/data (real spending of Israeli travellers). */
export const DESTS = [
  { id: "india", photo: "pics/india-group.webp", alt: "חברים מטיילים בנפאל מול ההרים", pos: 40, name: "הודו ונפאל", short: "הודו", rate: [2500, 3500, 5500], flights: 3500 },
  { id: "seasia", photo: "../landing/pics/people/travel.webp", alt: "חברים חוגגים בחוף", pos: 54, name: "דרום מזרח אסיה", short: "המזרח", rate: [4000, 6200, 9500], flights: 3500 },
  { id: "southam", photo: "pics/southam-group.webp", alt: "חברים במאצ'ו פיצ'ו", pos: 40, name: "דרום אמריקה", short: "דרום אמריקה", rate: [4500, 6500, 10000], flights: 7000 },
  { id: "centam", photo: "pics/centam-group.webp", alt: "חברים באגם אטיטלן בגואטמלה", pos: 40, name: "מרכז אמריקה", short: "מרכז אמריקה", rate: [5500, 8000, 12000], flights: 7000 },
];
export const STYLES = ["חסכוני", "ממוצע", "מפנק"];
export const gearFor = (months) => 1500 + 250 * months; /* equipment once, travel insurance per month */
export const BUFFER = 0.1;
export function tripCost(rate, months, flights, gear) {
  const living = rate * months, extra = Math.round((living + flights + gear) * BUFFER / 100) * 100;
  return { living, flights, gear, extra, total: Math.round((living + flights + gear + extra) / 100) * 100 };
}
