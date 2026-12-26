import { ManagedPolicy, policyMetadata } from "@/components/storefront/managed-policy";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}) {return policyMetadata("preorder-policy",(await params).locale,"Pre-Order Policy");}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <ManagedPolicy policy="preorder-policy" locale={(await params).locale} title="Pre-Order Policy"/>;
}
