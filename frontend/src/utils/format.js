/** Numbers and dates as they are printed. */

export const whole = (n) => Math.round(n).toLocaleString("en-US");

export const oneDecimal = (n) => n.toFixed(1);

const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

/** "2026-12-18" becomes "Fri 18". The date is already local, so it is read as is. */
export function dayLabel(date) {
  const at = new Date(`${date}T00:00:00Z`);
  return `${weekday.format(at)} ${at.getUTCDate()}`;
}

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** ["egg", "milk", "wheat"] becomes "egg, milk and wheat". */
export const listInWords = (items) => list.format(items);

/** Names in the order they first appear; a repeated one is said once, with how often. */
export function countRepeats(names) {
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, n]) => (n === 1 ? name : `${name}, ${timesInWords(n)}`));
}

export const timesInWords = (n) => (n === 2 ? "twice" : `${n} times`);

/** "Rice, dal and a boiled egg" inside a sentence. */
export const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
