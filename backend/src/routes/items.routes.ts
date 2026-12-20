import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth,requireRole } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";
import { id,str,note,tx,lockItem,fail } from "../services/rules";
const router=Router(); router.use(requireAuth);
const query=`SELECT v.id,v.code,v.name,v.description,v.category,v.home_location,v.retired,v.current_status,v.due_at,
 i.category_id,i.home_location_id,CASE WHEN $1::boolean THEN v.current_holder ELSE NULL END AS current_holder,
 EXISTS(SELECT 1 FROM follow_up f JOIN loan l ON l.id=f.loan_id WHERE l.item_id=i.id AND f.cleared_at IS NULL) AS maintenance
 FROM v_item_status v JOIN item i ON i.id=v.id`;
router.get("/",async(req,res)=>{
 const user=res.locals.user as AuthUser;
 const search=req.query.search ?? "", category=req.query.category ?? "";
 if(typeof search!=="string"||typeof category!=="string"||search.length>150||category.length>100) fail(400,"INVALID_FILTER");
 const items=(await pool.query(query+` WHERE ($1::boolean OR NOT v.retired)
  AND ($2='' OR v.code ILIKE '%'||$2||'%' OR v.name ILIKE '%'||$2||'%')
  AND ($3='' OR v.category=$3) ORDER BY v.code`,[user.role!=="member",search,category])).rows;
 res.json({items,total:items.length});
});
router.get("/:id",async(req,res)=>{
 const user=res.locals.user as AuthUser;
 const item=(await pool.query(query+" WHERE v.id=$2 AND ($1::boolean OR NOT v.retired)",[user.role!=="member",id(req.params.id)])).rows[0];
 if(!item) fail(404,"ITEM_NOT_FOUND"); res.json({item});
});
router.get("/:id/history",async(req,res)=>{
 const user=res.locals.user as AuthUser, itemId=id(req.params.id), member=user.role==="member";
 const item=(await pool.query(`SELECT id FROM item i WHERE id=$1 AND (NOT $2::boolean OR NOT retired OR EXISTS(
 SELECT 1 FROM loan l WHERE l.item_id=i.id AND l.member_id=$3))`,[itemId,member,user.id])).rows[0];
 if(!item) fail(404,"ITEM_NOT_FOUND");
 const history=(await pool.query(`SELECT l.id,u.full_name AS borrower,l.out_at,l.due_at,l.returned_at,l.return_condition,l.return_note
 FROM loan l JOIN app_user u ON u.id=l.member_id WHERE l.item_id=$1 AND ($2::boolean OR l.member_id=$3) ORDER BY out_at DESC`,[itemId,!member,user.id])).rows;
 res.json({history});
});
function fields(body:any,partial=false) {
 const allowed=["code","name","description","category_id","home_location_id"];
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!allowed.includes(k))) fail(400,"INVALID_INPUT");
 const values:Record<string,unknown>={};
 for(const k of allowed) {
  if(partial&&!Object.hasOwn(body,k)) continue;
  if(k==="description") values[k]=note(body[k]);
  else if(k==="code") { const code=str(body[k],50).toUpperCase(); if(!/^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(code)) fail(400,"INVALID_CODE"); values[k]=code; }
  else if(k==="name") values[k]=str(body[k],150);
  else values[k]=id(body[k]);
 }
 if(!Object.keys(values).length) fail(400,"INVALID_INPUT"); return values;
}
async function validateReferences(f:Record<string,unknown>){
 if(f.category_id!==undefined && !(await pool.query("SELECT id FROM category WHERE id=$1",[f.category_id])).rowCount) fail(400,"INVALID_CATEGORY");
 if(f.home_location_id!==undefined && !(await pool.query("SELECT id FROM location WHERE id=$1",[f.home_location_id])).rowCount) fail(400,"INVALID_LOCATION");
}
router.post("/",requireRole("admin"),async(req,res)=>{
 const f=fields(req.body);
 await validateReferences(f);
 const item=(await pool.query("INSERT INTO item(code,name,description,category_id,home_location_id) VALUES($1,$2,$3,$4,$5) RETURNING *",[f.code,f.name,f.description,f.category_id,f.home_location_id])).rows[0];
 res.status(201).json({item});
});
router.patch("/:id",requireRole("admin"),async(req,res)=>{
 const f=fields(req.body,true), keys=Object.keys(f), values=Object.values(f);
 await validateReferences(f);
 const item=(await pool.query(`UPDATE item SET ${keys.map((k,i)=>k+"=$"+(i+1)).join(",")} WHERE id=$${keys.length+1} RETURNING *`,[...values,id(req.params.id)])).rows[0];
 if(!item) fail(404,"ITEM_NOT_FOUND"); res.json({item});
});
router.patch("/:id/retire",requireRole("admin"),async(req,res)=>{
 const itemId=id(req.params.id);
 await tx(async c=>{
  await lockItem(c,itemId,true);
  if((await c.query("SELECT id FROM loan WHERE item_id=$1 AND returned_at IS NULL",[itemId])).rowCount) fail(409,"ITEM_HAS_OPEN_LOAN","Return equipment before retiring.");
  if((await c.query("SELECT id FROM reservation WHERE item_id=$1 AND status IN ('pending','confirmed') AND end_at>NOW()",[itemId])).rowCount) fail(409,"ITEM_HAS_RESERVATIONS","Cancel active reservations before retiring.");
  if((await c.query("SELECT id FROM waitlist WHERE item_id=$1 AND wanted_end>NOW()",[itemId])).rowCount) fail(409,"ITEM_HAS_WAITLIST","Clear active waiting entries before retiring.");
  await c.query("UPDATE item SET retired=true WHERE id=$1",[itemId]);
 });
 res.json({id:itemId,message:"Equipment retired successfully."});
});
export default router;
