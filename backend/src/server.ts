import dotenv from "dotenv";
import app from "./app";
import {pool} from "./config/database";

dotenv.config();
const port = Number(process.env.PORT || 5000);
const host = process.env.HOST || "127.0.0.1";
if(process.env.NODE_ENV==="production"){
 const origin=process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL;
 if(!origin||!/^https:\/\/[^/]+$/.test(origin))throw new Error("Production APP_ORIGIN must be an HTTPS origin.");
 if(!process.env.DATABASE_URL && (!process.env.DB_PASSWORD||process.env.DB_PASSWORD==="kitcage_local_dev_password"))throw new Error("Production database password required.");
}
const server=app.listen(port,host,()=>console.log("The Kit Cage API listening on "+host+":"+port));
function shutdown(){
 server.close(()=>{void pool.end().finally(()=>process.exit(0))});
 setTimeout(()=>process.exit(1),10000).unref();
}
process.once("SIGTERM",shutdown);
process.once("SIGINT",shutdown);
