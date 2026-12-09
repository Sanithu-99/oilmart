/** One public tag for equivalent brake-fluid spellings, without merging DOT grades. */
export function normalizeGrade(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value.trim().replace(/\bDOT\s*([345])\b/gi, "DOT $1");
}

export function normalizeGradeSpecifications(specs: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(specs).filter(([key]) => !/^stock (?:review timestamp|confirmation required)$/i.test(key)).map(([key, value]) => [key,
    /^(grade|viscosity|sae grade|supplier specification)$/i.test(key) && typeof value === "string"
      ? normalizeGrade(value) : value,
  ]));
}
