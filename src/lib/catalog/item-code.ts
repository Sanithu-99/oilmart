const labels: Record<string, string> = { en: "Item code", si: "භාණ්ඩ කේතය", ta: "பொருள் குறியீடு" };
export function itemCodeLabel(locale: string) { return labels[locale] ?? labels.en!; }

/**
 * "royal001", "Royal 001" and "ROYAL-001" all mean ROYAL001. At least three digits are
 * required so ordinary searches such as "Mobil 1" are never mistaken for a code.
 */
export function parseItemCode(query: string) {
  const match = query.trim().match(/^([a-z]{2,20})[\s-]*(\d{3,6})$/i);
  return match ? `${match[1]!.toUpperCase()}${String(Number(match[2])).padStart(3, "0")}` : null;
}

export function withItemCode(name: string, code?: string | null) { return code ? `[${code}] ${name}` : name; }
