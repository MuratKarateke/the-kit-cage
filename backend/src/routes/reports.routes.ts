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

export default router;
