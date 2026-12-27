"use server";

import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { writeAudit } from "@/features/admin/audit";
import { requireAdmin } from "@/features/admin/auth/authorization";
import { colomboDate } from "@/features/business/rules";
import type { Prisma } from "@/generated/prisma/client";
import { displayName, guessCategory, listKey, listSku, matchProducts, parsePriceList, PriceListError, type PriceListRow } from "@/lib/catalog/price-list";
import { db } from "@/lib/db/client";
import { getEnv } from "@/lib/env";
import { assertPersistentRateLimit, RateLimitError } from "@/lib/security/admin-rate-limit";

export type PreviewRow = { name: string; section: string; pack: string; priceMinor: string | null; details: Array<[string, string]>; match: string | null; certain: boolean; category: string };
export type PriceListPreview = {
  error?: string; token?: string; rows?: PreviewRow[]; ignoredColumns?: string[]; sections?: string[]; newBrands?: string[];
  products?: Array<{ id: string; name: string; priceMinor: string; hidden: boolean }>; categories?: Array<{ slug: string; name: string }>;
};
export type PriceListResult = { error?: string; message?: string };

const sign = (value: string) => createHmac("sha256", getEnv().AUTH_SECRET).update(`price-list-import|${value}`).digest("base64url");
const rowId = (row: PriceListRow) => `${listKey(row.brand)}|${row.key}`;

function readForm(form: FormData) {
  const date = String(form.get("date") ?? "") || colomboDate();
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw new PriceListError("Choose a real price list date.");
  return { date, ...parsePriceList(String(form.get("list") ?? ""), { brand: String(form.get("brand") ?? "").replace(/\s+/g, " ").trim().slice(0, 80), pricesIncludeVat: form.get("vat") === "on" }) };
}

async function load(client: Prisma.TransactionClient | typeof db, rows: readonly PriceListRow[]) {
  const slugs = [...new Set(rows.map((row) => listKey(row.brand)))];
  if (slugs.some((slug) => !slug)) throw new PriceListError("Use letters or numbers in the brand name.");
  const [allBrands, categories] = await Promise.all([
    client.brand.findMany({ select: { id: true, slug: true, name: true } }),
    client.category.findMany({ where: { status: "ACTIVE" }, select: { id: true, slug: true, name: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  const brands = new Map(slugs.map((slug) => [slug, allBrands.find((brand) => brand.slug === slug || listKey(brand.name) === slug) ?? null]));
  const products = await client.product.findMany({
    where: { OR: [
      { brandId: { in: [...brands.values()].flatMap((brand) => brand ? [brand.id] : []) } },
      { brandId: null, OR: rows.map((row) => row.brand).filter((brand, index, all) => all.indexOf(brand) === index).map((brand) => ({ name: { startsWith: brand, mode: "insensitive" as const } })) },
    ] },
    select: { id: true, sku: true, name: true, brandId: true, status: true, standardPriceMinor: true, technicalSpecs: true, updatedAt: true, sourceCatalogueItems: { where: { source: { key: { contains: "-price-list-" } } }, select: { sourceKey: true, materialCode: true } } },
    orderBy: { name: "asc" },
  });
  const slugOf = new Map([...brands].flatMap(([slug, brand]) => brand ? [[brand.id, slug] as const] : []));
  const matches = matchProducts(rows, products.map((product) => ({ id: product.id, sku: product.sku, name: product.name, brand: product.brandId ? slugOf.get(product.brandId) ?? null : null, priceMinor: product.standardPriceMinor.toString(), listKeys: product.sourceCatalogueItems.flatMap((item) => [item.sourceKey, ...(item.materialCode ? [listKey(item.materialCode)] : [])]) })));
  const fingerprint = createHash("sha256").update(JSON.stringify([rows, products.map((product) => [product.id, product.updatedAt]), categories.map((category) => category.slug)])).digest("hex");
  return { brands, categories, products, matches, fingerprint };
}

export async function previewPriceList(_state: PriceListPreview, form: FormData): Promise<PriceListPreview> {
  try {
    const actor = await requireAdmin("catalog.write");
    await assertPersistentRateLimit("price-list-preview", actor.id, 40, 15 * 60_000);
    const { rows, ignoredColumns, sections, date } = readForm(form), data = await load(db, rows);
    const payload = Buffer.from(JSON.stringify({ actor: actor.id, expires: Date.now() + 60 * 60_000, fingerprint: data.fingerprint, date })).toString("base64url");
    return {
      token: `${payload}.${sign(payload)}`, ignoredColumns, sections,
      newBrands: [...data.brands].flatMap(([slug, brand]) => brand ? [] : [rows.find((row) => listKey(row.brand) === slug)!.brand]),
      products: data.products.map((product) => ({ id: product.id, name: product.name, priceMinor: product.standardPriceMinor.toString(), hidden: product.status !== "ACTIVE" })),
      categories: data.categories.map(({ slug, name }) => ({ slug, name })),
      rows: rows.map((row) => {
        const match = data.matches.get(rowId(row)), guess = guessCategory(row);
        return { name: displayName(row), section: row.section, pack: row.pack, priceMinor: row.priceMinor, details: Object.entries(row.details), match: match?.productId ?? null, certain: match?.certain ?? false, category: [guess, String(form.get("fallback") ?? "")].find((slug) => data.categories.some((category) => category.slug === slug)) ?? "" };
      }),
    };
  } catch (error) { return { error: error instanceof PriceListError || error instanceof RateLimitError ? error.message : "Could not read the list. Check your connection and try again." }; }
}

export async function importPriceList(_state: PriceListResult, form: FormData): Promise<PriceListResult> {
  try {
    const actor = await requireAdmin("catalog.write");
    await assertPersistentRateLimit("price-list-import", actor.id, 20, 15 * 60_000);
    const [payload = "", signature = "", extra] = String(form.get("token") ?? "").split(".");
    const expected = Buffer.from(sign(payload)), actual = Buffer.from(signature);
    if (extra !== undefined || actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new PriceListError("Check the list again before importing.");
    const checked = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { actor: string; expires: number; fingerprint: string; date: string };
    if (checked.actor !== actor.id || checked.expires < Date.now()) throw new PriceListError("That check has expired. Check the list again.");
    form.set("date", checked.date);
    const { rows, date } = readForm(form);
    const choices = z.array(z.tuple([z.string().max(100), z.string().max(200)])).max(1500).safeParse(JSON.parse(String(form.get("choices") ?? "null")));
    if (!choices.success || choices.data.length !== rows.length) throw new PriceListError("Check the list again before importing.");
    const result = await db.$transaction(async (tx) => {
      const data = await load(tx, rows);
      if (data.fingerprint !== checked.fingerprint) throw new PriceListError("The list or your products changed. Nothing was saved. Check the list again.");
      const now = new Date(), linked = new Set<string>();
      type Planned = { row: PriceListRow; id: string; category: (typeof data.categories)[number] | null; product: (typeof data.products)[number] | null };
      const plan = rows.flatMap((row, index): Planned[] => {
        const [choice, categorySlug] = choices.data[index]!;
        if (choice === "skip") return [];
        if (choice === "new") {
          const category = data.categories.find((item) => item.slug === categorySlug);
          if (!category) throw new PriceListError(`Choose a category for ${displayName(row)}.`);
          return [{ row, id: randomUUID(), category, product: null }];
        }
        const product = data.products.find((item) => item.id === choice);
        if (!product) throw new PriceListError(`Choose what to do with ${displayName(row)}.`);
        if (linked.has(product.id)) throw new PriceListError(`Two rows are set to ${product.name}. Each row needs its own product.`);
        linked.add(product.id);
        return [{ row, id: product.id, category: null, product }];
      });
      if (!plan.length) throw new PriceListError("Every row is set to skip, so there is nothing to import.");
      const brandIds = new Map<string, string>(), sourceIds = new Map<string, string>();
      for (const row of plan.map((item) => item.row)) {
        const slug = listKey(row.brand);
        if (brandIds.has(slug)) continue;
        brandIds.set(slug, data.brands.get(slug)?.id ?? (await tx.brand.create({ data: { slug, name: row.brand, status: "ACTIVE" } })).id);
        const key = `${slug}-price-list-${date}`;
        sourceIds.set(slug, (await tx.catalogueSource.upsert({ where: { key }, update: {}, create: { key, title: `${row.brand} price list`, sourceFilename: "Imported by staff", effectiveDate: new Date(`${date}T00:00:00Z`), pageCount: 0, pricesIncludeVat: row.pricesIncludeVat } })).id);
      }
      const added = plan.filter((item) => !item.product), taken = new Set((await tx.product.findMany({ where: { sku: { in: added.map((item) => listSku(item.row)) } }, select: { sku: true } })).map((item) => item.sku));
      const skuOf = new Map<string, string>();
      for (const item of added) { let sku = listSku(item.row); if (taken.has(sku)) sku = `${sku.slice(0, 90)}-${item.id.slice(0, 8).toUpperCase()}`; taken.add(sku); skuOf.set(item.id, sku); }
      const vat = (row: PriceListRow) => row.pricesIncludeVat ? "Included in gross retail price" : "Not included in gross retail price";
      if (added.length) {
        // Stock is unknown until someone counts it, so customers are asked to confirm instead of buying.
        await tx.product.createMany({ data: added.map(({ row, id, category }) => ({
          id, sku: skuOf.get(id)!, slug: `${listKey(displayName(row)).slice(0, 90)}-${id.slice(0, 8)}`, name: displayName(row), brandId: brandIds.get(listKey(row.brand))!, categoryId: category!.id,
          standardPriceMinor: BigInt(row.priceMinor ?? "0"), unitOfSale: "PACK" as const, status: row.priceMinor ? "ACTIVE" as const : "INACTIVE" as const, updatedAt: now,
          technicalSpecs: { ...row.details, ...(row.code ? { "Material code": row.code } : {}), ...(row.pack ? { "Pack size": row.pack } : {}), ...(row.priceMinor ? { "Price effective date": date, VAT: vat(row) } : {}), "Stock confirmation required": true, "Stock review timestamp": now.toISOString() },
        })) });
        const variants = added.map(({ row, id }) => ({ id: randomUUID(), productId: id, sku: `${skuOf.get(id)}-PACK`, name: row.pack || "Default", ...(row.pack ? { attributes: { "Pack size": row.pack } } : {}) }));
        await tx.productVariant.createMany({ data: variants });
        await tx.inventory.createMany({ data: variants.map((variant) => ({ variantId: variant.id, updatedAt: now })) });
        await tx.priceHistory.createMany({ data: added.filter((item) => item.row.priceMinor).map(({ row, id }) => ({ productId: id, actorId: actor.id, standardPriceMinor: BigInt(row.priceMinor!), reason: `${row.brand} price list ${date}` })) });
      }
      const recorded = await tx.sourceCatalogueItem.findMany({ where: { sourceId: { in: [...sourceIds.values()] } }, select: { id: true, sourceId: true, sourceKey: true, materialCode: true } });
      const fresh: Prisma.SourceCatalogueItemCreateManyInput[] = [];
      for (const { row, id, product } of plan) {
        if (product) {
          const previous = product.technicalSpecs && typeof product.technicalSpecs === "object" && !Array.isArray(product.technicalSpecs) ? product.technicalSpecs : {};
          // Only fills gaps. The shop's own name, price, stock and details always win.
          await tx.product.update({ where: { id }, data: { technicalSpecs: { ...row.details, ...(row.code ? { "Material code": row.code } : {}), ...(row.pack ? { "Pack size": row.pack } : {}), ...previous } } });
        }
        const sourceId = sourceIds.get(listKey(row.brand))!;
        const fields = { materialCode: row.code || null, name: row.name, specification: row.details["Product specification"] ?? null, packSize: row.pack || null, retailPriceMinor: row.priceMinor ? BigInt(row.priceMinor) : null, sourceCategory: row.section || null, matchedProductId: id };
        const earlier = recorded.find((item) => item.sourceId === sourceId && (item.sourceKey === row.key || row.code !== "" && item.materialCode === row.code));
        if (earlier) await tx.sourceCatalogueItem.update({ where: { id: earlier.id }, data: fields });
        else fresh.push({ sourceId, sourceKey: row.key, sourceRow: row.line, ...fields });
      }
      if (fresh.length) await tx.sourceCatalogueItem.createMany({ data: fresh });
      const summary = { added: added.length, existing: linked.size, skipped: rows.length - plan.length, hidden: added.filter((item) => !item.row.priceMinor).length };
      await writeAudit(tx, actor, { action: "PRICE_LIST_IMPORTED", entityType: "Product", after: { ...summary, brands: [...brandIds.keys()], date, createdProductIds: added.map((item) => item.id) } });
      return summary;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 120_000 });
    revalidatePath("/admin", "layout");
    for (const locale of ["en", "si", "ta"]) revalidatePath(`/${locale}`, "layout");
    const count = (value: number) => `${value} ${value === 1 ? "product" : "products"}`;
    return { message: `${count(result.added)} added.${result.existing ? ` ${count(result.existing)} already on the website kept their own name, price and stock.` : ""}${result.skipped ? ` ${count(result.skipped)} skipped.` : ""}${result.hidden ? ` ${count(result.hidden)} without a price stay hidden until you add one.` : ""}${result.added ? " Enter stock for the new ones in Stock levels so customers can buy them." : ""}` };
  } catch (error) { return { error: error instanceof PriceListError || error instanceof RateLimitError ? error.message : "The import didn't finish, and nothing was saved. Check the list again and retry." }; }
}
