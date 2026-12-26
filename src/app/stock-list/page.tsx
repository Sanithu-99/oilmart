import { redirect } from "next/navigation";

export default async function StockListRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["q", "category", "brand", "availability", "sort"]) {
    const value = query[key];
    if (typeof value === "string") params.set(key, value);
  }
  redirect(`/en/stock-list${params.size ? `?${params}` : ""}`);
}
