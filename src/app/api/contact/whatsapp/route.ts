import { getBusinessSettings } from "@/features/business/settings";
export async function GET(request:Request){
 const text=new URL(request.url).searchParams.get("text")??"";
 if(text.length>8000)return new Response("Message is too long",{status:400});
 const settings=await getBusinessSettings();
 const target=new URL(`https://wa.me/${settings.phone.slice(1)}`);target.searchParams.set("text",text);
 return Response.redirect(target,302);
}
