<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET');

require_staff();

$db = db();

$stats = fetch_one($db, <<<'SQL'
    SELECT
        (SELECT COUNT(*) FROM Patient) AS patients,
        (SELECT COUNT(*) FROM Doctor) AS doctors,
        (SELECT COUNT(*) FROM Department) AS departments,
        (SELECT COUNT(*) FROM Room) AS rooms,
        (SELECT COUNT(*) FROM Appointment) AS appointments,
        (SELECT COUNT(*) FROM Appointment WHERE status = 'Scheduled') AS scheduled,
        (SELECT COUNT(*) FROM Appointment WHERE status = 'Completed') AS completed,
        (SELECT COUNT(*) FROM Appointment WHERE appoint_date = CURDATE()) AS appointments_today,
        (SELECT COUNT(*) FROM Admission WHERE discharge_date IS NULL) AS admitted,
        (SELECT COALESCE(SUM(bed_count), 0) FROM Room) AS total_beds,
        (SELECT COUNT(*) FROM Admission WHERE discharge_date IS NULL) AS occupied_beds,
        (SELECT COALESCE(SUM(bed_count), 0) FROM Room WHERE room_type = 'ICU') AS icu_beds,
        (SELECT COUNT(*)
           FROM Admission ad
           JOIN Room r ON r.room_ID = ad.room_ID
          WHERE ad.discharge_date IS NULL AND r.room_type = 'ICU') AS icu_occupied,
        (SELECT COUNT(*) FROM Medicine WHERE stock_qty <= 100) AS low_stock,
        (SELECT COUNT(*) FROM Billing WHERE payment_status <> 'Paid') AS open_bills,
        (SELECT COALESCE(SUM(bi.unit_price * bi.quantity), 0)
           FROM Billing b
           LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
          WHERE b.payment_status <> 'Paid') AS outstanding
    SQL);

$stats = array_map(static fn ($value) => is_numeric($value) ? (int) $value : $value, $stats);
$stats['available_beds'] = max(0, $stats['total_beds'] - $stats['occupied_beds']);
$stats['outpatients'] = max(0, $stats['patients'] - $stats['admitted']);
$stats['general_beds'] = max(0, $stats['total_beds'] - $stats['icu_beds']);

$statusRows = fetch_all(
    $db,
    'SELECT status, COUNT(*) AS total FROM Appointment GROUP BY status ORDER BY status'
);
$statusCounts = [
    'Scheduled' => 0,
    'Completed' => 0,
    'Cancelled' => 0,
    'No-Show' => 0,
];
foreach ($statusRows as $row) {
    if (array_key_exists($row['status'], $statusCounts)) {
        $statusCounts[$row['status']] = (int) $row['total'];
    }
}

$wardTypes = fetch_all($db, <<<'SQL'
    SELECT
        r.room_type,
        COALESCE(SUM(r.bed_count), 0) AS total_beds,
        COUNT(ad.admission_ID) AS occupied_beds
    FROM Room r
    LEFT JOIN Admission ad
           ON ad.room_ID = r.room_ID
          AND ad.discharge_date IS NULL
    GROUP BY r.room_type
    ORDER BY total_beds DESC, r.room_type ASC
    LIMIT 7
    SQL);

$bedChart = array_map(static function (array $row): array {
    $total = (int) $row['total_beds'];
    $occupied = (int) $row['occupied_beds'];
    return [
        'label' => $row['room_type'] ?: 'Unspecified',
        'occupied' => $occupied,
        'available' => max(0, $total - $occupied),
        'total' => $total,
    ];
}, $wardTypes);

$patients = fetch_all($db, <<<'SQL'
    SELECT
        p.patient_ID,
        p.patient_name,
        p.gender,
        p.phone_number,
        p.blood_type,
        IF(EXISTS(
            SELECT 1 FROM Admission ad
             WHERE ad.patient_ID = p.patient_ID
               AND ad.discharge_date IS NULL
        ), 1, 0) AS is_admitted
    FROM Patient p
    ORDER BY p.patient_ID DESC
    LIMIT 5
    SQL);

$appointmentSelect = <<<'SQL'
    SELECT
        a.appointment_ID,
        a.appoint_date,
        a.appoint_time,
        a.status,
        p.patient_ID,
        p.patient_name,
        d.doctor_ID,
        d.doctor_name,
        d.specialization,
        dep.dept_name
    FROM Appointment a
    JOIN Patient p ON p.patient_ID = a.patient_ID
    JOIN Doctor d ON d.doctor_ID = a.doctor_ID
    JOIN Department dep ON dep.dept_ID = d.dept_ID
    SQL;

$upcoming = fetch_all(
    $db,
    $appointmentSelect . ' WHERE a.appoint_date >= CURDATE() ORDER BY a.appoint_date ASC, a.appoint_time ASC LIMIT 6'
);

if ($upcoming !== []) {
    $schedule = $upcoming;
    $scheduleMode = 'upcoming';
} else {
    $schedule = fetch_all(
        $db,
        $appointmentSelect . ' ORDER BY a.appoint_date DESC, a.appoint_time DESC LIMIT 6'
    );
    $scheduleMode = 'recent';
}

$bills = fetch_all($db, <<<'SQL'
    SELECT
        b.bill_ID,
        b.bill_date,
        b.payment_status,
        p.patient_name,
        COUNT(bi.bill_item_ID) AS item_count,
        COALESCE(SUM(bi.unit_price * bi.quantity), 0) AS total
    FROM Billing b
    JOIN Patient p ON p.patient_ID = b.patient_ID
    LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
    GROUP BY b.bill_ID, b.bill_date, b.payment_status, p.patient_name
    ORDER BY b.bill_date DESC, b.bill_ID DESC
    LIMIT 5
    SQL);

$lowStock = fetch_all($db, <<<'SQL'
    SELECT medicine_ID, name, stock_qty, unit_price
    FROM Medicine
    WHERE stock_qty <= 100
    ORDER BY stock_qty ASC, name ASC
    LIMIT 5
    SQL);

respond_ok([
    'stats' => $stats,
    'status_counts' => $statusCounts,
    'bed_chart' => $bedChart,
    'patients' => $patients,
    'schedule' => $schedule,
    'schedule_mode' => $scheduleMode,
    'bills' => $bills,
    'low_stock' => $lowStock,
    'generated_at' => date('c'),
]);
