export function orderStatusLabel(status: string) {
  const labels: Record<string, string> = { DRAFT: "New order", PENDING_PAYMENT: "Awaiting payment", AWAITING_MANUAL_VERIFICATION: "Check payment", PAID: "Paid", PROCESSING: "Preparing order", READY_FOR_PICKUP: "Ready for collection", OUT_FOR_DELIVERY: "Out for delivery", COMPLETED: "Completed", CANCELLED: "Cancelled", REFUNDED: "Refunded" };
  return labels[status] ?? status.replaceAll("_", " ").toLowerCase();
}

export function publicationLabel(status: string, subject: "product" | "group" = "product") {
  return ({ DRAFT: "Draft", ACTIVE: subject === "product" ? "For sale" : "Visible", ARCHIVED: "Archived" } as Record<string, string>)[status] ?? status;
}
