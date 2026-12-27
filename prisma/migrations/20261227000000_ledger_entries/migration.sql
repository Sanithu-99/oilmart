-- Additive only: shop sales and expenses typed in by staff. No existing table or row is changed.
CREATE TYPE "LedgerEntryKind" AS ENUM ('SALE', 'EXPENSE');
CREATE TABLE "LedgerEntry" (
  "id" TEXT NOT NULL,
  "kind" "LedgerEntryKind" NOT NULL,
  "category" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "amountMinor" BIGINT NOT NULL,
  "occurredOn" DATE NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "removedAt" TIMESTAMP(3),
  CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LedgerEntry_amount_positive" CHECK ("amountMinor" > 0)
);
CREATE INDEX "LedgerEntry_occurredOn_idx" ON "LedgerEntry"("occurredOn");
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
