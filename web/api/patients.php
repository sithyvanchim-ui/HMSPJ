<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$buildPayload = static function (array $input): array {
    $patientName = input_string($input, 'patient_name', 'Patient name', true, 100);

    $gender = null;
    if (($input['gender'] ?? '') !== '' && ($input['gender'] ?? null) !== null) {
        $gender = input_enum($input, 'gender', ['Male', 'Female', 'Other'], 'Gender');
    }

    $dateOfBirth = input_date($input, 'date_of_birth', 'Date of birth', false);
    if ($dateOfBirth !== null && $dateOfBirth > date('Y-m-d')) {
        throw new HttpError(422, 'Date of birth cannot be in the future.', 'validation_error', [
            'date_of_birth' => 'Cannot be in the future.',
        ]);
    }

    $phone = input_string($input, 'phone_number', 'Phone number', true, 20);
    $address = input_string($input, 'address', 'Address', false, 255);

    $bloodType = null;
    if (($input['blood_type'] ?? '') !== '' && ($input['blood_type'] ?? null) !== null) {
        $bloodType = input_enum(
            $input,
            'blood_type',
            ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
            'Blood type'
        );
    }

    return [
        'patient_name' => $patientName,
        'gender' => $gender,
        'date_of_birth' => $dateOfBirth,
        'phone_number' => $phone,
        'address' => $address,
        'blood_type' => $bloodType,
    ];
};

$assertPhoneUnique = static function (PDO $db, string $phone, ?int $ignoreId = null): void {
    $sql = 'SELECT patient_ID FROM Patient WHERE phone_number = ?';
    $params = [$phone];
    if ($ignoreId !== null) {
        $sql .= ' AND patient_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    $existing = fetch_all($db, $sql, $params);
    if ($existing !== []) {
        throw new HttpError(409, 'Another patient already uses this phone number.', 'duplicate_value', [
            'phone_number' => 'Already in use.',
        ]);
    }
};

if (method() === 'GET') {
    if (isset($_GET['id'])) {
        $id = require_id();
        $patient = fetch_one($db, <<<'SQL'
            SELECT p.patient_ID, p.patient_name, p.gender, p.date_of_birth,
                   TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age,
                   p.phone_number, p.address, p.blood_type,
                   IF(EXISTS(
                       SELECT 1 FROM Admission ad
                        WHERE ad.patient_ID = p.patient_ID
                          AND ad.discharge_date IS NULL
                   ), 1, 0) AS is_admitted
            FROM Patient p
            WHERE p.patient_ID = ?
            SQL, [$id], 'Patient not found.');

        $appointments = fetch_all($db, <<<'SQL'
            SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
                   d.doctor_ID, d.doctor_name, d.specialization, dep.dept_name,
                   dg.diagnosis, dg.diagnosis_ID
            FROM Appointment a
            JOIN Doctor d ON d.doctor_ID = a.doctor_ID
            JOIN Department dep ON dep.dept_ID = d.dept_ID
            LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
            WHERE a.patient_ID = ?
            ORDER BY a.appoint_date DESC, a.appoint_time DESC
            LIMIT 20
            SQL, [$id]);

        $admissions = fetch_all($db, <<<'SQL'
            SELECT ad.admission_ID, ad.admit_date, ad.discharge_date, ad.daily_rate,
                   r.room_number, r.room_type, d.doctor_name
            FROM Admission ad
            JOIN Room r ON r.room_ID = ad.room_ID
            JOIN Doctor d ON d.doctor_ID = ad.doctor_ID
            WHERE ad.patient_ID = ?
            ORDER BY ad.admit_date DESC
            LIMIT 20
            SQL, [$id]);

        $bills = fetch_all($db, <<<'SQL'
            SELECT b.bill_ID, b.bill_date, b.payment_status,
                   COUNT(bi.bill_item_ID) AS item_count,
                   COALESCE(SUM(bi.unit_price * bi.quantity), 0) AS total
            FROM Billing b
            LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
            WHERE b.patient_ID = ?
            GROUP BY b.bill_ID, b.bill_date, b.payment_status
            ORDER BY b.bill_date DESC, b.bill_ID DESC
            LIMIT 20
            SQL, [$id]);

        respond_ok([
            'patient' => $patient,
            'appointments' => $appointments,
            'admissions' => $admissions,
            'bills' => $bills,
        ]);
    }

    $search = query_string('search');
    $limit = min(300, query_int('limit', 100, 1) ?? 100);

    $where = [];
    $params = [];
    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(p.patient_name LIKE ? OR p.phone_number LIKE ? OR p.address LIKE ? OR p.blood_type LIKE ?)';
        array_push($params, $like, $like, $like, $like);
    }

    $sql = <<<'SQL'
        SELECT p.patient_ID, p.patient_name, p.gender, p.date_of_birth,
               TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age,
               p.phone_number, p.address, p.blood_type,
               (SELECT COUNT(*) FROM Appointment a WHERE a.patient_ID = p.patient_ID) AS appointment_count,
               IF(EXISTS(
                   SELECT 1 FROM Admission ad
                    WHERE ad.patient_ID = p.patient_ID
                      AND ad.discharge_date IS NULL
               ), 1, 0) AS is_admitted
        FROM Patient p
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY p.patient_name ASC LIMIT ' . $limit;

    respond_ok(['patients' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $payload = $buildPayload(request_body());
    $assertPhoneUnique($db, $payload['phone_number']);

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Patient (patient_name, gender, date_of_birth, phone_number, address, blood_type)
        VALUES (:patient_name, :gender, :date_of_birth, :phone_number, :address, :blood_type)
        SQL);
    $statement->execute($payload);

    $id = (int) $db->lastInsertId();
    $patient = fetch_one(
        $db,
        'SELECT patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type FROM Patient WHERE patient_ID = ?',
        [$id]
    );

    respond_ok(['patient' => $patient], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    fetch_one($db, 'SELECT patient_ID FROM Patient WHERE patient_ID = ?', [$id], 'Patient not found.');

    $payload = $buildPayload(request_body());
    $assertPhoneUnique($db, $payload['phone_number'], $id);

    $payload['patient_ID'] = $id;
    $statement = $db->prepare(<<<'SQL'
        UPDATE Patient
        SET patient_name = :patient_name,
            gender = :gender,
            date_of_birth = :date_of_birth,
            phone_number = :phone_number,
            address = :address,
            blood_type = :blood_type
        WHERE patient_ID = :patient_ID
        SQL);
    $statement->execute($payload);

    $patient = fetch_one(
        $db,
        'SELECT patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type FROM Patient WHERE patient_ID = ?',
        [$id]
    );

    respond_ok(['patient' => $patient]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT patient_ID, patient_name FROM Patient WHERE patient_ID = ?', [$id], 'Patient not found.');

    $usage = fetch_one($db, <<<'SQL'
        SELECT
            (SELECT COUNT(*) FROM Appointment WHERE patient_ID = ?) AS appointments,
            (SELECT COUNT(*) FROM Admission WHERE patient_ID = ?) AS admissions,
            (SELECT COUNT(*) FROM Billing WHERE patient_ID = ?) AS bills
        SQL, [$id, $id, $id]);

    if ((int) $usage['appointments'] > 0 || (int) $usage['admissions'] > 0 || (int) $usage['bills'] > 0) {
        throw new HttpError(
            409,
            'This patient has appointments, admissions or bills. Remove those records before deleting the patient.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Patient WHERE patient_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'patient_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
