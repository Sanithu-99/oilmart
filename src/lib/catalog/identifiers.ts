import { randomUUID } from "node:crypto";

export function catalogueSlug(name: string) {
  const normalized = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/, "");
  return normalized.length >= 2 ? normalized : `item-${randomUUID()}`;
}

export async function availableCatalogueSlug(name: string, exists: (value: string) => Promise<boolean>) {
  const base = catalogueSlug(name);
  let candidate = base;
  while (await exists(candidate)) candidate = `${base}-${randomUUID().slice(0, 8)}`;
  return candidate;
}

export function catalogueSku() {
  return `OM-${randomUUID().toUpperCase()}`;
}
