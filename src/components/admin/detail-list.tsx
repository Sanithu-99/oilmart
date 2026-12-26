import { detailRows } from "@/lib/admin/labels";

export function DetailList({ value }: { value: unknown }) {
  const rows = detailRows(value);
  if (!rows.length) return null;
  return <dl className="admin-detail-list">{rows.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>;
}
