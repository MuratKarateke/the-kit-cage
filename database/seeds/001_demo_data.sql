
-- Demo users
INSERT INTO app_user (
    username,
    password_hash,
    full_name,
    role
)
SELECT
    username,
    crypt('KitCageDemo2026!', gen_salt('bf', 12)),
    full_name,
    role

FROM (
    VALUES
        ('admin', 'Administrator', 'admin'),
        ('deniz', 'Deniz Ozkan', 'keeper'),
        ('can', 'Can Erdem', 'member'),
        ('ece', 'Ece Yildiz', 'member'),
        ('selin', 'Selin Acar', 'member')
) AS users(username, full_name, role);


-- Categories
INSERT INTO category(name)
VALUES
    ('Drones'),
    ('Cameras'),
    ('Sensors'),
    ('Tools');


-- Storage locations
INSERT INTO location(name)
VALUES
    ('Shelf A'),
    ('Shelf B'),
    ('Locked cabinet');


-- Equipment
INSERT INTO item (
    code,
    name,
    description,
    category_id,
    home_location_id
)
SELECT
    equipment.code,
    equipment.name,
    equipment.description,
    c.id,
    l.id

FROM (
    VALUES
    (
        'DRN-01',
        'Drone',
        'Quadcopter for aerial photography.',
        'Drones',
        'Locked cabinet'
    ),
    (
        'CAM-03',
        'Mirrorless Camera',
        'Digital camera with interchangeable lens.',
        'Cameras',
        'Shelf A'
    ),
    (
        'SEN-12',
        'Temperature Sensor Kit',
        'Laboratory temperature measurement kit.',
        'Sensors',
        'Shelf B'
    ),
    (
        'TL-05',
        'Soldering Station',
        'Electronics soldering and repair equipment.',
        'Tools',
        'Shelf B'
    )
) AS equipment(
    code,
    name,
    description,
    category_name,
    location_name
)

JOIN category c ON c.name = equipment.category_name
JOIN location l ON l.name = equipment.location_name;


-- Can's previous drone reservation
INSERT INTO reservation (
    item_id,
    member_id,
    start_at,
    end_at,
    status
)
VALUES (
    (SELECT id FROM item WHERE code = 'DRN-01'),
    (SELECT id FROM app_user WHERE username = 'can'),
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '2 hours',
    'fulfilled'
);


-- Ece's confirmed reservation, booked before the delay
INSERT INTO reservation (
    item_id,
    member_id,
    start_at,
    end_at,
    status
)
VALUES (
    (SELECT id FROM item WHERE code = 'DRN-01'),
    (SELECT id FROM app_user WHERE username = 'ece'),
    NOW() - INTERVAL '1 hour',
    NOW() + INTERVAL '4 hours',
    'confirmed'
);


-- Can has not returned the drone
INSERT INTO loan (
    item_id,
    member_id,
    reservation_id,
    keeper_out_id,
    out_at,
    due_at,
    checkout_note
)
SELECT
    r.item_id,
    r.member_id,
    r.id,
    (SELECT id FROM app_user WHERE username = 'deniz'),
    r.start_at,
    r.end_at,
    'Shoot in Lapta'

FROM reservation r
JOIN app_user u ON u.id = r.member_id
WHERE u.username = 'can'
  AND r.status = 'fulfilled';


-- Selin's old camera reservation
INSERT INTO reservation (
    item_id,
    member_id,
    start_at,
    end_at,
    status
)
VALUES (
    (SELECT id FROM item WHERE code = 'CAM-03'),
    (SELECT id FROM app_user WHERE username = 'selin'),
    NOW() - INTERVAL '7 days',
    NOW() - INTERVAL '7 days' + INTERVAL '6 hours',
    'fulfilled'
);


-- Previously returned damaged camera
INSERT INTO loan (
    item_id,
    member_id,
    reservation_id,
    keeper_out_id,
    keeper_in_id,
    out_at,
    due_at,
    returned_at,
    return_condition,
    return_note
)
SELECT
    r.item_id,
    r.member_id,
    r.id,
    (SELECT id FROM app_user WHERE username = 'deniz'),
    (SELECT id FROM app_user WHERE username = 'deniz'),
    r.start_at,
    r.end_at,
    r.start_at + INTERVAL '5 hours',
    'damaged',
    'Scratch on lens cap'

FROM reservation r
JOIN app_user u ON u.id = r.member_id
WHERE u.username = 'selin'
  AND r.status = 'fulfilled';


-- Historical damage follow-up, already resolved
INSERT INTO follow_up (
    loan_id,
    raised_at,
    cleared_at,
    cleared_by,
    note
)
SELECT
    id,
    returned_at,
    returned_at + INTERVAL '1 hour',
    keeper_in_id,
    'Historical damage inspection completed.'

FROM loan
WHERE return_condition = 'damaged';

