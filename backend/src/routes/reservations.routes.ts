import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth,requireRole } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";
import { id,period,tx,lockItem,checkConflict,fail } from "../services/rules";

const router=Router(); router.use(requireAuth);
const query=`SELECT r.*,i.code,i.name AS item_name,u.full_name AS member_name FROM reservation r JOIN item i ON i.id=r.item_id JOIN app_user u ON u.id=r.member_id`;
router.get("/",async(_req,res)=>{
 const u=res.locals.user as AuthUser;
 res.json({reservations:(await pool.query(query+" WHERE ($1::boolean OR r.member_id=$2) ORDER BY r.start_at DESC,r.id DESC",[u.role!=="member",u.id])).rows});
});
router.get("/:id",async(req,res)=>{
 const u=res.locals.user as AuthUser;
 const reservation=(await pool.query(query+" WHERE r.id=$1 AND ($2::boolean OR r.member_id=$3)",[id(req.params.id),u.role!=="member",u.id])).rows[0];
 if(!reservation) fail(404,"RESERVATION_NOT_FOUND"); res.json({reservation});
});
router.post("/",requireRole("member"),async(req,res)=>{
 const u=res.locals.user as AuthUser;
 if(!req.body||typeof req.body!=="object"||Array.isArray(req.body)||Object.keys(req.body).some(k=>!["item_id","start_at","end_at"].includes(k))) fail(400,"INVALID_INPUT");
 const itemId=id(req.body.item_id), {start,end}=period(req.body);
 const reservation=await tx(async c=>{
  await lockItem(c,itemId);
  await checkConflict(c,itemId,start,end);
  return (await c.query("INSERT INTO reservation(item_id,member_id,start_at,end_at,status) VALUES($1,$2,$3,$4,'pending') RETURNING *",[itemId,u.id,start,end])).rows[0];
 });
 res.status(201).json({reservation});
});
router.patch("/:id/confirm",requireRole("keeper"),async(req,res)=>{
 const rid=id(req.params.id);
 const reservation=await tx(async c=>{
  const row=(await c.query("SELECT item_id FROM reservation WHERE id=$1",[rid])).rows[0];
  if(!row) fail(404,"RESERVATION_NOT_FOUND");
  await lockItem(c,row.item_id);
  const r=(await c.query("SELECT * FROM reservation WHERE id=$1 FOR UPDATE",[rid])).rows[0];
  if(!r || r.status!=="pending") fail(409,"INVALID_RESERVATION_STATUS");
  if(new Date(r.end_at).getTime()<=Date.now()) fail(409,"RESERVATION_EXPIRED");
  if(!(await c.query("SELECT id FROM app_user WHERE id=$1 AND role='member' AND active FOR SHARE",[r.member_id])).rowCount) fail(409,"MEMBER_NOT_AVAILABLE");
  await checkConflict(c,r.item_id,r.start_at,r.end_at,rid);
  return (await c.query("UPDATE reservation SET status='confirmed' WHERE id=$1 RETURNING *",[rid])).rows[0];
 });
 res.json({reservation});
});
router.patch("/:id/cancel",requireRole("member","keeper"),async(req,res)=>{
 const u=res.locals.user as AuthUser, rid=id(req.params.id);
 const reservation=await tx(async c=>{
  const initial=(await c.query("SELECT item_id FROM reservation WHERE id=$1 AND ($2::boolean OR member_id=$3)",[rid,u.role==="keeper",u.id])).rows[0];
  if(!initial) fail(404,"RESERVATION_NOT_FOUND");
  await lockItem(c,initial.item_id,true);
  const r=(await c.query("UPDATE reservation SET status='cancelled' WHERE id=$1 AND status IN ('pending','confirmed') AND ($2::boolean OR member_id=$3) RETURNING *",[rid,u.role==="keeper",u.id])).rows[0];
  if(!r) fail(409,"INVALID_RESERVATION_STATUS"); return r;
 });
 res.json({reservation});
});
export default router;
