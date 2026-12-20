require("dotenv").config({quiet:true});
const {Client}=require("pg");
const bcrypt=require("bcryptjs");
async function main(){
 const username=process.env.ADMIN_USERNAME,password=process.env.ADMIN_PASSWORD,fullName=process.env.ADMIN_FULL_NAME||"Administrator";
 if(!username||!/^[A-Za-z0-9_.-]{1,80}$/.test(username)||!password||password.length<12||Buffer.byteLength(password)>72||fullName.length>150)throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD (minimum 12 characters, maximum 72 bytes).");
 if(password==="KitCageDemo2026!") throw new Error("Do not use the demo password.");
 const c=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5433),database:process.env.DB_NAME,user:process.env.DB_USER,password:process.env.DB_PASSWORD});
 await c.connect();try{
  const result=await c.query("INSERT INTO app_user(username,password_hash,full_name,role) VALUES($1,$2,$3,'admin') ON CONFLICT(username) DO NOTHING RETURNING id",[username,await bcrypt.hash(password,12),fullName]);
  if(!result.rowCount)throw new Error("Username already exists; no password was changed.");
  console.log("Administrator created.");
 }finally{await c.end()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
