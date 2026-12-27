/** Typed dollar amounts: commas and spaces are allowed while typing ("33,000") and dropped before sending. */
export function cleanAmount(text: string): string {
  return text.replace(/[,\s]/g, "");
}

export function validAmount(text: string): boolean {
  const t = cleanAmount(text);
  return /^\d+(\.\d{1,2})?$/.test(t) && Number(t) > 0;
}

export function currencyPrefix(currency: string): string {
  return currency === "CAD" ? "CA$" : "$";
}

/** "e.g. 14,200": a placeholder near the given amount, rounded to the nearest 100 when it is large. */
export function exampleAmount(amount: string | number, share = 1): string {
  const n = Number(amount) * share;
  if (!Number.isFinite(n) || n <= 0) return "";
  const shown = n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n);
  return `e.g. ${shown.toLocaleString("en-US")}`;
}
