<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$buildPayload = static function (array $input): array {
    return [
        'room_number' => input_string($input, 'room_number', 'Room number', true, 10),
        'room_type' => input_string($input, 'room_type', 'Room type', false, 50),
        'bed_count' => input_int($input, 'bed_count', 'Bed count', true, 1, 1000),
    ];
};

$assertNumberUnique = static function (PDO $db, string $roomNumber, ?int $ignoreId = null): void {
    $sql = 'SELECT room_ID FROM Room WHERE room_number = ?';
    $params = [$roomNumber];
    if ($ignoreId !== null) {
        $sql .= ' AND room_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    if (fetch_all($db, $sql, $params) !== []) {
        throw new HttpError(409, 'Another room already uses this number.', 'duplicate_value', [
            'room_number' => 'Already in use.',
        ]);
    }
};

if (method() === 'GET') {
    $rooms = fetch_all($db, <<<'SQL'
        SELECT r.room_ID, r.room_number, r.room_type, r.bed_count,
               COUNT(ad.admission_ID) AS occupied_beds,
               r.bed_count - COUNT(ad.admission_ID) AS available_beds
        FROM Room r
        LEFT JOIN Admission ad
               ON ad.room_ID = r.room_ID
              AND ad.discharge_date IS NULL
        GROUP BY r.room_ID, r.room_number, r.room_type, r.bed_count
        ORDER BY r.room_number
        SQL);

    respond_ok(['rooms' => $rooms]);
}

if (method() === 'POST') {
    $payload = $buildPayload(request_body());
    $assertNumberUnique($db, $payload['room_number']);

    $statement = $db->prepare('INSERT INTO Room (room_number, room_type, bed_count) VALUES (:room_number, :room_type, :bed_count)');
    $statement->execute($payload);

    $id = (int) $db->lastInsertId();
    $room = fetch_one($db, 'SELECT * FROM Room WHERE room_ID = ?', [$id]);

    respond_ok(['room' => $room], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    fetch_one($db, 'SELECT room_ID FROM Room WHERE room_ID = ?', [$id], 'Room not found.');

    $payload = $buildPayload(request_body());
    $assertNumberUnique($db, $payload['room_number'], $id);

    $payload['room_ID'] = $id;
    $statement = $db->prepare(<<<'SQL'
        UPDATE Room
        SET room_number = :room_number,
            room_type = :room_type,
            bed_count = :bed_count
        WHERE room_ID = :room_ID
        SQL);
    $statement->execute($payload);

    $room = fetch_one($db, 'SELECT * FROM Room WHERE room_ID = ?', [$id]);
    respond_ok(['room' => $room]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT room_ID FROM Room WHERE room_ID = ?', [$id], 'Room not found.');

    $admissionCount = fetch_one($db, 'SELECT COUNT(*) AS total FROM Admission WHERE room_ID = ?', [$id]);
    if ((int) $admissionCount['total'] > 0) {
        throw new HttpError(
            409,
            'This room is referenced by admission records and cannot be deleted.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Room WHERE room_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'room_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
