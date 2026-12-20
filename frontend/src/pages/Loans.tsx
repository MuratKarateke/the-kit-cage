import {useState} from "react";
import type {FormEvent} from "react";
import type {User} from "../types/auth";
import type {Loan,Reservation,FollowUp} from "../types/domain";
import {api} from "../services/api";
import {Alert,Heading,Panel,Table,Status,Label,Loading} from "../components/ui";
import {field,primary,secondary,formatDate,useResource,useAction} from "../components/helpers";
export interface Overdue {loan_id:number;code:string;item_name:string;borrower:string;out_at:string;due_at:string;late_by_seconds:number}
export function OverdueTable(){
 const resource=useResource<Overdue[]>("/loans/overdue","loans");
 function late(seconds:number){const minutes=Math.max(0,Math.floor(seconds/60));return Math.floor(minutes/1440)+"d "+Math.floor((minutes%1440)/60)+"h "+minutes%60+"m"}
 return <Panel title="Overdue loans"><Loading loading={resource.loading} error={resource.error}/><Table headers={["Equipment","Borrower","Checked out","Due","Late by"]} empty={!resource.data?.length}>{resource.data?.map(l=><tr key={l.loan_id}><td><b>{l.code}</b><br/>{l.item_name}</td><td>{l.borrower}</td><td>{formatDate(l.out_at)}</td><td>{formatDate(l.due_at)}</td><td className="font-semibold text-red-700">{late(l.late_by_seconds)}</td></tr>)}</Table></Panel>
}
function Checkout({onSaved}:{onSaved:()=>void}){
 const resource=useResource<Reservation[]>("/reservations","reservations");
 const [code,setCode]=useState(""),[note,setNote]=useState("");
 const action=useAction(()=>{resource.refresh();onSaved()});
 const rows=(resource.data??[]).filter(r=>r.status==="confirmed"&&r.code.toLowerCase()===code.trim().toLowerCase());
 return <Panel title="Check out equipment"><Alert error={action.error} message={action.message}/><Loading loading={resource.loading} error={resource.error}/><div className="grid sm:grid-cols-2 gap-3 mb-4"><Label name="Scan or type equipment code"><input className={field} autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} placeholder="e.g. CAM-03"/></Label><Label name="Checkout note (optional)"><input className={field} maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></Label></div>
 <Table headers={["Member","Reserved from","Reserved until","Action"]} empty={!rows.length}>{rows.map(r=><tr key={r.id}><td>{r.member_name}</td><td>{formatDate(r.start_at)}</td><td>{formatDate(r.end_at)}</td><td><button className={primary} disabled={action.busy} onClick={()=>void action.run(()=>api.post("/loans/checkout",{reservation_id:r.id,checkout_note:note}),"Equipment checked out.")}>Check out</button></td></tr>)}</Table></Panel>
}
export default function Loans({user}:{user:User}){
 const resource=useResource<Loan[]>("/loans","loans"),action=useAction(resource.refresh);
 const [selected,setSelected]=useState<Loan|null>(null),[condition,setCondition]=useState(""),[note,setNote]=useState(""),[filter,setFilter]=useState("all"),[search,setSearch]=useState(""),[version,setVersion]=useState(0);
 const rows=(resource.data??[]).filter(l=>(filter==="all"||l.status===filter)&&[l.code,l.item_name,l.borrower].some(v=>v.toLowerCase().includes(search.toLowerCase())));
 async function checkin(e:FormEvent){e.preventDefault();if(!selected)return;if(await action.run(()=>api.patch("/loans/"+selected.id+"/checkin",{return_condition:condition,return_note:note}),"Equipment returned.")){setSelected(null);setVersion(v=>v+1)}}
 return <><Heading title="Loans" description="Track equipment circulation and return history." actions={<button className={secondary} onClick={()=>{resource.refresh();setVersion(v=>v+1)}}>Refresh</button>}/>{user.role==="keeper"&&<Checkout onSaved={()=>{resource.refresh();setVersion(v=>v+1)}}/>}
 {user.role!=="member"&&<OverdueTable key={version}/>}
 <Panel title={user.role==="member"?"My loans":"Loan history"}><Alert error={action.error} message={action.message}/><Loading loading={resource.loading} error={resource.error}/>
 {selected&&<form className="border border-sky-200 rounded-lg bg-sky-50 p-4 mb-4 grid gap-3" onSubmit={checkin}><h3 className="font-bold">Return {selected.code} · {selected.borrower}</h3><Label name="Return condition"><select required className={field} value={condition} onChange={e=>setCondition(e.target.value)}><option value="">Select condition</option><option value="ok">OK</option><option value="damaged">Damaged</option></select></Label><Label name="Return note"><textarea className={field} maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></Label><div className="flex gap-2"><button className={primary} disabled={action.busy}>Confirm return</button><button type="button" className={secondary} onClick={()=>setSelected(null)}>Cancel</button></div></form>}
 <div className="grid sm:grid-cols-2 gap-3 mb-4"><Label name="Search"><input className={field} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Code, equipment or borrower"/></Label><Label name="Status"><select className={field} value={filter} onChange={e=>setFilter(e.target.value)}>{["all","active","overdue","returned"].map(s=><option key={s}>{s}</option>)}</select></Label></div>
 <Table headers={["Equipment","Borrower","Out","Due","Returned","Condition","Status",...(user.role==="member"?[]:["Keeper IDs"]),...(user.role==="keeper"?["Actions"]:[])]} empty={!rows.length}>{rows.map(l=><tr key={l.id}><td><b>{l.code}</b><br/>{l.item_name}</td><td>{l.borrower}</td><td>{formatDate(l.out_at)}</td><td>{formatDate(l.due_at)}</td><td>{formatDate(l.returned_at)}</td><td>{l.return_condition&&<Status value={l.return_condition}/>}<div className="max-w-xs break-words">{l.return_note}</div></td><td><Status value={l.status}/></td>{user.role!=="member"&&<td>{l.keeper_out_id} / {l.keeper_in_id??"—"}</td>}{user.role==="keeper"&&<td>{!l.returned_at&&<button className={secondary} onClick={()=>{setSelected(l);setCondition("");setNote("")}}>Check in</button>}</td>}</tr>)}</Table></Panel></>
}
export function FollowUps({user}:{user:User}){
 const resource=useResource<FollowUp[]>("/follow-ups","records"),action=useAction(resource.refresh),rows=resource.data??[];
 return <><Heading title="Damage follow-up" description="Inspect damaged equipment before its next checkout." actions={<button className={secondary} onClick={resource.refresh}>Refresh</button>}/><Panel><Loading loading={resource.loading} error={resource.error}/><Alert error={action.error} message={action.message}/><Table headers={["Equipment","Damage note","Raised","Cleared","Cleared by","Status","Actions"]} empty={!rows.length}>{rows.map(r=><tr key={r.id}><td><b>{r.code}</b><br/>{r.item_name}</td><td className="max-w-xs break-words">{r.return_note||"—"}</td><td>{formatDate(r.raised_at)}</td><td>{formatDate(r.cleared_at)}</td><td>{r.cleared_by_name||"—"}</td><td><Status value={r.cleared_at?"cleared":"maintenance"}/></td><td>{user.role==="keeper"&&!r.cleared_at&&<button className={primary} disabled={action.busy} onClick={()=>{if(window.confirm("Confirm this equipment has been inspected and is ready to use."))void action.run(()=>api.patch("/follow-ups/"+r.id+"/clear"),"Inspection cleared.")}}>Clear follow-up</button>}</td></tr>)}</Table></Panel></>
}
