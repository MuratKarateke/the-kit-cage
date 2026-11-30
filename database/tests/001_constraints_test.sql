
BEGIN;

DO $$
DECLARE
    camera_id INTEGER;
    drone_id INTEGER;
    can_id INTEGER;
    ece_id INTEGER;
    keeper_id INTEGER;
    reservation_id_ece INTEGER;
    drone_loan_id INTEGER;
    drone_out_at TIMESTAMPTZ;
    test_time TIMESTAMPTZ := NOW() + INTERVAL '1 day';

BEGIN

    SELECT id INTO camera_id
    FROM item WHERE code = 'CAM-03';

    SELECT id INTO drone_id
    FROM item WHERE code = 'DRN-01';

    SELECT id INTO can_id
    FROM app_user WHERE username = 'can';

    SELECT id INTO ece_id
    FROM app_user WHERE username = 'ece';

    SELECT id INTO keeper_id
    FROM app_user WHERE username = 'deniz';

    SELECT id INTO reservation_id_ece
    FROM reservation
    WHERE item_id = drone_id
      AND member_id = ece_id
      AND status = 'confirmed';

    SELECT id, out_at
    INTO drone_loan_id, drone_out_at
    FROM loan
    WHERE item_id = drone_id
      AND returned_at IS NULL;


    -- TC-01: Overlapping reservations

    INSERT INTO reservation (
        item_id, member_id, start_at, end_at, status
    )
    VALUES (
        camera_id, can_id,
        test_time,
        test_time + INTERVAL '2 hours',
        'confirmed'
    );

    BEGIN

        INSERT INTO reservation (
            item_id, member_id, start_at, end_at, status
        )
        VALUES (
            camera_id, ece_id,
            test_time + INTERVAL '1 hour',
            test_time + INTERVAL '3 hours',
            'confirmed'
        );

        RAISE EXCEPTION 'TC-01 FAILED';

    EXCEPTION
        WHEN exclusion_violation THEN
            RAISE NOTICE 'TC-01 PASSED: Overlap blocked';
    END;


    -- TC-02: Adjacent reservations

    INSERT INTO reservation (
        item_id, member_id, start_at, end_at, status
    )
    VALUES (
        camera_id, ece_id,
        test_time + INTERVAL '2 hours',
        test_time + INTERVAL '4 hours',
        'confirmed'
    );

    RAISE NOTICE 'TC-02 PASSED: Adjacent reservations accepted';


    -- TC-03: Reservation against an open loan

    BEGIN

        INSERT INTO reservation (
            item_id, member_id, start_at, end_at, status
        )
        VALUES (
            drone_id, ece_id,
            drone_out_at + INTERVAL '1 minute',
            drone_out_at + INTERVAL '2 minutes',
            'confirmed'
        );

        RAISE EXCEPTION 'TC-03 FAILED';

    EXCEPTION
        WHEN exclusion_violation THEN
            IF SQLERRM <> 'Reservation conflicts with an open loan' THEN
                RAISE;
            END IF;

            RAISE NOTICE 'TC-03 PASSED: Open loan conflict blocked';
    END;


    -- TC-05: Second open loan

    BEGIN

        INSERT INTO loan (
            item_id,
            member_id,
            reservation_id,
            keeper_out_id,
            out_at,
            due_at
        )
        VALUES (
            drone_id,
            ece_id,
            reservation_id_ece,
            keeper_id,
            NOW(),
            NOW() + INTERVAL '1 hour'
        );

        RAISE EXCEPTION 'TC-05 FAILED';

    EXCEPTION
        WHEN unique_violation THEN
            RAISE NOTICE 'TC-05 PASSED: Second open loan blocked';
    END;


    -- TC-06: Return without condition

    BEGIN

        UPDATE loan
        SET returned_at = NOW(),
            keeper_in_id = keeper_id
        WHERE id = drone_loan_id;

        RAISE EXCEPTION 'TC-06 FAILED';

    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'TC-06 PASSED: Missing condition blocked';
    END;


    -- TC-07: Invalid return time

    BEGIN

        UPDATE loan
        SET returned_at = out_at - INTERVAL '1 hour',
            return_condition = 'ok',
            keeper_in_id = keeper_id
        WHERE id = drone_loan_id;

        RAISE EXCEPTION 'TC-07 FAILED';

    EXCEPTION
        WHEN check_violation THEN
            RAISE NOTICE 'TC-07 PASSED: Invalid return time blocked';
    END;


    -- TC-08: Overdue detection

    IF NOT EXISTS (
        SELECT 1 FROM v_overdue_loans
        WHERE loan_id = drone_loan_id
    ) THEN
        RAISE EXCEPTION 'TC-08 FAILED';
    END IF;

    RAISE NOTICE 'TC-08 PASSED: Overdue loan detected';


    -- TC-09: Return removes overdue status

    UPDATE loan
    SET returned_at = NOW(),
        return_condition = 'ok',
        keeper_in_id = keeper_id
    WHERE id = drone_loan_id;

    IF EXISTS (
        SELECT 1 FROM v_overdue_loans
        WHERE loan_id = drone_loan_id
    ) THEN
        RAISE EXCEPTION 'TC-09 FAILED';
    END IF;

    RAISE NOTICE 'TC-09 PASSED: Returned loan removed from overdue list';

    RAISE NOTICE 'ALL DATABASE TESTS IN THIS SCRIPT PASSED';

END;
$$;

ROLLBACK;

