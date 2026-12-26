// @vitest-environment node
import { it,expect } from "vitest";
import { readdir,readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
it("applies every PostgreSQL migration in isolation, preserves six-decimal stock, and rejects duplicate quote conversions",async()=>{
 const database=await PGlite.create();
 try{
  const dirs=(await readdir("prisma/migrations",{withFileTypes:true})).filter(d=>d.isDirectory()).map(d=>d.name).sort();
  for(const name of dirs)await database.exec(await readFile(`prisma/migrations/${name}/migration.sql`,"utf8"));
  const precision=await database.query<{numeric_scale:number}>(`SELECT numeric_scale FROM information_schema.columns WHERE table_name='Inventory' AND column_name='quantityOnHand'`);
  expect(precision.rows[0]?.numeric_scale).toBe(6);
  const numeric=await database.query<{value:string}>("SELECT CAST(95.3278 AS NUMERIC(24,6))::text AS value");
  expect(numeric.rows[0]?.value).toBe("95.327800");
  await database.exec(`INSERT INTO "Quotation" (id,reference,"customerName","customerPhone","purchaseOrderId","updatedAt") VALUES ('q1','Q1','QA','0770000000','one-purchase',NOW());`);
  await expect(database.exec(`INSERT INTO "Quotation" (id,reference,"customerName","customerPhone","purchaseOrderId","updatedAt") VALUES ('q2','Q2','QA','0770000000','one-purchase',NOW());`)).rejects.toThrow(/duplicate key/);
  const units=await database.query<{unit:string}>(`SELECT unnest(enum_range(NULL::"UnitOfSale"))::text AS unit`);
  expect(units.rows.map(r=>r.unit)).toEqual(expect.arrayContaining(["CAN","KILOGRAM","GRAM","TIN","TUBE","BUCKET","PIECE"]));
 }finally{await database.close();}
},30000);
