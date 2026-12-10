<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$fetchPrescription = static function (PDO $db, int $id): array {
    return fetch_one($db, <<<'SQL'
        SELECT pr.prescription_ID, pr.diagnosis_ID, pr.medicine_ID, pr.doctor_ID,
               pr.duration, pr.dose,
               m.name AS medicine_name, m.unit_price, m.stock_qty,
               d.doctor_name, dg.diagnosis, dg.diagnosis_date,
               a.patient_ID, p.patient_name
        FROM Prescription pr
        JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
        JOIN Doctor d ON d.doctor_ID = pr.doctor_ID
        JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        WHERE pr.prescription_ID = ?
        SQL, [$id], 'Prescription not found.');
};

if (method() === 'GET') {
    $diagnosisId = query_int('diagnosis_id');
    $limit = min(500, query_int('limit', 200, 1) ?? 200);

    $where = [];
    $params = [];
    if ($diagnosisId !== null) {
        $where[] = 'pr.diagnosis_ID = ?';
        $params[] = $diagnosisId;
    }

    $sql = <<<'SQL'
        SELECT pr.prescription_ID, pr.diagnosis_ID, pr.medicine_ID, pr.doctor_ID,
               pr.duration, pr.dose,
               m.name AS medicine_name, m.unit_price, m.stock_qty,
               d.doctor_name, dg.diagnosis, dg.diagnosis_date,
               a.patient_ID, p.patient_name
        FROM Prescription pr
        JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
        JOIN Doctor d ON d.doctor_ID = pr.doctor_ID
        JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY pr.prescription_ID DESC LIMIT ' . $limit;

    respond_ok(['prescriptions' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $input = request_body();

    $diagnosisId = input_int($input, 'diagnosis_ID', 'Diagnosis', true, 1);
    $medicineId = input_int($input, 'medicine_ID', 'Medicine', true, 1);
    $doctorId = input_int($input, 'doctor_ID', 'Doctor', true, 1);
    $duration = input_int($input, 'duration', 'Duration (days)', false, 1, 3650);
    $dose = input_string($input, 'dose', 'Dose', false, 50);

    fetch_one($db, 'SELECT diagnosis_ID FROM Diagnosis WHERE diagnosis_ID = ?', [$diagnosisId], 'The selected diagnosis does not exist.');
    fetch_one($db, 'SELECT medicine_ID FROM Medicine WHERE medicine_ID = ?', [$medicineId], 'The selected medicine does not exist.');
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$doctorId], 'The selected doctor does not exist.');

    $existing = fetch_all(
        $db,
        'SELECT prescription_ID FROM Prescription WHERE diagnosis_ID = ? AND medicine_ID = ? LIMIT 1',
        [$diagnosisId, $medicineId]
    );
    if ($existing !== []) {
        throw new HttpError(
            409,
            'This medicine is already prescribed for the diagnosis. Edit the existing prescription instead.',
            'duplicate_prescription'
        );
    }

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Prescription (diagnosis_ID, medicine_ID, doctor_ID, duration, dose)
        VALUES (:diagnosis_ID, :medicine_ID, :doctor_ID, :duration, :dose)
        SQL);
    $statement->execute([
        'diagnosis_ID' => $diagnosisId,
        'medicine_ID' => $medicineId,
        'doctor_ID' => $doctorId,
        'duration' => $duration,
        'dose' => $dose,
    ]);

    $id = (int) $db->lastInsertId();
    respond_ok(['prescription' => $fetchPrescription($db, $id)], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    $current = fetch_one($db, 'SELECT * FROM Prescription WHERE prescription_ID = ?', [$id], 'Prescription not found.');
    $input = request_body();

    $duration = array_key_exists('duration', $input)
        ? input_int($input, 'duration', 'Duration (days)', false, 1, 3650)
        : $current['duration'];
    $dose = array_key_exists('dose', $input)
        ? input_string($input, 'dose', 'Dose', false, 50)
        : $current['dose'];

    $statement = $db->prepare(<<<'SQL'
        UPDATE Prescription
        SET duration = :duration,
            dose = :dose
        WHERE prescription_ID = :prescription_ID
        SQL);
    $statement->execute([
        'duration' => $duration,
        'dose' => $dose,
        'prescription_ID' => $id,
    ]);

    respond_ok(['prescription' => $fetchPrescription($db, $id)]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT prescription_ID FROM Prescription WHERE prescription_ID = ?', [$id], 'Prescription not found.');

    $billItems = fetch_one($db, 'SELECT COUNT(*) AS total FROM Bill_item WHERE prescription_ID = ?', [$id]);
    if ((int) $billItems['total'] > 0) {
        throw new HttpError(
            409,
            'This prescription is referenced by a billing charge. Remove the charge first.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Prescription WHERE prescription_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'prescription_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
