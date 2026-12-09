// Operator workflow: preview by default; --apply requires a reviewed plan.
require('dotenv/config');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const Decimal = require('decimal.js');

const report = JSON.parse(fs.readFileSync('src/data/inventory-stock-list.json', 'utf8'));
const normalize = value => value.split('--')[0].toLowerCase().replace(/(\d)\s*(?:lt|ltr)\b/g, '$1l').replace(/[^a-z0-9]/g, '');
const categorySlugs = {
  'Petrol Engine Oils': 'engine-oils', 'Diesel Engine Oils': 'diesel-engine-oils', 'Motorcycle Oils': 'motorcycle-oils',
  'Automatic Transmission Fluids': 'transmission-fluids', 'CVT Fluids': 'transmission-fluids', 'Gear Oils': 'gear-oils',
  'Coolants and Antifreeze': 'coolants', 'Brake and Clutch Fluids': 'brake-fluids', 'Greases': 'greases-lubricants',
  'Hydraulic Oils': 'greases-lubricants', 'Industrial Lubricants': 'greases-lubricants', 'Battery Maintenance Products': 'battery-care',
  'Automotive Additives': 'additives-cleaners', 'Car Care Products': 'car-care', 'Air Filters': 'filters', 'Fuel Filters': 'filters', 'Oil Filters': 'filters',
};
const unitMap = { 'pcs.': 'UNIT', Botls: 'BOTTLE', Tub: 'UNIT', Lt: 'LITRE', Ltr: 'LITRE', can: 'UNIT', Tin: 'UNIT', Drum: 'DRUM', packs: 'PACK', ml: 'MILLILITRE', kg: 'OTHER', g: 'OTHER' };

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  await db.connect();
  try {
    const [products, sourceItems, categories, brands] = await Promise.all([
      db.query('SELECT p.*,v.id AS "variantId",v.sku AS "variantSku",v."priceOverrideMinor",i.id AS "inventoryId",i."quantityOnHand",i."quantityReserved",i.version AS "inventoryVersion" FROM "Product" p JOIN "ProductVariant" v ON v."productId"=p.id LEFT JOIN "Inventory" i ON i."variantId"=v.id WHERE v.active=true'),
      db.query('SELECT name,"matchedProductId" FROM "SourceCatalogueItem" WHERE "matchedProductId" IS NOT NULL'),
      db.query('SELECT id,slug FROM "Category"'), db.query('SELECT id,name FROM "Brand"'),
    ]);
    const byName = new Map();
    function index(name, id) { const key = normalize(name); if (!byName.has(key)) byName.set(key, new Set()); byName.get(key).add(id); }
    for (const row of sourceItems.rows) index(row.name, row.matchedProductId);
    for (const row of products.rows.filter(p => p.status === 'ACTIVE')) index(row.name, row.id);
    const used = new Set(), plan = [], excluded = [];
    for (const row of report.records) {
      if (row.flags.includes('NON_RETAIL_REVIEW')) { excluded.push(row.sourceKey); continue; }
      // Stable source SKUs make repeating the workflow idempotent.
      const sourceSku = `SOM-STOCK-${row.sourceKey.replace(':', '-')}`;
      let matched = products.rows.find(p => p.sku === sourceSku);
      if (!matched) {
        const ids = [...(byName.get(normalize(row.publicName)) ?? [])];
        if (ids.length > 1) throw new Error(`Ambiguous exact product mapping: ${row.sourceKey}`);
        const variants = ids.length ? products.rows.filter(p => p.id === ids[0] && !used.has(p.variantId)) : [];
        if (variants.length > 1) throw new Error(`Multiple active variants need review: ${row.sourceKey}`);
        matched = variants[0];
      }
      if (matched) used.add(matched.variantId);
      const stockReview = !row.unit || row.flags.some(flag => ['INVALID_DECIMAL', 'PACK_UNIT_MISMATCH', 'FRACTIONAL_PACKAGED_STOCK'].includes(flag));
      const priceReview = row.flags.some(flag => ['INVALID_DECIMAL', 'LOOSE_PRICE_REVIEW', 'NON_POSITIVE_PRICE', 'PACK_UNIT_MISMATCH'].includes(flag));
      if (matched && !stockReview && new Decimal(row.quantity).lt(matched.quantityReserved ?? '0')) throw new Error(`Report stock is below reserved stock: ${row.sourceKey}`);
      const categorySlug = categorySlugs[row.suggestedCategory] ?? 'other-automotive-products';
      const categoryId = categories.rows.find(c => c.slug === categorySlug)?.id;
      if (!categoryId) throw new Error(`Missing category: ${categorySlug}`);
      const brandId = brands.rows.find(b => b.name.toLowerCase() === row.brand?.toLowerCase())?.id ?? null;
      plan.push({ sourceKey: row.sourceKey, name: row.publicName, matched: matched ?? null, sku: sourceSku, categoryId, brandId, quantity: row.quantity, priceMinor: priceReview ? '0' : row.priceMinor, stockReview, priceReview, unitOfSale: unitMap[row.unit] ?? matched?.unitOfSale ?? 'OTHER', source: row });
    }
    fs.mkdirSync('tmp/stock-list', { recursive: true });
    const summary = { sourceSha256: report.sourceSha256, totalRows: report.records.length, customerRows: plan.length, matched: plan.filter(r => r.matched).length, newProducts: plan.filter(r => !r.matched).length, stockReview: plan.filter(r => r.stockReview).map(r => ({ key: r.sourceKey, name: r.name })), priceReview: plan.filter(r => r.priceReview).map(r => ({ key: r.sourceKey, name: r.name })), excluded };
    fs.writeFileSync('tmp/stock-list/import-plan.json', JSON.stringify({ summary, plan }, null, 2));
    console.log(JSON.stringify(summary));
    if (!process.argv.includes('--apply')) return;
    await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
    try {
      const existing = await db.query('SELECT id FROM "CatalogueSource" WHERE key=$1', ['current-stock-2026-12-01']);
      if (existing.rowCount) throw new Error('This source has already been applied; stopped without overwriting dashboard changes');
      // Save full pre-change records locally before writing anything.
      const backup = {};
      for (const table of ['Product', 'ProductVariant', 'Inventory', 'SourceCatalogueItem']) backup[table] = (await db.query(`SELECT * FROM "${table}"`)).rows;
      fs.writeFileSync(`tmp/stock-list/before-import-${Date.now()}.json`, JSON.stringify(backup, null, 2));
      const timestamp = new Date().toISOString(), sourceId = randomUUID();
      await db.query('INSERT INTO "CatalogueSource" (id,key,title,"sourceFilename","effectiveDate","pageCount","retainedPriceColumn","updatedAt") VALUES ($1,$2,$3,$4,$5,23,$6,$7)', [sourceId, 'current-stock-2026-12-01', 'Current stock confirmed by owner', 'Inventory Summary 01-12-2026.pdf', '2026-12-01', 'UNIT PRICE', timestamp]);
      for (const row of plan) {
        let productId = row.matched?.id, variantId = row.matched?.variantId, inventoryId = row.matched?.inventoryId;
        const specs = { ...(row.matched?.technicalSpecs ?? {}), 'Stock unit': row.source.unit, 'Stock review timestamp': timestamp, 'Stock confirmation required': row.stockReview };
        if (!productId) {
          productId = randomUUID(); variantId = randomUUID(); inventoryId = randomUUID();
          if (row.source.packSize) specs.Pack = row.source.packSize;
          if (row.source.viscosity) specs.Grade = row.source.viscosity;
          const type = /loose/i.test(row.name) && ['LITRE', 'MILLILITRE'].includes(row.unitOfSale) ? 'LOOSE_OIL' : 'STANDARD';
          await db.query('INSERT INTO "Product" (id,sku,slug,name,"categoryId","brandId","standardPriceMinor","unitOfSale",type,status,"technicalSpecs","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)', [productId,row.sku,row.sku.toLowerCase(),row.name,row.categoryId,row.brandId,row.priceMinor,row.unitOfSale,type,'ACTIVE',JSON.stringify(specs),timestamp]);
          const step = ['LITRE','MILLILITRE','KILOGRAM','GRAM'].includes(row.unitOfSale) ? '0.001' : '1';
          await db.query('INSERT INTO "ProductVariant" (id,"productId",sku,name,"minQuantity","quantityStep","updatedAt") VALUES ($1,$2,$3,$4,$5,$5,$6)', [variantId,productId,`${row.sku}-DEFAULT`,'Default',step,timestamp]);
          await db.query('INSERT INTO "Inventory" (id,"variantId","quantityOnHand","updatedAt") VALUES ($1,$2,$3,$4)', [inventoryId,variantId,row.stockReview ? '0' : row.quantity,timestamp]);
        } else {
          const currentProduct = await db.query('SELECT "updatedAt" FROM "Product" WHERE id=$1 FOR UPDATE', [productId]);
          if (currentProduct.rows[0].updatedAt.getTime() !== new Date(row.matched.updatedAt).getTime()) throw new Error(`Product changed while importing: ${row.sourceKey}`);
          await db.query('UPDATE "Product" SET "standardPriceMinor"=$2,"technicalSpecs"=$3::jsonb,"updatedAt"=$4 WHERE id=$1', [productId,row.priceMinor,JSON.stringify(specs),timestamp]);
          await db.query('UPDATE "ProductVariant" SET "priceOverrideMinor"=NULL,"updatedAt"=$2 WHERE id=$1', [variantId,timestamp]);
          if (!row.stockReview) {
            const changed = await db.query('UPDATE "Inventory" SET "quantityOnHand"=$2,version=version+1,"updatedAt"=$3 WHERE id=$1 AND version=$4 AND "quantityReserved"<=$2 RETURNING id', [inventoryId,row.quantity,timestamp,row.matched.inventoryVersion]);
            if (changed.rowCount !== 1) throw new Error(`Inventory changed while importing: ${row.sourceKey}`);
          }
        }
        // Explicit zero overrides suppress supplier fallback for disputed prices.
        if (row.priceReview) await db.query('UPDATE "ProductVariant" SET "priceOverrideMinor"=0,"updatedAt"=$2 WHERE id=$1', [variantId,timestamp]);
        if (!row.stockReview) await db.query('INSERT INTO "InventoryAdjustment" (id,"inventoryId",type,"quantityDelta","quantityBefore","quantityAfter",reason,"referenceType","referenceId") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)', [randomUUID(),inventoryId,'CORRECTION',new Decimal(row.quantity).minus(row.matched?.quantityOnHand ?? '0').toString(),row.matched?.quantityOnHand ?? '0',row.quantity,'Owner-confirmed current-stock PDF import','CatalogueSource',sourceId]);
        await db.query('INSERT INTO "PriceHistory" (id,"productId","standardPriceMinor",reason) VALUES ($1,$2,$3,$4)', [randomUUID(),productId,row.priceMinor,'Owner-confirmed current-stock PDF unit price']);
        await db.query('INSERT INTO "SourceCatalogueItem" (id,"sourceId","sourceKey",name,"retailPriceMinor",quantity,unit,"sourceCategory","sourcePage","sourceRow","matchedProductId","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [randomUUID(),sourceId,row.sourceKey,row.name,row.priceMinor,row.quantity,row.source.unit,row.source.sourceCategory,row.source.sourcePage,row.source.sourceRow,productId,timestamp]);
      }
      await db.query('INSERT INTO "AuditLog" (id,action,"entityType","entityId",after,metadata) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)', [randomUUID(),'OWNER_CONFIRMED_STOCK_IMPORTED','CatalogueSource',sourceId,JSON.stringify(summary),JSON.stringify({source:'user-requested-operator-workflow',sha256:report.sourceSha256})]);
      await db.query('COMMIT'); console.log('Committed current stock, prices, source mappings and audit history.');
    } catch (error) { await db.query('ROLLBACK'); throw error; }
  } finally { await db.end(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
