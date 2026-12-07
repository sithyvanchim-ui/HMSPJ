<?php

declare(strict_types=1);

/**
 * HMS API configuration.
 *
 * Reads the project-level .env file (no external package required) and falls
 * back to environment variables. The .env file lives outside the web root so
 * credentials are never served by the web server.
 */

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}

function hms_load_env(string $path): void
{
    if (!is_file($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }

        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        $value = trim($value);

        if ($key === '' || getenv($key) !== false) {
            continue;
        }

        if (strlen($value) >= 2) {
            $first = $value[0];
            $last = $value[strlen($value) - 1];
            if (($first === '"' && $last === '"') || ($first === "'" && $last === "'")) {
                $value = substr($value, 1, -1);
            }
        }

        putenv($key . '=' . $value);
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }
}

function hms_env(string $key, ?string $default = null): ?string
{
    $value = getenv($key);
    return $value === false ? $default : $value;
}

hms_load_env(dirname(__DIR__, 2) . '/.env');

return [
    'app' => [
        'debug' => filter_var(hms_env('APP_DEBUG', 'false'), FILTER_VALIDATE_BOOL),
        'timezone' => hms_env('APP_TIMEZONE', 'Asia/Phnom_Penh'),
    ],
    'db' => [
        'host' => hms_env('DB_HOST', '127.0.0.1'),
        'port' => hms_env('DB_PORT', '3306'),
        'name' => hms_env('DB_NAME', 'HMS'),
        'user' => hms_env('DB_USER', 'root'),
        'pass' => hms_env('DB_PASS', ''),
        'charset' => 'utf8mb4',
    ],
];
