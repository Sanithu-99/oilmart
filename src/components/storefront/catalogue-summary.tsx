import type { catalogueDetails } from "@/lib/catalog/catalogue-details";
import { formatLkr } from "@/lib/pricing/money";

export function CatalogueSummary({ details }: { details?: ReturnType<typeof catalogueDetails> }) {
  if (!details?.materialCode) return null;
  return <div className="mt-2 space-y-1 text-xs text-muted-foreground">
    <p>Material code: <strong>{details.materialCode}</strong>{details.packSize ? ` · ${details.packSize}` : ""}</p>
    {details.materialDescription && <p>{details.materialDescription}</p>}
    {details.sourceCategory && <p>{details.sourceCategory}</p>}
    {details.specification && <p className="whitespace-pre-line">{details.specification}</p>}
    {details.sourceRetailMinor && <p>Gross retail / {details.packSize || "pack"}: {formatLkr(BigInt(details.sourceRetailMinor))}</p>}
    <p>{details.effectiveDate ? `Effective ${details.effectiveDate}` : ""}{details.pricesIncludeVat === true ? " · VAT included" : details.pricesIncludeVat === false ? " · VAT excluded" : ""}</p>
  </div>;
}
