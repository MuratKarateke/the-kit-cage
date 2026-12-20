import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/currently-out", async (_req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT * FROM v_currently_out ORDER BY due_at"
    );

    res.json({ loans: result.rows });

  } catch (error) {
    next(error);
  }
});

router.get("/monthly",async(_req,res)=>{
  const categories=(await pool.query("SELECT category_id,category,total_loans::integer FROM v_monthly_loans ORDER BY category")).rows;
  res.json({categories,total:categories.reduce((sum,row)=>sum+row.total_loans,0)});
});
export default router;
