<?php

declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}

const HMS_ROLES = ['doctor', 'receptionist', 'admin'];

/**
 * Starts the demo session. The cookie is HttpOnly and SameSite=Lax, and is
 * marked Secure automatically when the request arrives over HTTPS (including
 * a Cloudflare tunnel forwarding X-Forwarded-Proto).
 */
function hms_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $forwarded = strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
    $secure = $forwarded === 'https'
        || (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off');

    session_name('HMSSESSID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_start();
}

function hms_current_user(): ?array
{
    $user = $_SESSION['hms_user'] ?? null;

    if (!is_array($user)) {
        return null;
    }

    $role = strtolower((string) ($user['role'] ?? ''));
    if (!in_array($role, HMS_ROLES, true)) {
        return null;
    }

    if ($role === 'doctor' && (int) ($user['id'] ?? 0) < 1) {
        return null;
    }

    $user['role'] = $role;
    return $user;
}

function hms_login_user(array $user): array
{
    hms_start_session();
    session_regenerate_id(true);

    $_SESSION['hms_user'] = $user;
    $_SESSION['hms_login_at'] = time();

    return $user;
}

function hms_logout_user(): void
{
    hms_start_session();
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => (bool) $params['secure'],
            'httponly' => (bool) $params['httponly'],
            'samesite' => $params['samesite'] ?: 'Lax',
        ]);
    }

    session_destroy();
}

function require_login(): array
{
    $user = hms_current_user();
    if ($user === null) {
        throw new HttpError(
            401,
            'Please sign in to continue.',
            'authentication_required'
        );
    }

    return $user;
}

function require_role(string ...$roles): array
{
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) {
        throw new HttpError(
            403,
            'Your workspace does not have access to this action.',
            'forbidden'
        );
    }

    return $user;
}

/**
 * Admin and receptionist share the front-desk CRUD endpoints.
 */
function require_staff(): array
{
    return require_role('admin', 'receptionist');
}

function hms_user_payload(string $role, int $id, string $name, string $subtitle): array
{
    $payload = [
        'role' => $role,
        'id' => $id,
        'name' => $name,
        'subtitle' => $subtitle,
        'role_label' => ucfirst($role),
    ];

    if ($role === 'doctor') {
        $payload['doctor_ID'] = $id;
    }

    return $payload;
}
