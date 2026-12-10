<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();
$allowedStatuses = ['Scheduled', 'Completed', 'Cancelled', 'No-Show'];

$fetchAppointment = static function (PDO $db, int $id): array {
    return fetch_one($db, <<<'SQL'
        SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
               a.doctor_ID, a.patient_ID,
               p.patient_name, p.phone_number AS patient_phone,
               d.doctor_name, d.specialization, dep.dept_name,
               dg.diagnosis_ID
        FROM Appointment a
        JOIN Patient p ON p.patient_ID = a.patient_ID
        JOIN Doctor d ON d.doctor_ID = a.doctor_ID
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
        WHERE a.appointment_ID = ?
        SQL, [$id], 'Appointment not found.');
};

$assertNoConflict = static function (
    PDO $db,
    int $doctorId,
    string $date,
    string $time,
    ?int $ignoreId = null
): void {
    $sql = 'SELECT appointment_ID FROM Appointment WHERE doctor_ID = ? AND appoint_date = ? AND appoint_time = ?';
    $params = [$doctorId, $date, $time];
    if ($ignoreId !== null) {
        $sql .= ' AND appointment_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    if (fetch_all($db, $sql, $params) !== []) {
        throw new HttpError(
            409,
            'This doctor already has an appointment at that date and time. Choose another slot.',
            'duplicate_slot',
            ['appoint_time' => 'Slot already booked.']
        );
    }
};

if (method() === 'GET') {
    $search = query_string('search');
    $status = query_string('status');
    $date = isset($_GET['date']) ? input_date($_GET, 'date', 'Date', false) : null;
    $doctorId = query_int('doctor_id');
    $patientId = query_int('patient_id');
    $limit = min(500, query_int('limit', 200, 1) ?? 200);

    if ($status !== '' && !in_array($status, $allowedStatuses, true)) {
        throw new HttpError(422, 'Invalid appointment status filter.', 'validation_error', [
            'status' => 'Invalid value.',
        ]);
    }

    $where = [];
    $params = [];
    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(p.patient_name LIKE ? OR p.phone_number LIKE ? OR d.doctor_name LIKE ? OR dep.dept_name LIKE ?)';
        array_push($params, $like, $like, $like, $like);
    }
    if ($status !== '') {
        $where[] = 'a.status = ?';
        $params[] = $status;
    }
    if ($date !== null) {
        $where[] = 'a.appoint_date = ?';
        $params[] = $date;
    }
    if ($doctorId !== null) {
        $where[] = 'a.doctor_ID = ?';
        $params[] = $doctorId;
    }
    if ($patientId !== null) {
        $where[] = 'a.patient_ID = ?';
        $params[] = $patientId;
    }

    $sql = <<<'SQL'
        SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
               a.doctor_ID, a.patient_ID,
               p.patient_name, p.phone_number AS patient_phone, p.blood_type,
               d.doctor_name, d.specialization, dep.dept_name,
               dg.diagnosis_ID
        FROM Appointment a
        JOIN Patient p ON p.patient_ID = a.patient_ID
        JOIN Doctor d ON d.doctor_ID = a.doctor_ID
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY a.appoint_date DESC, a.appoint_time DESC LIMIT ' . $limit;

    respond_ok(['appointments' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $input = request_body();

    $patientId = input_int($input, 'patient_ID', 'Patient', true, 1);
    $doctorId = input_int($input, 'doctor_ID', 'Doctor', true, 1);
    $date = input_date($input, 'appoint_date', 'Appointment date');
    $time = input_time($input, 'appoint_time', 'Appointment time');
    $status = input_enum($input, 'status', $allowedStatuses, 'Status', 'Scheduled');

    $patient = fetch_one($db, 'SELECT patient_ID, patient_name FROM Patient WHERE patient_ID = ?', [$patientId], 'The selected patient does not exist.');
    $doctor = fetch_one($db, 'SELECT doctor_ID, doctor_name FROM Doctor WHERE doctor_ID = ?', [$doctorId], 'The selected doctor does not exist.');

    $assertNoConflict($db, $doctorId, $date, $time);

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Appointment (appoint_time, appoint_date, doctor_ID, patient_ID, status)
        VALUES (:appoint_time, :appoint_date, :doctor_ID, :patient_ID, :status)
        SQL);
    $statement->execute([
        'appoint_time' => $time,
        'appoint_date' => $date,
        'doctor_ID' => $doctorId,
        'patient_ID' => $patientId,
        'status' => $status,
    ]);

    $id = (int) $db->lastInsertId();
    respond_ok(['appointment' => $fetchAppointment($db, $id)], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    $current = fetch_one($db, 'SELECT * FROM Appointment WHERE appointment_ID = ?', [$id], 'Appointment not found.');
    $input = request_body();

    $patientId = array_key_exists('patient_ID', $input)
        ? input_int($input, 'patient_ID', 'Patient', true, 1)
        : (int) $current['patient_ID'];
    $doctorId = array_key_exists('doctor_ID', $input)
        ? input_int($input, 'doctor_ID', 'Doctor', true, 1)
        : (int) $current['doctor_ID'];
    $date = array_key_exists('appoint_date', $input)
        ? input_date($input, 'appoint_date', 'Appointment date')
        : $current['appoint_date'];
    $time = array_key_exists('appoint_time', $input)
        ? input_time($input, 'appoint_time', 'Appointment time')
        : $current['appoint_time'];
    $status = array_key_exists('status', $input)
        ? input_enum($input, 'status', $allowedStatuses, 'Status')
        : $current['status'];

    fetch_one($db, 'SELECT patient_ID FROM Patient WHERE patient_ID = ?', [$patientId], 'The selected patient does not exist.');
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$doctorId], 'The selected doctor does not exist.');
    $assertNoConflict($db, $doctorId, $date, $time, $id);

    $statement = $db->prepare(<<<'SQL'
        UPDATE Appointment
        SET appoint_date = :appoint_date,
            appoint_time = :appoint_time,
            doctor_ID = :doctor_ID,
            patient_ID = :patient_ID,
            status = :status
        WHERE appointment_ID = :appointment_ID
        SQL);
    $statement->execute([
        'appoint_date' => $date,
        'appoint_time' => $time,
        'doctor_ID' => $doctorId,
        'patient_ID' => $patientId,
        'status' => $status,
        'appointment_ID' => $id,
    ]);

    respond_ok(['appointment' => $fetchAppointment($db, $id)]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT appointment_ID FROM Appointment WHERE appointment_ID = ?', [$id], 'Appointment not found.');

    $usage = fetch_one($db, <<<'SQL'
        SELECT
            (SELECT COUNT(*) FROM Diagnosis WHERE appointment_ID = ?) AS diagnoses,
            (SELECT COUNT(*) FROM Bill_item WHERE appointment_ID = ?) AS bill_items
        SQL, [$id, $id]);

    if ((int) $usage['diagnoses'] > 0 || (int) $usage['bill_items'] > 0) {
        throw new HttpError(
            409,
            'This appointment has a diagnosis or billing charge attached. Remove those records first.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Appointment WHERE appointment_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'appointment_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
