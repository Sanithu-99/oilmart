import { itemCodeLabel } from "@/lib/catalog/item-code";

export function ItemCode({ code, locale }: { code?: string | null; locale: string }) {
  return code ? <p className="item-code">{itemCodeLabel(locale)}: <strong>{code}</strong></p> : null;
}
