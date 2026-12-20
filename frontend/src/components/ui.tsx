import type {ReactNode} from "react";
import {Children,useState} from "react";
export function Alert({error,message}:{error?:string;message?:string}){return <>{error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 text-red-800 p-3 mb-4">{error}</p>}{message&&<p role="status" className="rounded-lg border border-green-200 bg-green-50 text-green-800 p-3 mb-4">{message}</p>}</>}
export function Heading({title,description,actions}:{title:string;description?:string;actions?:ReactNode}){return <div className="flex flex-wrap items-center justify-between gap-4 mb-6"><div><h1 className="text-3xl font-bold tracking-tight">{title}</h1>{description&&<p className="text-slate-500 mt-1">{description}</p>}</div>{actions}</div>}
export function Panel({children,title}:{children:ReactNode;title?:string}){return <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-6 mb-5">{title&&<h2 className="font-bold text-lg mb-4">{title}</h2>}{children}</section>}
export function Table({headers,children,empty=false}:{headers:string[];children:ReactNode;empty?:boolean}){
 const [page,setPage]=useState(1),rows=Children.toArray(children),pageSize=25;
 const pages=Math.max(1,Math.ceil(rows.length/pageSize)),current=Math.min(page,pages);
 if(empty||!rows.length)return <p className="text-slate-500 py-4">No records found.</p>;
 return <><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr>{headers.map(h=><th key={h} scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">{h}</th>)}</tr></thead><tbody className="[&_td]:px-3 [&_td]:py-4 [&_tr]:border-b [&_tr]:border-slate-100">{rows.slice((current-1)*pageSize,current*pageSize)}</tbody></table></div>
 {pages>1&&<div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm"><span className="text-slate-500">{(current-1)*pageSize+1}–{Math.min(current*pageSize,rows.length)} of {rows.length}</span><div className="flex gap-2 items-center"><button type="button" className="rounded border px-3 py-2 disabled:opacity-40" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button><span>{current} / {pages}</span><button type="button" className="rounded border px-3 py-2 disabled:opacity-40" disabled={current===pages} onClick={()=>setPage(current+1)}>Next</button></div></div>}</>
}
export function Status({value}:{value:string}){
 const tone=["overdue","damaged"].includes(value)?"bg-red-100 text-red-800":["confirmed","in_cage","ok","active","returned","cleared"].includes(value)?"bg-emerald-100 text-emerald-800":["pending","maintenance","checked_out"].includes(value)?"bg-amber-100 text-amber-900":"bg-slate-100 text-slate-700";
 return <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize "+tone}>{value.replaceAll("_"," ")}</span>
}
export function Label({name,children}:{name:string;children:ReactNode}){return <label className="block"><span className="text-sm font-medium block mb-1">{name}</span>{children}</label>}
export function Loading({loading,error}:{loading:boolean;error?:string}){return <>{error&&<Alert error={error}/ >}{loading&&<p role="status" className="text-slate-500 mb-4">Loading…</p>}</>}
