import "server-only";

import Decimal from "decimal.js";
import { db } from "@/lib/db/client";
import { publicRetailPrice, showsPrice } from "@/lib/catalog/public-price";
import { publicProductName } from "@/lib/catalog/product-options";
import type { StockListRow } from "@/lib/catalog/stock-list";
import { catalogueDetails, publicCatalogueSelect } from "@/lib/catalog/catalogue-details";
import { localeToDb, type StoreLocale } from "@/lib/i18n/config";

const units: Record<string, string> = { UNIT: "unit", LITRE: "L", MILLILITRE: "ml", BOTTLE: "bottle", PACK: "pack", DRUM: "drum", KILOGRAM: "kg", GRAM: "g", CAN: "can", TIN: "tin", TUBE: "tube", BUCKET: "bucket", PIECE: "pcs", OTHER: "unit" };
const stockUnits: Record<string, string> = { "pcs.": "pcs", Botls: "bottles", Tub: "tubes", Lt: "L", Ltr: "L", can: "cans", Tin: "tins", Drum: "drums", packs: "packs", ml: "ml", kg: "kg", g: "g" };

/** Uses the same products, variant overrides and reserved stock as the dashboard. */
export async function getPublicStockList(locale: StoreLocale): Promise<StockListRow[]> {
  const products = await db.product.findMany({
    where: { status: "ACTIVE" },
    include: {
      brand: { select: { name: true, showPrices: true } },
      category: { include: { translations: { where: { locale: localeToDb[locale] } } } },
      translations: { where: { locale: localeToDb[locale] } },
      sourceCatalogueItems: { where: { materialCode: { not: null } }, select: publicCatalogueSelect, orderBy: [{ source: { effectiveDate: "desc" } }, { updatedAt: "desc" }] },
      variants: { where: { active: true }, include: { inventory: true }, orderBy: { sortOrder: "asc" } },
    },
    orderBy: { name: "asc" },
  });
  return products.filter(product => !/^(?:paybel|empty\s+(?:can|drum|bottle(?:\s*1\s*l(?:t)?)?)|bottle\s+lid)$/i.test(product.name.trim())).flatMap(product => product.variants.map(variant => {
    const specs = (product.technicalSpecs ?? {}) as Record<string, unknown>;
    const stock = variant.inventory;
    const importedAt = typeof specs["Stock review timestamp"] === "string" ? new Date(specs["Stock review timestamp"]).getTime() : 0;
    const stockNeedsReview = specs["Stock confirmation required"] === true && (!stock || stock.updatedAt.getTime() <= importedAt);
    const available = stock ? Decimal.max(0, new Decimal(stock.quantityOnHand.toString()).minus(stock.quantityReserved.toString())) : null;
    const price = publicRetailPrice(product, variant.priceOverrideMinor, variant.name).priceMinor;
    const name = publicProductName(product.translations[0]?.name ?? product.name, product.sku).split(/--|—/)[0].trim();
    return {
      ...catalogueDetails(specs, product.sourceCatalogueItems?.[0]),
      ...(showsPrice(product) ? {} : { sourceRetailMinor: null, effectiveDate: null, pricesIncludeVat: null }),
      id: variant.sku,
      itemCode: product.itemCode,
      name: product.variants.length > 1 && !/^(default|standard|single|unit|each)$/i.test(variant.name) ? `${name} · ${variant.name}` : name,
      category: product.category.translations[0]?.name ?? product.category.name,
      brand: product.brand?.name ?? null,
      quantity: stockNeedsReview ? null : available?.toString() ?? null,
      unit: typeof specs["Stock unit"] === "string" && specs["Stock unit"] ? stockUnits[specs["Stock unit"]] ?? specs["Stock unit"] : units[product.unitOfSale] ?? "unit",
      priceMinor: price > 0n ? price.toString() : null,
      availability: !available || stockNeedsReview ? "confirm" as const : available.lte(0) ? "unavailable" as const : available.lt(variant.minQuantity.toString()) ? "confirm" as const : "available" as const,
    };
  }));
}
