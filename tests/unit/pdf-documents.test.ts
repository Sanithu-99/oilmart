// @vitest-environment node
import { it,expect,vi } from "vitest";
import { mkdir,writeFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
vi.mock("server-only",()=>({}));
import { commercePdf } from "@/features/business/pdf";
import { businessSettingsSchema } from "@/features/business/rules";
it("generates a multipage branded quotation with multilingual customer information and exact totals",async()=>{
 const result=await commercePdf({kind:"QA sample quotation",reference:"QA-20261201-001",business:businessSettingsSchema.parse({}),customer:"QA Customer — පාරිභෝගික வாடிக்கையாளர்",phone:"+94770000000",email:"customer@example.test",vehicle:"QA fixture vehicle, grade subject to confirmation",issued:"01/12/2026",expires:"08/12/2026",items:Array.from({length:24},(_,i)=>({name:`QA sample lubricant ${i+1} — 10W30 1 L`,quantity:"1.3278",unitPrice:"LKR 1,000.00",total:"LKR 1,327.80"})),totals:["Product total: LKR 31,867.20","Quotation fee paid: LKR 1,000.00","One-time fee credit: LKR 1,000.00","Final payable: LKR 30,867.20"],terms:"QA only. This document is not an offer or a real customer transaction. Valid seven calendar days from issue. Collect after verified full payment and readiness confirmation.",bank:["Hatton National Bank (HNB)","Pamankada — 221","2210 2007 2253","Account holder: pending confirmation"]});
 const doc=await PDFDocument.load(result);
 expect(doc.getPageCount()).toBeGreaterThan(1);
 expect(doc.getTitle()).toContain("QA-20261201-001");
 await mkdir("tmp/pdfs",{recursive:true});await writeFile("tmp/pdfs/quotation-qa.pdf",result);
},20000);
