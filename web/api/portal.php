<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT');

$db = db();

$user = require_login();
$role = (string) $user['role'];
$sessionDoctorId = $role === 'doctor' ? (int) ($user['doctor_ID'] ?? $user['id'] ?? 0) : 0;

$input = method() === 'GET' ? $_GET : request_body();
$action = query_string('action');
if ($action === '') {
    $action = trim((string) ($input['action'] ?? 'overview'));
}

$allowedStatuses = ['Scheduled', 'Completed', 'Cancelled', 'No-Show'];

/* --------------------------------------------------------------------------
   Shared read helpers
   -------------------------------------------------------------------------- */

$appointmentSelect = <<<'SQL'
    SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
           a.doctor_ID, a.patient_ID,
           p.patient_name, p.phone_number AS patient_phone,
           p.gender AS patient_gender, p.blood_type AS patient_blood_type,
           d.doctor_name, d.specialization, dep.dept_name,
           dg.diagnosis_ID, dg.diagnosis, dg.notes AS diagnosis_notes,
           dg.diagnosis_date
    FROM Appointment a
    JOIN Patient p ON p.patient_ID = a.patient_ID
    JOIN Doctor d ON d.doctor_ID = a.doctor_ID
    JOIN Department dep ON dep.dept_ID = d.dept_ID
    LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
SQL;

$fetchAppointment = static function (PDO $db, int $id, string $select): array {
    return fetch_one($db, $select . ' WHERE a.appointment_ID = ?', [$id], 'Appointment not found.');
};

$patientProfile = static function (PDO $db, int $patientId): array {
    return fetch_one($db, <<<'SQL'
        SELECT p.patient_ID, p.patient_name, p.gender, p.date_of_birth,
               TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age,
               p.phone_number, p.address, p.blood_type,
               IF(EXISTS(
                   SELECT 1 FROM Admission ad
                   WHERE ad.patient_ID = p.patient_ID
                     AND ad.discharge_date IS NULL
               ), 1, 0) AS is_admitted,
               (SELECT ad.admission_ID
                  FROM Admission ad
                 WHERE ad.patient_ID = p.patient_ID
                   AND ad.discharge_date IS NULL
                 ORDER BY ad.admission_ID DESC
                 LIMIT 1) AS active_admission_ID,
               (SELECT CONCAT(r.room_number, ' · ', COALESCE(r.room_type, 'General'))
                  FROM Admission ad
                  JOIN Room r ON r.room_ID = ad.room_ID
                 WHERE ad.patient_ID = p.patient_ID
                   AND ad.discharge_date IS NULL
                 ORDER BY ad.admission_ID DESC
                 LIMIT 1) AS current_room
        FROM Patient p
        WHERE p.patient_ID = ?
        SQL, [$patientId], 'Patient not found.');
};

$doctorProfile = static function (PDO $db, int $doctorId): array {
    return fetch_one($db, <<<'SQL'
        SELECT d.doctor_ID, d.doctor_name, d.specialization, d.phone_number, d.email,
               d.dept_ID, dep.dept_name, dep.dept_location, dep.dept_phoneNumber,
               (SELECT COUNT(*) FROM Appointment a WHERE a.doctor_ID = d.doctor_ID) AS appointment_count,
               (SELECT COUNT(*)
                  FROM Appointment a
                 WHERE a.doctor_ID = d.doctor_ID
                   AND a.status = 'Scheduled'
                   AND a.appoint_date >= CURDATE()) AS upcoming_count,
               (SELECT COUNT(DISTINCT a.patient_ID)
                  FROM Appointment a
                 WHERE a.doctor_ID = d.doctor_ID) AS patient_count,
               (SELECT COUNT(*)
                  FROM Admission ad
                 WHERE ad.doctor_ID = d.doctor_ID
                   AND ad.discharge_date IS NULL) AS active_admissions,
               (SELECT COUNT(*) FROM Diagnosis dg WHERE dg.doctor_ID = d.doctor_ID) AS diagnosis_count
        FROM Doctor d
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        WHERE d.doctor_ID = ?
        SQL, [$doctorId], 'Doctor not found.');
};

$appointmentsForDoctor = static function (
    PDO $db,
    string $select,
    int $doctorId,
    string $scope = 'all',
    string $status = ''
) use ($allowedStatuses): array {
    $where = ['a.doctor_ID = ?'];
    $params = [$doctorId];
    $order = 'a.appoint_date DESC, a.appoint_time DESC';

    if ($scope === 'upcoming') {
        $where[] = "a.status = 'Scheduled'";
        $where[] = 'a.appoint_date >= CURDATE()';
        $order = 'a.appoint_date ASC, a.appoint_time ASC';
    } elseif ($scope === 'past') {
        $where[] = "(a.appoint_date < CURDATE() OR a.status <> 'Scheduled')";
    }

    if ($status !== '' && in_array($status, $allowedStatuses, true)) {
        $where[] = 'a.status = ?';
        $params[] = $status;
    }

    return fetch_all(
        $db,
        $select . ' WHERE ' . implode(' AND ', $where) . ' ORDER BY ' . $order . ' LIMIT 500',
        $params
    );
};

$historyForPatient = static function (PDO $db, int $patientId): array {
    $visits = fetch_all($db, <<<'SQL'
        SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
               d.doctor_ID, d.doctor_name, d.specialization, dep.dept_name,
               dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date
        FROM Appointment a
        JOIN Doctor d ON d.doctor_ID = a.doctor_ID
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
        WHERE a.patient_ID = ?
        ORDER BY a.appoint_date DESC, a.appoint_time DESC
        SQL, [$patientId]);

    $prescriptions = fetch_all($db, <<<'SQL'
        SELECT pr.prescription_ID, pr.diagnosis_ID, pr.duration, pr.dose,
               m.medicine_ID, m.name AS medicine_name, m.unit_price, m.stock_qty,
               doc.doctor_ID, doc.doctor_name,
               dg.diagnosis, dg.diagnosis_date
        FROM Prescription pr
        JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
        JOIN Doctor doc ON doc.doctor_ID = pr.doctor_ID
        WHERE a.patient_ID = ?
        ORDER BY dg.diagnosis_date DESC, pr.prescription_ID DESC
        SQL, [$patientId]);

    $byDiagnosis = [];
    foreach ($prescriptions as $prescription) {
        $byDiagnosis[(int) $prescription['diagnosis_ID']][] = $prescription;
    }

    foreach ($visits as &$visit) {
        $diagnosisId = (int) ($visit['diagnosis_ID'] ?? 0);
        $visit['medicines'] = $diagnosisId > 0 ? ($byDiagnosis[$diagnosisId] ?? []) : [];
    }
    unset($visit);

    return [
        'visits' => $visits,
        'prescriptions' => $prescriptions,
    ];
};

$admissionsForPatient = static function (PDO $db, int $patientId): array {
    return fetch_all($db, <<<'SQL'
        SELECT ad.admission_ID, ad.patient_ID, ad.room_ID, ad.doctor_ID,
               ad.admit_date, ad.discharge_date, ad.daily_rate,
               r.room_number, r.room_type, r.bed_count,
               d.doctor_name, d.specialization,
               p.patient_name, p.phone_number AS patient_phone, p.blood_type,
               CASE WHEN ad.discharge_date IS NULL THEN 'Admitted' ELSE 'Discharged' END AS stay_status,
               GREATEST(1, DATEDIFF(COALESCE(ad.discharge_date, CURDATE()), ad.admit_date)) AS nights,
               (GREATEST(1, DATEDIFF(COALESCE(ad.discharge_date, CURDATE()), ad.admit_date)) * ad.daily_rate) AS estimated_cost
        FROM Admission ad
        JOIN Patient p ON p.patient_ID = ad.patient_ID
        JOIN Room r ON r.room_ID = ad.room_ID
        JOIN Doctor d ON d.doctor_ID = ad.doctor_ID
        WHERE ad.patient_ID = ?
        ORDER BY (ad.discharge_date IS NULL) DESC, ad.admit_date DESC
        SQL, [$patientId]);
};

$assignedPatient = static function (PDO $db, int $doctorId, int $patientId) use ($patientProfile): array {
    $assigned = fetch_one($db, <<<'SQL'
        SELECT p.patient_ID
        FROM Patient p
        WHERE p.patient_ID = ?
          AND (
              EXISTS(
                  SELECT 1 FROM Appointment a
                  WHERE a.patient_ID = p.patient_ID
                    AND a.doctor_ID = ?
              )
              OR EXISTS(
                  SELECT 1 FROM Admission ad
                  WHERE ad.patient_ID = p.patient_ID
                    AND ad.doctor_ID = ?
              )
          )
        LIMIT 1
        SQL, [$patientId, $doctorId, $doctorId]);

    if ((int) $assigned['patient_ID'] !== $patientId) {
        throw new HttpError(403, 'This patient is not assigned to your care.', 'forbidden');
    }

    return $patientProfile($db, $patientId);
};

$doctorAssignedPatients = static function (PDO $db, int $doctorId, string $search = ''): array {
    $where = [
        '(EXISTS(
            SELECT 1 FROM Appointment a
            WHERE a.patient_ID = p.patient_ID AND a.doctor_ID = ?
        ) OR EXISTS(
            SELECT 1 FROM Admission ad
            WHERE ad.patient_ID = p.patient_ID AND ad.doctor_ID = ?
        ))',
    ];
    $params = [$doctorId, $doctorId];

    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(p.patient_name LIKE ? OR p.phone_number LIKE ? OR p.blood_type LIKE ?)';
        array_push($params, $like, $like, $like);
    }

    return fetch_all($db, <<<SQL
        SELECT p.patient_ID, p.patient_name, p.gender, p.date_of_birth,
               TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age,
               p.phone_number, p.address, p.blood_type,
               (SELECT COUNT(*)
                  FROM Appointment a
                 WHERE a.patient_ID = p.patient_ID
                   AND a.doctor_ID = ?) AS visit_count,
               (SELECT MAX(a.appoint_date)
                  FROM Appointment a
                 WHERE a.patient_ID = p.patient_ID
                   AND a.doctor_ID = ?) AS last_visit,
               IF(EXISTS(
                   SELECT 1 FROM Admission ad
                   WHERE ad.patient_ID = p.patient_ID
                     AND ad.discharge_date IS NULL
               ), 1, 0) AS is_admitted,
               (SELECT r.room_number
                  FROM Admission ad
                  JOIN Room r ON r.room_ID = ad.room_ID
                 WHERE ad.patient_ID = p.patient_ID
                   AND ad.discharge_date IS NULL
                 ORDER BY ad.admission_ID DESC
                 LIMIT 1) AS current_room
        FROM Patient p
        WHERE {$where[0]}
        SQL . ($search !== '' ? ' AND ' . $where[1] : '') . '
        ORDER BY last_visit DESC, p.patient_name ASC
        LIMIT 300', [$doctorId, $doctorId, ...$params]);
};

$diagnosesForDoctor = static function (PDO $db, int $doctorId, string $search = ''): array {
    $where = ['dg.doctor_ID = ?'];
    $params = [$doctorId];

    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(dg.diagnosis LIKE ? OR dg.notes LIKE ? OR p.patient_name LIKE ?)';
        array_push($params, $like, $like, $like);
    }

    $sql = <<<'SQL'
        SELECT dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date,
               dg.appointment_ID, dg.doctor_ID,
               a.appoint_date, a.appoint_time, a.status AS appointment_status,
               p.patient_ID, p.patient_name, p.phone_number AS patient_phone,
               d.doctor_name, dep.dept_name,
               (SELECT COUNT(*) FROM Prescription pr WHERE pr.diagnosis_ID = dg.diagnosis_ID) AS prescription_count
        FROM Diagnosis dg
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        JOIN Doctor d ON d.doctor_ID = dg.doctor_ID
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        SQL;

    $sql .= ' WHERE ' . implode(' AND ', $where);
    $sql .= ' ORDER BY dg.diagnosis_date DESC, dg.diagnosis_ID DESC LIMIT 500';

    return fetch_all($db, $sql, $params);
};

/* --------------------------------------------------------------------------
   GET actions
   -------------------------------------------------------------------------- */

if (method() === 'GET') {
    if ($action === 'overview') {
        $workspaceRole = require_role('doctor', 'receptionist')['role'];

        if ($workspaceRole === 'doctor') {
            $profile = $doctorProfile($db, $sessionDoctorId);

            $stats = fetch_one($db, <<<'SQL'
                SELECT
                    (SELECT COUNT(*) FROM Appointment a
                      WHERE a.doctor_ID = ? AND a.appoint_date = CURDATE()) AS today_appointments,
                    (SELECT COUNT(*) FROM Appointment a
                      WHERE a.doctor_ID = ? AND a.status = 'Scheduled' AND a.appoint_date >= CURDATE()) AS upcoming_appointments,
                    (SELECT COUNT(DISTINCT a.patient_ID) FROM Appointment a
                      WHERE a.doctor_ID = ?) AS patients,
                    (SELECT COUNT(*) FROM Admission ad
                      WHERE ad.doctor_ID = ? AND ad.discharge_date IS NULL) AS active_admissions,
                    (SELECT COUNT(*) FROM Diagnosis dg
                      WHERE dg.doctor_ID = ?) AS diagnoses,
                    (SELECT COUNT(*)
                       FROM Appointment a
                       LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
                      WHERE a.doctor_ID = ?
                        AND a.status IN ('Scheduled', 'Completed')
                        AND dg.diagnosis_ID IS NULL) AS awaiting_records
                SQL, array_fill(0, 6, $sessionDoctorId));

            $todayAppointments = fetch_all(
                $db,
                $appointmentSelect . ' WHERE a.doctor_ID = ? AND a.appoint_date = CURDATE()
                 ORDER BY a.appoint_time ASC LIMIT 50',
                [$sessionDoctorId]
            );

            $recentDiagnoses = fetch_all($db, <<<'SQL'
                SELECT dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date,
                       dg.appointment_ID, p.patient_ID, p.patient_name,
                       (SELECT COUNT(*) FROM Prescription pr WHERE pr.diagnosis_ID = dg.diagnosis_ID) AS prescription_count
                FROM Diagnosis dg
                JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
                JOIN Patient p ON p.patient_ID = a.patient_ID
                WHERE dg.doctor_ID = ?
                ORDER BY dg.diagnosis_date DESC, dg.diagnosis_ID DESC
                LIMIT 5
                SQL, [$sessionDoctorId]);

            $activeAdmissions = fetch_all($db, <<<'SQL'
                SELECT ad.admission_ID, ad.admit_date, ad.discharge_date, ad.daily_rate,
                       p.patient_ID, p.patient_name, p.phone_number AS patient_phone,
                       r.room_number, r.room_type,
                       'Admitted' AS stay_status
                FROM Admission ad
                JOIN Patient p ON p.patient_ID = ad.patient_ID
                JOIN Room r ON r.room_ID = ad.room_ID
                WHERE ad.doctor_ID = ? AND ad.discharge_date IS NULL
                ORDER BY ad.admit_date DESC
                LIMIT 5
                SQL, [$sessionDoctorId]);

            respond_ok([
                'role' => 'doctor',
                'profile' => $profile,
                'stats' => $stats,
                'today_appointments' => $todayAppointments,
                'next_appointments' => array_slice(
                    $appointmentsForDoctor($db, $appointmentSelect, $sessionDoctorId, 'upcoming'),
                    0,
                    5
                ),
                'recent_diagnoses' => $recentDiagnoses,
                'active_admissions' => $activeAdmissions,
            ]);
        }

        // Receptionist overview.
        $stats = fetch_one($db, <<<'SQL'
            SELECT
                (SELECT COUNT(*) FROM Patient) AS patients,
                (SELECT COUNT(*) FROM Appointment WHERE appoint_date = CURDATE()) AS appointments_today,
                (SELECT COUNT(*) FROM Appointment
                  WHERE appoint_date = CURDATE() AND status = 'Scheduled') AS scheduled_today,
                (SELECT COALESCE(SUM(bed_count), 0) FROM Room) AS total_beds,
                (SELECT COUNT(*) FROM Admission WHERE discharge_date IS NULL) AS occupied_beds,
                (SELECT COUNT(*) FROM Billing WHERE payment_status <> 'Paid') AS open_bills,
                (SELECT COALESCE(SUM(bi.unit_price * bi.quantity), 0)
                   FROM Billing b
                   LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
                  WHERE b.payment_status <> 'Paid') AS outstanding,
                (SELECT COUNT(*) FROM Admission WHERE discharge_date IS NULL) AS admitted
            SQL);

        $stats['available_beds'] = max(0, (int) $stats['total_beds'] - (int) $stats['occupied_beds']);

        $todaySchedule = fetch_all(
            $db,
            $appointmentSelect . ' WHERE a.appoint_date = CURDATE() ORDER BY a.appoint_time ASC LIMIT 100'
        );

        $rooms = fetch_all($db, <<<'SQL'
            SELECT r.room_ID, r.room_number, r.room_type, r.bed_count,
                   COUNT(ad.admission_ID) AS occupied_beds,
                   r.bed_count - COUNT(ad.admission_ID) AS available_beds
            FROM Room r
            LEFT JOIN Admission ad ON ad.room_ID = r.room_ID AND ad.discharge_date IS NULL
            GROUP BY r.room_ID, r.room_number, r.room_type, r.bed_count
            ORDER BY available_beds DESC, r.room_number ASC
            LIMIT 10
            SQL);

        $recentPatients = fetch_all($db, <<<'SQL'
            SELECT p.patient_ID, p.patient_name, p.gender, p.date_of_birth,
                   p.phone_number, p.blood_type,
                   TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age
            FROM Patient p
            ORDER BY p.patient_ID DESC
            LIMIT 6
            SQL);

        $openBills = fetch_all($db, <<<'SQL'
            SELECT b.bill_ID, b.bill_date, b.payment_status,
                   p.patient_ID, p.patient_name, p.phone_number AS patient_phone,
                   COUNT(bi.bill_item_ID) AS item_count,
                   COALESCE(SUM(bi.unit_price * bi.quantity), 0) AS total
            FROM Billing b
            JOIN Patient p ON p.patient_ID = b.patient_ID
            LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
            WHERE b.payment_status <> 'Paid'
            GROUP BY b.bill_ID, b.bill_date, b.payment_status, p.patient_ID, p.patient_name, p.phone_number
            ORDER BY b.bill_date DESC, b.bill_ID DESC
            LIMIT 6
            SQL);

        respond_ok([
            'role' => 'receptionist',
            'stats' => $stats,
            'today_schedule' => $todaySchedule,
            'rooms' => $rooms,
            'recent_patients' => $recentPatients,
            'open_bills' => $openBills,
        ]);
    }

    if ($action === 'profile') {
        if ($role === 'doctor') {
            respond_ok([
                'role' => 'doctor',
                'profile' => $doctorProfile($db, $sessionDoctorId),
            ]);
        }

        if ($role === 'receptionist' || $role === 'admin') {
            respond_ok(['role' => $role, 'user' => $user]);
        }

        throw new HttpError(403, 'Your workspace does not have access to this action.', 'forbidden');
    }

    if ($action === 'appointments') {
        $scope = query_string('scope', 'all');
        if (!in_array($scope, ['all', 'upcoming', 'past'], true)) {
            throw new HttpError(422, 'Invalid appointment scope.', 'validation_error', [
                'scope' => 'Must be all, upcoming or past.',
            ]);
        }
        $status = query_string('status');
        if ($status !== '' && !in_array($status, $allowedStatuses, true)) {
            throw new HttpError(422, 'Invalid appointment status.', 'validation_error', [
                'status' => 'Invalid value.',
            ]);
        }

        if ($role === 'doctor') {
            respond_ok([
                'appointments' => $appointmentsForDoctor(
                    $db,
                    $appointmentSelect,
                    $sessionDoctorId,
                    $scope,
                    $status
                ),
            ]);
        }

        throw new HttpError(403, 'Your workspace does not have access to this action.', 'forbidden');
    }

    if ($action === 'history') {
        if ($role === 'doctor') {
            $patientId = query_int('patient_ID');
            if ($patientId === null) {
                throw new HttpError(422, 'A patient is required.', 'validation_error', [
                    'patient_ID' => 'Required.',
                ]);
            }
            $patient = $assignedPatient($db, $sessionDoctorId, $patientId);
            $history = $historyForPatient($db, $patientId);

            respond_ok([
                'patient' => $patient,
                'visits' => $history['visits'],
                'prescriptions' => $history['prescriptions'],
                'admissions' => $admissionsForPatient($db, $patientId),
            ]);
        }

        throw new HttpError(403, 'Your workspace does not have access to this action.', 'forbidden');
    }

    if ($action === 'prescriptions') {
        if ($role === 'doctor') {
            $prescriptions = fetch_all($db, <<<'SQL'
                SELECT pr.prescription_ID, pr.diagnosis_ID, pr.duration, pr.dose,
                       m.medicine_ID, m.name AS medicine_name, m.unit_price, m.stock_qty,
                       doc.doctor_ID, doc.doctor_name,
                       dg.diagnosis, dg.diagnosis_date,
                       a.appointment_ID, a.appoint_date,
                       p.patient_ID, p.patient_name
                FROM Prescription pr
                JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
                JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
                JOIN Patient p ON p.patient_ID = a.patient_ID
                JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
                JOIN Doctor doc ON doc.doctor_ID = pr.doctor_ID
                WHERE pr.doctor_ID = ?
                ORDER BY pr.prescription_ID DESC
                SQL, [$sessionDoctorId]);

            respond_ok(['prescriptions' => $prescriptions]);
        }

        throw new HttpError(403, 'Your workspace does not have access to this action.', 'forbidden');
    }

    if ($action === 'admissions') {
        if ($role === 'doctor') {
            $admissions = fetch_all($db, <<<'SQL'
                SELECT ad.admission_ID, ad.patient_ID, ad.room_ID, ad.doctor_ID,
                       ad.admit_date, ad.discharge_date, ad.daily_rate,
                       r.room_number, r.room_type, r.bed_count,
                       d.doctor_name, d.specialization,
                       p.patient_name, p.phone_number AS patient_phone, p.blood_type,
                       CASE WHEN ad.discharge_date IS NULL THEN 'Admitted' ELSE 'Discharged' END AS stay_status,
                       GREATEST(1, DATEDIFF(COALESCE(ad.discharge_date, CURDATE()), ad.admit_date)) AS nights,
                       (GREATEST(1, DATEDIFF(COALESCE(ad.discharge_date, CURDATE()), ad.admit_date)) * ad.daily_rate) AS estimated_cost
                FROM Admission ad
                JOIN Patient p ON p.patient_ID = ad.patient_ID
                JOIN Room r ON r.room_ID = ad.room_ID
                JOIN Doctor d ON d.doctor_ID = ad.doctor_ID
                WHERE ad.doctor_ID = ?
                ORDER BY (ad.discharge_date IS NULL) DESC, ad.admit_date DESC
                SQL, [$sessionDoctorId]);

            respond_ok(['admissions' => $admissions]);
        }

        throw new HttpError(403, 'Your workspace does not have access to this action.', 'forbidden');
    }

    if ($action === 'medicines') {
        require_role('doctor');
        $medicines = fetch_all($db, <<<'SQL'
            SELECT medicine_ID, name, unit_price, stock_qty
            FROM Medicine
            WHERE stock_qty > 0
            ORDER BY name ASC
            SQL);

        respond_ok(['medicines' => $medicines]);
    }

    if ($action === 'patients') {
        require_role('doctor');
        respond_ok([
            'patients' => $doctorAssignedPatients($db, $sessionDoctorId, query_string('search')),
        ]);
    }

    if ($action === 'patient') {
        require_role('doctor');
        $patientId = query_int('patient_ID');
        if ($patientId === null) {
            throw new HttpError(422, 'A patient is required.', 'validation_error', [
                'patient_ID' => 'Required.',
            ]);
        }

        $patient = $assignedPatient($db, $sessionDoctorId, $patientId);
        $history = $historyForPatient($db, $patientId);

        respond_ok([
            'patient' => $patient,
            'visits' => $history['visits'],
            'prescriptions' => $history['prescriptions'],
            'admissions' => $admissionsForPatient($db, $patientId),
        ]);
    }

    if ($action === 'diagnoses') {
        require_role('doctor');
        respond_ok([
            'diagnoses' => $diagnosesForDoctor($db, $sessionDoctorId, query_string('search')),
        ]);
    }

    throw new HttpError(404, 'Unknown portal action.', 'not_found');
}

/* --------------------------------------------------------------------------
   POST actions
   -------------------------------------------------------------------------- */

if (method() === 'POST') {
    if ($action === 'diagnosis') {
        require_role('doctor');

        $appointmentId = input_int($input, 'appointment_ID', 'Appointment', true, 1);
        $diagnosisText = input_string($input, 'diagnosis', 'Diagnosis', true, 255);
        $notes = input_text($input, 'notes', 'Notes', false);
        $diagnosisDate = input_date($input, 'diagnosis_date', 'Diagnosis date');

        $appointment = fetch_one(
            $db,
            'SELECT appointment_ID, doctor_ID, patient_ID, status FROM Appointment WHERE appointment_ID = ?',
            [$appointmentId],
            'The selected appointment does not exist.'
        );
        if ((int) $appointment['doctor_ID'] !== $sessionDoctorId) {
            throw new HttpError(403, 'This appointment belongs to another doctor.', 'forbidden');
        }

        $existing = fetch_all(
            $db,
            'SELECT diagnosis_ID FROM Diagnosis WHERE appointment_ID = ? LIMIT 1',
            [$appointmentId]
        );
        if ($existing !== []) {
            throw new HttpError(
                409,
                'This appointment already has a diagnosis. Edit the existing record instead.',
                'duplicate_diagnosis'
            );
        }

        $statement = $db->prepare(<<<'SQL'
            INSERT INTO Diagnosis (diagnosis, notes, diagnosis_date, appointment_ID, doctor_ID)
            VALUES (:diagnosis, :notes, :diagnosis_date, :appointment_ID, :doctor_ID)
            SQL);
        $statement->execute([
            'diagnosis' => $diagnosisText,
            'notes' => $notes,
            'diagnosis_date' => $diagnosisDate,
            'appointment_ID' => $appointmentId,
            'doctor_ID' => $sessionDoctorId,
        ]);

        $diagnosisId = (int) $db->lastInsertId();

        if ($appointment['status'] === 'Scheduled') {
            $db->prepare("UPDATE Appointment SET status = 'Completed' WHERE appointment_ID = ?")
                ->execute([$appointmentId]);
        }

        $diagnosis = fetch_one($db, <<<'SQL'
            SELECT dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date,
                   dg.appointment_ID, dg.doctor_ID,
                   a.appoint_date, a.appoint_time, a.status AS appointment_status,
                   p.patient_ID, p.patient_name
            FROM Diagnosis dg
            JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
            JOIN Patient p ON p.patient_ID = a.patient_ID
            WHERE dg.diagnosis_ID = ?
            SQL, [$diagnosisId]);

        respond_ok(['diagnosis' => $diagnosis], 201);
    }

    if ($action === 'prescription') {
        require_role('doctor');

        $diagnosisId = input_int($input, 'diagnosis_ID', 'Diagnosis', true, 1);
        $medicineId = input_int($input, 'medicine_ID', 'Medicine', true, 1);
        $duration = input_int($input, 'duration', 'Duration (days)', false, 1, 3650);
        $dose = input_string($input, 'dose', 'Dose', false, 50);

        $diagnosis = fetch_one(
            $db,
            'SELECT diagnosis_ID, doctor_ID FROM Diagnosis WHERE diagnosis_ID = ?',
            [$diagnosisId],
            'The selected diagnosis does not exist.'
        );
        if ((int) $diagnosis['doctor_ID'] !== $sessionDoctorId) {
            throw new HttpError(403, 'This diagnosis belongs to another doctor.', 'forbidden');
        }

        $medicine = fetch_one(
            $db,
            'SELECT medicine_ID, name FROM Medicine WHERE medicine_ID = ?',
            [$medicineId],
            'The selected medicine does not exist.'
        );

        $existing = fetch_all(
            $db,
            'SELECT prescription_ID FROM Prescription WHERE diagnosis_ID = ? AND medicine_ID = ? LIMIT 1',
            [$diagnosisId, $medicineId]
        );
        if ($existing !== []) {
            throw new HttpError(
                409,
                'This medicine is already prescribed for this diagnosis.',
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
            'doctor_ID' => $sessionDoctorId,
            'duration' => $duration,
            'dose' => $dose,
        ]);

        $prescription = fetch_one($db, <<<'SQL'
            SELECT pr.prescription_ID, pr.diagnosis_ID, pr.medicine_ID, pr.doctor_ID,
                   pr.duration, pr.dose,
                   m.name AS medicine_name, m.unit_price, m.stock_qty,
                   dg.diagnosis, dg.diagnosis_date,
                   p.patient_ID, p.patient_name
            FROM Prescription pr
            JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
            JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
            JOIN Patient p ON p.patient_ID = a.patient_ID
            JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
            WHERE pr.prescription_ID = ?
            SQL, [(int) $db->lastInsertId()]);

        respond_ok([
            'prescription' => $prescription,
            'medicine' => $medicine,
        ], 201);
    }

    if ($action === 'appointment_status') {
        require_role('doctor');

        $appointmentId = input_int($input, 'appointment_ID', 'Appointment', true, 1);
        $status = input_enum($input, 'status', $allowedStatuses, 'Status');

        $appointment = fetch_one(
            $db,
            'SELECT appointment_ID, doctor_ID FROM Appointment WHERE appointment_ID = ?',
            [$appointmentId],
            'Appointment not found.'
        );
        if ((int) $appointment['doctor_ID'] !== $sessionDoctorId) {
            throw new HttpError(403, 'This appointment belongs to another doctor.', 'forbidden');
        }

        $db->prepare('UPDATE Appointment SET status = ? WHERE appointment_ID = ?')
            ->execute([$status, $appointmentId]);

        respond_ok([
            'appointment' => $fetchAppointment($db, $appointmentId, $appointmentSelect),
        ]);
    }

    throw new HttpError(404, 'Unknown portal action.', 'not_found');
}

/* --------------------------------------------------------------------------
   PUT actions
   -------------------------------------------------------------------------- */

if ($action === 'diagnosis') {
    require_role('doctor');

    $diagnosisId = query_int('id') ?? input_int($input, 'diagnosis_ID', 'Diagnosis', true, 1);
    $current = fetch_one(
        $db,
        'SELECT diagnosis_ID, doctor_ID FROM Diagnosis WHERE diagnosis_ID = ?',
        [$diagnosisId],
        'Diagnosis not found.'
    );
    if ((int) $current['doctor_ID'] !== $sessionDoctorId) {
        throw new HttpError(403, 'This diagnosis belongs to another doctor.', 'forbidden');
    }

    $diagnosisText = array_key_exists('diagnosis', $input)
        ? input_string($input, 'diagnosis', 'Diagnosis', true, 255)
        : null;
    $notes = array_key_exists('notes', $input)
        ? input_text($input, 'notes', 'Notes', false)
        : null;
    $diagnosisDate = array_key_exists('diagnosis_date', $input)
        ? input_date($input, 'diagnosis_date', 'Diagnosis date')
        : null;

    $fields = [];
    $params = [];
    if ($diagnosisText !== null) {
        $fields[] = 'diagnosis = ?';
        $params[] = $diagnosisText;
    }
    if ($notes !== null) {
        $fields[] = 'notes = ?';
        $params[] = $notes;
    }
    if ($diagnosisDate !== null) {
        $fields[] = 'diagnosis_date = ?';
        $params[] = $diagnosisDate;
    }

    if ($fields !== []) {
        $params[] = $diagnosisId;
        $db->prepare('UPDATE Diagnosis SET ' . implode(', ', $fields) . ' WHERE diagnosis_ID = ?')
            ->execute($params);
    }

    $diagnosis = fetch_one($db, <<<'SQL'
        SELECT dg.diagnosis_ID, dg.diagnosis, dg.notes, dg.diagnosis_date,
               dg.appointment_ID, dg.doctor_ID,
               a.appoint_date, a.appoint_time, a.status AS appointment_status,
               p.patient_ID, p.patient_name
        FROM Diagnosis dg
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        WHERE dg.diagnosis_ID = ?
        SQL, [$diagnosisId]);

    respond_ok(['diagnosis' => $diagnosis]);
}

if ($action === 'prescription') {
    require_role('doctor');

    $prescriptionId = query_int('id') ?? input_int($input, 'prescription_ID', 'Prescription', true, 1);
    $current = fetch_one(
        $db,
        'SELECT prescription_ID, doctor_ID FROM Prescription WHERE prescription_ID = ?',
        [$prescriptionId],
        'Prescription not found.'
    );
    if ((int) $current['doctor_ID'] !== $sessionDoctorId) {
        throw new HttpError(403, 'This prescription belongs to another doctor.', 'forbidden');
    }

    $duration = array_key_exists('duration', $input)
        ? input_int($input, 'duration', 'Duration (days)', false, 1, 3650)
        : null;
    $dose = array_key_exists('dose', $input)
        ? input_string($input, 'dose', 'Dose', false, 50)
        : null;

    $fields = [];
    $params = [];
    if (array_key_exists('duration', $input)) {
        $fields[] = 'duration = ?';
        $params[] = $duration;
    }
    if (array_key_exists('dose', $input)) {
        $fields[] = 'dose = ?';
        $params[] = $dose;
    }

    if ($fields !== []) {
        $params[] = $prescriptionId;
        $db->prepare('UPDATE Prescription SET ' . implode(', ', $fields) . ' WHERE prescription_ID = ?')
            ->execute($params);
    }

    $prescription = fetch_one($db, <<<'SQL'
        SELECT pr.prescription_ID, pr.diagnosis_ID, pr.medicine_ID, pr.doctor_ID,
               pr.duration, pr.dose,
               m.name AS medicine_name, m.unit_price, m.stock_qty,
               dg.diagnosis, dg.diagnosis_date,
               p.patient_ID, p.patient_name
        FROM Prescription pr
        JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
        JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
        JOIN Patient p ON p.patient_ID = a.patient_ID
        JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
        WHERE pr.prescription_ID = ?
        SQL, [$prescriptionId]);

    respond_ok(['prescription' => $prescription]);
}

throw new HttpError(404, 'Unknown portal action.', 'not_found');
