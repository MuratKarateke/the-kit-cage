import { Router } from "express";
import { pool } from "../config/database";
import { requireAuth, requireRole } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";

const router = Router();

router.use(requireAuth);

const loanQuery = `
  SELECT
    l.id,
    l.member_id,
    l.item_id,
    l.reservation_id,
    l.keeper_out_id,
    l.keeper_in_id,
    l.checkout_note,
    i.code,
    i.name AS item_name,
    u.full_name AS borrower,
    l.out_at,
    l.due_at,
    l.returned_at,
    l.return_condition,
    l.return_note,
    CASE
      WHEN l.returned_at IS NOT NULL THEN 'returned'
      WHEN l.due_at < NOW() THEN 'overdue'
      ELSE 'active'
    END AS status
  FROM loan l
  JOIN item i ON i.id = l.item_id
  JOIN app_user u ON u.id = l.member_id
`;

router.get("/", async (_req, res, next) => {
  try {
    const user = res.locals.user as AuthUser;

    const result = await pool.query(
      loanQuery +
      (user.role === "member"
        ? " WHERE l.member_id = $1"
        : "") +
      " ORDER BY l.out_at DESC",
      user.role === "member" ? [user.id] : []
    );

    res.json({ loans: result.rows });

  } catch (error) {
    next(error);
  }
});

router.get(
  "/overdue",
  requireRole("keeper", "admin"),
  async (_req, res, next) => {
    try {
      const result = await pool.query(
        "SELECT *, EXTRACT(EPOCH FROM late_by)::integer AS late_by_seconds FROM v_overdue_loans ORDER BY due_at"
      );

      res.json({ loans: result.rows });

    } catch (error) {
      next(error);
    }
  }
);

router.get("/:id", async (req, res, next) => {
  try {
    const user = res.locals.user as AuthUser;
    const id = Number(req.params.id);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      id > 2147483647
    ) {
      res.status(400).json({
        error: "INVALID_ID",
      });
      return;
    }

    const result = await pool.query(
      loanQuery +
      " WHERE l.id = $1" +
      (user.role === "member"
        ? " AND l.member_id = $2"
        : ""),
      user.role === "member"
        ? [id, user.id]
        : [id]
    );

    if (!result.rows[0]) {
      res.status(404).json({
        error: "LOAN_NOT_FOUND",
      });
      return;
    }

    res.json({ loan: result.rows[0] });

  } catch (error) {
    next(error);
  }
});

export default router;
