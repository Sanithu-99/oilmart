import {beforeEach,describe,expect,it,vi} from "vitest";
import Decimal from "decimal.js";
import references from "@/lib/catalog/supplier-retail-matches.json";
const m=vi.hoisted(()=>({cart:{findFirst:vi.fn()},promotion:{findMany:vi.fn()},productVariant:{findFirst:vi.fn()},cartItem:{findUnique:vi.fn(),upsert:vi.fn()}}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db/client",()=>({db:m}));
import {addCartItem,getCart} from "@/features/cart/service";
const sku=Object.entries(references).find(([,entry])=>entry.sourceKey==="vic-2024-04-25"&&entry.aliases.includes("C-110"))![0];
function fixture(override:bigint|null=null,name="Default"){
  const product={id:"p",sku,name:"VIC C-110",slug:"vic-c110",standardPriceMinor:0n,loyaltyPriceMinor:null,categoryId:"filters",brand:{name:"VIC",showPrices:true},images:[]};
  const variant={id:"v",productId:"p",sku:`${sku}-DEFAULT`,name,priceOverrideMinor:override,loyaltyPriceMinor:null,minQuantity:new Decimal(1),quantityStep:new Decimal(1),inventory:{quantityOnHand:new Decimal(10),quantityReserved:new Decimal(0)}};
  return {product,variant,cart:{id:"cart",customerId:null,currency:"LKR",items:[{id:"line",productId:"p",variantId:"v",quantity:new Decimal(2),product,variant}]}};
}
beforeEach(()=>{vi.resetAllMocks();m.promotion.findMany.mockResolvedValue([]);m.cartItem.findUnique.mockResolvedValue(null);});
describe("trusted cart source retail",()=>{
  it("reprices current cart totals from the same exact source used by the storefront",async()=>{
    const f=fixture();m.cart.findFirst.mockResolvedValue(f.cart);
    const cart=await getCart({guestTokenHash:"guest"});
    expect(cart.totalMinor).toBe("374000");expect(cart.items[0]!.standardUnitPriceMinor).toBe("187000");expect(cart.hasUnavailablePrices).toBe(false);
  });
  it("allows adding an exactly source-priced default variant",async()=>{
    const f=fixture();m.cart.findFirst.mockResolvedValue(f.cart);m.productVariant.findFirst.mockResolvedValue({...f.variant,product:f.product});
    await addCartItem({guestTokenHash:"guest"},"v","1");expect(m.cartItem.upsert).toHaveBeenCalled();
  });
  it("preserves an explicit owner variant price instead of the historical reference",async()=>{
    const f=fixture(250000n);m.cart.findFirst.mockResolvedValue(f.cart);
    expect((await getCart({guestTokenHash:"guest"})).totalMinor).toBe("500000");
  });
  it.each([[0n,"Default"],[null,"2-pack"]] as const)("blocks an explicit unavailable or unverified-pack variant",async(override,name)=>{
    const f=fixture(override,name);m.productVariant.findFirst.mockResolvedValue({...f.variant,product:f.product});
    await expect(addCartItem({guestTokenHash:"guest"},"v","1")).rejects.toThrow("confirm");expect(m.cartItem.upsert).not.toHaveBeenCalled();
  });
});
