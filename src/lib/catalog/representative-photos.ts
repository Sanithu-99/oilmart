import data from "./representative-photo-data.json";

export type ProductPhoto = {
  url: string; alt: string; width: number; height: number;
  representative?: boolean;
  credit?: { author: string; license: string; licenseUrl: string; sourceUrl: string };
};
const assets = data.assets as Record<string, ProductPhoto>;
const skuAssets = data.skuAssets as Record<string, string>;

/** User-approved category illustrations for reviewed SKUs only; never an exact-pack claim. */
export function representativeProductImage(sku: string): ProductPhoto | null {
  const key = Object.hasOwn(skuAssets, sku) ? skuAssets[sku] : undefined;
  return key && Object.hasOwn(assets, key) ? assets[key]! : null;
}

export const representativePhotoCredits = Object.entries(assets).map(([id, photo]) => ({ id, ...photo }));
