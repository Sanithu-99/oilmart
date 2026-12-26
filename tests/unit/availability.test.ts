import { it,expect } from "vitest";
import { publicAvailability } from "@/features/catalog/availability";
const stock={onHand:"10",reserved:"1",threshold:"2",minimum:"1",price:100000n,preorders:false,known:true};
it.each([
 [{},"IN_STOCK"],
 [{onHand:"3"},"LOW_STOCK"],
 [{onHand:"1"},"OUT_OF_STOCK"],
 [{onHand:"0",reserved:"0",preorders:true},"PREORDER_AVAILABLE"],
 [{price:0n},"CONFIRMATION_REQUIRED"],
 [{known:false},"CONFIRMATION_REQUIRED"],
] as const)("derives an honest public availability state for row %#",(change,expected)=>{expect(publicAvailability({...stock,...change})).toBe(expected);});
it("does not offer a fractional packaged remainder below the minimum purchase",()=>{expect(publicAvailability({...stock,onHand:"0.4",reserved:"0"})).toBe("CONFIRMATION_REQUIRED");expect(publicAvailability({...stock,onHand:"0.4",reserved:"0",minimum:"0.001"})).toBe("LOW_STOCK");});
