<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$fetchAdmission = static function (PDO $db, int $id): array {
    return fetch_one($db, <<<'SQL'
        SELECT ad.admission_ID, ad.patient_ID, ad.room_ID, ad.doctor_ID,
               ad.admit_date, ad.discharge_date, ad.daily_rate,
               p.patient_name, p.phone_number AS patient_phone,
               d.doctor_name, r.room_number, r.room_type, r.bed_count,
               (SELECT COUNT(*)
                  FROM Admission a2
                 WHERE a2.room_ID = ad.room_ID
                   AND a2.discharge_date IS NULL) AS room_occupied,
               CASE WHEN ad.discharge_date IS NULL THEN 'Admitted' ELSE 'Discharged' END AS stay_status
        FROM Admission ad
        JOIN Patient p ON p.patient_ID = ad.patient_ID
        JOIN Doctor d ON d.doctor_ID = ad.doctor_ID
        JOIN Room r ON r.room_ID = ad.room_ID
        WHERE ad.admission_ID = ?
        SQL, [$id], 'Admission not found.');
};

$assertPatientNotAdmitted = static function (PDO $db, int $patientId, ?int $ignoreId = null): void {
    $sql = 'SELECT admission_ID FROM Admission WHERE patient_ID = ? AND discharge_date IS NULL';
    $params = [$patientId];
    if ($ignoreId !== null) {
        $sql .= ' AND admission_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    if (fetch_all($db, $sql, $params) !== []) {
        throw new HttpError(
            409,
            'This patient already has an active admission. Discharge the current stay first.',
            'patient_already_admitted'
        );
    }
};

if (method() === 'GET') {
    $search = query_string('search');
    $activeOnly = query_string('active') === '1';
    $limit = min(500, query_int('limit', 200, 1) ?? 200);

    $where = [];
    $params = [];
    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(p.patient_name LIKE ? OR p.phone_number LIKE ? OR d.doctor_name LIKE ? OR r.room_number LIKE ? OR r.room_type LIKE ?)';
        array_push($params, $like, $like, $like, $like, $like);
    }
    if ($activeOnly) {
        $where[] = 'ad.discharge_date IS NULL';
    }

    $sql = <<<'SQL'
        SELECT ad.admission_ID, ad.patient_ID, ad.room_ID, ad.doctor_ID,
               ad.admit_date, ad.discharge_date, ad.daily_rate,
               p.patient_name, p.phone_number AS patient_phone, p.blood_type,
               d.doctor_name, r.room_number, r.room_type, r.bed_count,
               (SELECT COUNT(*)
                  FROM Admission a2
                 WHERE a2.room_ID = ad.room_ID
                   AND a2.discharge_date IS NULL) AS room_occupied,
               CASE WHEN ad.discharge_date IS NULL THEN 'Admitted' ELSE 'Discharged' END AS stay_status
        FROM Admission ad
        JOIN Patient p ON p.patient_ID = ad.patient_ID
        JOIN Doctor d ON d.doctor_ID = ad.doctor_ID
        JOIN Room r ON r.room_ID = ad.room_ID
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY (ad.discharge_date IS NULL) DESC, ad.admit_date DESC, ad.admission_ID DESC LIMIT ' . $limit;

    respond_ok(['admissions' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $input = request_body();

    $patientId = input_int($input, 'patient_ID', 'Patient', true, 1);
    $roomId = input_int($input, 'room_ID', 'Room', true, 1);
    $doctorId = input_int($input, 'doctor_ID', 'Doctor', true, 1);
    $admitDate = input_date($input, 'admit_date', 'Admit date');
    $dischargeDate = input_date($input, 'discharge_date', 'Discharge date', false);
    $dailyRate = input_decimal($input, 'daily_rate', 'Daily rate', true, 0, 99999999.99);

    if ($dischargeDate !== null && $dischargeDate < $admitDate) {
        throw new HttpError(422, 'Discharge date cannot be before the admit date.', 'validation_error', [
            'discharge_date' => 'Must be on or after the admit date.',
        ]);
    }

    fetch_one($db, 'SELECT patient_ID FROM Patient WHERE patient_ID = ?', [$patientId], 'The selected patient does not exist.');
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$doctorId], 'The selected doctor does not exist.');
    $assertPatientNotAdmitted($db, $patientId);

    $db->beginTransaction();
    try {
        $room = fetch_one($db, 'SELECT room_ID, room_number, bed_count FROM Room WHERE room_ID = ? FOR UPDATE', [$roomId], 'The selected room does not exist.');
        $occupied = fetch_one(
            $db,
            'SELECT COUNT(*) AS total FROM Admission WHERE room_ID = ? AND discharge_date IS NULL',
            [$roomId]
        );

        if ($dischargeDate === null && (int) $occupied['total'] >= (int) $room['bed_count']) {
            throw new HttpError(
                409,
                'Room ' . $room['room_number'] . ' is full. Choose a room with an available bed.',
                'room_full'
            );
        }

        $statement = $db->prepare(<<<'SQL'
            INSERT INTO Admission (patient_ID, room_ID, doctor_ID, admit_date, discharge_date, daily_rate)
            VALUES (:patient_ID, :room_ID, :doctor_ID, :admit_date, :discharge_date, :daily_rate)
            SQL);
        $statement->execute([
            'patient_ID' => $patientId,
            'room_ID' => $roomId,
            'doctor_ID' => $doctorId,
            'admit_date' => $admitDate,
            'discharge_date' => $dischargeDate,
            'daily_rate' => $dailyRate,
        ]);

        $id = (int) $db->lastInsertId();
        $db->commit();
    } catch (Throwable $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }

    respond_ok(['admission' => $fetchAdmission($db, $id)], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    $current = fetch_one($db, 'SELECT * FROM Admission WHERE admission_ID = ?', [$id], 'Admission not found.');
    $input = request_body();

    $patientId = array_key_exists('patient_ID', $input)
        ? input_int($input, 'patient_ID', 'Patient', true, 1)
        : (int) $current['patient_ID'];
    $roomId = array_key_exists('room_ID', $input)
        ? input_int($input, 'room_ID', 'Room', true, 1)
        : (int) $current['room_ID'];
    $doctorId = array_key_exists('doctor_ID', $input)
        ? input_int($input, 'doctor_ID', 'Doctor', true, 1)
        : (int) $current['doctor_ID'];
    $admitDate = array_key_exists('admit_date', $input)
        ? input_date($input, 'admit_date', 'Admit date')
        : $current['admit_date'];
    $dischargeDate = array_key_exists('discharge_date', $input)
        ? input_date($input, 'discharge_date', 'Discharge date', false)
        : $current['discharge_date'];
    $dailyRate = array_key_exists('daily_rate', $input)
        ? input_decimal($input, 'daily_rate', 'Daily rate', true, 0, 99999999.99)
        : $current['daily_rate'];

    if ($dischargeDate !== null && $dischargeDate < $admitDate) {
        throw new HttpError(422, 'Discharge date cannot be before the admit date.', 'validation_error', [
            'discharge_date' => 'Must be on or after the admit date.',
        ]);
    }

    fetch_one($db, 'SELECT patient_ID FROM Patient WHERE patient_ID = ?', [$patientId], 'The selected patient does not exist.');
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$doctorId], 'The selected doctor does not exist.');
    if ($dischargeDate === null) {
        $assertPatientNotAdmitted($db, $patientId, $id);
    }

    $db->beginTransaction();
    try {
        $room = fetch_one($db, 'SELECT room_ID, room_number, bed_count FROM Room WHERE room_ID = ? FOR UPDATE', [$roomId], 'The selected room does not exist.');

        if ($dischargeDate === null) {
            $occupied = fetch_one($db, <<<'SQL'
                SELECT COUNT(*) AS total
                FROM Admission
                WHERE room_ID = ?
                  AND discharge_date IS NULL
                  AND admission_ID <> ?
                SQL, [$roomId, $id]);

            if ((int) $occupied['total'] >= (int) $room['bed_count']) {
                throw new HttpError(
                    409,
                    'Room ' . $room['room_number'] . ' is full. Choose a room with an available bed.',
                    'room_full'
                );
            }
        }

        $statement = $db->prepare(<<<'SQL'
            UPDATE Admission
            SET patient_ID = :patient_ID,
                room_ID = :room_ID,
                doctor_ID = :doctor_ID,
                admit_date = :admit_date,
                discharge_date = :discharge_date,
                daily_rate = :daily_rate
            WHERE admission_ID = :admission_ID
            SQL);
        $statement->execute([
            'patient_ID' => $patientId,
            'room_ID' => $roomId,
            'doctor_ID' => $doctorId,
            'admit_date' => $admitDate,
            'discharge_date' => $dischargeDate,
            'daily_rate' => $dailyRate,
            'admission_ID' => $id,
        ]);

        $db->commit();
    } catch (Throwable $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }

    respond_ok(['admission' => $fetchAdmission($db, $id)]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT admission_ID FROM Admission WHERE admission_ID = ?', [$id], 'Admission not found.');

    $billItems = fetch_one($db, 'SELECT COUNT(*) AS total FROM Bill_item WHERE admission_ID = ?', [$id]);
    if ((int) $billItems['total'] > 0) {
        throw new HttpError(
            409,
            'This admission is referenced by a billing charge. Remove the charge first.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Admission WHERE admission_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'admission_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
