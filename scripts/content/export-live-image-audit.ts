import "dotenv/config";
import { writeFile } from "node:fs/promises";
import { db } from "../../src/lib/db/client";
import { getProductImageAudit } from "../../src/features/admin/image-audit";
import { imageAuditCsv } from "../../src/lib/catalog/image-audit";

// Read-only live audit. Node must resolve the server-only package's react-server condition.
const reportDate = process.argv[2] ?? "2026-11-27";
if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate)) throw new Error("Use a YYYY-MM-DD report date.");
const suffix = process.argv[3] ?? "";
if (suffix && !/^[a-z0-9-]{1,30}$/.test(suffix)) throw new Error("Use a short lowercase report suffix.");
const reportName = `${reportDate}${suffix ? `-${suffix}` : ""}`;
try {
  const audit = await getProductImageAudit();
  const uploadRows = audit.rows.filter(row => row.needsExactPhoto || row.lowDetail || row.unreadable);
  await writeFile(`docs/assets/product-image-upload-list-${reportName}.csv`, imageAuditCsv(uploadRows));
  await writeFile(`docs/assets/product-image-audit-live-${reportName}.json`, JSON.stringify({ checkedAt: audit.checkedAt.toISOString(), scope: "Active database products, exact storefront image precedence; read-only audit", counts: audit.counts, uploadRows: uploadRows.length, rows: audit.rows }, null, 2) + "\n");
  console.log(JSON.stringify({ counts: audit.counts, uploadRows: uploadRows.length, logoExamples: audit.rows.filter(row => row.status === "logo-only").slice(0, 8).map(row => ({ sku: row.sku, brand: row.brand, name: row.name, productUrl: row.productUrl })) }, null, 2));
} finally { await db.$disconnect(); }
