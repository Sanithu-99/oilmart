"use server";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { db } from "@/lib/db/client";
import { getEnv } from "@/lib/env";
import { catalogueSlug } from "@/lib/catalog/identifiers";
import { assertPersistentRateLimit } from "@/lib/security/admin-rate-limit";
import type { Prisma } from "@/generated/prisma/client";
import { catalogueSpecifications, mappedCaltexSku, parseCatalogueCsv, preparedCaltexRows, type CatalogueRow } from "./catalogue-import-rules";
import { PriceImportError } from "./price-import-rules";

type Target = { id: string; sku: string; name: string; updatedAt: Date; technicalSpecs: Prisma.JsonValue; standardPriceMinor: bigint; sourceCatalogueItems: { materialCode: string | null; updatedAt: Date }[] };
type Plan = CatalogueRow & { productId: string | null; productName: string | null; currentRetailMinor: string | null };
export type CatalogueImportState = { rows?: Plan[]; token?: string; error?: string; message?: string };
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const sign = (value: string) => createHmac("sha256", getEnv().AUTH_SECRET).update(`catalogue-import|${value}`).digest("base64url");
function readRows(form: FormData) { return form.get("prepared") === "on" ? preparedCaltexRows() : parseCatalogueCsv(String(form.get("csv") ?? "")); }
function query(rows: CatalogueRow[]) {
  const codes = rows.map(row => row.materialCode);
  const skus = rows.flatMap(row => {
    const mapped = mappedCaltexSku(row.materialCode);
    return [row.materialCode, `CALTEX-${row.materialCode}`, ...(mapped ? [mapped] : [])];
  });
  return {
    where: { OR: [
      { sku: { in: skus } },
      { sourceCatalogueItems: { some: { materialCode: { in: codes }, source: { key: { startsWith: "caltex-" } } } } },
    ] },
    include: { sourceCatalogueItems: {
      select: { materialCode: true, updatedAt: true },
      orderBy: { id: "asc" as const },
      where: { source: { key: { startsWith: "caltex-" } }, materialCode: { in: codes } },
    } },
    orderBy: { id: "asc" as const },
  };
}
function plan(rows: CatalogueRow[], products: Target[]): Plan[] {
  const result = rows.map(row => {
    const matches = products.filter(product => product.sourceCatalogueItems.some(item => item.materialCode === row.materialCode) || [row.materialCode, `CALTEX-${row.materialCode}`, mappedCaltexSku(row.materialCode)].includes(product.sku));
    if (matches.length > 1) throw new PriceImportError(`${row.materialCode}: multiple exact matches. Reconcile the source links before importing.`);
    const product = matches[0];
    return { ...row, productId: product?.id ?? null, productName: product?.name ?? null, currentRetailMinor: product?.standardPriceMinor.toString() ?? null };
  });
  const ids = result.flatMap(row => row.productId ? [row.productId] : []);
  if (new Set(ids).size !== ids.length) throw new PriceImportError("Different material codes target the same product. Keep each pack separate before importing.");
  return result;
}
function fingerprint(rows: CatalogueRow[], products: Target[]) {
  return hash(JSON.stringify({ rows, products: products.map(product => ({ id: product.id, updatedAt: product.updatedAt, sources: product.sourceCatalogueItems })) }));
}
export async function previewCatalogueImport(_state: CatalogueImportState, form: FormData): Promise<CatalogueImportState> {
  try {
    const actor = await requireAdmin("catalog.write");
    await assertPersistentRateLimit("catalogue-import-preview", actor.id, 20, 15 * 60_000);
    const rows = readRows(form);
    const products = await db.product.findMany(query(rows));
    const payload = Buffer.from(JSON.stringify({ actor: actor.id, expires: Date.now() + 15 * 60_000, fingerprint: fingerprint(rows, products) })).toString("base64url");
    return { rows: plan(rows, products), token: `${payload}.${sign(payload)}` };
  } catch (error) { return { error: error instanceof PriceImportError ? error.message : "Could not preview the catalogue. Check your access and try again." }; }
}

export async function confirmCatalogueImport(_state: CatalogueImportState, form: FormData): Promise<CatalogueImportState> {
  try {
    const actor = await requireAdmin("catalog.write");
    await assertPersistentRateLimit("catalogue-import-confirm", actor.id, 10, 15 * 60_000);
    if (form.get("confirmed") !== "on") throw new PriceImportError("Review the product rows and confirm the complete catalogue import.");
    const token = String(form.get("token") ?? "");
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra !== undefined || token.length > 2000) throw new PriceImportError("Invalid preview. Preview again.");
    const expected = Buffer.from(sign(payload)), actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new PriceImportError("Invalid preview. Preview again.");
    const preview = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { actor: string; expires: number; fingerprint: string };
    if (preview.actor !== actor.id || !Number.isFinite(preview.expires) || preview.expires < Date.now()) throw new PriceImportError("Preview expired or belongs to another administrator. Preview again.");
    const rows = readRows(form);
    const result = await db.$transaction(async tx => {
      const products = await tx.product.findMany(query(rows));
      if (preview.fingerprint !== fingerprint(rows, products)) throw new PriceImportError("Catalogue or product data changed. No products were saved; preview again.");
      const changes = plan(rows, products);
      const brand = await tx.brand.upsert({ where: { slug: "caltex" }, update: {}, create: { slug: "caltex", name: "Caltex", status: "ACTIVE" } });
      const slugs: string[] = [];
      for (const row of changes) {
        const sourceKey = `caltex-price-list-${row.sourceDate}${row.pricesIncludeVat ? "" : "-ex-vat"}`;
        const source = await tx.catalogueSource.upsert({ where: { key: sourceKey }, update: {}, create: { key: sourceKey, title: "Caltex retail catalogue", sourceFilename: "Owner-reviewed Caltex catalogue CSV/PDF", effectiveDate: new Date(`${row.sourceDate}T00:00:00Z`), pageCount: 0, pricesIncludeVat: row.pricesIncludeVat, retainedPriceColumn: "Gross Retail Price Rs./Pack", excludedColumns: ["Gross Wholesale Price Rs./Pack"] } });
        const specs = catalogueSpecifications(row);
        let product;
        if (row.productId) {
          const existing = products.find(item => item.id === row.productId)!;
          const previousSpecs = existing.technicalSpecs && typeof existing.technicalSpecs === "object" && !Array.isArray(existing.technicalSpecs) ? existing.technicalSpecs : {};
          // Owner prices, stock, variants, names and publication status remain authoritative.
          product = await tx.product.update({ where: { id: row.productId }, data: { technicalSpecs: { ...previousSpecs, ...specs } } });
        } else {
          const categorySlug = `caltex-${catalogueSlug(row.category)}`;
          const category = await tx.category.upsert({ where: { slug: categorySlug }, update: {}, create: { slug: categorySlug, name: row.category, status: "ACTIVE" } });
          const sku = `CALTEX-${row.materialCode}`;
          product = await tx.product.create({ data: { sku, slug: `caltex-${catalogueSlug(row.description)}-${hash(row.materialCode).slice(0, 10)}`, name: row.description, brandId: brand.id, categoryId: category.id, standardPriceMinor: BigInt(row.retailMinor), technicalSpecs: specs, status: "ACTIVE", unitOfSale: "PACK", variants: { create: { sku: `${sku}-PACK`, name: row.packSize, attributes: { "Pack size": row.packSize }, inventory: { create: {} } } } } });
          // A zero placeholder makes the stock tools usable; its quantity is
          // explicitly unknown publicly until the owner reviews or adjusts it.
          await tx.product.update({ where: { id: product.id }, data: { technicalSpecs: { ...specs, "Stock confirmation required": true, "Stock review timestamp": new Date().toISOString() } } });
          await tx.priceHistory.create({ data: { productId: product.id, actorId: actor.id, standardPriceMinor: BigInt(row.retailMinor), reason: `Reviewed Caltex retail catalogue ${row.sourceDate}; per ${row.packSize}; VAT ${row.pricesIncludeVat ? "included" : "excluded"}` } });
        }
        await tx.sourceCatalogueItem.upsert({ where: { sourceId_sourceKey: { sourceId: source.id, sourceKey: row.materialCode } }, update: { materialCode: row.materialCode, name: row.description, specification: row.specification || null, packSize: row.packSize, retailPriceMinor: BigInt(row.retailMinor), sourceCategory: row.category, matchedProductId: product.id }, create: { sourceId: source.id, sourceKey: row.materialCode, materialCode: row.materialCode, name: row.description, specification: row.specification || null, packSize: row.packSize, retailPriceMinor: BigInt(row.retailMinor), sourceCategory: row.category, matchedProductId: product.id } });
        slugs.push(product.slug);
      }
      await writeAudit(tx, actor, { action: "CATALOGUE_IMPORTED", entityType: "Product", after: { rows: changes.map(row => ({ materialCode: row.materialCode, existingProductId: row.productId, retailMinor: row.retailMinor })), created: changes.filter(row => !row.productId).length }, metadata: { wholesaleExcluded: true, existingPricesAndStockPreserved: true } });
      return { created: changes.filter(row => !row.productId).length, updated: changes.filter(row => row.productId).length, slugs };
    }, { isolationLevel: "Serializable", maxWait: 10000, timeout: 120000 });
    revalidatePath("/admin", "layout");
    for (const locale of ["en", "si", "ta"]) {
      revalidatePath(`/${locale}`); revalidatePath(`/${locale}/products`); revalidatePath(`/${locale}/stock-list`);
      for (const slug of result.slugs) revalidatePath(`/${locale}/products/${slug}`);
    }
    return { message: `${result.created} products added to the public catalogue; ${result.updated} existing products linked and enriched. Existing selling prices and stock preserved. New products require stock confirmation.` };
  } catch (error) { return { error: error instanceof PriceImportError ? error.message : "Catalogue import failed. No partial batch was saved. Preview again and check exact material-code matches." }; }
}
