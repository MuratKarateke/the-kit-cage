import {Link} from "react-router-dom";
import type {User} from "../types/auth";
import type {Equipment,Reservation,Loan} from "../types/domain";
import {Heading,Panel,Loading,Table,Status} from "../components/ui";
import {formatDate,useResource} from "../components/helpers";
export default function Dashboard({user}:{user:User}){
 const equipment=useResource<Equipment[]>("/items","items"),reservations=useResource<Reservation[]>("/reservations","reservations"),loans=useResource<Loan[]>("/loans","loans");
 const items=equipment.data??[],bookings=reservations.data??[],history=loans.data??[];
 const cards=[{label:"Available equipment",value:items.filter(i=>!i.retired&&!i.maintenance&&i.current_status==="in_cage").length,to:"/equipment"},{label:"Pending reservations",value:bookings.filter(r=>r.status==="pending").length,to:"/reservations"},{label:"Open loans",value:history.filter(l=>!l.returned_at).length,to:"/loans"},{label:"Overdue loans",value:history.filter(l=>l.status==="overdue").length,to:"/loans"}];
 return <><Heading title={"Welcome, "+user.full_name.split(" ")[0]} description="Your equipment management overview."/><Loading loading={equipment.loading||reservations.loading||loans.loading} error={equipment.error||reservations.error||loans.error}/><div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">{cards.map(c=><Link className="bg-white border border-slate-200 hover:border-sky-500 rounded-xl shadow-sm p-5" key={c.label} to={c.to}><p className="text-sm text-slate-600">{c.label}</p><p className="text-3xl font-bold mt-3">{c.value}</p></Link>)}</div>
 <Panel title={user.role==="member"?"My upcoming reservations":"Upcoming reservations"}><Table headers={["Equipment","Member","Start","End","Status"]} empty={!bookings.filter(r=>["pending","confirmed"].includes(r.status)&&new Date(r.end_at)>new Date()).length}>{bookings.filter(r=>["pending","confirmed"].includes(r.status)&&new Date(r.end_at)>new Date()).slice(0,8).map(r=><tr key={r.id}><td>{r.code} · {r.item_name}</td><td>{r.member_name}</td><td>{formatDate(r.start_at)}</td><td>{formatDate(r.end_at)}</td><td><Status value={r.status}/></td></tr>)}</Table></Panel>
 <Panel title={user.role==="member"?"My outstanding loans":"Outstanding loans"}><Table headers={["Equipment","Borrower","Due","Status"]} empty={!history.some(l=>!l.returned_at)}>{history.filter(l=>!l.returned_at).slice(0,8).map(l=><tr key={l.id}><td>{l.code} · {l.item_name}</td><td>{l.borrower}</td><td>{formatDate(l.due_at)}</td><td><Status value={l.status}/></td></tr>)}</Table></Panel></>
}
