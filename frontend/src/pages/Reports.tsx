import type {Monthly} from "../types/domain";
import {Heading,Panel,Table,Loading,Status} from "../components/ui";
import {formatDate,secondary,useResource} from "../components/helpers";
import {OverdueTable} from "./Loans";
interface Out {loan_id:number;code:string;item_name:string;borrower:string;out_at:string;due_at:string;is_overdue:boolean}
export default function Reports(){
 const out=useResource<Out[]>("/reports/currently-out","loans"),monthly=useResource<Monthly[]>("/reports/monthly","categories");
 const rows=monthly.data??[],total=rows.reduce((sum,r)=>sum+r.total_loans,0);
 return <><Heading title="Reports" description="Equipment usage and outstanding loans." actions={<button className={secondary} onClick={()=>{out.refresh();monthly.refresh()}}>Refresh reports</button>}/>
 <Panel title="Loans this calendar month"><Loading loading={monthly.loading} error={monthly.error}/><p className="text-4xl font-bold mb-1">{total}</p><p className="text-slate-500 mb-5">Total checkouts · Istanbul time</p><div className="grid gap-4">{rows.map(r=><div key={r.category_id}><div className="flex justify-between text-sm font-medium mb-1"><span>{r.category}</span><span>{r.total_loans}</span></div><div className="h-3 rounded bg-slate-100"><div className="h-full bg-sky-600 rounded" style={{width:(total?r.total_loans/total*100:0)+"%"}}/></div></div>)}</div></Panel>
 <Panel title="Currently checked out"><Loading loading={out.loading} error={out.error}/><Table headers={["Equipment","Borrower","Out","Due","Status"]} empty={!out.data?.length}>{out.data?.map(l=><tr key={l.loan_id}><td><b>{l.code}</b><br/>{l.item_name}</td><td>{l.borrower}</td><td>{formatDate(l.out_at)}</td><td>{formatDate(l.due_at)}</td><td><Status value={l.is_overdue?"overdue":"active"}/></td></tr>)}</Table></Panel><OverdueTable/></>
}
