
import { withItemCode } from "@/lib/catalog/item-code";

type ProductConfirmation = {
  itemCode?: string | null;
  name: string;
  brand?: string | null;
  packSize?: string | null;
};

type InquiryProduct = { itemCode?: string | null; name: string; packSize?: string | null };

type CartOrderItem = {
  itemCode?: string | null;
  name: string;
  sku?: string;
  quantity: string;
  priceAvailable: boolean;
  unitPriceMinor: string;
  lineTotalMinor: string;
};

function lkr(minor: string) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(minor) / 100);
}

export function whatsappUrl(message: string) {
  return `/api/contact/whatsapp?text=${encodeURIComponent(message)}`;
}

function nameWithPack(product: InquiryProduct) {
  if (!product.packSize) return product.name;
  const normalizedName = product.name.toLocaleLowerCase("en").replace(/[^a-z0-9]/g, "");
  const normalizedPack = product.packSize.toLocaleLowerCase("en").replace(/[^a-z0-9]/g, "");
  return normalizedPack && normalizedName.endsWith(normalizedPack) ? product.name : `${product.name} (${product.packSize})`;
}

export function productConfirmationWhatsAppUrl(product: ProductConfirmation) {
  return whatsappUrl(`Hi Saranankara Oil Mart, I am inquiring about availability and today's price for ${withItemCode(nameWithPack(product), product.itemCode)}. Do you have stock at the Dehiwala shop?`);
}

export function inquiryListWhatsAppUrl(products: InquiryProduct[]) {
  const lines = products.slice(0, 5).map((product, index) => `${index + 1}. ${withItemCode(nameWithPack(product), product.itemCode)}`);
  return whatsappUrl([
    "Hi Saranankara Oil Mart,",
    "",
    "Please send me today's price and stock availability for this inquiry list:",
    ...lines,
    "",
    "I would like to collect from the Dehiwala shop or book my own Uber/PickMe courier after verified full payment. Please send a combined quote. Thank you.",
  ].join("\n"));
}

export function deliveryQuoteWhatsAppUrl() {
  return whatsappUrl([
    "Hello Saranankara Oil Mart,",
    "",
    "I would like to arrange my own courier for collection.",
    "My expected collection time is: ",
    "The products I need are: ",
    "",
    "Please confirm readiness and verified full payment before I book and pay my courier. Thank you.",
  ].join("\n"));
}

export function oilMatchWhatsAppUrl() {
  return whatsappUrl([
    "Hello Saranankara Oil Mart,",
    "",
    "I need help choosing the correct oil for my vehicle.",
    "Vehicle make and model: ",
    "Year: ",
    "Engine / fuel type: ",
    "Preferred oil grade (if known): ",
    "",
    "Please recommend a suitable product from your current stock. Thank you.",
  ].join("\n"));
}

export function cartOrderWhatsAppUrl(cart: {
  items: CartOrderItem[];
  totalMinor: string;
  hasUnavailablePrices: boolean;
  paymentMethod?: string;
}) {
  const lines = cart.items.flatMap((item, index) => [
    `${index + 1}. ${item.quantity} × ${withItemCode(item.name, item.itemCode)}`,
    item.priceAvailable ? `   Unit price: ${lkr(item.unitPriceMinor)}` : "   Price: Please confirm",
    item.priceAvailable ? `   Line total: ${lkr(item.lineTotalMinor)}` : null,
    "",
  ]).filter((line): line is string => line !== null);

  const totalLabel = cart.hasUnavailablePrices ? "Priced-item subtotal" : "Order total";
  return whatsappUrl([
    "Hello Saranankara Oil Mart,",
    "",
    "Please check stock and confirm this order request before payment:",
    "",
    ...lines,
    `${totalLabel} (estimate): ${lkr(cart.totalMinor)}`,
    cart.paymentMethod ? `Preferred payment method: ${cart.paymentMethod.replaceAll("_", " ")}` : null,
    "Prices are subject to change. Payment only after stock and final total are confirmed.",
    cart.hasUnavailablePrices ? "Some items require price confirmation." : null,
    "",
    "Please confirm availability and the final total for store pickup. I may arrange my own courier after full payment verification. Thank you.",
  ].filter((line): line is string => line !== null).join("\n"));
}
