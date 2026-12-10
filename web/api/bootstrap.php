<?php

declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}

$config = require __DIR__ . '/config.php';
$GLOBALS['HMS_CONFIG'] = $config;

date_default_timezone_set($config['app']['timezone']);

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth_helpers.php';

hms_start_session();

if (method() === 'OPTIONS') {
    http_response_code(204);
    exit;
}

set_exception_handler(static function (Throwable $error) use ($config): void {
    if ($error instanceof HttpError) {
        respond_error($error->getMessage(), $error->status, $error->errorCode, $error->details);
    }

    $debug = (bool) ($config['app']['debug'] ?? false);

    if ($error instanceof PDOException) {
        error_log('[HMS API] PDOException: ' . $error->getMessage());
        $driverCode = (int) ($error->errorInfo[1] ?? 0);

        if (in_array($driverCode, [1045, 1049, 2002, 2005], true)) {
            respond_error(
                'Cannot connect to the MySQL database. Make sure MySQL is running and the DB settings in .env are correct.',
                500,
                'database_unavailable',
                $debug ? ['driver_code' => $driverCode, 'detail' => $error->getMessage()] : []
            );
        }

        if ($driverCode === 1062) {
            respond_error('A record with the same unique value already exists.', 409, 'duplicate_value');
        }

        if (in_array($driverCode, [1451, 1452], true)) {
            respond_error(
                'This action conflicts with related records. Remove the dependent records first.',
                409,
                'foreign_key_conflict'
            );
        }

        respond_error(
            'A database error occurred.',
            500,
            'database_error',
            $debug ? ['driver_code' => $driverCode, 'detail' => $error->getMessage()] : []
        );
    }

    error_log(
        '[HMS API] ' . get_class($error) . ': ' . $error->getMessage()
        . ' in ' . $error->getFile() . ':' . $error->getLine()
    );

    respond_error(
        'An unexpected server error occurred.',
        500,
        'server_error',
        $debug ? [
            'exception' => get_class($error),
            'message' => $error->getMessage(),
            'location' => $error->getFile() . ':' . $error->getLine(),
        ] : []
    );
});
