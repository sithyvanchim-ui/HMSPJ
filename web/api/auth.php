<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST');

$db = db();
$action = query_string('action');
$input = [];

if (method() === 'POST') {
    $input = request_body();
    if ($action === '') {
        $action = trim((string) ($input['action'] ?? ''));
    }
}

if ($action === '') {
    $action = 'me';
}

$doctorUser = static function (array $doctor): array {
    $department = trim((string) ($doctor['dept_name'] ?? ''));
    return hms_user_payload(
        'doctor',
        (int) $doctor['doctor_ID'],
        (string) $doctor['doctor_name'],
        'Doctor' . ($department !== '' ? ' · ' . $department : '')
    );
};

$findDoctor = static function (PDO $db, int $doctorId): ?array {
    $rows = fetch_all($db, <<<'SQL'
        SELECT d.doctor_ID, d.doctor_name, d.specialization, d.email,
               dep.dept_ID, dep.dept_name
        FROM Doctor d
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        WHERE d.doctor_ID = ?
        LIMIT 1
        SQL, [$doctorId]);

    return $rows[0] ?? null;
};

$demoDoctor = static function (PDO $db): ?array {
    $rows = fetch_all($db, <<<'SQL'
        SELECT d.doctor_ID, d.doctor_name, d.specialization, d.email, dep.dept_name
        FROM Doctor d
        JOIN Department dep ON dep.dept_ID = d.dept_ID
        ORDER BY
            (d.doctor_ID = 3) DESC,
            (SELECT COUNT(*) FROM Appointment a WHERE a.doctor_ID = d.doctor_ID) DESC,
            d.doctor_ID ASC
        LIMIT 1
        SQL);

    return $rows[0] ?? null;
};

if (method() === 'GET') {
    if ($action === 'me') {
        $user = hms_current_user();
        respond_ok([
            'authenticated' => $user !== null,
            'user' => $user,
        ]);
    }

    if ($action === 'options') {
        $doctor = $demoDoctor($db);

        respond_ok([
            'demo_doctor' => $doctor === null ? null : [
                'doctor_ID' => (int) $doctor['doctor_ID'],
                'doctor_name' => $doctor['doctor_name'],
                'specialization' => $doctor['specialization'],
                'dept_name' => $doctor['dept_name'],
                'email' => $doctor['email'] ?? null,
            ],
            'workspaces' => [
                ['role' => 'receptionist', 'name' => 'Reception Desk'],
                ['role' => 'admin', 'name' => 'Administrator'],
            ],
        ]);
    }

    throw new HttpError(404, 'Unknown authentication action.', 'not_found');
}

if ($action === 'logout') {
    hms_logout_user();
    respond_ok(['authenticated' => false, 'user' => null]);
}

if ($action === 'demo') {
    $role = trim((string) ($input['role'] ?? ''));

    if ($role === 'doctor') {
        $doctor = $demoDoctor($db);
        if ($doctor === null) {
            throw new HttpError(422, 'There are no doctor records to sign in with.', 'no_demo_account');
        }

        $user = hms_login_user($doctorUser($doctor));
        respond_ok(['authenticated' => true, 'user' => $user]);
    }

    if ($role === 'receptionist') {
        $user = hms_login_user(hms_user_payload(
            'receptionist',
            0,
            'Reception Desk',
            'Receptionist · Patient Registration and Hospital Administration Officer'
        ));
        respond_ok(['authenticated' => true, 'user' => $user]);
    }

    if ($role === 'admin') {
        $user = hms_login_user(hms_user_payload(
            'admin',
            0,
            'System Administrator',
            'Hospital Administrator'
        ));
        respond_ok(['authenticated' => true, 'user' => $user]);
    }

    throw new HttpError(422, 'Choose a valid demo workspace.', 'validation_error', [
        'role' => 'Must be doctor, receptionist or admin.',
    ]);
}

if ($action === 'login') {
    $role = trim((string) ($input['role'] ?? ''));

    if ($role === 'doctor') {
        $doctorId = input_int($input, 'doctor_ID', 'Doctor ID', true, 1);
        $email = input_string($input, 'email', 'Email address', true, 100);
        $doctor = $findDoctor($db, $doctorId);

        if (
            $doctor === null
            || trim((string) $doctor['email']) === ''
            || strcasecmp(trim((string) $doctor['email']), trim($email)) !== 0
        ) {
            throw new HttpError(
                401,
                'That doctor ID and email address do not match our records.',
                'invalid_credentials'
            );
        }

        $user = hms_login_user($doctorUser($doctor));
        respond_ok(['authenticated' => true, 'user' => $user]);
    }

    throw new HttpError(422, 'Choose the doctor sign-in form.', 'validation_error', [
        'role' => 'Must be doctor.',
    ]);
}

throw new HttpError(404, 'Unknown authentication action.', 'not_found');
