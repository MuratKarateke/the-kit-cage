import {useState} from "react";
import type {FormEvent} from "react";
import {api} from "../services/api";
import type {RecordName} from "../types/domain";
import {Alert,Heading,Panel,Table,Loading} from "../components/ui";
import {field,primary,secondary,useResource,useAction} from "../components/helpers";
export default function Catalog({resource}:{resource:"categories"|"locations"}){
 const records=useResource<RecordName[]>("/"+resource,"records"),action=useAction(records.refresh);
 const [name,setName]=useState(""),[editing,setEditing]=useState<number|null>(null);
 const title=resource==="categories"?"Categories":"Locations",single=resource==="categories"?"category":"location";
 async function save(e:FormEvent){e.preventDefault();if(await action.run(()=>editing?api.patch("/"+resource+"/"+editing,{name}):api.post("/"+resource,{name}))){setName("");setEditing(null)}}
 return <><Heading title={title}/><Alert {...action}/><Panel title={(editing?"Edit ":"Add ")+single}><form className="flex flex-wrap items-center gap-3" onSubmit={save}><input aria-label={single+" name"} className={field+" flex-1 min-w-40"} required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/><button className={primary} disabled={action.busy}>Save</button>{editing&&<button type="button" className={secondary} onClick={()=>{setEditing(null);setName("")}}>Cancel</button>}</form></Panel><Panel><Loading {...records}/><Table headers={["Name","Actions"]} empty={!records.data?.length}>{records.data?.map(r=><tr key={r.id}><td>{r.name}</td><td><div className="flex gap-2"><button className={secondary} onClick={()=>{setEditing(r.id);setName(r.name)}}>Edit</button><button className={secondary+" text-red-700"} disabled={action.busy} onClick={()=>{if(confirm("Delete "+r.name+"?"))void action.run(()=>api.delete("/"+resource+"/"+r.id),"Deleted.")}}>Delete</button></div></td></tr>)}</Table></Panel></>
}
