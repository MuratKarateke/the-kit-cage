-- Additional access paths for damage inspection and the reporting workflow.
CREATE INDEX idx_follow_up_open ON follow_up(loan_id) WHERE cleared_at IS NULL;
CREATE INDEX idx_reservation_active_end ON reservation(item_id,end_at)
WHERE status IN ('pending','confirmed');
