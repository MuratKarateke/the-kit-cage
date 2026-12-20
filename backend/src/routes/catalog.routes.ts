import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth,requireRole } from "../middlewares/auth";
import { id,str,fail } from "../services/rules";

function catalog(table: "category" | "location") {
  const r=Router();
  r.use(requireAuth);
  r.get("/",async(_req,res)=>{res.json({records:(await pool.query(`SELECT id,name FROM ${table} ORDER BY name`)).rows});});
  r.post("/",requireRole("admin"),async(req,res)=>{
    res.status(201).json({record:(await pool.query(`INSERT INTO ${table}(name) VALUES($1) RETURNING id,name`,[str(req.body?.name,100)])).rows[0]});
  });
  r.patch("/:id",requireRole("admin"),async(req,res)=>{
    const record=(await pool.query(`UPDATE ${table} SET name=$1 WHERE id=$2 RETURNING id,name`,[str(req.body?.name,100),id(req.params.id)])).rows[0];
    if(!record) fail(404,"RECORD_NOT_FOUND");
    res.json({record});
  });
  r.delete("/:id",requireRole("admin"),async(req,res)=>{
    const result=await pool.query(`DELETE FROM ${table} WHERE id=$1 RETURNING id`,[id(req.params.id)]);
    if(!result.rowCount) fail(404,"RECORD_NOT_FOUND");
    res.status(204).end();
  });
  return r;
}
export const categoriesRoutes=catalog("category");
export const locationsRoutes=catalog("location");
