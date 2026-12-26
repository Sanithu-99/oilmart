"use client";
import { useState } from "react";
export function CopyAccountNumber({value}:{value:string}){
 const [status,setStatus]=useState("");
 return <div><button type="button" className="text-link" onClick={async()=>{try{await navigator.clipboard.writeText(value);setStatus("Account number copied.");}catch{setStatus("Select and copy the account number above.");}}}>Copy account number</button><span className="block text-sm" role="status">{status}</span></div>;
}
