import Decimal from "decimal.js";
export const availabilityLabels={IN_STOCK:"In Stock",LOW_STOCK:"Low Stock",OUT_OF_STOCK:"Out of Stock",PREORDER_AVAILABLE:"Pre-Order Available",CONFIRMATION_REQUIRED:"Availability Confirmation Required"} as const;
export type PublicAvailability=keyof typeof availabilityLabels;
export function publicAvailability(input:{onHand:string;reserved:string;threshold:string;minimum:string;price:bigint;preorders:boolean;known:boolean}):PublicAvailability{
 if(!input.known)return "CONFIRMATION_REQUIRED";
 const available=new Decimal(input.onHand).minus(input.reserved);
 if(available.lte(0))return input.preorders?"PREORDER_AVAILABLE":"OUT_OF_STOCK";
 if(input.price<=0n||available.lt(input.minimum))return "CONFIRMATION_REQUIRED";
 return available.lte(input.threshold)?"LOW_STOCK":"IN_STOCK";
}
