<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$buildPayload = static function (array $input): array {
    return [
        'dept_name' => input_string($input, 'dept_name', 'Department name', true, 100),
        'dept_location' => input_string($input, 'dept_location', 'Location', false, 100),
        'dept_phoneNumber' => input_string($input, 'dept_phoneNumber', 'Phone number', false, 20),
    ];
};

$assertUnique = static function (
    PDO $db,
    string $column,
    string $value,
    string $message,
    ?int $ignoreId = null
): void {
    $allowedColumns = ['dept_name', 'dept_phoneNumber'];
    if (!in_array($column, $allowedColumns, true)) {
        throw new RuntimeException('Invalid uniqueness column.');
    }

    $sql = "SELECT dept_ID FROM Department WHERE {$column} = ?";
    $params = [$value];
    if ($ignoreId !== null) {
        $sql .= ' AND dept_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    if (fetch_all($db, $sql, $params) !== []) {
        throw new HttpError(409, $message, 'duplicate_value', [$column => 'Already in use.']);
    }
};

if (method() === 'GET') {
    $departments = fetch_all($db, <<<'SQL'
        SELECT dep.dept_ID, dep.dept_name, dep.dept_location, dep.dept_phoneNumber,
               COUNT(d.doctor_ID) AS doctor_count
        FROM Department dep
        LEFT JOIN Doctor d ON d.dept_ID = dep.dept_ID
        GROUP BY dep.dept_ID, dep.dept_name, dep.dept_location, dep.dept_phoneNumber
        ORDER BY dep.dept_name
        SQL);

    respond_ok(['departments' => $departments]);
}

if (method() === 'POST') {
    $payload = $buildPayload(request_body());
    $assertUnique($db, 'dept_name', $payload['dept_name'], 'A department with this name already exists.');
    if ($payload['dept_phoneNumber'] !== null) {
        $assertUnique($db, 'dept_phoneNumber', $payload['dept_phoneNumber'], 'Another department already uses this phone number.');
    }

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Department (dept_name, dept_location, dept_phoneNumber)
        VALUES (:dept_name, :dept_location, :dept_phoneNumber)
        SQL);
    $statement->execute($payload);

    $id = (int) $db->lastInsertId();
    $department = fetch_one($db, 'SELECT * FROM Department WHERE dept_ID = ?', [$id]);

    respond_ok(['department' => $department], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    fetch_one($db, 'SELECT dept_ID FROM Department WHERE dept_ID = ?', [$id], 'Department not found.');

    $payload = $buildPayload(request_body());
    $assertUnique($db, 'dept_name', $payload['dept_name'], 'A department with this name already exists.', $id);
    if ($payload['dept_phoneNumber'] !== null) {
        $assertUnique($db, 'dept_phoneNumber', $payload['dept_phoneNumber'], 'Another department already uses this phone number.', $id);
    }

    $payload['dept_ID'] = $id;
    $statement = $db->prepare(<<<'SQL'
        UPDATE Department
        SET dept_name = :dept_name,
            dept_location = :dept_location,
            dept_phoneNumber = :dept_phoneNumber
        WHERE dept_ID = :dept_ID
        SQL);
    $statement->execute($payload);

    $department = fetch_one($db, 'SELECT * FROM Department WHERE dept_ID = ?', [$id]);
    respond_ok(['department' => $department]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT dept_ID FROM Department WHERE dept_ID = ?', [$id], 'Department not found.');

    $doctorCount = fetch_one($db, 'SELECT COUNT(*) AS total FROM Doctor WHERE dept_ID = ?', [$id]);
    if ((int) $doctorCount['total'] > 0) {
        throw new HttpError(
            409,
            'This department still has doctors assigned. Move them to another department first.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Department WHERE dept_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'dept_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
