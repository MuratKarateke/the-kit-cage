-- Run only against a disposable seeded database after workflow tests.
-- 2,000 additional closed loans, all linked to fulfilled reservations.
WITH r AS (
    INSERT INTO reservation(item_id,member_id,start_at,end_at,status)
    SELECT i.id,u.id,
           NOW() - interval '2 days' - g * interval '10 minutes',
           NOW() - interval '2 days' - g * interval '10 minutes' + interval '5 minutes',
           'fulfilled'
    FROM generate_series(1,2000) AS g
    CROSS JOIN item i CROSS JOIN app_user u
    WHERE i.code='SEN-12' AND u.username='can'
    RETURNING id,item_id,member_id,start_at,end_at
)
INSERT INTO loan(item_id,member_id,reservation_id,keeper_out_id,keeper_in_id,out_at,due_at,returned_at,return_condition)
SELECT r.item_id,r.member_id,r.id,k.id,k.id,r.start_at,r.end_at,r.start_at+interval '4 minutes','ok'
FROM r CROSS JOIN app_user k WHERE k.username='deniz';
ANALYZE loan;
ANALYZE reservation;
