import { ManagedPolicy, policyMetadata } from "@/components/storefront/managed-policy";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}) {return policyMetadata("privacy",(await params).locale,"Privacy Policy");}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <ManagedPolicy policy="privacy" locale={(await params).locale} title="Privacy Policy"/>;
}
