import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth,requireRole } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";
import { id,period,tx,lockItem,findConflict,checkConflict,fail } from "../services/rules";
const router=Router();router.use(requireAuth);
router.get("/",async(_req,res)=>{
 const u=res.locals.user as AuthUser;
 const records=(await pool.query(`WITH queue AS (SELECT w.*,row_number() OVER(PARTITION BY item_id ORDER BY created_at,id)::integer AS position
 FROM waitlist w WHERE wanted_end>NOW()) SELECT q.*,i.code,i.name AS item_name,a.full_name AS member_name FROM queue q JOIN item i ON i.id=q.item_id
 JOIN app_user a ON a.id=q.member_id WHERE ($1::boolean OR q.member_id=$2) ORDER BY q.item_id,q.position`,[u.role!=="member",u.id])).rows;
 res.json({records});
});
router.post("/",requireRole("member"),async(req,res)=>{
 const u=res.locals.user as AuthUser, itemId=id(req.body?.item_id),{start,end}=period(req.body);
 const record=await tx(async c=>{
  await lockItem(c,itemId);
  await c.query("DELETE FROM waitlist WHERE item_id=$1 AND wanted_end<=NOW()",[itemId]);
  if(!await findConflict(c,itemId,start,end)) fail(409,"NO_BOOKING_CONFLICT","The window is available. Request a reservation instead.");
  if((await c.query("SELECT id FROM waitlist WHERE item_id=$1 AND member_id=$2",[itemId,u.id])).rowCount) fail(409,"ALREADY_WAITING");
  if((await c.query("SELECT id FROM waitlist WHERE item_id=$1",[itemId])).rows.length>=3) fail(409,"WAITLIST_FULL","At most three members can wait per item.");
  return (await c.query("INSERT INTO waitlist(item_id,member_id,wanted_start,wanted_end) VALUES($1,$2,$3,$4) RETURNING *",[itemId,u.id,start,end])).rows[0];
 });
 res.status(201).json({record});
});
router.delete("/:id",requireRole("member","keeper"),async(req,res)=>{
 const u=res.locals.user as AuthUser, wid=id(req.params.id);
 await tx(async c=>{
  const initial=(await c.query("SELECT item_id FROM waitlist WHERE id=$1 AND ($2::boolean OR member_id=$3)",[wid,u.role==="keeper",u.id])).rows[0];
  if(!initial) fail(404,"WAITLIST_NOT_FOUND");
  await lockItem(c,initial.item_id,true);
  if(!(await c.query("DELETE FROM waitlist WHERE id=$1 AND ($2::boolean OR member_id=$3)",[wid,u.role==="keeper",u.id])).rowCount) fail(404,"WAITLIST_NOT_FOUND");
 });
 res.status(204).end();
});
router.patch("/:id/promote",requireRole("keeper"),async(req,res)=>{
 const wid=id(req.params.id);
 const reservation=await tx(async c=>{
  const initial=(await c.query("SELECT item_id FROM waitlist WHERE id=$1",[wid])).rows[0];
  if(!initial) fail(404,"WAITLIST_NOT_FOUND");
  await lockItem(c,initial.item_id);
  const first=(await c.query("SELECT * FROM waitlist WHERE item_id=$1 AND wanted_end>NOW() ORDER BY created_at,id LIMIT 1 FOR UPDATE",[initial.item_id])).rows[0];
  if(!first||first.id!==wid) fail(409,"WAITLIST_NOT_FIRST","The first active member must be served first.");
  if(!(await c.query("SELECT id FROM app_user WHERE id=$1 AND active AND role='member' FOR SHARE",[first.member_id])).rowCount) fail(409,"MEMBER_NOT_AVAILABLE");
  await checkConflict(c,first.item_id,first.wanted_start,first.wanted_end);
  const row=(await c.query("INSERT INTO reservation(item_id,member_id,start_at,end_at,status) VALUES($1,$2,$3,$4,'confirmed') RETURNING *",[first.item_id,first.member_id,first.wanted_start,first.wanted_end])).rows[0];
  await c.query("DELETE FROM waitlist WHERE id=$1",[wid]);
  return row;
 });
 res.status(201).json({reservation});
});
export default router;
