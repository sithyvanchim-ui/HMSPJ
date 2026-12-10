<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();

$buildPayload = static function (array $input): array {
    return [
        'name' => input_string($input, 'name', 'Medicine name', true, 100),
        'unit_price' => input_decimal($input, 'unit_price', 'Unit price', true, 0, 99999999.99),
        'stock_qty' => input_int($input, 'stock_qty', 'Stock quantity', true, 0, 10000000),
    ];
};

$assertNameUnique = static function (PDO $db, string $name, ?int $ignoreId = null): void {
    $sql = 'SELECT medicine_ID FROM Medicine WHERE name = ?';
    $params = [$name];
    if ($ignoreId !== null) {
        $sql .= ' AND medicine_ID <> ?';
        $params[] = $ignoreId;
    }
    $sql .= ' LIMIT 1';

    if (fetch_all($db, $sql, $params) !== []) {
        throw new HttpError(409, 'Another medicine already uses this name.', 'duplicate_value', [
            'name' => 'Already in use.',
        ]);
    }
};

if (method() === 'GET') {
    $search = query_string('search');
    $limit = min(500, query_int('limit', 200, 1) ?? 200);

    $where = [];
    $params = [];
    if ($search !== '') {
        $where[] = 'name LIKE ?';
        $params[] = '%' . $search . '%';
    }

    $sql = 'SELECT medicine_ID, name, unit_price, stock_qty FROM Medicine';
    if ($where !== []) {
        $sql .= ' WHERE ' . implode(' AND ', $where);
    }
    $sql .= ' ORDER BY name ASC LIMIT ' . $limit;

    respond_ok(['medicines' => fetch_all($db, $sql, $params)]);
}

if (method() === 'POST') {
    $payload = $buildPayload(request_body());
    $assertNameUnique($db, $payload['name']);

    $statement = $db->prepare('INSERT INTO Medicine (name, unit_price, stock_qty) VALUES (:name, :unit_price, :stock_qty)');
    $statement->execute($payload);

    $id = (int) $db->lastInsertId();
    $medicine = fetch_one($db, 'SELECT * FROM Medicine WHERE medicine_ID = ?', [$id]);

    respond_ok(['medicine' => $medicine], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    fetch_one($db, 'SELECT medicine_ID FROM Medicine WHERE medicine_ID = ?', [$id], 'Medicine not found.');

    $payload = $buildPayload(request_body());
    $assertNameUnique($db, $payload['name'], $id);

    $payload['medicine_ID'] = $id;
    $statement = $db->prepare(<<<'SQL'
        UPDATE Medicine
        SET name = :name,
            unit_price = :unit_price,
            stock_qty = :stock_qty
        WHERE medicine_ID = :medicine_ID
        SQL);
    $statement->execute($payload);

    $medicine = fetch_one($db, 'SELECT * FROM Medicine WHERE medicine_ID = ?', [$id]);
    respond_ok(['medicine' => $medicine]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT medicine_ID FROM Medicine WHERE medicine_ID = ?', [$id], 'Medicine not found.');

    $prescriptionCount = fetch_one($db, 'SELECT COUNT(*) AS total FROM Prescription WHERE medicine_ID = ?', [$id]);
    if ((int) $prescriptionCount['total'] > 0) {
        throw new HttpError(
            409,
            'This medicine is used by prescriptions and cannot be deleted.',
            'record_in_use'
        );
    }

    $statement = $db->prepare('DELETE FROM Medicine WHERE medicine_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'medicine_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
