import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db/client";
import { getBusinessSettings } from "@/features/business/settings";
import { addWorkingDays, colomboDate } from "@/features/business/rules";
import { enqueueNotification, drainNotifications } from "@/features/business/notifications";
import { smsGatewayReady } from "@/features/customer/verification/sms-provider";
import Decimal from "decimal.js";
export const maxDuration = 60;
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return new Response("Scheduler unavailable", { status: 503 });
  const expected = Buffer.from(`Bearer ${secret}`), actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return new Response("Unauthorized", { status: 401 });
  const settings = await getBusinessSettings(), today = colomboDate();
  const cursorRow = await db.storeSetting.findUnique({where:{key_locale:{key:"jobs.ordersCursor",locale:"EN"}}});
  let cursor = (cursorRow?.value as {cursor?:string|null}|undefined)?.cursor ?? undefined, scanned = 0;
  let finished = false;
  do {
    const orders = await db.order.findMany({ where: { status: { in: ["PROCESSING","PENDING_PAYMENT","PAID","READY_FOR_PICKUP"] } }, include: { payments: { where: { status: "PENDING" } } }, orderBy: { id: "asc" }, take: 100, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}) });
    if (!orders.length) { finished = true; break; }
    for (const order of orders) {
      scanned++;
      const snapshot = order.pricingSnapshot as Record<string, unknown>;
      const plan = snapshot.preorder as { collectionDeadline?: string; calendarConfirmed?: boolean; expectedArrivalDate?: string; stockArrivedAt?: string } | undefined;
      for (const payment of order.payments) {
        if (order.status !== "PENDING_PAYMENT" || payment.amountMinor <= 0n || addWorkingDays(colomboDate(payment.createdAt),3,settings)>today) continue;
        await db.$transaction(tx => enqueueNotification(tx,{customerId:order.customerId,email:order.customerEmail,event:"BALANCE_REMINDER",key:`${payment.id}:outstanding`,message:`${order.orderNumber}: a confirmed payment remains outstanding. Please check the current amount due in your account. Contact the store before making a transfer if any details are unclear.`,path:`/${order.locale.toLowerCase()}/account/orders/${order.id}`}));
      }
      if (plan?.expectedArrivalDate && !plan.stockArrivedAt && today>=plan.expectedArrivalDate) {
        await db.storeSetting.upsert({where:{key_locale:{key:`operations.arrival.${order.id}`,locale:"EN"}},create:{key:`operations.arrival.${order.id}`,locale:"EN",public:false,value:{orderId:order.id,expectedArrivalDate:plan.expectedArrivalDate,reviewRequired:true}},update:{}});
        if(settings.staffAlertsEnabled) await db.$transaction(tx=>enqueueNotification(tx,{email:settings.email,event:"PREORDER_STAGE",key:`${order.id}:arrival-review:${plan.expectedArrivalDate}`,message:`${order.orderNumber}: estimated arrival date reached. Confirm supplier progress and notify the customer if delayed.`,path:"/admin/orders"}));
      }
      if (!plan?.collectionDeadline || !plan.calendarConfirmed) continue;
      const deadline = plan.collectionDeadline;
      const due = settings.reminderWorkingDays.find(n => addWorkingDays(today,n,settings) === deadline);
      const overdue = today > deadline;
      if (due === undefined && !overdue) continue;
      const event = overdue ? "COLLECTION_OVERDUE" : "COLLECTION_REMINDER";
      await db.$transaction(async tx => {
        await enqueueNotification(tx, { customerId: order.customerId, email: order.customerEmail, phone: order.customerPhone, event, key: `${order.id}:${event}:${deadline}:${overdue ? "overdue" : due}`, message: `${order.orderNumber}: collection deadline ${deadline}. ${overdue ? "Please contact the store for management review. No funds or stock are forfeited automatically." : "Please settle your balance and arrange collection, or request an extension before the deadline."}`, path: `/${order.locale.toLowerCase()}/account/orders/${order.id}`, sms: true });
        if (overdue) await tx.storeSetting.upsert({ where: { key_locale: { key: `operations.overdue.${order.id}`, locale: "EN" } }, create: { key: `operations.overdue.${order.id}`, locale: "EN", public: false, value: { orderId: order.id, deadline, reviewRequired: true } }, update: {} });
        if (overdue && settings.staffAlertsEnabled) await enqueueNotification(tx,{email:settings.email,event:"COLLECTION_OVERDUE",key:`${order.id}:staff-overdue:${deadline}`,message:`${order.orderNumber}: collection is overdue. Review customer arrangements; do not automatically forfeit deposits or release stock.`,path:"/admin/orders"});
      });
    }
    cursor = orders.at(-1)!.id;
  } while (scanned < 500);
  await db.storeSetting.upsert({where:{key_locale:{key:"jobs.ordersCursor",locale:"EN"}},create:{key:"jobs.ordersCursor",locale:"EN",public:false,value:{cursor:finished?null:cursor??null}},update:{value:{cursor:finished?null:cursor??null}}});
  const expiring=await db.quotation.findMany({where:{status:"SENT",issuedAt:{not:null},validUntil:{lte:new Date(Date.now()+86400000)}},take:500});
  for(const quote of expiring)await db.$transaction(async tx=>{
    if(quote.validUntil!<=new Date()){
      const changed=await tx.quotation.updateMany({where:{id:quote.id,status:"SENT",updatedAt:quote.updatedAt,purchaseOrderId:null},data:{status:"EXPIRED"}});
      if(changed.count)await tx.quotationHistory.create({data:{quotationId:quote.id,fromStatus:"SENT",toStatus:"EXPIRED",notes:"Seven-day quotation validity expired. No funds moved or forfeited."}});
    }else await enqueueNotification(tx,{customerId:quote.customerId,email:quote.customerEmail,event:"QUOTATION_EXPIRING",key:`${quote.id}:expires:${quote.validUntil!.toISOString()}`,message:`${quote.reference}: your quotation expires at ${quote.validUntil!.toISOString()}. Review it in your account if you wish to proceed within validity.`,path:"/en/account/quotations"});
  });
  const stocks=await db.inventory.findMany({include:{variant:{include:{product:true}}}});
  for(const stock of stocks){
    const available=new Decimal(stock.quantityOnHand.toString()).minus(stock.quantityReserved.toString()),low=available.lte(stock.lowStockThreshold.toString());
    await db.storeSetting.upsert({where:{key_locale:{key:`operations.stock.${stock.id}`,locale:"EN"}},create:{key:`operations.stock.${stock.id}`,locale:"EN",public:false,value:{variantId:stock.variantId,available:available.toString(),reviewRequired:low}},update:{value:{variantId:stock.variantId,available:available.toString(),reviewRequired:low}}});
    if(low&&settings.staffAlertsEnabled)await db.$transaction(tx=>enqueueNotification(tx,{email:settings.email,event:"LOW_STOCK",key:`${stock.id}:low:${stock.version}`,message:`${stock.variant.product.name} (${stock.variant.sku}): ${available} available. Review physical stock and replenishment.`,path:"/admin/inventory"}));
  }
  const lastSms=await db.notification.findFirst({where:{channel:"SMS"},orderBy:{updatedAt:"desc"},select:{status:true,updatedAt:true}});
  await db.storeSetting.upsert({where:{key_locale:{key:"jobs.smsHealth",locale:"EN"}},create:{key:"jobs.smsHealth",locale:"EN",public:false,value:{configured:smsGatewayReady(),lastResult:lastSms?.status??"NO_MESSAGES",checkedAt:new Date().toISOString(),deliveryConfirmed:false}},update:{value:{configured:smsGatewayReady(),lastResult:lastSms?.status??"NO_MESSAGES",checkedAt:new Date().toISOString(),deliveryConfirmed:false}}});
  const delivery = await drainNotifications(3);
  return Response.json({ scanned, ...delivery, timezone: settings.timezone }, { headers: { "cache-control": "no-store" } });
}
