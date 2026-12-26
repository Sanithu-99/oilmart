// Development/test only. In-memory PostgreSQL on loopback; never reads DATABASE_URL.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
const database = await PGlite.create();
const migrations = (await readdir("prisma/migrations", { withFileTypes: true })).filter(d=>d.isDirectory()).map(d=>d.name).sort();
for(const migration of migrations) await database.exec(await readFile(`prisma/migrations/${migration}/migration.sql`,"utf8"));
const password = randomUUID()+"Qa9!", passwordHash = await hash(password, 10);
const permissions=["admin.dashboard.read","catalog.read","catalog.write","inventory.read","inventory.adjust","orders.read","orders.manage","customers.read","customers.manage","loyalty.manage","preorders.manage","quotations.manage","promotions.manage","content.manage","settings.manage","audit.read"];
await database.query('INSERT INTO "User" (id,name,email,"passwordHash","emailVerified",phone,"phoneVerifiedAt","updatedAt") VALUES ($1,$2,$3,$4,NOW(),$5,NOW(),NOW()),($6,$7,$8,$4,NOW(),$9,NOW(),NOW())',["qa-owner","QA Owner","owner@example.test",passwordHash,"+94770000001","qa-customer","QA Customer","customer@example.test","+94770000002"]);
await database.exec(`INSERT INTO "CustomerProfile" (id,"userId","firstName","updatedAt") VALUES ('qa-profile','qa-customer','QA Customer',NOW()); INSERT INTO "Role" (id,key,name) VALUES ('qa-role','owner','QA owner'); INSERT INTO "UserRole" ("userId","roleId") VALUES ('qa-owner','qa-role');`);
for(const permission of permissions){await database.query('INSERT INTO "Permission" (id,key) VALUES ($1,$1)',[permission]);await database.query('INSERT INTO "RolePermission" ("roleId","permissionId") VALUES ($1,$2)',["qa-role",permission]);}
await database.exec(`INSERT INTO "Category" (id,slug,name,status,"updatedAt") VALUES ('qa-category','engine-oils','Petrol Engine Oils','ACTIVE',NOW()); INSERT INTO "Brand" (id,slug,name,status,"updatedAt") VALUES ('qa-brand','mobil','Mobil','ACTIVE',NOW());`);
for(let n=1;n<=8;n++){
 const id=`qa-product-${n}`,v=`qa-variant-${n}`;
 await database.query('INSERT INTO "Product" (id,sku,slug,name,"categoryId","brandId","standardPriceMinor",status,featured,"acceptsPreOrders","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true,true,NOW())',[id,`QA-${n}`,`qa-oil-${n}`,`QA fixture oil ${n} 10W30 1 L`,"qa-category","qa-brand",100000*n,"ACTIVE"]);
 await database.query('INSERT INTO "ProductVariant" (id,"productId",sku,name,"updatedAt") VALUES ($1,$2,$3,$4,NOW())',[v,id,`QA-V-${n}`,"1 L"]);
 await database.query('INSERT INTO "Inventory" (id,"variantId","quantityOnHand","updatedAt") VALUES ($1,$2,$3,NOW())',[`qa-stock-${n}`,v,n===8?0:10]);
}
await database.query('INSERT INTO "StoreSetting" (id,key,locale,value,"updatedAt") VALUES ($1,$2,$3,$4,NOW())',["qa-payments","commerce.payments","EN",JSON.stringify({cashEnabled:true,bankEnabled:true,bankName:"QA Test Bank",accountName:"QA Fixture Only",accountNumber:"TEST-NOT-A-BANK-ACCOUNT"})]);
await mkdir("tmp",{recursive:true});
await writeFile("tmp/qa-credentials.json",JSON.stringify({password,admin:"owner@example.test",customer:"customer@example.test"}));
const server=new PGLiteSocketServer({db:database,host:"127.0.0.1",port:55439,maxConnections:100});
await server.start();
console.log(`QA_DATABASE_READY: ${migrations.length} migrations applied to isolated memory database on loopback port 55439. No configured database accessed.`);
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,async()=>{await server.stop();await database.close();process.exit(0);});
