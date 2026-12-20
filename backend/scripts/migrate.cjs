/* Run from backend/; migrations are append-only. */
require("dotenv").config({quiet:true});
const {Client}=require("pg");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const dir=path.resolve(process.env.MIGRATIONS_DIR||"../database/migrations");
const files=fs.readdirSync(dir).filter(n=>/^\d+_.+\.sql$/.test(n)).sort();
const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5433),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD});
async function main(){
 await c.connect();
 try{
  await c.query("SELECT pg_advisory_lock(49182392)");
  await c.query("CREATE TABLE IF NOT EXISTS schema_migration(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())");
  const applied=new Map((await c.query("SELECT name,checksum FROM schema_migration")).rows.map(r=>[r.name,r.checksum]));
  if(!applied.size && (await c.query("SELECT to_regclass('public.app_user') AS existing")).rows[0].existing) {
   throw new Error("Existing schema without migration records. Back up first and follow docs/DEPLOYMENT.md; automatic baseline is intentionally disabled.");
  }
  for(const name of files){
   const sql=fs.readFileSync(path.join(dir,name),"utf8"),hash=crypto.createHash("sha256").update(sql).digest("hex");
   if(applied.has(name)){if(applied.get(name)!==hash)throw new Error("Migration checksum mismatch: "+name);continue;}
   await c.query("BEGIN");
   try{await c.query(sql);await c.query("INSERT INTO schema_migration(name,checksum) VALUES($1,$2)",[name,hash]);await c.query("COMMIT");console.log("Applied "+name)}catch(e){await c.query("ROLLBACK");throw e}
  }
  console.log("Database migrations up to date.");
 }finally{await c.end()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
