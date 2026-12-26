import { ManagedPolicy, policyMetadata } from "@/components/storefront/managed-policy";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}) {return policyMetadata("returns",(await params).locale,"Returns Policy");}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <ManagedPolicy policy="returns" locale={(await params).locale} title="Returns Policy"/>;
}
