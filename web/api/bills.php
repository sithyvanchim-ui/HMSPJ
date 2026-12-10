<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();
$allowedStatuses = ['Unpaid', 'Paid', 'Partial'];

$fetchBill = static function (PDO $db, int $id): array {
    $bill = fetch_one($db, <<<'SQL'
        SELECT b.bill_ID, b.patient_ID, b.bill_date, b.payment_status,
               p.patient_name, p.phone_number AS patient_phone, p.address
        FROM Billing b
        JOIN Patient p ON p.patient_ID = b.patient_ID
        WHERE b.bill_ID = ?
        SQL, [$id], 'Bill not found.');

    $items = fetch_all($db, <<<'SQL'
        SELECT bi.bill_item_ID, bi.bill_ID, bi.appointment_ID, bi.admission_ID,
               bi.prescription_ID, bi.unit_price, bi.quantity,
               (bi.unit_price * bi.quantity) AS line_total,
               CASE
                   WHEN bi.appointment_ID IS NOT NULL
                       THEN CONCAT('Consultation · appointment #', bi.appointment_ID)
                   WHEN bi.admission_ID IS NOT NULL
                       THEN CONCAT('Admission · room ', r.room_number)
                   WHEN bi.prescription_ID IS NOT NULL
                       THEN CONCAT('Medicine · ', m.name)
                   ELSE 'Other charge'
               END AS charge_label,
               m.name AS medicine_name,
               r.room_number,
               a.appoint_date
        FROM Bill_item bi
        LEFT JOIN Appointment a ON a.appointment_ID = bi.appointment_ID
        LEFT JOIN Admission ad ON ad.admission_ID = bi.admission_ID
        LEFT JOIN Room r ON r.room_ID = ad.room_ID
        LEFT JOIN Prescription pr ON pr.prescription_ID = bi.prescription_ID
        LEFT JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
        WHERE bi.bill_ID = ?
        ORDER BY bi.bill_item_ID
        SQL, [$id]);

    $total = 0.0;
    foreach ($items as $item) {
        $total += (float) $item['line_total'];
    }

    $bill['item_count'] = count($items);
    $bill['total'] = number_format($total, 2, '.', '');
    $bill['items'] = $items;

    return $bill;
};

if (method() === 'GET') {
    if (isset($_GET['id'])) {
        $id = require_id();
        respond_ok(['bill' => $fetchBill($db, $id)]);
    }

    $patientId = query_int('patient_id');
    if ($patientId !== null && query_string('options') === '1') {
        $patient = fetch_one(
            $db,
            'SELECT patient_ID, patient_name, phone_number FROM Patient WHERE patient_ID = ?',
            [$patientId],
            'Patient not found.'
        );

        $appointments = fetch_all($db, <<<'SQL'
            SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
                   d.doctor_name, dep.dept_name
            FROM Appointment a
            JOIN Doctor d ON d.doctor_ID = a.doctor_ID
            JOIN Department dep ON dep.dept_ID = d.dept_ID
            WHERE a.patient_ID = ?
            ORDER BY a.appoint_date DESC, a.appoint_time DESC
            SQL, [$patientId]);

        $admissions = fetch_all($db, <<<'SQL'
            SELECT ad.admission_ID, ad.admit_date, ad.discharge_date, ad.daily_rate,
                   r.room_number, r.room_type, d.doctor_name
            FROM Admission ad
            JOIN Room r ON r.room_ID = ad.room_ID
            JOIN Doctor d ON d.doctor_ID = ad.doctor_ID
            WHERE ad.patient_ID = ?
            ORDER BY ad.admit_date DESC
            SQL, [$patientId]);

        $prescriptions = fetch_all($db, <<<'SQL'
            SELECT pr.prescription_ID, pr.dose, pr.duration,
                   m.name AS medicine_name, m.unit_price AS medicine_price,
                   dg.diagnosis, dg.diagnosis_date
            FROM Prescription pr
            JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
            JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
            JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
            WHERE a.patient_ID = ?
            ORDER BY dg.diagnosis_date DESC, pr.prescription_ID DESC
            SQL, [$patientId]);

        respond_ok([
            'patient' => $patient,
            'appointments' => $appointments,
            'admissions' => $admissions,
            'prescriptions' => $prescriptions,
        ]);
    }

    $search = query_string('search');
    $status = query_string('status');
    $limit = min(500, query_int('limit', 200, 1) ?? 200);

    if ($status !== '' && !in_array($status, $allowedStatuses, true)) {
        throw new HttpError(422, 'Invalid payment status filter.', 'validation_error', [
            'status' => 'Invalid value.',
        ]);
    }

    $where = [];
    $params = [];
    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(p.patient_name LIKE ? OR p.phone_number LIKE ? OR CAST(b.bill_ID AS CHAR) LIKE ?)';
        array_push($params, $like, $like, $like);
    }
    if ($status !== '') {
        $where[] = 'b.payment_status = ?';
        $params[] = $status;
    }

    $sql = <<<'SQL'
        SELECT b.bill_ID, b.patient_ID, b.bill_date, b.payment_status,
               p.patient_name, p.phone_number AS patient_phone,
               COUNT(bi.bill_item_ID) AS item_count,
               COALESCE(SUM(bi.unit_price * bi.quantity), 0) AS total
        FROM Billing b
        JOIN Patient p ON p.patient_ID = b.patient_ID
        LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' GROUP BY b.bill_ID, b.patient_ID, b.bill_date, b.payment_status, p.patient_name, p.phone_number';
    $sql .= ' ORDER BY b.bill_date DESC, b.bill_ID DESC LIMIT ' . $limit;

    respond_ok(['bills' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $input = request_body();

    $patientId = input_int($input, 'patient_ID', 'Patient', true, 1);
    $billDate = input_date($input, 'bill_date', 'Bill date');
    $status = input_enum($input, 'payment_status', $allowedStatuses, 'Payment status', 'Unpaid');

    fetch_one($db, 'SELECT patient_ID FROM Patient WHERE patient_ID = ?', [$patientId], 'The selected patient does not exist.');

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Billing (patient_ID, bill_date, payment_status)
        VALUES (:patient_ID, :bill_date, :payment_status)
        SQL);
    $statement->execute([
        'patient_ID' => $patientId,
        'bill_date' => $billDate,
        'payment_status' => $status,
    ]);

    $id = (int) $db->lastInsertId();
    respond_ok(['bill' => $fetchBill($db, $id)], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    $current = fetch_one($db, 'SELECT * FROM Billing WHERE bill_ID = ?', [$id], 'Bill not found.');
    $input = request_body();

    $status = array_key_exists('payment_status', $input)
        ? input_enum($input, 'payment_status', $allowedStatuses, 'Payment status')
        : $current['payment_status'];
    $billDate = array_key_exists('bill_date', $input)
        ? input_date($input, 'bill_date', 'Bill date')
        : $current['bill_date'];

    $statement = $db->prepare('UPDATE Billing SET payment_status = :payment_status, bill_date = :bill_date WHERE bill_ID = :bill_ID');
    $statement->execute([
        'payment_status' => $status,
        'bill_date' => $billDate,
        'bill_ID' => $id,
    ]);

    respond_ok(['bill' => $fetchBill($db, $id)]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT bill_ID FROM Billing WHERE bill_ID = ?', [$id], 'Bill not found.');

    $itemCount = fetch_one($db, 'SELECT COUNT(*) AS total FROM Bill_item WHERE bill_ID = ?', [$id]);
    if ((int) $itemCount['total'] > 0) {
        throw new HttpError(
            409,
            'This bill still has charges. Remove its line items before deleting the bill.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Billing WHERE bill_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'bill_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
