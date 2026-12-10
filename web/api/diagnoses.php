<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$fetchDiagnosis = static function (PDO $db, int $id): array {
    return fetch_one($db, <<<'SQL'
        SELECT dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date,
               dg.appointment_ID, dg.doctor_ID,
               a.appoint_date, a.appoint_time, a.status AS appointment_status,
               p.patient_ID, p.patient_name, p.gender, p.date_of_birth, p.phone_number,
               d.doctor_name, d.specialization, dep.dept_name
        FROM Diagnosis dg
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        JOIN Doctor d ON d.doctor_ID = dg.doctor_ID
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        WHERE dg.diagnosis_ID = ?
        SQL, [$id], 'Diagnosis not found.');
};

if (method() === 'GET') {
    $search = query_string('search');
    $doctorId = query_int('doctor_id');
    $limit = min(500, query_int('limit', 200, 1) ?? 200);

    $where = [];
    $params = [];
    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(dg.diagnosis LIKE ? OR dg.notes LIKE ? OR p.patient_name LIKE ? OR d.doctor_name LIKE ?)';
        array_push($params, $like, $like, $like, $like);
    }
    if ($doctorId !== null) {
        $where[] = 'dg.doctor_ID = ?';
        $params[] = $doctorId;
    }

    $sql = <<<'SQL'
        SELECT dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date,
               dg.appointment_ID, dg.doctor_ID,
               a.appoint_date, a.appoint_time, a.status AS appointment_status,
               p.patient_ID, p.patient_name,
               d.doctor_name, d.specialization, dep.dept_name,
               (SELECT COUNT(*) FROM Prescription pr WHERE pr.diagnosis_ID = dg.diagnosis_ID) AS prescription_count
        FROM Diagnosis dg
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        JOIN Doctor d ON d.doctor_ID = dg.doctor_ID
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY dg.diagnosis_date DESC, dg.diagnosis_ID DESC LIMIT ' . $limit;

    respond_ok(['diagnoses' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $input = request_body();

    $diagnosis = input_string($input, 'diagnosis', 'Diagnosis', true, 255);
    $notes = input_text($input, 'notes', 'Notes', false);
    $diagnosisDate = input_date($input, 'diagnosis_date', 'Diagnosis date');
    $appointmentId = input_int($input, 'appointment_ID', 'Appointment', true, 1);
    $doctorId = input_int($input, 'doctor_ID', 'Doctor', true, 1);

    fetch_one($db, 'SELECT appointment_ID FROM Appointment WHERE appointment_ID = ?', [$appointmentId], 'The selected appointment does not exist.');
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$doctorId], 'The selected doctor does not exist.');

    $existing = fetch_all($db, 'SELECT diagnosis_ID FROM Diagnosis WHERE appointment_ID = ? LIMIT 1', [$appointmentId]);
    if ($existing !== []) {
        throw new HttpError(
            409,
            'This appointment already has a diagnosis. Edit the existing medical record instead.',
            'duplicate_diagnosis'
        );
    }

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Diagnosis (diagnosis, notes, diagnosis_date, appointment_ID, doctor_ID)
        VALUES (:diagnosis, :notes, :diagnosis_date, :appointment_ID, :doctor_ID)
        SQL);
    $statement->execute([
        'diagnosis' => $diagnosis,
        'notes' => $notes,
        'diagnosis_date' => $diagnosisDate,
        'appointment_ID' => $appointmentId,
        'doctor_ID' => $doctorId,
    ]);

    $id = (int) $db->lastInsertId();
    respond_ok(['diagnosis' => $fetchDiagnosis($db, $id)], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    $current = fetch_one($db, 'SELECT * FROM Diagnosis WHERE diagnosis_ID = ?', [$id], 'Diagnosis not found.');
    $input = request_body();

    $diagnosis = array_key_exists('diagnosis', $input)
        ? input_string($input, 'diagnosis', 'Diagnosis', true, 255)
        : $current['diagnosis'];
    $notes = array_key_exists('notes', $input)
        ? input_text($input, 'notes', 'Notes', false)
        : $current['notes'];
    $diagnosisDate = array_key_exists('diagnosis_date', $input)
        ? input_date($input, 'diagnosis_date', 'Diagnosis date')
        : $current['diagnosis_date'];

    $statement = $db->prepare(<<<'SQL'
        UPDATE Diagnosis
        SET diagnosis = :diagnosis,
            notes = :notes,
            diagnosis_date = :diagnosis_date
        WHERE diagnosis_ID = :diagnosis_ID
        SQL);
    $statement->execute([
        'diagnosis' => $diagnosis,
        'notes' => $notes,
        'diagnosis_date' => $diagnosisDate,
        'diagnosis_ID' => $id,
    ]);

    respond_ok(['diagnosis' => $fetchDiagnosis($db, $id)]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT diagnosis_ID FROM Diagnosis WHERE diagnosis_ID = ?', [$id], 'Diagnosis not found.');

    $prescriptionCount = fetch_one($db, 'SELECT COUNT(*) AS total FROM Prescription WHERE diagnosis_ID = ?', [$id]);
    if ((int) $prescriptionCount['total'] > 0) {
        throw new HttpError(
            409,
            'This diagnosis has prescriptions attached. Remove them before deleting the diagnosis.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Diagnosis WHERE diagnosis_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'diagnosis_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
