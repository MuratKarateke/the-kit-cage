import {useEffect,useState,useCallback} from "react";
import axios from "axios";
import {api} from "../services/api";
export const field="w-full border border-slate-300 bg-white rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-600";
export const primary="rounded-lg bg-slate-900 text-white px-4 py-2.5 font-semibold hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed";
export const secondary="rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed";
const dateFormatter=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Istanbul",dateStyle:"medium",timeStyle:"short"});
export function formatDate(value:string|null|undefined){return value?dateFormatter.format(new Date(value)):"—"}
export function localDate(value:Date){return new Date(value.getTime()+3*3600000).toISOString().slice(0,16)}
export function isoDate(value:string){return new Date(value+"+03:00").toISOString()}
export function errorMessage(e:unknown){
 if(axios.isAxiosError(e)){
  const data=e.response?.data;
  const conflict=data?.conflict;
  const base=data?.message||data?.error||e.message;
  if(conflict && typeof conflict==="object"){
   if(conflict.borrower) return `${base}. Loan #${conflict.id}; out ${formatDate(conflict.out_at)}, due ${formatDate(conflict.due_at)}.`;
   return `${base} ${conflict.type==="open_loan"?"Loan":"Reservation"} #${conflict.id}: ${formatDate(conflict.start_at)} – ${formatDate(conflict.end_at)}.`;
  }
  return typeof base==="string"?base:e.message;
 }
 return e instanceof Error?e.message:"Unexpected error.";
}
export function useResource<T>(path:string,key:string){
 const [revision,setRevision]=useState(0);
 const [result,setResult]=useState<{path:string;key:string;revision:number;data:T|null;error:string}|null>(null);
 const refresh=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{let active=true;const controller=new AbortController();
  api.get(path,{signal:controller.signal}).then(r=>{if(active)setResult({path,key,revision,data:r.data[key] as T,error:""})}).catch(e=>{if(active)setResult({path,key,revision,data:null,error:errorMessage(e)})});
  return()=>{active=false;controller.abort()};
 },[path,key,revision]);
 const current=result?.path===path&&result.key===key;
 const loading=!current||result.revision!==revision;
 return {data:current?result.data:null,loading,error:loading?"":result.error,refresh};
}
export function useAction(onSuccess:()=>void){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 async function run(fn:()=>Promise<unknown>,msg="Saved successfully."){setBusy(true);setError("");setMessage("");try{await fn();setMessage(msg);onSuccess();return true}catch(e){setError(errorMessage(e));return false}finally{setBusy(false)}}
 return {busy,error,message,run};
}
