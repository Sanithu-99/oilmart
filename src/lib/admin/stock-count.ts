/** Products added from a price list have no stock figure until someone enters one. */
export function stockNotCounted(technicalSpecs: unknown, inventoryUpdatedAt: Date) {
  const specs = (technicalSpecs ?? {}) as Record<string, unknown>;
  return specs["Stock confirmation required"] === true && inventoryUpdatedAt.getTime() <= new Date(String(specs["Stock review timestamp"])).getTime();
}
