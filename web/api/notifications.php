<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET');

require_staff();

$db = db();

$lowStock = fetch_all($db, <<<'SQL'
    SELECT medicine_ID, name, stock_qty
    FROM Medicine
    WHERE stock_qty <= 100
    ORDER BY stock_qty ASC, name ASC
    LIMIT 4
    SQL);

$openBills = fetch_one($db, <<<'SQL'
    SELECT
        COUNT(*) AS bill_count,
        COALESCE(SUM(items.total), 0) AS amount
    FROM Billing b
    LEFT JOIN (
        SELECT bill_ID, SUM(unit_price * quantity) AS total
        FROM Bill_item
        GROUP BY bill_ID
    ) items ON items.bill_ID = b.bill_ID
    WHERE b.payment_status <> 'Paid'
    SQL);

$today = fetch_one($db, <<<'SQL'
    SELECT
        COUNT(*) AS total,
        SUM(status = 'Scheduled') AS scheduled
    FROM Appointment
    WHERE appoint_date = CURDATE()
    SQL);

$notifications = [];

if ($lowStock !== []) {
    $names = array_map(static fn (array $item): string => $item['name'], $lowStock);
    $notifications[] = [
        'type' => 'warning',
        'title' => 'Low stock alert',
        'message' => count($lowStock) . ' medicine(s) at or below 100 units: ' . implode(', ', array_slice($names, 0, 3))
            . (count($names) > 3 ? '…' : ''),
        'href' => '#/pharmacy',
    ];
}

if ((int) $openBills['bill_count'] > 0) {
    $notifications[] = [
        'type' => 'danger',
        'title' => 'Payments outstanding',
        'message' => $openBills['bill_count'] . ' bill(s) awaiting payment — $'
            . number_format((float) $openBills['amount'], 2),
        'href' => '#/billing',
    ];
}

if ((int) $today['total'] > 0) {
    $notifications[] = [
        'type' => 'info',
        'title' => 'Today at the hospital',
        'message' => $today['total'] . ' appointment(s) scheduled today, ' . (int) $today['scheduled'] . ' still scheduled.',
        'href' => '#/appointments',
    ];
}

if ($notifications === []) {
    $notifications[] = [
        'type' => 'success',
        'title' => 'Everything looks good',
        'message' => 'No low stock, unpaid bills or appointments need attention right now.',
        'href' => null,
    ];
}

respond_ok([
    'notifications' => $notifications,
    'unread' => count(array_filter($notifications, static fn (array $n): bool => $n['type'] !== 'success')),
]);
