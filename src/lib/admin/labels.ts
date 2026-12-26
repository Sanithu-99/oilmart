export function orderStatusLabel(status: string) {
  const labels: Record<string, string> = { DRAFT: "New order", PENDING_PAYMENT: "Awaiting payment", AWAITING_MANUAL_VERIFICATION: "Check payment", PAID: "Paid", PROCESSING: "Preparing order", READY_FOR_PICKUP: "Ready for collection", OUT_FOR_DELIVERY: "Out for delivery", COMPLETED: "Completed", CANCELLED: "Cancelled", REFUNDED: "Refunded" };
  return labels[status] ?? status.replaceAll("_", " ").toLowerCase();
}

export function publicationLabel(status: string, subject: "product" | "group" = "product") {
  return ({ DRAFT: "Draft", ACTIVE: subject === "product" ? "For sale" : "Visible", ARCHIVED: "Archived" } as Record<string, string>)[status] ?? status;
}

/** "PENDING_APPROVAL" and "preferredBrand" become "Pending approval" and "Preferred brand". */
export function humanize(value: string) {
  const words = value.replaceAll(/[_-]+/g, " ").replaceAll(/([a-z\d])([A-Z])/g, "$1 $2").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Turns stored JSON into label and value pairs, leaving out empty entries. */
export function detailRows(value: unknown): Array<[string, string]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).filter(([, item]) => item !== null && item !== undefined && item !== "")
    .map(([key, item]) => [humanize(key), typeof item === "object" ? JSON.stringify(item) : typeof item === "boolean" ? item ? "Yes" : "No" : String(item)]);
}
