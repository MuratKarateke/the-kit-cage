CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users
CREATE TABLE app_user (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(20) NOT NULL
        CHECK (role IN ('member', 'keeper', 'admin')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Categories
CREATE TABLE category (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- 3. Storage locations
CREATE TABLE location (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- 4. Equipment
CREATE TABLE item (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    category_id INTEGER NOT NULL REFERENCES category(id),
    home_location_id INTEGER NOT NULL REFERENCES location(id),
    retired BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Reservations
CREATE TABLE reservation (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES item(id),
    member_id INTEGER NOT NULL REFERENCES app_user(id),
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (
            status IN (
                'pending',
                'confirmed',
                'cancelled',
                'fulfilled'
            )
        ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_reservation_period
        CHECK (end_at > start_at),

    CONSTRAINT reservation_identity
        UNIQUE (id, item_id, member_id)
);

-- 6. Loans
CREATE TABLE loan (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES item(id),
    member_id INTEGER NOT NULL REFERENCES app_user(id),
    reservation_id INTEGER NOT NULL UNIQUE,
    keeper_out_id INTEGER NOT NULL REFERENCES app_user(id),
    keeper_in_id INTEGER REFERENCES app_user(id),

    out_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    due_at TIMESTAMPTZ NOT NULL,
    returned_at TIMESTAMPTZ,

    checkout_note TEXT,
    return_condition VARCHAR(20),
    return_note TEXT,

    CONSTRAINT loan_reservation_match
        FOREIGN KEY (reservation_id, item_id, member_id)
        REFERENCES reservation(id, item_id, member_id),

    CONSTRAINT valid_due_time
        CHECK (due_at > out_at),

    CONSTRAINT valid_return_time
        CHECK (
            returned_at IS NULL
            OR returned_at > out_at
        ),

    CONSTRAINT valid_return_condition
        CHECK (
            return_condition IS NULL
            OR return_condition IN ('ok', 'damaged')
        ),

    CONSTRAINT valid_return_record
        CHECK (
            (
                returned_at IS NULL
                AND keeper_in_id IS NULL
                AND return_condition IS NULL
                AND return_note IS NULL
            )
            OR
            (
                returned_at IS NOT NULL
                AND keeper_in_id IS NOT NULL
                AND return_condition IS NOT NULL
            )
        )
);

-- 7. Damage follow-up
CREATE TABLE follow_up (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    loan_id INTEGER NOT NULL UNIQUE REFERENCES loan(id),
    raised_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cleared_at TIMESTAMPTZ,
    cleared_by INTEGER REFERENCES app_user(id),
    note TEXT,

    CHECK (
        (
            cleared_at IS NULL
            AND cleared_by IS NULL
        )
        OR
        (
            cleared_at IS NOT NULL
            AND cleared_by IS NOT NULL
            AND cleared_at >= raised_at
        )
    )
);

-- 8. Waiting list
CREATE TABLE waitlist (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES item(id),
    member_id INTEGER NOT NULL REFERENCES app_user(id),
    wanted_start TIMESTAMPTZ NOT NULL,
    wanted_end TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (wanted_end > wanted_start),
    UNIQUE (item_id, member_id)
);

-- BR-1: One open loan per item
CREATE UNIQUE INDEX one_open_loan_per_item
ON loan (item_id)
WHERE returned_at IS NULL;

-- BR-2: Confirmed reservations cannot overlap
ALTER TABLE reservation
ADD CONSTRAINT no_overlapping_confirmed
EXCLUDE USING gist (
    item_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
)
WHERE (status = 'confirmed');

-- Performance indexes
CREATE INDEX idx_item_category
ON item(category_id);

CREATE INDEX idx_item_location
ON item(home_location_id);

CREATE INDEX idx_reservation_member
ON reservation(member_id);

CREATE INDEX idx_reservation_item_status
ON reservation(item_id, status);

CREATE INDEX idx_loan_member
ON loan(member_id);

CREATE INDEX idx_loan_item_history
ON loan(item_id, out_at DESC);

CREATE INDEX idx_loan_out_at
ON loan(out_at);

CREATE INDEX idx_loan_overdue
ON loan(due_at)
WHERE returned_at IS NULL;

CREATE INDEX idx_waitlist_fifo
ON waitlist(item_id, created_at, id);


-- BR-2: Check an open loan before confirming a reservation
CREATE FUNCTION check_reservation_open_loan()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status <> 'confirmed' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'confirmed'
           AND OLD.item_id = NEW.item_id
           AND OLD.start_at = NEW.start_at
           AND OLD.end_at = NEW.end_at THEN
            RETURN NEW;
        END IF;
    END IF;

    PERFORM id
    FROM item
    WHERE id = NEW.item_id
    FOR UPDATE;

    IF EXISTS (
        SELECT 1
        FROM loan l
        WHERE l.item_id = NEW.item_id
          AND l.returned_at IS NULL
          AND l.out_at < NEW.end_at
          AND GREATEST(l.due_at, clock_timestamp())
              > NEW.start_at
    ) THEN
        RAISE EXCEPTION
            'Reservation conflicts with an open loan'
            USING ERRCODE = '23P01';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reservation_open_loan
BEFORE INSERT OR UPDATE ON reservation
FOR EACH ROW
EXECUTE FUNCTION check_reservation_open_loan();


-- Serialize loan operations for the same item
CREATE FUNCTION lock_loan_item()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.item_id <> OLD.item_id THEN
            RAISE EXCEPTION 'Loan item cannot be changed';
        END IF;

        IF OLD.returned_at IS NOT NULL THEN
            RAISE EXCEPTION 'Closed loans cannot be modified';
        END IF;
    END IF;

    PERFORM id
    FROM item
    WHERE id = NEW.item_id
    FOR UPDATE;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_lock_loan_item
BEFORE INSERT OR UPDATE ON loan
FOR EACH ROW
EXECUTE FUNCTION lock_loan_item();


-- BR-5: Preserve loan history
CREATE FUNCTION prevent_loan_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Loan records cannot be deleted';
END;
$$;

CREATE TRIGGER trg_prevent_loan_deletion
BEFORE DELETE ON loan
FOR EACH ROW
EXECUTE FUNCTION prevent_loan_deletion();


-- Current equipment status
CREATE VIEW v_item_status AS
SELECT
    i.id,
    i.code,
    i.name,
    i.description,
    i.retired,
    c.name AS category,
    loc.name AS home_location,
    l.id AS open_loan_id,
    u.full_name AS current_holder,
    l.out_at,
    l.due_at,

    CASE
        WHEN l.id IS NULL THEN 'in_cage'
        WHEN l.due_at < NOW() THEN 'overdue'
        ELSE 'checked_out'
    END AS current_status

FROM item i
JOIN category c ON c.id = i.category_id
JOIN location loc ON loc.id = i.home_location_id
LEFT JOIN loan l
    ON l.item_id = i.id
    AND l.returned_at IS NULL
LEFT JOIN app_user u ON u.id = l.member_id;


-- Overdue loans
CREATE VIEW v_overdue_loans AS
SELECT
    l.id AS loan_id,
    i.code,
    i.name AS item_name,
    u.full_name AS borrower,
    l.out_at,
    l.due_at,
    NOW() - l.due_at AS late_by

FROM loan l
JOIN item i ON i.id = l.item_id
JOIN app_user u ON u.id = l.member_id

WHERE l.returned_at IS NULL
  AND l.due_at < NOW();


-- Monthly loans by category
CREATE VIEW v_monthly_loans AS
SELECT
    c.id AS category_id,
    c.name AS category,
    COUNT(l.id) AS total_loans

FROM category c
LEFT JOIN item i ON i.category_id = c.id
LEFT JOIN loan l
    ON l.item_id = i.id
    AND l.out_at >= date_trunc(
        'month', NOW(), 'Europe/Istanbul'
    )
    AND l.out_at <= NOW()

GROUP BY c.id, c.name;


-- Currently checked-out equipment
CREATE VIEW v_currently_out AS
SELECT
    l.id AS loan_id,
    i.code,
    i.name AS item_name,
    u.full_name AS borrower,
    l.out_at,
    l.due_at,
    (l.due_at < NOW()) AS is_overdue

FROM loan l
JOIN item i ON i.id = l.item_id
JOIN app_user u ON u.id = l.member_id

WHERE l.returned_at IS NULL;

