import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth,requireRole } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";
import { id,note,tx,lockItem,fail } from "../services/rules";
export const loanWrites=Router();


loanWrites.post("/checkout",requireAuth,requireRole("keeper"),async(req,res)=>{
 const keeper=res.locals.user as AuthUser, rid=id(req.body?.reservation_id), checkoutNote=note(req.body?.checkout_note);
 const loan=await tx(async c=>{
  const initial=(await c.query("SELECT item_id FROM reservation WHERE id=$1",[rid])).rows[0];
  if(!initial) fail(404,"RESERVATION_NOT_FOUND");
  await lockItem(c,initial.item_id);
  const r=(await c.query("SELECT * FROM reservation WHERE id=$1 FOR UPDATE",[rid])).rows[0];
  if(!r || r.status!=="confirmed") fail(409,"RESERVATION_NOT_CONFIRMED","Only confirmed reservations can be checked out.");
  const open=(await c.query(`SELECT l.id,u.full_name AS borrower,l.out_at,l.due_at FROM loan l JOIN app_user u ON u.id=l.member_id WHERE l.item_id=$1 AND l.returned_at IS NULL`,[r.item_id])).rows[0];
  if(open) fail(409,"ITEM_HAS_OPEN_LOAN","Equipment is still held by "+open.borrower,{type:"open_loan",...open});
  if((await c.query("SELECT f.id FROM follow_up f JOIN loan l ON l.id=f.loan_id WHERE l.item_id=$1 AND f.cleared_at IS NULL",[r.item_id])).rowCount) fail(409,"OPEN_FOLLOW_UP","Damage inspection must be cleared first.");
  if(!(await c.query("SELECT id FROM app_user WHERE id=$1 AND active AND role='member' FOR SHARE",[r.member_id])).rowCount) fail(409,"MEMBER_NOT_AVAILABLE");
  const now=(await c.query("SELECT clock_timestamp() AS time")).rows[0].time as Date;
  if(now < new Date(r.start_at)) fail(409,"RESERVATION_NOT_STARTED","The reserved window has not started.");
  if(now >= new Date(r.end_at)) fail(409,"RESERVATION_EXPIRED","The reserved window has ended.");
  const created=(await c.query(`INSERT INTO loan(item_id,member_id,reservation_id,keeper_out_id,out_at,due_at,checkout_note)
   VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[r.item_id,r.member_id,rid,keeper.id,now,r.end_at,checkoutNote])).rows[0];
  await c.query("UPDATE reservation SET status='fulfilled' WHERE id=$1",[rid]);
  return created;
 });
 res.status(201).json({loan});
});
loanWrites.patch("/:id/checkin",requireAuth,requireRole("keeper"),async(req,res)=>{
 const keeper=res.locals.user as AuthUser, lid=id(req.params.id), condition=req.body?.return_condition, returnNote=note(req.body?.return_note);
 if(condition!=="ok"&&condition!=="damaged") fail(400,"INVALID_CONDITION","Choose ok or damaged.");
 const result=await tx(async c=>{
  const initial=(await c.query("SELECT item_id FROM loan WHERE id=$1",[lid])).rows[0];
  if(!initial) fail(404,"LOAN_NOT_FOUND");
  await lockItem(c,initial.item_id,true);
  const loan=(await c.query("SELECT * FROM loan WHERE id=$1 FOR UPDATE",[lid])).rows[0];
  if(!loan||loan.returned_at!==null) fail(409,"LOAN_ALREADY_RETURNED");
  const returned=(await c.query(`UPDATE loan SET returned_at=GREATEST(clock_timestamp(),out_at+interval '1 microsecond'),keeper_in_id=$2,return_condition=$3,return_note=$4 WHERE id=$1 RETURNING *`,[lid,keeper.id,condition,returnNote])).rows[0];
  const follow_up=condition==="damaged"?(await c.query("INSERT INTO follow_up(loan_id,note,raised_at) VALUES($1,$2,$3) RETURNING *",[lid,returnNote,returned.returned_at])).rows[0]:null;
  return {loan:returned,follow_up};
 });
 res.json(result);
});
export const followUps=Router();
followUps.use(requireAuth,requireRole("keeper","admin"));
followUps.get("/",async(_req,res)=>{
 res.json({records:(await pool.query(`SELECT f.*,l.item_id,i.code,i.name AS item_name,l.return_note,l.return_condition,u.full_name AS cleared_by_name
 FROM follow_up f JOIN loan l ON l.id=f.loan_id JOIN item i ON i.id=l.item_id LEFT JOIN app_user u ON u.id=f.cleared_by
 ORDER BY (f.cleared_at IS NOT NULL),f.raised_at DESC`)).rows});
});
followUps.patch("/:id/clear",requireRole("keeper"),async(req,res)=>{
 const keeper=res.locals.user as AuthUser, fid=id(req.params.id);
 const record=await tx(async c=>{
  const initial=(await c.query("SELECT l.item_id FROM follow_up f JOIN loan l ON l.id=f.loan_id WHERE f.id=$1",[fid])).rows[0];
  if(!initial) fail(404,"FOLLOW_UP_NOT_FOUND");
  await lockItem(c,initial.item_id,true);
  const r=(await c.query("UPDATE follow_up SET cleared_at=clock_timestamp(),cleared_by=$2 WHERE id=$1 AND cleared_at IS NULL RETURNING *",[fid,keeper.id])).rows[0];
  if(!r) fail(409,"FOLLOW_UP_ALREADY_CLEARED"); return r;
 });
 res.json({record});
});
