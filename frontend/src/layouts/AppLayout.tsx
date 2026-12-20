import {useState} from "react";
import {NavLink,Outlet} from "react-router-dom";
import {Package,LayoutDashboard,CalendarDays,ClipboardList,Layers,MapPin,Users,BarChart3,LogOut,Wrench,ListOrdered} from "lucide-react";
import type {User} from "../types/auth";
import {api} from "../services/api";
import {Alert} from "../components/ui";
import {errorMessage,secondary} from "../components/helpers";
export default function AppLayout({user,onLogout}:{user:User;onLogout:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const links=[{name:"Overview",to:"/dashboard",Icon:LayoutDashboard},{name:"Equipment",to:"/equipment",Icon:Package},{name:"Reservations",to:"/reservations",Icon:CalendarDays},{name:"Waitlist",to:"/waitlist",Icon:ListOrdered},{name:"Loans",to:"/loans",Icon:ClipboardList},
 ...(user.role!=="member"?[{name:"Damage follow-up",to:"/follow-ups",Icon:Wrench}]:[]),
 ...(user.role==="admin"?[{name:"Categories",to:"/categories",Icon:Layers},{name:"Locations",to:"/locations",Icon:MapPin},{name:"Users",to:"/users",Icon:Users},{name:"Reports",to:"/reports",Icon:BarChart3}]:[])];
 async function logout(){setBusy(true);setError("");try{await api.post("/auth/logout");onLogout()}catch(e){setError(errorMessage(e))}finally{setBusy(false)}}
 return <div className="min-h-screen bg-slate-100 lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
 <aside className="bg-slate-950 text-white px-4 py-5 lg:h-screen lg:sticky lg:top-0 lg:overflow-y-auto">
 <div className="flex gap-3 items-center px-3 mb-7"><div className="bg-sky-500 rounded-lg p-2"><Package size={24}/></div><div><b className="tracking-tight text-lg">The Kit Cage</b><p className="text-slate-400 text-xs">Equipment management</p></div></div>
 <nav className="flex flex-wrap lg:flex-col gap-1" aria-label="Main navigation">{links.map(({name,to,Icon})=><NavLink key={to} to={to} className={({isActive})=>"flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium "+(isActive?"bg-sky-700 text-white":"text-slate-300 hover:bg-slate-800")}><Icon size={19}/>{name}</NavLink>)}</nav>
 </aside><div className="min-w-0"><header className="bg-white border-b border-slate-200 flex items-center justify-end flex-wrap gap-4 px-5 sm:px-8 py-3"><div className="text-right"><p className="font-semibold">{user.full_name}</p><p className="capitalize text-xs text-slate-500">{user.role}</p></div><button type="button" className={secondary+" flex items-center gap-2"} disabled={busy} onClick={()=>void logout()}><LogOut size={16}/> Sign out</button></header><main className="max-w-[1500px] mx-auto p-4 sm:p-8"><Alert error={error}/><Outlet/></main></div></div>
}
