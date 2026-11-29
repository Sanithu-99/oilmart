export function RetailPriceNote({ date }: { date?: string }) {
  if (!date) return null;
  return <p className="price-change-notice" lang="en">Retail price list dated <time dateTime={date}>{new Intl.DateTimeFormat("en-LK", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))}</time>.</p>;
}
