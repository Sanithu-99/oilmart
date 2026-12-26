import { describe,it,expect } from "vitest";
import { addWorkingDays,businessSettingsSchema,isStoreOpen,colomboDate } from "@/features/business/rules";
import { quotationCredit,courierSchema,assertPreorderTransition } from "@/features/orders/operations-rules";
import { currentCollection,createPreorderPlan,settlementOutcome } from "@/features/orders/preorder";
import { assertRollbackSafe,stagingSchema } from "@/features/business/inventory";
import inventory from "../../docs/update-2026-12-01/inventory-staging.json";
describe("December business rules",()=>{
 const settings=businessSettingsSchema.parse({holidays:[{date:"2026-12-04",name:"Test holiday",closed:true,nonWorking:true}],calendarConfirmedThrough:"2027-01-31"});
 it("uses Colombo dates and actual weekday/weekend opening boundaries",()=>{
  expect(colomboDate(new Date("2026-12-01T20:00:00Z"))).toBe("2026-12-02");
  expect(isStoreOpen(settings,new Date("2026-12-01T03:00:00Z"))).toBe(true);
  expect(isStoreOpen(settings,new Date("2026-12-01T14:00:00Z"))).toBe(false);
  expect(isStoreOpen(settings,new Date("2026-12-05T03:00:00Z"))).toBe(false);
  expect(isStoreOpen(settings,new Date("2026-12-05T03:30:00Z"))).toBe(true);
 });
 it("excludes weekends and configured holidays from ten- and seven-day calculations",()=>{
  expect(addWorkingDays("2026-12-01",10,settings)).toBe("2026-12-16");
  expect(addWorkingDays("2026-12-01",7,settings)).toBe("2026-12-11");
  expect(()=>addWorkingDays("not-a-date",7,settings)).toThrow();
 });
 it("honours temporary closures, special hours and separate courier windows",()=>{
  expect(isStoreOpen(settings,new Date("2026-12-04T07:00:00Z"))).toBe(false);
  expect(isStoreOpen({...settings,specialHours:[{date:"2026-12-04",hours:{opens:"12:00",closes:"14:00"}}]},new Date("2026-12-04T07:00:00Z"))).toBe(true);
  expect(isStoreOpen(settings,new Date("2026-12-01T03:30:00Z"),true)).toBe(false);
  expect(isStoreOpen(settings,new Date("2026-12-01T04:30:00Z"),true)).toBe(true);
  expect(isStoreOpen(settings,new Date("2026-12-01T11:30:00Z"),true)).toBe(false);
  expect(isStoreOpen({...settings,temporarilyClosed:true},new Date("2026-12-01T07:00:00Z"),true)).toBe(false);
 });
 it("keeps bank approval unknown and loyalty disabled until approved",()=>{
  expect(businessSettingsSchema.safeParse({loyaltyEnabled:true}).success).toBe(false);
  expect(businessSettingsSchema.safeParse({hours:[{opens:"20:00",closes:"08:00"}]}).success).toBe(false);
 });
 it("uses approved locked totals, handles partial deposits and sets a holiday-aware arrival estimate",()=>{
  const plan=createPreorderPlan(2000000n),order={status:"PENDING_PAYMENT",totalMinor:2000000n,pricingSnapshot:{kind:"PREORDER_GOODS",preorder:plan,partialReceivedMinor:"250000"}};
  expect(currentCollection(order).amountMinor).toBe(750000n);
  const settled=settlementOutcome(order,new Date("2026-12-01T06:00:00Z"),settings);
  expect(settled.commitStock).toBe(false);expect(settled.status).toBe("PROCESSING");
  expect(settled.snapshot).toMatchObject({partialReceivedMinor:"0",preorder:{depositMinor:"1000000",balanceMinor:"1000000",expectedArrivalDate:"2026-12-16",calendarConfirmed:true}});
 });
 it("credits the full verified fee once only within the seven-day quotation period",()=>{
  const issued=new Date("2026-12-01T00:00:00Z"),expires=new Date("2026-12-08T00:00:00Z");
  expect(quotationCredit(2500000n,100000n,true,issued,expires,new Date("2026-12-02"))).toEqual({credit:100000n,payable:2400000n});
  expect(quotationCredit(2500000n,100000n,false,issued,expires,new Date("2026-12-02"))).toEqual({credit:0n,payable:2500000n});
  expect(()=>quotationCredit(2500000n,100000n,true,issued,expires,expires)).toThrow();
  expect(()=>quotationCredit(2500000n,100000n,true,issued,expires,new Date("2026-12-02"),true)).toThrow();
 });
 it("rejects untrusted courier URLs and premature supplier ordering",()=>{
  const rider={provider:"Uber",riderName:"Rider",riderPhone:"0771234567",expectedAt:"2026-12-02T14:00:00+05:30"};
  expect(courierSchema.safeParse({...rider,tripLink:"https://trip.uber.com/test"}).success).toBe(true);
  expect(courierSchema.safeParse({...rider,tripLink:"https://uber.com.evil.example/test"}).success).toBe(false);
  expect(courierSchema.safeParse({...rider,tripLink:"javascript:alert(1)"}).success).toBe(false);
  expect(()=>assertPreorderTransition("REQUESTED","SUPPLIER_ORDER_PLACED")).toThrow();
  expect(()=>assertPreorderTransition("DEPOSIT_CONFIRMED","SUPPLIER_ORDER_PLACED")).not.toThrow();
 });
 it("preserves all 374 records on all 23 pages and flags named exceptions without modifying prices",()=>{
  expect(stagingSchema.safeParse(inventory).success).toBe(true);
  expect(inventory.records).toHaveLength(374);expect(new Set(inventory.records.map(r=>r.sourcePage)).size).toBe(23);
  const loose=inventory.records.find(r=>r.sourceCategory==="Mobil"&&r.originalName.includes("20W50 Loose"))!;
  expect(loose.priceMinor).toBe("260");expect(loose.flags).toContain("LOOSE_PRICE_REVIEW");
  const toyota=inventory.records.filter(r=>/Toyota MTF/i.test(r.originalName));
  expect(toyota).toHaveLength(2);expect(toyota.every(r=>r.flags.some(flag=>flag==="SIMILAR_NAME_REVIEW"))).toBe(true);
  expect(inventory.records.every(r=>r.decision==="PENDING")).toBe(true);
 });
 it("refuses rollback after any later stock, price or product modification",()=>{
  const change={variantId:"v",productId:"p",inventoryId:"i",beforeQuantity:"1",afterQuantity:"2.3278",beforePrice:null,afterPrice:"100",beforeProductPrice:"0",inventoryVersion:2,variantVersion:"v2",productVersion:"p1"};
  const current={quantity:"2.327800",inventoryVersion:2,price:"100",variantVersion:"v2",productVersion:"p1"};
  expect(()=>assertRollbackSafe(change,current)).not.toThrow();
  expect(()=>assertRollbackSafe(change,{...current,inventoryVersion:3})).toThrow();
  expect(()=>assertRollbackSafe(change,{...current,price:"200"})).toThrow();
  expect(()=>assertRollbackSafe(change,{...current,productVersion:"p2"})).toThrow();
 });
});
