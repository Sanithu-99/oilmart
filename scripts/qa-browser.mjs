// Run only against scripts/qa-isolated.mjs + a locally built server on port 3100.
import { chromium } from "@playwright/test";
import { readFile,mkdir,writeFile } from "node:fs/promises";
const base="http://127.0.0.1:3100",directory="docs/update-2026-12-01/screenshots";
const credentials=JSON.parse(await readFile("tmp/qa-credentials.json","utf8"));
await mkdir(directory,{recursive:true});
const browser=await chromium.launch({headless:true});
const results=[],errors=[];
async function context(scope){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},baseURL:base});
 if(scope){const csrf=await(await ctx.request.get("/api/auth/csrf")).json();await ctx.request.post(`/api/auth/callback/${scope==="admin"?"credentials":"customer-credentials"}`,{form:{csrfToken:csrf.csrfToken,email:credentials[scope],password:credentials.password,json:"true",callbackUrl:`${base}/${scope==="admin"?"admin":"en/account"}`}});const session=await(await ctx.request.get("/api/auth/session")).json();if(!session.user?.id)throw new Error(`QA ${scope} authentication failed`);}
 return ctx;
}
async function check(ctx,path,name,mobile=false){
 const page=await ctx.newPage();if(mobile)await page.setViewportSize({width:390,height:844});
 page.on("pageerror",error=>errors.push({path,error:error.message}));
 const response=await page.goto(path,{waitUntil:"networkidle",timeout:60000});
 const text=await page.locator("body").innerText();
 if(response.status()>=400||/Application error:|Internal Server Error/.test(text))throw new Error(`QA page failed: ${path} (${response.status()})`);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
 if(overflow)errors.push({path,error:"Horizontal overflow",mobile});
 results.push({path,status:response.status(),mobile,overflow});
 if(name)await page.screenshot({path:`${directory}/${name}.png`,fullPage:true,animations:"disabled"});
 await page.close();
}
try{
 const publicContext=await context();
 for(const [path,name]of[["/en","homepage-desktop"],["/en/products","catalogue-desktop"],["/en/contact","contact-desktop"],["/en/collection",null],["/en/payment-information",null],["/en/returns",null],["/en/preorder-policy",null],["/si/contact",null],["/ta/products",null]])await check(publicContext,path,name);
 await check(publicContext,"/en/products","catalogue-mobile",true);await check(publicContext,"/en/contact","contact-mobile",true);
 const denied=await publicContext.request.get("/api/receipts/00000000-0000-0000-0000-000000000000");if(denied.status()!==404)throw new Error("Anonymous receipt access did not fail closed");
 const redirect=await publicContext.request.get("/api/contact/whatsapp?text=QA%20availability",{maxRedirects:0});if(!redirect.headers().location?.startsWith("https://wa.me/94715716717?"))throw new Error("Configured WhatsApp destination mismatch");
 const customer=await context("customer");
 const add=await customer.request.post("/api/cart/items",{data:{variantId:"qa-variant-1",quantity:"1"}});if(add.status()!==201)throw new Error(`QA cart failed: ${await add.text()}`);
 for(const [path,name]of[["/en/checkout","checkout-desktop"],["/en/account/payments","payments-customer"],["/en/account/quotations","quotations-customer"],["/en/account/vehicles","vehicles-customer"],["/en/account/notifications",null],["/en/requests?kind=preorder","preorder-request"]])await check(customer,path,name);
 await check(customer,"/en/checkout","checkout-mobile",true);
 const checkoutPage=await customer.newPage();await checkoutPage.goto(`${base}/en/checkout`);await checkoutPage.getByRole("combobox",{name:"Payment method",exact:true}).selectOption("BANK");await checkoutPage.getByRole("checkbox").check();await checkoutPage.getByRole("button",{name:"Send order request",exact:true}).click();await checkoutPage.waitForURL(/\/en\/account\/orders\//);const orderHref=new URL(checkoutPage.url()).pathname;await checkoutPage.close();
 const admin=await context("admin");
 for(const [path,name]of[["/admin/operations","admin-operations"],["/admin/imports","admin-imports"],["/admin/settings","admin-settings"],["/admin/policies","admin-policies"],["/admin/notifications",null],["/admin/orders",null],["/admin/requests",null],["/admin/customers",null]])await check(admin,path,name);
 const orderReview=await admin.newPage();await orderReview.goto(`${base}/admin/orders`);await orderReview.getByLabel("Note visible to the customer").first().fill("QA fixture physical stock confirmed. No real payment requested.");await orderReview.getByRole("button",{name:"Save order review",exact:true}).first().click();await orderReview.getByRole("option",{name:"Verify actual payment receipt",exact:true}).first().waitFor({state:"attached"});await orderReview.screenshot({path:`${directory}/admin-order-review.png`,fullPage:true,animations:"disabled"});await orderReview.close();
 await check(customer,orderHref,"customer-bank-payment");
 // Stage the supplied source only in the isolated QA database; do not approve/import it.
 const importPage=await admin.newPage();await importPage.goto(`${base}/admin/imports`);await importPage.locator('input[type="file"]').setInputFiles("docs/update-2026-12-01/inventory-staging.json");await importPage.getByRole("button",{name:"Stage for review"}).click();await importPage.getByText("Inventory Summary 01-12-2026.pdf · STAGED · 374 rows").first().waitFor();await importPage.getByText("Inventory Summary 01-12-2026.pdf · STAGED · 374 rows").first().click();await importPage.getByText("Complete import preview",{exact:true}).waitFor();await importPage.screenshot({path:`${directory}/admin-inventory-preview.png`,fullPage:true,animations:"disabled"});await importPage.close();
 await publicContext.close();await customer.close();await admin.close();
}finally{await browser.close();await writeFile("docs/update-2026-12-01/browser-results.json",JSON.stringify({fixture:"Isolated QA data, no production access or live providers",results,errors},null,2));}
if(errors.length)throw new Error(`Browser verification reported ${errors.length} issues; see browser-results.json`);
console.log(`Verified ${results.length} desktop/mobile page views; no runtime errors or horizontal overflow. Screenshots use isolated QA fixture data.`);
