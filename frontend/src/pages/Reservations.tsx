import {useState} from "react";
import {useSearchParams} from "react-router-dom";
import type {FormEvent} from "react";
import type {User} from "../types/auth";
import type {Equipment,Reservation,Waiting} from "../types/domain";
import {api} from "../services/api";
import {Alert,Heading,Panel,Table,Status,Label,Loading} from "../components/ui";
import {field,primary,secondary,formatDate,localDate,isoDate,useResource,useAction} from "../components/helpers";

export function BookingForm({waiting,onSaved}:{waiting:boolean;onSaved:()=>void}){
 const items=useResource<Equipment[]>("/items","items");
 const [params]=useSearchParams();
 const [item,setItem]=useState(()=>params.get("item")??""),[start,setStart]=useState(()=>localDate(new Date())),[end,setEnd]=useState(()=>localDate(new Date(Date.now()+3600000)));
 const action=useAction(onSaved);
 async function submit(e:FormEvent){e.preventDefault();await action.run(()=>api.post(waiting?"/waitlist":"/reservations",{item_id:Number(item),start_at:isoDate(start),end_at:isoDate(end)}),waiting?"Added to the waiting list.":"Reservation requested. A keeper must confirm it.")}
 return <Panel title={waiting?"Join the waiting list":"Request equipment"}><Alert error={action.error} message={action.message}/><Loading loading={items.loading} error={items.error}/><form className="grid gap-4 md:grid-cols-3 items-end" onSubmit={submit}>
 <Label name="Equipment"><select required className={field} value={item} onChange={e=>setItem(e.target.value)}><option value="">Select equipment</option>{items.data?.filter(i=>!i.retired).map(i=><option key={i.id} value={i.id}>{i.code} · {i.name}</option>)}</select></Label>
 <Label name="Start (Istanbul time)"><input required type="datetime-local" className={field} value={start} onChange={e=>setStart(e.target.value)}/></Label>
 <Label name="End (Istanbul time)"><input required type="datetime-local" className={field} value={end} onChange={e=>setEnd(e.target.value)}/></Label>
 <div className="md:col-span-3"><button className={primary} disabled={action.busy}>{waiting?"Join queue":"Request reservation"}</button></div></form></Panel>
}
export default function Reservations({user}:{user:User}){
 const resource=useResource<Reservation[]>("/reservations","reservations");
 const action=useAction(resource.refresh),[filter,setFilter]=useState("all");
 const rows=(resource.data??[]).filter(r=>filter==="all"||r.status===filter);
 return <><Heading title="Reservations" description="Schedule equipment and manage booking requests." actions={<button className={secondary} onClick={resource.refresh}>Refresh</button>}/>
 {user.role==="member"&&<BookingForm waiting={false} onSaved={resource.refresh}/>}
 <Panel title={user.role==="member"?"My reservations":"All reservations"}><Alert error={action.error} message={action.message}/><Loading loading={resource.loading} error={resource.error}/>
 <div className="max-w-xs mb-4"><Label name="Status"><select className={field} value={filter} onChange={e=>setFilter(e.target.value)}>{["all","pending","confirmed","fulfilled","cancelled"].map(s=><option key={s}>{s}</option>)}</select></Label></div>
 <Table headers={["Equipment",...(user.role!=="member"?["Member"]:[]),"Start","End","Status","Actions"]} empty={!rows.length}>{rows.map(r=><tr key={r.id}><td><b>{r.code}</b><br/>{r.item_name}</td>{user.role!=="member"&&<td>{r.member_name}</td>}<td>{formatDate(r.start_at)}</td><td>{formatDate(r.end_at)}</td><td><Status value={r.status}/></td><td><div className="flex gap-2 flex-wrap">{user.role==="keeper"&&r.status==="pending"&&<button className={primary} disabled={action.busy} onClick={()=>void action.run(()=>api.patch("/reservations/"+r.id+"/confirm"),"Booking confirmed.")}>Confirm</button>}{user.role!=="admin"&&["pending","confirmed"].includes(r.status)&&<button className={secondary} disabled={action.busy} onClick={()=>{if(window.confirm("Cancel this reservation?"))void action.run(()=>api.patch("/reservations/"+r.id+"/cancel"),"Booking cancelled.")}}>Cancel</button>}</div></td></tr>)}</Table></Panel></>
}
export function Waitlist({user}:{user:User}){
 const resource=useResource<Waiting[]>("/waitlist","records"),action=useAction(resource.refresh),rows=resource.data??[];
 return <><Heading title="Waiting list" description="Queue for an unavailable booking window. Up to three members per item." actions={<button className={secondary} onClick={resource.refresh}>Refresh</button>}/>
 {user.role==="member"&&<BookingForm waiting onSaved={resource.refresh}/>}
 <Panel><Alert error={action.error} message={action.message}/><Loading loading={resource.loading} error={resource.error}/>
 <Table headers={["Position","Equipment",...(user.role!=="member"?["Member"]:[]),"Requested start","Requested end","Actions"]} empty={!rows.length}>{rows.map(r=><tr key={r.id}><td className="font-bold">{r.position}</td><td><b>{r.code}</b><br/>{r.item_name}</td>{user.role!=="member"&&<td>{r.member_name}</td>}<td>{formatDate(r.wanted_start)}</td><td>{formatDate(r.wanted_end)}</td><td><div className="flex gap-2 flex-wrap">{user.role==="keeper"&&r.position===1&&<button className={primary} disabled={action.busy} onClick={()=>void action.run(()=>api.patch("/waitlist/"+r.id+"/promote"),"Confirmed reservation created.")}>Promote</button>}{user.role!=="admin"&&<button className={secondary} disabled={action.busy} onClick={()=>{if(window.confirm("Remove this queue entry?"))void action.run(()=>api.delete("/waitlist/"+r.id),"Removed from queue.")}}>Remove</button>}</div></td></tr>)}</Table></Panel></>
}
