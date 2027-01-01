"use server";

import Decimal from "decimal.js";
import { availableCatalogueSlug, catalogueSku } from "@/lib/catalog/identifiers";
import { refresh, revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/features/admin/auth/authorization";
import { writeAudit } from "@/features/admin/audit";
import { addProductPhoto } from "@/features/admin/product-photos";
import {
  DiscountScope,
  InventoryAdjustmentType,
  Locale,
  ProductType,
  PromotionType,
  PublicationStatus,
  UnitOfSale,
  type Prisma,
} from "@/generated/prisma/client";
import { db } from "@/lib/db/client";
import { normalizeGradeSpecifications } from "@/lib/catalog/grades";

const slug = z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const required = z.string().trim().min(1).max(500);
const optional = (form: FormData, key: string) => String(form.get(key) ?? "").trim() || null;
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

function optionalJson(value: string) {
  if (!value) return undefined;
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Technical specifications must be a JSON object");
  return parsed as Prisma.InputJsonObject;
}

function technicalSpecsFromForm(form: FormData): Prisma.InputJsonObject | undefined {
  const advanced = optionalJson(text(form, "technicalSpecsAdvanced")) ?? {};
  const publicFields = [
    ["Material code", text(form, "specMaterialCode")],
    ["Product specification", text(form, "specProductSpecification")],
    ["Fluid Type", text(form, "specFluidType")],
    ["Volume", text(form, "specVolume")],
    ["Pack offer", text(form, "packOffer")],
    ["Manufacturer URL", text(form, "manufacturerUrl")],
    ["Key Benefits", text(form, "specKeyBenefits")],
  ] as const;
  const technicalSpecs = {
    ...advanced,
    ...Object.fromEntries(publicFields.filter(([, value]) => Boolean(value))),
  };
  return Object.keys(technicalSpecs).length ? normalizeGradeSpecifications(technicalSpecs) as Prisma.InputJsonObject : undefined;
}

function moneyMinor(value: string) {
  const amount = new Decimal(value || "0");
  if (!amount.isFinite() || amount.isNegative() || amount.decimalPlaces() > 2) throw new Error("Price must be a non-negative amount with at most two decimals");
  return BigInt(amount.mul(100).toFixed(0));
}

function revalidateCommerce(slug?: string) {
  for (const locale of ["en", "si", "ta"]) {
    revalidatePath(`/${locale}`);
    revalidatePath(`/${locale}/products`);
    revalidatePath(`/${locale}/stock-list`);
    revalidatePath(`/${locale}/cart`);
    if (slug) revalidatePath(`/${locale}/products/${slug}`);
  }
  revalidatePath("/admin", "layout");
}

const productSchema = z.object({
  id: z.string().optional(),
  sku: required.optional(),
  slug: slug.optional(),
  name: required,
  categoryId: z.string().min(1),
  brandId: z.string().optional(),
  status: z.enum(PublicationStatus),
  type: z.enum(ProductType),
  unitOfSale: z.enum(UnitOfSale),
});

export type ProductFormState = { error?: string };

export async function saveProductFormAction(_previous: ProductFormState, form: FormData): Promise<ProductFormState> {
  try {
    await saveProductAction(form);
    return {};
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof z.ZodError) return { error: "Check the required fields and the URL format, then try again." };
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") return { error: "This SKU or URL is already in use. Leave SKU and URL blank to generate them automatically, or enter different values." };
      if (error.code === "P2003") return { error: "The selected category or brand is no longer available. Reload the page and choose again." };
    }
    if (error instanceof Error) {
      if (error.name === "AuthorizationError") return { error: "Your session has expired or you cannot edit products. Sign in again before saving." };
      const expectedMessages = [
        "Price must be a non-negative amount with at most two decimals",
        "Minimum and increment must be positive quantities with up to six decimals.",
        "Loyalty price must be positive and lower than the retail price.",
        "Enter a valid official manufacturer URL.",
        "A reason is required when changing a retail price",
        "Update the variant loyalty price before reducing retail below it.",
        "Technical specifications must be a JSON object",
      ];
      if (expectedMessages.includes(error.message)) return { error: error.message };
      if (error instanceof SyntaxError) return { error: "Advanced specifications must contain valid JSON. Correct them or leave that field blank." };
    }
    return { error: "The product could not be saved. Your entries are still here. Check the prices and quantities, then try again." };
  }
}

export async function saveProductAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const parsed = productSchema.parse({
    id: text(form, "id") || undefined,
    sku: text(form, "sku") || undefined,
    slug: text(form, "slug") || undefined,
    name: text(form, "name"),
    categoryId: text(form, "categoryId"),
    brandId: text(form, "brandId") || undefined,
    status: text(form, "status"),
    type: text(form, "type"),
    unitOfSale: text(form, "unitOfSale"),
  });
  const standardPriceMinor = moneyMinor(required.parse(text(form, "standardPrice")));
  const minimum = parsed.type === ProductType.LOOSE_OIL ? text(form, "looseMinQuantity") || "0.5" : text(form, "minQuantity") || "1";
  const increment = parsed.type === ProductType.LOOSE_OIL ? text(form, "looseIncrement") || "0.5" : text(form, "quantityStep") || "1";
  for (const value of [minimum, increment]) {
    const quantity = new Decimal(value);
    if (!quantity.isFinite() || quantity.lte(0) || quantity.decimalPlaces() > 6) throw new Error("Minimum and increment must be positive quantities with up to six decimals.");
  }

  const loyaltyPriceMinor = text(form, "loyaltyPrice") ? moneyMinor(text(form, "loyaltyPrice")) : null;
  if (loyaltyPriceMinor != null && (loyaltyPriceMinor <= 0n || loyaltyPriceMinor >= standardPriceMinor)) throw new Error("Loyalty price must be positive and lower than the retail price.");
  const manufacturerUrl = text(form, "manufacturerUrl");
  if (manufacturerUrl && (!z.url().safeParse(manufacturerUrl).success || !/^https:\/\//i.test(manufacturerUrl))) throw new Error("Enter a valid official manufacturer URL.");
  const translations = [Locale.SI, Locale.TA].flatMap((locale) => {
    const prefix = locale.toLowerCase();
    const name = text(form, `${prefix}Name`);
    return name
      ? [{ locale, name, shortDescription: optional(form, `${prefix}ShortDescription`), description: optional(form, `${prefix}Description`) }]
      : [];
  });

  const savedProduct = await db.$transaction(async (tx) => {
    const before = parsed.id ? await tx.product.findUnique({ where: { id: parsed.id } }) : null;
    let syncedVariant: { id: string; beforeRetailMinor: string } | undefined;
    const resolvedSlug = parsed.slug || before?.slug || await availableCatalogueSlug(parsed.name, async (value) => Boolean(
      await tx.product.findUnique({ where: { slug: value }, select: { id: true } }) ||
      await tx.slugRedirect.findUnique({ where: { entityType_fromSlug: { entityType: "product", fromSlug: value } }, select: { id: true } })
    ));
    const data = {
      sku: parsed.sku || before?.sku || catalogueSku(),
      slug: resolvedSlug,
      name: parsed.name,
      shortDescription: optional(form, "shortDescription"),
      description: optional(form, "description"),
      technicalSpecs: technicalSpecsFromForm(form),
      seoTitle: optional(form, "seoTitle"),
      seoDescription: optional(form, "seoDescription"),
      categoryId: parsed.categoryId,
      brandId: parsed.brandId ?? null,
      standardPriceMinor,
      loyaltyPriceMinor,
      status: parsed.status,
      type: parsed.type,
      unitOfSale: parsed.unitOfSale,
      featured: form.get("featured") === "on",
      acceptsPreOrders: form.get("acceptsPreOrders") === "on",
    };
    const product = parsed.id
      ? await tx.product.update({ where: { id: parsed.id }, data })
      : await tx.product.create({ data });

    if (!parsed.id) {
      const variant = await tx.productVariant.create({
        data: {
          productId: product.id,
          sku: `${product.sku}-DEFAULT`,
          name: "Default",
          minQuantity: minimum,
          quantityStep: increment,
        },
      });
      await tx.inventory.create({ data: { variantId: variant.id, lowStockThreshold: text(form, "lowStockThreshold") || "3" } });
    } else {
      const variants = await tx.productVariant.findMany({ where: { productId: product.id, active: true }, orderBy: { sortOrder: "asc" } });
      const variant = variants[0];
      if (variant) {
        // A single sellable pack must not retain an old price over the edited retail price.
        // Multiple packs keep their individually maintained overrides.
        const syncRetail = variants.length === 1 && variant.priceOverrideMinor != null && variant.priceOverrideMinor !== standardPriceMinor;
        if (syncRetail && variant.loyaltyPriceMinor != null && variant.loyaltyPriceMinor >= standardPriceMinor) throw new Error("Update the variant loyalty price before reducing retail below it.");
        await tx.productVariant.update({
          where: { id: variant.id },
          data: { minQuantity: minimum, quantityStep: increment, ...(syncRetail ? { priceOverrideMinor: standardPriceMinor } : {}) },
        });
        if (syncRetail) syncedVariant = { id: variant.id, beforeRetailMinor: variant.priceOverrideMinor!.toString() };
        if (text(form, "lowStockThreshold")) {
          await tx.inventory.updateMany({ where: { variantId: variant.id }, data: { lowStockThreshold: text(form, "lowStockThreshold") } });
        }
      }
    }

    for (const translation of translations) {
      await tx.productTranslation.upsert({
        where: { productId_locale: { productId: product.id, locale: translation.locale } },
        create: { productId: product.id, ...translation },
        update: translation,
      });
    }
    if (parsed.type === ProductType.LOOSE_OIL) {
      const minPurchaseQuantity = text(form, "looseMinQuantity") || "0.5";
      const purchaseIncrement = text(form, "looseIncrement") || "0.5";
      const predefinedQuantities = text(form, "loosePredefined").split(",").map((item) => item.trim()).filter(Boolean);
      await tx.looseOilConfig.upsert({
        where: { productId: product.id },
        create: { productId: product.id, grade: optional(form, "looseGrade"), measurementLabel: text(form, "looseMeasurementLabel") || "Litres", minPurchaseQuantity, purchaseIncrement, predefinedQuantities },
        update: { grade: optional(form, "looseGrade"), measurementLabel: text(form, "looseMeasurementLabel") || "Litres", minPurchaseQuantity, purchaseIncrement, predefinedQuantities },
      });
    } else {
      await tx.looseOilConfig.deleteMany({ where: { productId: product.id } });
    }
    if (before && before.slug !== product.slug) {
      await tx.slugRedirect.upsert({
        where: { entityType_fromSlug: { entityType: "product", fromSlug: before.slug } },
        create: { entityType: "product", fromSlug: before.slug, toSlug: product.slug },
        update: { toSlug: product.slug },
      });
    }
    const priceChanged = !before || before.standardPriceMinor !== standardPriceMinor || before.loyaltyPriceMinor !== loyaltyPriceMinor || !!syncedVariant;
    const priceReason = text(form, "priceReason");
    if (before && priceChanged && !priceReason) throw new Error("A reason is required when changing a retail price");
    if (priceChanged) {
      await tx.priceHistory.create({
        data: { productId: product.id, actorId: actor.id, standardPriceMinor, loyaltyPriceMinor, reason: priceReason || "Initial price" },
      });
    }
    await writeAudit(tx, actor, { action: before ? "PRODUCT_UPDATED" : "PRODUCT_CREATED", entityType: "Product", entityId: product.id, before, after: product, ...(syncedVariant ? { metadata: { syncedVariant: { ...syncedVariant, afterRetailMinor: standardPriceMinor.toString() } } } : {}) });
    return { id: product.id, slug: product.slug };
  });
  // The product is already saved, so a photo problem is reported on the next page instead of losing the form.
  let photoFailed = false;
  const photo = form.get("photo");
  if (photo instanceof File && photo.size) await addProductPhoto(actor, savedProduct.id, photo).catch(() => { photoFailed = true; });
  revalidateCommerce(savedProduct.slug);
  redirect(`/admin/products/${savedProduct.id}?saved=1${photoFailed ? "&photo=failed" : ""}`);
}

export async function updateProductPriceAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const productId = z.string().min(1).parse(form.get("productId"));
  const expectedUpdatedAt = z.coerce.date().parse(form.get("expectedUpdatedAt"));
  const standardPriceMinor = moneyMinor(text(form, "standardPrice"));
  const reason = z.string().trim().min(3).max(240).parse(form.get("priceReason"));

  const product = await db.$transaction(async (tx) => {
    const before = await tx.product.findUniqueOrThrow({
      where: { id: productId },
      include: { variants: { where: { active: true }, orderBy: { sortOrder: "asc" }, take: 1 } },
    });
    const loyaltyPriceMinor = before.loyaltyPriceMinor;
    if (loyaltyPriceMinor != null && loyaltyPriceMinor >= standardPriceMinor) throw new Error("Retail must remain higher than the saved loyalty price. Edit both prices on the product page.");
    const updated = await tx.product.updateMany({
      where: { id: productId, updatedAt: expectedUpdatedAt },
      data: { standardPriceMinor, loyaltyPriceMinor },
    });
    if (updated.count !== 1) throw new Error("This product changed while you were editing it. Reload and try again.");
    const defaultVariant = before.variants[0];
    if (defaultVariant?.priceOverrideMinor != null) {
      if (defaultVariant.loyaltyPriceMinor != null && defaultVariant.loyaltyPriceMinor >= standardPriceMinor) throw new Error("Update the variant loyalty price before reducing retail below it.");
      await tx.productVariant.update({
        where: { id: defaultVariant.id },
        data: {
          ...(defaultVariant.priceOverrideMinor != null ? { priceOverrideMinor: standardPriceMinor } : {}),
        },
      });
    }
    const after = await tx.product.findUniqueOrThrow({ where: { id: productId } });
    const priceChanged = before.standardPriceMinor !== standardPriceMinor || before.loyaltyPriceMinor !== loyaltyPriceMinor || (defaultVariant?.priceOverrideMinor != null && defaultVariant.priceOverrideMinor !== standardPriceMinor);
    if (priceChanged) {
      await tx.priceHistory.create({
        data: { productId, actorId: actor.id, standardPriceMinor, loyaltyPriceMinor, reason },
      });
      await writeAudit(tx, actor, {
        action: "PRODUCT_PRICE_UPDATED",
        entityType: "Product",
        entityId: productId,
        before: { standardPriceMinor: before.standardPriceMinor, loyaltyPriceMinor: before.loyaltyPriceMinor },
        after: { standardPriceMinor, loyaltyPriceMinor },
        metadata: { reason, source: "admin-quick-price", propagatedVariantId: defaultVariant?.id ?? null, beforeVariantRetailMinor: defaultVariant?.priceOverrideMinor?.toString() ?? null },
      });
    }
    return after;
  }, { isolationLevel: "Serializable" });

  revalidateCommerce(product.slug);
  refresh();
}

export async function setProductStatusAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const id = z.string().min(1).parse(form.get("id"));
  const status = z.enum(PublicationStatus).parse(form.get("status"));
  await db.$transaction(async (tx) => {
    const before = await tx.product.findUniqueOrThrow({ where: { id } });
    const after = await tx.product.update({ where: { id }, data: { status } });
    await writeAudit(tx, actor, { action: "PRODUCT_STATUS_CHANGED", entityType: "Product", entityId: id, before, after });
  });
  revalidateCommerce();
  redirect("/admin/products?updated=1");
}

export async function setRelatedProductsAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const sourceProductId = z.string().min(1).parse(form.get("id"));
  const targetIds = form.getAll("relatedProductIds").map(String).filter((id) => id !== sourceProductId);
  await db.$transaction(async (tx) => {
    const before = await tx.relatedProduct.findMany({ where: { sourceProductId } });
    await tx.relatedProduct.deleteMany({ where: { sourceProductId } });
    if (targetIds.length) await tx.relatedProduct.createMany({ data: targetIds.map((targetProductId, sortOrder) => ({ sourceProductId, targetProductId, sortOrder })) });
    await writeAudit(tx, actor, { action: "RELATED_PRODUCTS_UPDATED", entityType: "Product", entityId: sourceProductId, before, after: targetIds });
  });
  revalidateCommerce();
  redirect(`/admin/products/${sourceProductId}?related=1`);
}

export async function saveVariantAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const productId = z.string().min(1).parse(form.get("productId"));
  const variantId = text(form, "variantId") || undefined;
  const override = text(form, "priceOverride");
  const attributes = optionalJson(text(form, "attributes"));
  const data = {
    productId,
    sku: required.parse(form.get("variantSku")),
    name: required.parse(form.get("variantName")),
    attributes,
    priceOverrideMinor: override ? moneyMinor(override) : null,
    loyaltyPriceMinor: text(form, "variantLoyaltyPrice") ? moneyMinor(text(form, "variantLoyaltyPrice")) : null,
    minQuantity: text(form, "variantMinQuantity") || "1",
    quantityStep: text(form, "variantQuantityStep") || "1",
    sortOrder: Number(text(form, "variantSortOrder") || 0),
    active: form.get("variantActive") === "on",
  };
  await db.$transaction(async (tx) => {
    const before = variantId ? await tx.productVariant.findFirst({ where: { id: variantId, productId } }) : null;
    if (variantId && !before) throw new Error("Variant does not belong to this product.");
    const parent = await tx.product.findUniqueOrThrow({ where: { id: productId } });
    if (data.loyaltyPriceMinor != null && (data.loyaltyPriceMinor <= 0n || data.loyaltyPriceMinor >= (data.priceOverrideMinor ?? parent.standardPriceMinor))) throw new Error("Variant loyalty price must be lower than its retail price.");
    const variant = variantId
      ? await tx.productVariant.update({ where: { id: variantId }, data })
      : await tx.productVariant.create({ data });
    if (!variantId) await tx.inventory.create({ data: { variantId: variant.id, lowStockThreshold: text(form, "variantLowStockThreshold") || "3" } });
    await writeAudit(tx, actor, { action: before ? "PRODUCT_VARIANT_UPDATED" : "PRODUCT_VARIANT_CREATED", entityType: "ProductVariant", entityId: variant.id, before, after: variant });
  });
  revalidateCommerce();
  redirect(`/admin/products/${productId}?variant=saved`);
}

export async function adjustInventoryAction(form: FormData) {
  const actor = await requireAdmin("inventory.adjust");
  const inventoryId = z.string().min(1).parse(form.get("inventoryId"));
  const delta = new Decimal(text(form, "quantityDelta"));
  const reason = required.parse(form.get("reason"));
  const type = z.enum(InventoryAdjustmentType).parse(form.get("type"));
  if (!delta.isFinite() || delta.isZero() || delta.decimalPlaces() > 6) throw new Error("Adjustment must be a non-zero quantity with at most six decimals");

  await db.$transaction(async (tx) => {
    const inventory = await tx.inventory.findUniqueOrThrow({ where: { id: inventoryId } });
    const before = new Decimal(inventory.quantityOnHand.toString());
    const after = before.plus(delta);
    if (after.isNegative()) throw new Error("Inventory cannot become negative");
    const updated = await tx.inventory.updateMany({
      where: { id: inventory.id, version: inventory.version },
      data: { quantityOnHand: after.toString(), version: { increment: 1 } },
    });
    if (updated.count !== 1) throw new Error("Inventory changed concurrently. Reload and retry.");
    const adjustment = await tx.inventoryAdjustment.create({
      data: { inventoryId, type, quantityDelta: delta.toString(), quantityBefore: before.toString(), quantityAfter: after.toString(), reason, actorId: actor.id },
    });
    await writeAudit(tx, actor, { action: "INVENTORY_ADJUSTED", entityType: "Inventory", entityId: inventoryId, before: { quantityOnHand: before.toString() }, after: { quantityOnHand: after.toString() }, metadata: { adjustmentId: adjustment.id, reason, type } });
  }, { isolationLevel: "Serializable" });
  revalidateCommerce();
  redirect("/admin/inventory?adjusted=1");
}

export async function saveCategoryAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const id = text(form, "id") || undefined;
  const data = {
    slug: text(form, "slug") ? slug.parse(text(form, "slug")) : undefined,
    name: required.parse(form.get("name")),
    description: optional(form, "description"),
    imageUrl: optional(form, "imageUrl"),
    seoTitle: optional(form, "seoTitle"),
    seoDescription: optional(form, "seoDescription"),
    parentId: text(form, "parentId") || null,
    sortOrder: Number(text(form, "sortOrder") || 0),
    status: z.enum(PublicationStatus).parse(form.get("status")),
  };
  await db.$transaction(async (tx) => {
    const before = id ? await tx.category.findUnique({ where: { id } }) : null;
    const resolvedSlug = data.slug || before?.slug || await availableCatalogueSlug(data.name, async (value) => Boolean(
      await tx.category.findUnique({ where: { slug: value }, select: { id: true } }) ||
      await tx.slugRedirect.findUnique({ where: { entityType_fromSlug: { entityType: "category", fromSlug: value } }, select: { id: true } })
    ));
    const categoryData = { ...data, slug: resolvedSlug };
    const category = id ? await tx.category.update({ where: { id }, data: categoryData }) : await tx.category.create({ data: categoryData });
    if (before && before.slug !== category.slug) {
      await tx.slugRedirect.upsert({ where: { entityType_fromSlug: { entityType: "category", fromSlug: before.slug } }, create: { entityType: "category", fromSlug: before.slug, toSlug: category.slug }, update: { toSlug: category.slug } });
    }
    for (const locale of [Locale.SI, Locale.TA]) {
      const prefix = locale.toLowerCase();
      const name = text(form, `${prefix}Name`);
      if (name) await tx.categoryTranslation.upsert({ where: { categoryId_locale: { categoryId: category.id, locale } }, create: { categoryId: category.id, locale, name, description: optional(form, `${prefix}Description`) }, update: { name, description: optional(form, `${prefix}Description`) } });
    }
    await writeAudit(tx, actor, { action: before ? "CATEGORY_UPDATED" : "CATEGORY_CREATED", entityType: "Category", entityId: category.id, before, after: category });
  });
  revalidateCommerce();
  redirect("/admin/categories?saved=1");
}

export async function saveBrandAction(form: FormData) {
  const actor = await requireAdmin("catalog.write");
  const id = text(form, "id") || undefined;
  const data = { slug: slug.parse(form.get("slug")), name: required.parse(form.get("name")), description: optional(form, "description"), logoUrl: optional(form, "logoUrl"), websiteUrl: optional(form, "websiteUrl"), sortOrder: Number(text(form, "sortOrder") || 0), showPrices: form.get("showPrices") === "on", status: z.enum(PublicationStatus).parse(form.get("status")) };
  await db.$transaction(async (tx) => {
    const before = id ? await tx.brand.findUnique({ where: { id } }) : null;
    const brand = id ? await tx.brand.update({ where: { id }, data }) : await tx.brand.create({ data });
    await writeAudit(tx, actor, { action: before ? "BRAND_UPDATED" : "BRAND_CREATED", entityType: "Brand", entityId: brand.id, before, after: brand });
  });
  revalidateCommerce();
  redirect("/admin/brands?saved=1");
}

export async function savePromotionAction(form: FormData) {
  const actor = await requireAdmin("promotions.manage");
  const id = text(form, "id") || undefined;
  const type = z.enum(PromotionType).parse(form.get("type"));
  const scope = z.enum([DiscountScope.PRODUCT, DiscountScope.CATEGORY]).parse(form.get("scope"));
  const percentageBasisPoints = type === PromotionType.PERCENTAGE ? Math.round(Number(text(form, "percentage")) * 100) : null;
  const amountMinor = type === PromotionType.PERCENTAGE ? null : moneyMinor(text(form, "amount"));
  if (percentageBasisPoints !== null && (percentageBasisPoints < 1 || percentageBasisPoints > 10_000)) throw new Error("Percentage must be between 0.01 and 100");
  if (amountMinor !== null && amountMinor <= 0n) throw new Error("Promotion amount must be positive");
  const startsAt = text(form, "startsAt") ? new Date(text(form, "startsAt")) : null;
  const endsAt = text(form, "endsAt") ? new Date(text(form, "endsAt")) : null;
  if (startsAt && endsAt && endsAt <= startsAt) throw new Error("End time must be after start time");
  const data = { name: required.parse(form.get("name")), description: optional(form, "description"), type, scope, percentageBasisPoints, amountMinor, loyaltyOnly: form.get("loyaltyOnly") === "on", active: form.get("active") === "on", startsAt, endsAt, priority: Number(text(form, "priority") || 0) };
  await db.$transaction(async (tx) => {
    const before = id ? await tx.promotion.findUnique({ where: { id } }) : null;
    const promotion = id ? await tx.promotion.update({ where: { id }, data }) : await tx.promotion.create({ data });
    await tx.promotionProduct.deleteMany({ where: { promotionId: promotion.id } });
    await tx.promotionCategory.deleteMany({ where: { promotionId: promotion.id } });
    const productIds = form.getAll("productIds").map(String);
    const categoryIds = form.getAll("categoryIds").map(String);
    if (productIds.length) await tx.promotionProduct.createMany({ data: productIds.map((productId) => ({ promotionId: promotion.id, productId })) });
    if (categoryIds.length) await tx.promotionCategory.createMany({ data: categoryIds.map((categoryId) => ({ promotionId: promotion.id, categoryId })) });
    await writeAudit(tx, actor, { action: before ? "PROMOTION_UPDATED" : "PROMOTION_CREATED", entityType: "Promotion", entityId: promotion.id, before, after: promotion });
  });
  revalidateCommerce();
  redirect("/admin/promotions?saved=1");
}

export async function saveHomepageContentAction(form: FormData) {
  const actor = await requireAdmin("content.manage");
  await db.$transaction(async (tx) => {
    for (const locale of [Locale.EN, Locale.SI, Locale.TA]) {
      const prefix = locale.toLowerCase();
      const title = text(form, `${prefix}Title`);
      const body = text(form, `${prefix}Body`);
      if (!title) continue;
      const before = await tx.contentEntry.findUnique({ where: { key_locale: { key: "homepage.hero", locale } } });
      const after = await tx.contentEntry.upsert({ where: { key_locale: { key: "homepage.hero", locale } }, create: { key: "homepage.hero", locale, title, body, status: PublicationStatus.ACTIVE }, update: { title, body, status: PublicationStatus.ACTIVE } });
      await writeAudit(tx, actor, { action: "HOMEPAGE_CONTENT_UPDATED", entityType: "ContentEntry", entityId: after.id, before, after });
    }
  });
  revalidateCommerce();
  redirect("/admin/content?saved=1");
}
