<?php

declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}

/**
 * An error with an HTTP status attached. Endpoints throw this for expected
 * failures (validation, missing records, conflicts) and bootstrap.php turns it
 * into a consistent JSON error response.
 */
final class HttpError extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        string $message,
        public readonly string $errorCode = 'bad_request',
        public readonly array $details = []
    ) {
        parent::__construct($message);
    }
}

function method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function allow_methods(string ...$methods): void
{
    $allowed = array_map('strtoupper', $methods);
    if (!in_array(method(), $allowed, true)) {
        header('Allow: ' . implode(', ', $allowed));
        throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
    }
}

function json_response(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit;
}

function respond_ok(mixed $data = null, int $status = 200): never
{
    json_response(['success' => true, 'data' => $data], $status);
}

function respond_error(
    string $message,
    int $status = 400,
    string $code = 'bad_request',
    array $details = []
): never {
    $error = ['code' => $code, 'message' => $message];
    if ($details !== []) {
        $error['details'] = $details;
    }

    json_response(['success' => false, 'error' => $error], $status);
}

/**
 * Reads a JSON request body, falling back to form fields for non-JSON calls.
 * The result is cached because php://input can only be read once.
 */
function request_body(): array
{
    static $body = null;
    if (is_array($body)) {
        return $body;
    }

    if (method() === 'GET') {
        return $body = $_GET;
    }

    $contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
    if (str_contains($contentType, 'application/json')) {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return $body = [];
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            throw new HttpError(400, 'Request body must be a valid JSON object.', 'invalid_json');
        }

        return $body = $decoded;
    }

    return $body = $_POST;
}

function query_string(string $key, string $default = ''): string
{
    $value = $_GET[$key] ?? $default;
    return is_string($value) ? trim($value) : $default;
}

function query_int(string $key, ?int $default = null, int $min = 1): ?int
{
    if (!isset($_GET[$key]) || $_GET[$key] === '') {
        return $default;
    }

    $raw = $_GET[$key];
    if (!is_string($raw) || preg_match('/^-?\d+$/', $raw) !== 1) {
        throw new HttpError(
            422,
            "The {$key} parameter must be an integer.",
            'validation_error',
            [$key => 'Must be an integer.']
        );
    }

    $value = (int) $raw;
    if ($value < $min) {
        throw new HttpError(
            422,
            "The {$key} parameter must be at least {$min}.",
            'validation_error',
            [$key => "Must be at least {$min}."]
        );
    }

    return $value;
}

function input_string(
    array $data,
    string $key,
    string $label,
    bool $required = true,
    ?int $maxLength = null
): ?string {
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    if (!is_string($value) && !is_int($value) && !is_float($value)) {
        throw new HttpError(422, "{$label} must be text.", 'validation_error', [$key => 'Must be text.']);
    }

    $value = trim((string) $value);
    if ($value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    if ($maxLength !== null && mb_strlen($value) > $maxLength) {
        throw new HttpError(
            422,
            "{$label} cannot be longer than {$maxLength} characters.",
            'validation_error',
            [$key => "Maximum {$maxLength} characters."]
        );
    }

    return $value;
}

function input_text(
    array $data,
    string $key,
    string $label,
    bool $required = false,
    ?int $maxLength = null
): ?string {
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    if (!is_string($value) && !is_int($value) && !is_float($value)) {
        throw new HttpError(422, "{$label} must be text.", 'validation_error', [$key => 'Must be text.']);
    }

    $value = trim((string) $value);
    if ($value === '' && $required) {
        throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
    }

    if ($maxLength !== null && mb_strlen($value) > $maxLength) {
        throw new HttpError(
            422,
            "{$label} cannot be longer than {$maxLength} characters.",
            'validation_error',
            [$key => "Maximum {$maxLength} characters."]
        );
    }

    return $value;
}

function input_int(
    array $data,
    string $key,
    string $label,
    bool $required = true,
    ?int $min = null,
    ?int $max = null
): ?int {
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    $validated = filter_var($value, FILTER_VALIDATE_INT);
    if ($validated === false) {
        throw new HttpError(422, "{$label} must be a whole number.", 'validation_error', [$key => 'Must be a whole number.']);
    }

    $validated = (int) $validated;
    if ($min !== null && $validated < $min) {
        throw new HttpError(422, "{$label} must be at least {$min}.", 'validation_error', [$key => "Must be at least {$min}."]);
    }
    if ($max !== null && $validated > $max) {
        throw new HttpError(422, "{$label} cannot be greater than {$max}.", 'validation_error', [$key => "Must be at most {$max}."]);
    }

    return $validated;
}

/**
 * Returns a DECIMAL-safe string with two fraction digits.
 */
function input_decimal(
    array $data,
    string $key,
    string $label,
    bool $required = true,
    float $min = 0,
    float $max = 99999999.99
): ?string {
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    if (!is_numeric($value)) {
        throw new HttpError(422, "{$label} must be a number.", 'validation_error', [$key => 'Must be a number.']);
    }

    $number = (float) $value;
    if (!is_finite($number) || $number < $min || $number > $max) {
        throw new HttpError(
            422,
            "{$label} must be between " . number_format($min, 2) . ' and ' . number_format($max, 2) . '.',
            'validation_error',
            [$key => 'Out of range.']
        );
    }

    return number_format($number, 2, '.', '');
}

function input_date(array $data, string $key, string $label, bool $required = true): ?string
{
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    if (!is_string($value)) {
        throw new HttpError(422, "{$label} must be a valid date.", 'validation_error', [$key => 'Use YYYY-MM-DD.']);
    }

    $value = trim($value);
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if ($date === false || $date->format('Y-m-d') !== $value) {
        throw new HttpError(422, "{$label} must be a valid date (YYYY-MM-DD).", 'validation_error', [$key => 'Use YYYY-MM-DD.']);
    }

    return $value;
}

/**
 * Normalises both HH:MM and HH:MM:SS to HH:MM:SS.
 */
function input_time(array $data, string $key, string $label, bool $required = true): ?string
{
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($required) {
            throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
        }
        return null;
    }

    if (!is_string($value) || preg_match('/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/', trim($value), $matches) !== 1) {
        throw new HttpError(422, "{$label} must be a valid 24-hour time.", 'validation_error', [$key => 'Use HH:MM.']);
    }

    $seconds = $matches[3] ?? '00';
    return $matches[1] . ':' . $matches[2] . ':' . $seconds;
}

function input_enum(
    array $data,
    string $key,
    array $allowed,
    string $label,
    ?string $default = null
): ?string {
    $value = $data[$key] ?? null;

    if ($value === null || $value === '') {
        if ($default !== null) {
            return $default;
        }
        throw new HttpError(422, "{$label} is required.", 'validation_error', [$key => 'Required.']);
    }

    if (!is_string($value) || !in_array($value, $allowed, true)) {
        throw new HttpError(
            422,
            "{$label} must be one of: " . implode(', ', $allowed) . '.',
            'validation_error',
            [$key => 'Invalid value.']
        );
    }

    return $value;
}

function fetch_one(PDO $db, string $sql, array $params = [], string $notFound = 'Record not found.'): array
{
    $statement = $db->prepare($sql);
    $statement->execute($params);
    $row = $statement->fetch();

    if ($row === false) {
        throw new HttpError(404, $notFound, 'not_found');
    }

    return $row;
}

function fetch_all(PDO $db, string $sql, array $params = []): array
{
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return $statement->fetchAll();
}

function require_id(): int
{
    $id = query_int('id');
    if ($id === null) {
        throw new HttpError(422, 'A record ID is required.', 'validation_error', ['id' => 'Required.']);
    }
    return $id;
}
