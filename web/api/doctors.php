<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$buildPayload = static function (array $input) use ($db): array {
    $doctorName = input_string($input, 'doctor_name', 'Doctor name', true, 100);
    $specialization = input_string($input, 'specialization', 'Specialization', false, 100);
    $phone = input_string($input, 'phone_number', 'Phone number', false, 20);
    $email = input_string($input, 'email', 'Email', false, 100);

    if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        throw new HttpError(422, 'Enter a valid email address.', 'validation_error', [
            'email' => 'Invalid email address.',
        ]);
    }

    $deptId = input_int($input, 'dept_ID', 'Department', true, 1);
    fetch_one($db, 'SELECT dept_ID FROM Department WHERE dept_ID = ?', [$deptId], 'The selected department does not exist.');

    return [
        'doctor_name' => $doctorName,
        'specialization' => $specialization,
        'phone_number' => $phone,
        'email' => $email,
        'dept_ID' => $deptId,
    ];
};

$assertUnique = static function (
    PDO $db,
    string $column,
    string $value,
    string $message,
    ?int $ignoreId = null
): void {
    $allowedColumns = ['phone_number', 'email'];
    if (!in_array($column, $allowedColumns, true)) {
        throw new RuntimeException('Invalid uniqueness column.');
    }

    $sql = "SELECT doctor_ID FROM Doctor WHERE {$column} = ?";
    $params = [$value];
    if ($ignoreId !== null) {
        $sql .= ' AND doctor_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    if (fetch_all($db, $sql, $params) !== []) {
        throw new HttpError(409, $message, 'duplicate_value', [$column => 'Already in use.']);
    }
};

if (method() === 'GET') {
    $search = query_string('search');
    $limit = min(300, query_int('limit', 100, 1) ?? 100);
    $deptId = query_int('dept_ID');

    $where = [];
    $params = [];
    if ($search !== '') {
        $like = '%' . $search . '%';
        $where[] = '(d.doctor_name LIKE ? OR d.specialization LIKE ? OR d.email LIKE ? OR d.phone_number LIKE ? OR dep.dept_name LIKE ?)';
        array_push($params, $like, $like, $like, $like, $like);
    }
    if ($deptId !== null) {
        $where[] = 'd.dept_ID = ?';
        $params[] = $deptId;
    }

    $sql = <<<'SQL'
        SELECT d.doctor_ID, d.doctor_name, d.specialization, d.phone_number, d.email,
               d.dept_ID, dep.dept_name, dep.dept_location,
               (SELECT COUNT(*) FROM Appointment a WHERE a.doctor_ID = d.doctor_ID) AS appointment_count,
               (SELECT COUNT(*)
                  FROM Appointment a
                 WHERE a.doctor_ID = d.doctor_ID
                   AND a.status = 'Scheduled'
                   AND a.appoint_date >= CURDATE()) AS upcoming_count
        FROM Doctor d
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        SQL;

    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY d.doctor_name ASC LIMIT ' . $limit;

    respond_ok(['doctors' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $payload = $buildPayload(request_body());

    if ($payload['phone_number'] !== null) {
        $assertUnique($db, 'phone_number', $payload['phone_number'], 'Another doctor already uses this phone number.');
    }
    if ($payload['email'] !== null) {
        $assertUnique($db, 'email', $payload['email'], 'Another doctor already uses this email address.');
    }

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Doctor (doctor_name, specialization, phone_number, email, dept_ID)
        VALUES (:doctor_name, :specialization, :phone_number, :email, :dept_ID)
        SQL);
    $statement->execute($payload);

    $id = (int) $db->lastInsertId();
    $doctor = fetch_one($db, <<<'SQL'
        SELECT d.doctor_ID, d.doctor_name, d.specialization, d.phone_number, d.email,
               d.dept_ID, dep.dept_name
        FROM Doctor d
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        WHERE d.doctor_ID = ?
        SQL, [$id]);

    respond_ok(['doctor' => $doctor], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$id], 'Doctor not found.');

    $payload = $buildPayload(request_body());
    if ($payload['phone_number'] !== null) {
        $assertUnique($db, 'phone_number', $payload['phone_number'], 'Another doctor already uses this phone number.', $id);
    }
    if ($payload['email'] !== null) {
        $assertUnique($db, 'email', $payload['email'], 'Another doctor already uses this email address.', $id);
    }

    $payload['doctor_ID'] = $id;
    $statement = $db->prepare(<<<'SQL'
        UPDATE Doctor
        SET doctor_name = :doctor_name,
            specialization = :specialization,
            phone_number = :phone_number,
            email = :email,
            dept_ID = :dept_ID
        WHERE doctor_ID = :doctor_ID
        SQL);
    $statement->execute($payload);

    $doctor = fetch_one($db, <<<'SQL'
        SELECT d.doctor_ID, d.doctor_name, d.specialization, d.phone_number, d.email,
               d.dept_ID, dep.dept_name
        FROM Doctor d
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        WHERE d.doctor_ID = ?
        SQL, [$id]);

    respond_ok(['doctor' => $doctor]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT doctor_ID FROM Doctor WHERE doctor_ID = ?', [$id], 'Doctor not found.');

    $usage = fetch_one($db, <<<'SQL'
        SELECT
            (SELECT COUNT(*) FROM Appointment WHERE doctor_ID = ?) AS appointments,
            (SELECT COUNT(*) FROM Diagnosis WHERE doctor_ID = ?) AS diagnoses,
            (SELECT COUNT(*) FROM Prescription WHERE doctor_ID = ?) AS prescriptions,
            (SELECT COUNT(*) FROM Admission WHERE doctor_ID = ?) AS admissions
        SQL, [$id, $id, $id, $id]);

    if (
        (int) $usage['appointments'] > 0
        || (int) $usage['diagnoses'] > 0
        || (int) $usage['prescriptions'] > 0
        || (int) $usage['admissions'] > 0
    ) {
        throw new HttpError(
            409,
            'This doctor has appointments or clinical records. Reassign or remove those records before deleting the doctor.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Doctor WHERE doctor_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'doctor_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
