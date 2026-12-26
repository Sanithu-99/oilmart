export type PublicCatalogueSource = {
  materialCode: string | null; name: string; specification: string | null; packSize: string | null;
  retailPriceMinor: bigint | null;
  sourceCategory?: string | null;
  source: { effectiveDate: Date | null; pricesIncludeVat: boolean | null };
};

/** Only public catalogue columns are selected by callers. */
export const publicCatalogueSelect = {
  materialCode: true, name: true, specification: true, packSize: true, retailPriceMinor: true, sourceCategory: true,
  source: { select: { effectiveDate: true, pricesIncludeVat: true } },
} as const;

export function catalogueDetails(specs: Record<string, unknown> | null, source?: PublicCatalogueSource) {
  const text = (key: string) => typeof specs?.[key] === "string" ? specs[key] as string : null;
  return {
    materialCode: text("Material code") ?? source?.materialCode ?? null,
    materialDescription: source?.name ?? null,
    sourceCategory: source?.sourceCategory ?? null,
    specification: text("Product specification") ?? source?.specification ?? null,
    packSize: text("Pack size") ?? text("Volume") ?? source?.packSize ?? null,
    sourceRetailMinor: source?.retailPriceMinor?.toString() ?? null,
    effectiveDate: source?.source.effectiveDate?.toISOString().slice(0, 10) ?? text("Price effective date"),
    pricesIncludeVat: source?.source.pricesIncludeVat ?? (text("VAT") === "Included in gross retail price" ? true : text("VAT") === "Not included in gross retail price" ? false : null),
  };
}
