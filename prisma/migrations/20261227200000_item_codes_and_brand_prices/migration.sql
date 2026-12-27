-- Additive only: a short shop code for every product (ROYAL001, PETRO029...) and a per-brand "show prices" switch.
ALTER TABLE "Brand" ADD COLUMN "showPrices" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Brand" SET "showPrices" = true WHERE "slug" IN ('sakura', 'vic', 'delphi', 'toyota');

ALTER TABLE "Product" ADD COLUMN "itemCode" TEXT;

-- One running number per brand. Numbers are never reused, so an old code can never mean a different product.
CREATE TABLE "ItemCodeSeries" (
  "prefix" TEXT NOT NULL,
  "brandId" TEXT,
  "lastNumber" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "ItemCodeSeries_pkey" PRIMARY KEY ("prefix"),
  CONSTRAINT "ItemCodeSeries_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ItemCodeSeries_brandId_key" ON "ItemCodeSeries"("brandId");
INSERT INTO "ItemCodeSeries" ("prefix") VALUES ('ITEM');
INSERT INTO "ItemCodeSeries" ("prefix", "brandId") SELECT CASE "slug" WHEN 'petrons' THEN 'PTRNS' ELSE 'LOCKH' END, "id" FROM "Brand" WHERE "slug" IN ('petrons', 'delphi');

CREATE FUNCTION "next_item_code"(brand TEXT) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  chosen TEXT;
  letters TEXT;
  size INTEGER := 5;
  number INTEGER;
BEGIN
  IF brand IS NULL THEN
    chosen := 'ITEM';
  ELSE
    SELECT "prefix" INTO chosen FROM "ItemCodeSeries" WHERE "brandId" = brand;
    IF chosen IS NULL THEN
      SELECT upper(regexp_replace("slug", '[^A-Za-z]', '', 'g')) INTO letters FROM "Brand" WHERE "id" = brand;
      letters := COALESCE(NULLIF(letters, ''), 'BRAND');
      LOOP
        -- First five letters of the brand; longer only when another brand already uses them.
        chosen := CASE WHEN size <= greatest(length(letters), 5) THEN left(letters, size) ELSE letters || repeat('X', size - greatest(length(letters), 5)) END;
        INSERT INTO "ItemCodeSeries" ("prefix", "brandId") VALUES (chosen, brand) ON CONFLICT DO NOTHING;
        SELECT "prefix" INTO chosen FROM "ItemCodeSeries" WHERE "brandId" = brand;
        EXIT WHEN chosen IS NOT NULL;
        size := size + 1;
      END LOOP;
    END IF;
  END IF;
  UPDATE "ItemCodeSeries" SET "lastNumber" = "lastNumber" + 1 WHERE "prefix" = chosen RETURNING "lastNumber" INTO number;
  RETURN chosen || lpad(number::TEXT, greatest(3, length(number::TEXT)), '0');
END;
$$;

-- Number what is already in the shop: per brand, products on sale first, then by category and natural name order.
DO $$
DECLARE item RECORD;
BEGIN
  FOR item IN
    SELECT p."id", p."brandId" FROM "Product" p
    JOIN "Category" c ON c."id" = p."categoryId"
    LEFT JOIN "Brand" b ON b."id" = p."brandId"
    ORDER BY b."slug" NULLS LAST, (p."status" = 'ACTIVE') DESC, c."name" COLLATE "C",
      (SELECT string_agg(CASE WHEN part[1] ~ '^\d+$' THEN lpad(part[1], 14, '0') ELSE lower(part[1]) END, '' ORDER BY position)
       FROM regexp_matches(p."name", '(\d+|\D+)', 'g') WITH ORDINALITY AS pieces(part, position)) COLLATE "C",
      p."id"
  LOOP
    UPDATE "Product" SET "itemCode" = "next_item_code"(item."brandId") WHERE "id" = item."id";
  END LOOP;
END;
$$;
CREATE UNIQUE INDEX "Product_itemCode_key" ON "Product"("itemCode");

-- Every new product gets the next number, whichever page or import creates it.
CREATE FUNCTION "assign_item_code"() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."itemCode" IS NULL THEN NEW."itemCode" := "next_item_code"(NEW."brandId"); END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Product_item_code" BEFORE INSERT ON "Product" FOR EACH ROW EXECUTE FUNCTION "assign_item_code"();
