<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET');

$db = db();

$database = fetch_one($db, 'SELECT DATABASE() AS name, VERSION() AS version, NOW() AS server_time');

respond_ok([
    'status' => 'ok',
    'database' => $database['name'],
    'server_version' => $database['version'],
    'server_time' => $database['server_time'],
    'php_version' => PHP_VERSION,
]);
