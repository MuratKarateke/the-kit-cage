import type { PoolClient } from "pg";
import { pool } from "../config/database";
import { isValidDate } from "./time";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
export function fail(status: number, code: string, message = code, details?: unknown): never {
  throw new ApiError(status, code, message, details);
}
export function id(value: unknown): number {
  if ((typeof value !== "number" && typeof value !== "string") || !/^\d+$/.test(String(value))) fail(400,"INVALID_ID");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 2147483647) fail(400,"INVALID_ID");
  return n;
}
export function str(value: unknown, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) fail(400,"INVALID_INPUT");
  return value.trim();
}
export function note(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || value.length > 2000) fail(400,"INVALID_NOTE");
  return value.trim() || null;
}
export function period(body: any) {
  const start = body?.start_at, end = body?.end_at;
  if (!isValidDate(start) || !isValidDate(end) || Date.parse(end) <= Date.parse(start) || Date.parse(end) <= Date.now())
    fail(400,"INVALID_RESERVATION","End must be after start and in the future. Use an explicit timezone.");
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try { await client.query("BEGIN"); const result = await fn(client); await client.query("COMMIT"); return result; }
  catch (err) { await client.query("ROLLBACK").catch(() => undefined); throw err; }
  finally { client.release(); }
}
export async function lockItem(client: PoolClient, itemId: number, allowRetired = false) {
  const row = (await client.query("SELECT * FROM item WHERE id=$1 FOR UPDATE",[itemId])).rows[0];
  if (!row || (!allowRetired && row.retired)) fail(404,"ITEM_NOT_AVAILABLE","Equipment not available.");
  return row;
}
export async function findConflict(client: PoolClient, itemId: number, start: string | Date, end: string | Date, excluded: number | null = null) {
  const booking = (await client.query(`SELECT id,start_at,end_at FROM reservation
    WHERE item_id=$1 AND status='confirmed' AND start_at<$3 AND end_at>$2
    AND ($4::integer IS NULL OR id<>$4) ORDER BY start_at,id LIMIT 1`,[itemId,start,end,excluded])).rows[0];
  if (booking) return {type:"reservation",...booking};
  const loan=(await client.query(`SELECT id,out_at AS start_at,GREATEST(due_at,clock_timestamp()) AS end_at,due_at
    FROM loan WHERE item_id=$1 AND returned_at IS NULL AND out_at<$3
    AND GREATEST(due_at,clock_timestamp())>$2 LIMIT 1`,[itemId,start,end])).rows[0];
  return loan ? {type:"open_loan",...loan} : null;
}
export async function checkConflict(client: PoolClient, itemId: number, start: string | Date,end: string | Date, excluded: number | null = null) {
  const conflict=await findConflict(client,itemId,start,end,excluded);
  if (conflict) fail(409,"RESERVATION_CONFLICT","The requested time overlaps an existing booking or loan.",conflict);
}
