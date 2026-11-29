import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";

// Sources were found online and visually inspected before this explicit selection.
let selected;
try { selected = JSON.parse(await readFile("tmp/photo-fill/selected.json", "utf8")); }
catch {
  const previous = JSON.parse(await readFile("docs/assets/catalogue-photo-sources-2026-11-28.json", "utf8"));
  selected = previous.provenance.map(row => ({ id: row.id, exactSku: row.exactSku, title: row.sourceTitle ?? row.alt, url: row.sourceImageUrl, page: row.sourceUrl, artist: row.credit?.author, license: row.credit?.license, licenseUrl: row.credit?.licenseUrl }));
}
const keep = ["motor-oil", "filter-cutaway", "air-filter", "coolant", "cleaning", "cloth", "fuse", "knife", "suction-cup", "grease", "air-freshener", "tools", "battery"];
const assets = {}, exact = {}, provenance = [];
await mkdir("public/images/products/representative", { recursive: true });
await mkdir("public/images/products/verified-retail", { recursive: true });
const plain = value => String(value ?? "").replace(/<[^>]*>/g, "").replaceAll("&amp;", "&").replaceAll("&#039;", "'").trim();
for (const row of selected.filter(row => keep.includes(row.id) || row.exactSku)) {
  if (row.error) throw new Error(`Photo unavailable: ${row.id}`);
  let original;
  try { original = await readFile(`tmp/photo-fill/${row.id}.source`); }
  catch {
    const response = await fetch(row.thumbUrl ?? row.url, { signal: AbortSignal.timeout(30000), headers: { "User-Agent": "OilmartPhotoResearch/1.0" } });
    if (!response.ok) throw new Error(`${row.id}: source returned ${response.status}`);
    original = Buffer.from(await response.arrayBuffer());
  }
  const metadata = await sharp(original).metadata();
  const output = await sharp(original).rotate().flatten({ background: "#ffffff" }).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer({ resolveWithObject: true });
  const url = `/images/products/${row.exactSku ? "verified-retail" : "representative"}/${row.id}.webp`;
  await writeFile(`public${url}`, output.data);
  const image = { url, alt: row.exactSku ? row.id === "mag-silk-4l" ? "MAG Silk 8000 20W-50 4 litre" : "Petromin ATF III H 1 litre" : `${row.title.replace(/^File:/, "").replace(/\.[^.]+$/, "")} - representative category photograph`, width: output.info.width, height: output.info.height, sourceUrl: row.page, highResolution: Math.max(metadata.width, metadata.height) >= 700 };
  if (row.exactSku) exact[row.exactSku] = image;
  else assets[row.id] = { ...image, representative: true, credit: { author: plain(row.artist) || "Wikimedia Commons contributor", license: row.license, licenseUrl: (row.licenseUrl || row.page).replace(/^http:/, "https:"), sourceUrl: row.page } };
  provenance.push({ id: row.id, exactSku: row.exactSku ?? null, sourceTitle: row.title, ...image, credit: assets[row.id]?.credit ?? null, sourceImageUrl: row.thumbUrl ?? row.url, originalWidth: metadata.width, originalHeight: metadata.height, sha256: createHash("sha256").update(original).digest("hex"), modifications: "Rotated for EXIF orientation, resized without enlargement and encoded as WebP. No labels or watermarks removed.", checkedAt: "2026-11-28" });
}
// This existing Caltex photograph is shown only as a labelled brake-fluid example.
assets.brake = { url: "/images/products/inventory/caltex-brake-fluid-dot3.webp", alt: "Caltex DOT 3 brake fluid - representative brake-fluid category photo; brand and pack may differ", width: 900, height: 900, representative: true, sourceUrl: "https://www.caltex.com/ph/products/caltex-brake-clutch-fluid-dot-3.html", highResolution: false, credit: { author: "Caltex", license: "Manufacturer product reference", sourceUrl: "https://www.caltex.com/ph/products/caltex-brake-clutch-fluid-dot-3.html", licenseUrl: "https://www.caltex.com/ph/products/caltex-brake-clutch-fluid-dot-3.html" } };
const catalogue = JSON.parse(await readFile("prisma/data/inventory-products.json", "utf8"));
const targets = JSON.parse(await readFile("docs/assets/catalogue-photo-fill-targets-2026-11-28.json", "utf8"));
const skuAssets = {};
for (const sku of targets.filter(sku => !exact[sku])) {
  const row = { sku };
  const product = catalogue.find(item => item.sku === row.sku);
  if (!product) throw new Error(`Missing source identity: ${row.sku}`);
  const name = product.name.toLowerCase(), category = product.category;
  let asset;
  if (category === "filters") asset = /\ba\s*-\s*\d/.test(name) ? "air-filter" : "filter-cutaway";
  else if (category === "coolants") asset = "coolant";
  else if (category === "brake-fluids") asset = "brake";
  else if (category === "battery-care") asset = "battery";
  else if (category === "greases-lubricants") asset = /grease/.test(name) ? "grease" : "motor-oil";
  else if (["engine-oils", "diesel-engine-oils", "loose-oils", "transmission-fluids", "gear-oils", "suspension-fluids"].includes(category)) asset = "motor-oil";
  else if (category === "car-care") asset = /freshener|rose|strawberry/.test(name) ? "air-freshener" : /cloth|clothe/.test(name) ? "cloth" : "cleaning";
  else if (category === "additives-cleaners") asset = "cleaning";
  else if (category === "automotive-accessories") asset = /fuse/.test(name) ? "fuse" : /cutter/.test(name) ? "knife" : /suction/.test(name) ? "suction-cup" : "tools";
  else throw new Error(`Review category for ${product.sku}: ${category}`);
  if (!assets[asset]) throw new Error(`Missing representative asset: ${asset}`);
  skuAssets[row.sku] = asset;
}
await writeFile("src/lib/catalog/representative-photo-data.json", JSON.stringify({ assets, skuAssets }, null, 2) + "\n");
await writeFile("src/lib/catalog/retailer-photo-data.json", JSON.stringify(exact, null, 2) + "\n");
await writeFile("docs/assets/catalogue-photo-sources-2026-11-28.json", JSON.stringify({ scope: "Exact online product matches plus user-approved, labelled representative category photos", provenance, skuAssets }, null, 2) + "\n");
console.log(JSON.stringify({ exact: Object.keys(exact).length, representative: Object.keys(skuAssets).length, assets: Object.keys(assets).length }));
