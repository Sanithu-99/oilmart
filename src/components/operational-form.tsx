"use client";
import { useActionState } from "react";
export function OperationalForm({action,children,className}:{action:(form:FormData)=>Promise<void>;children:React.ReactNode;className?:string}){
 const [state,submit,pending]=useActionState<{error?:string;message?:string},FormData>(async(_previous,form)=>{
  try{await action(form);return {message:"Saved. Review the updated record before another change."};}
  catch{return {error:"Could not save. Check required fields, eligibility and permissions, then reload the latest record and retry."};}
 },{});
 return <form action={submit} className={className} onReset={event=>event.preventDefault()} aria-busy={pending}><fieldset disabled={pending} className="contents">{children}</fieldset>{pending&&<p role="status">Saving…</p>}{state.error&&<p role="alert" className="request-error">{state.error}</p>}{state.message&&<p role="status">{state.message}</p>}</form>;
}
