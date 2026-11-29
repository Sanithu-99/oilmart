import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";

// Explicit SKU/pack matches inspected against the manufacturer/distributor galleries.
// No generated labels, guessed variants, enlargements or database writes.
const caltex = "https://www.caltex.com/content/dam/caltex/common/products/lubricants/product-images/";
const royal = "https://www.royalsuper.com/";
const sources = [
  ["INV-4BD124DD3C", "laugfs-velomatic-4l", "Laugfs Velomatic ATF Dexron III 4 litre", "https://laugfslubricants.com/products/velomatic-atf/", "https://laugfslubricants.com/wp-content/uploads/2025/10/velomatic-4l_def_.jpg"],
  ["INV-1A5387EDFB", "sinopec-xplore-10w40-1l", "Sinopec Xplore SN MA2 10W-40 1 litre", "https://www.iol.lk/product/sinopec-xplore-sn-ma2-10w-40/", "https://www.iol.lk/wp-content/uploads/2024/07/IOL_XPLORE-10W-40-4T-Motorcycle-Oil-SN-MA2-1L.png"],
  ["INV-E0007143E3", "valvoline-e500", "Valvoline All Fleet E500 15W-40 5 litre", "https://www.unitedmotors.lk/product/all-fleet-e-500-15w-40-ch-4", "https://www.unitedmotors.lk/images/products/pro-1765779511.png"],
  ["INV-8D4D5520D8", "toyota-04152-yzza1", "Toyota 04152-YZZA1 oil filter element kit", "https://autoparts.jonesjunction-toyota.com/products/product/replaceable-element-oil-filter-04152yzza1", "https://epc-images.toyota.com/04152YZZA1.jpg"],
  ["INV-CE0A74BD21", "toyota-04152-yzza6", "Toyota 04152-YZZA6 oil filter element kit", "https://autoparts.moderntoyota.com/products/product/replaceable-element-oil-filter-04152yzza6", "https://epc-images.toyota.com/04152YZZA6.jpg"],
  ["INV-DDBA983876", "royal-chain-100ml", "Royal Super Chain Grease Spray 100 ml", royal + "products/chain-grease-spray-100ml", royal + "images/products/CGS100.webp"],
  ["INV-8D3A070B30", "royal-handy-100ml", "Royal Super Handy Multi-Purpose 100 ml", royal + "products/handy", royal + "images/products/H100.webp"],
  ["INV-63479E2BC5", "royal-dashboard-225ml", "Royal Super Dashboard Shine 225 ml", royal + "products/dash-board-shine", royal + "images/products/DB225.webp"],
  ["INV-E1FF2E6D38", "royal-tyre-225ml", "Royal Super Tyre Shine 225 ml", royal + "products/tyre-shine", royal + "images/products/TS225.webp"],
  ["INV-6B35A96C3A", "caltex-texamatic-1l", "Caltex Texamatic 1888 1 litre", "https://www.caltex.com/ph/products/texamatic-1888.html", caltex + "3.35%20rb_Texamatic-1888_1L_TH_pack-image_510134-Tex-1888-1LI-AP-17-R0_7896.png"],
  ["INV-E0A8847DD1", "havoline-fully-syn-cvt", "Caltex Havoline Fully Synthetic CVT Fluid 1 litre", "https://www.caltex.com/ph/products/havoline-fully-syn-cvt.html", caltex + "3.37%20rb_Havoline-Fully-Synthetic-CVT-Fluid_1L_TH_Pack-image_503209-Hav-FSCVT-1LI-AP-24-R1_8167.png"],
  ["INV-90B9877021", "havoline-formula-sae-10w-30", "Caltex Havoline Formula 10W-30 4 litre", "https://www.caltex.com/ph/products/havoline-formula-sae-10w-30.html", caltex + "Hav-Formula-10W-30.png"],
  ["INV-9620B75D1E", "caltex-brake-and-clutch-fluid-dot-4", "Caltex Brake and Clutch Fluid DOT 4 500 ml", "https://www.caltex.com/ph/products/caltex-brake-and-clutch-fluid-dot-4.html", caltex + "caltex-brake-clutch-fluids-dot-4.png"],
];

const directory = "public/images/products/verified-2026-11-28";
await mkdir(directory, { recursive: true });
const images = {}, provenance = [];
for (const [sku, id, alt, sourceUrl, sourceImageUrl] of sources) {
  let bytes;
  try { bytes = await readFile(`tmp/image-sourcing/${id}.source`); }
  catch {
    const response = await fetch(sourceImageUrl, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`${id}: source returned ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  const metadata = await sharp(bytes).metadata();
  if (!metadata.width || !metadata.height) throw new Error(`${id}: invalid source`);
  const trimmed = await sharp(bytes).rotate().flatten({ background: "#ffffff" }).trim({ background: "#ffffff", threshold: 8 }).toBuffer({ resolveWithObject: true });
  const output = await sharp(trimmed.data).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).extend({ top: 20, bottom: 20, left: 20, right: 20, background: "#ffffff" }).webp({ quality: 92 }).toBuffer({ resolveWithObject: true });
  const url = `/images/products/verified-2026-11-28/${id}.webp`;
  await writeFile(`public${url}`, output.data);
  const highResolution = Math.max(trimmed.info.width, trimmed.info.height) >= 700;
  images[sku] = { url, alt, width: output.info.width, height: output.info.height, sourceUrl, highResolution };
  provenance.push({ sku, ...images[sku], sourceImageUrl, sourceWidth: metadata.width, sourceHeight: metadata.height, foregroundWidth: trimmed.info.width, foregroundHeight: trimmed.info.height, sourceSha256: createHash("sha256").update(bytes).digest("hex"), checkedAt: "2026-11-28", check: "Product family, grade, pack capacity or exact filter code visually reviewed. Source packaging may differ from the store batch. Whitespace trimmed; no enlargement or label modification." });
}
await writeFile("src/lib/catalog/image-upgrades-2026-11-28.ts", "/** Exact SKU pack photos; source and visual checks retained in docs/assets. */\nexport const photoUpgradesNovember28 = " + JSON.stringify(images, null, 2) + ";\n");
await writeFile("docs/assets/image-upgrades-2026-11-28.json", JSON.stringify(provenance, null, 2) + "\n");
console.log(JSON.stringify(provenance.map(({ sku, width, height, highResolution }) => ({ sku, width, height, highResolution }))));
