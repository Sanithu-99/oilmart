-- Additive only. Existing requests require explicit review; no live data is rewritten.
ALTER TABLE "PreOrder" ADD COLUMN "approvedUnitPriceMinor" BIGINT,
  ADD COLUMN "approvedSpecification" TEXT,
  ADD COLUMN "supplierConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Quotation" ADD COLUMN "issuedAt" TIMESTAMP(3),
  ADD COLUMN "purchaseOrderId" TEXT,
  ADD COLUMN "feeCreditedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Quotation_purchaseOrderId_key" ON "Quotation"("purchaseOrderId");
ALTER TABLE "PreOrder" ALTER COLUMN "productId" DROP NOT NULL,
  ALTER COLUMN "variantId" DROP NOT NULL,
  ADD COLUMN "requestedProduct" TEXT,
  ADD COLUMN "requestDetails" JSONB;

-- Widen quantity precision without rounding existing source values.
ALTER TABLE "SourceCatalogueItem" ALTER COLUMN "quantity" TYPE DECIMAL(24,6);
ALTER TABLE "ProductVariant" ALTER COLUMN "minQuantity" TYPE DECIMAL(24,6);
ALTER TABLE "ProductVariant" ALTER COLUMN "quantityStep" TYPE DECIMAL(24,6);
ALTER TABLE "LooseOilConfig" ALTER COLUMN "minPurchaseQuantity" TYPE DECIMAL(24,6);
ALTER TABLE "LooseOilConfig" ALTER COLUMN "purchaseIncrement" TYPE DECIMAL(24,6);
ALTER TABLE "LooseOilConfig" ALTER COLUMN "predefinedQuantities" TYPE DECIMAL(24,6)[];
ALTER TABLE "Inventory" ALTER COLUMN "quantityOnHand" TYPE DECIMAL(24,6);
ALTER TABLE "Inventory" ALTER COLUMN "quantityReserved" TYPE DECIMAL(24,6);
ALTER TABLE "Inventory" ALTER COLUMN "lowStockThreshold" TYPE DECIMAL(24,6);
ALTER TABLE "InventoryAdjustment" ALTER COLUMN "quantityDelta" TYPE DECIMAL(24,6);
ALTER TABLE "InventoryAdjustment" ALTER COLUMN "quantityBefore" TYPE DECIMAL(24,6);
ALTER TABLE "InventoryAdjustment" ALTER COLUMN "quantityAfter" TYPE DECIMAL(24,6);
ALTER TABLE "CartItem" ALTER COLUMN "quantity" TYPE DECIMAL(24,6);
ALTER TABLE "OrderItem" ALTER COLUMN "quantity" TYPE DECIMAL(24,6);
ALTER TABLE "PreOrder" ALTER COLUMN "quantity" TYPE DECIMAL(24,6);
ALTER TABLE "QuotationItem" ALTER COLUMN "requestedQuantity" TYPE DECIMAL(24,6);
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'KILOGRAM';
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'GRAM';
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'CAN';
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'TIN';
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'TUBE';
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'BUCKET';
ALTER TYPE "UnitOfSale" ADD VALUE IF NOT EXISTS 'PIECE';
