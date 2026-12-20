import { Router } from "express";
import bcrypt from "bcryptjs";
import { pool } from "../config/database";
import { requireAuth,requireRole } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";
import { id,str,tx,fail } from "../services/rules";
const router=Router();router.use(requireAuth,requireRole("admin"));
const columns="id,username,full_name,role,active,created_at";
function role(value:unknown){if(value!=="admin"&&value!=="keeper"&&value!=="member")fail(400,"INVALID_ROLE");return value;}
function password(value:unknown){if(typeof value!=="string"||value.length<12||Buffer.byteLength(value,"utf8")>72) fail(400,"INVALID_PASSWORD","Use 12 or more characters and at most 72 UTF-8 bytes.");return value;}
function username(value:unknown){const name=str(value,80);if(!/^[a-zA-Z0-9_.-]+$/.test(name))fail(400,"INVALID_USERNAME");return name;}
router.get("/",async(_req,res)=>{res.json({users:(await pool.query("SELECT "+columns+" FROM app_user ORDER BY username")).rows});});
router.post("/",async(req,res)=>{
 const b=req.body??{};
 const user=(await pool.query("INSERT INTO app_user(username,full_name,role,password_hash) VALUES($1,$2,$3,$4) RETURNING "+columns,[username(b.username),str(b.full_name,150),role(b.role),await bcrypt.hash(password(b.password),12)])).rows[0];
 res.status(201).json({user});
});
router.patch("/:id",async(req,res)=>{
 const actor=res.locals.user as AuthUser, uid=id(req.params.id),b=req.body??{};
 if(!b||typeof b!=="object"||Array.isArray(b)||!Object.keys(b).length||Object.keys(b).some(k=>!["full_name","active","role","password"].includes(k)))fail(400,"INVALID_INPUT");
 if(b.active!==undefined&&typeof b.active!=="boolean")fail(400,"INVALID_INPUT");
 const newRole=b.role===undefined?null:role(b.role),newName=b.full_name===undefined?null:str(b.full_name,150),hash=b.password===undefined?null:await bcrypt.hash(password(b.password),12);
 if(actor.id===uid&&(b.active===false||(newRole&&newRole!=="admin")))fail(409,"SELF_ADMIN_PROTECTED");
 const user=await tx(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(203143)");
  const old=(await c.query("SELECT * FROM app_user WHERE id=$1 FOR UPDATE",[uid])).rows[0];
  if(!old)fail(404,"USER_NOT_FOUND");
  if(old.role==="admin"&&old.active&&(b.active===false||(newRole&&newRole!=="admin"))){
   if(!(await c.query("SELECT id FROM app_user WHERE id<>$1 AND role='admin' AND active",[uid])).rowCount)fail(409,"LAST_ADMIN");
  }
  if((b.active===false||(newRole&&newRole!==old.role))&&old.role==="member"&&(await c.query("SELECT id FROM loan WHERE member_id=$1 AND returned_at IS NULL",[uid])).rowCount) fail(409,"MEMBER_HAS_OPEN_LOAN");
  const row=(await c.query("UPDATE app_user SET full_name=COALESCE($2,full_name),active=COALESCE($3,active),role=COALESCE($4,role),password_hash=COALESCE($5,password_hash) WHERE id=$1 RETURNING "+columns,[uid,newName,b.active??null,newRole,hash])).rows[0];
  if(hash||b.active===false||(newRole&&newRole!==old.role)) await c.query("DELETE FROM app_session WHERE sess->>'userId'=$1",[String(uid)]);
  return row;
 });
 res.json({user});
});
export default router;
