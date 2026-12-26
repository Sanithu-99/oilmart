import { ManagedPolicy, policyMetadata } from "@/components/storefront/managed-policy";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}) {return policyMetadata("terms",(await params).locale,"Terms and Conditions");}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <ManagedPolicy policy="terms" locale={(await params).locale} title="Terms and Conditions"/>;
}
