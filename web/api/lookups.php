<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET');

require_staff();

$db = db();

$patients = fetch_all($db, <<<'SQL'
    SELECT patient_ID, patient_name, phone_number, gender, date_of_birth, blood_type
    FROM Patient
    ORDER BY patient_name
    SQL);

$doctors = fetch_all($db, <<<'SQL'
    SELECT d.doctor_ID, d.doctor_name, d.specialization, d.dept_ID, d.email,
           d.phone_number, dep.dept_name
    FROM Doctor d
    JOIN Department dep ON dep.dept_ID = d.dept_ID
    ORDER BY d.doctor_name
    SQL);

$departments = fetch_all($db, <<<'SQL'
    SELECT dep.dept_ID, dep.dept_name, dep.dept_location, dep.dept_phoneNumber,
           COUNT(d.doctor_ID) AS doctor_count
    FROM Department dep
    LEFT JOIN Doctor d ON d.dept_ID = dep.dept_ID
    GROUP BY dep.dept_ID, dep.dept_name, dep.dept_location, dep.dept_phoneNumber
    ORDER BY dep.dept_name
    SQL);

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

$medicines = fetch_all($db, <<<'SQL'
    SELECT medicine_ID, name, unit_price, stock_qty
    FROM Medicine
    ORDER BY name
    SQL);

$appointments = fetch_all($db, <<<'SQL'
    SELECT a.appointment_ID, a.appoint_date, a.appoint_time, a.status,
           p.patient_ID, p.patient_name,
           d.doctor_ID, d.doctor_name, dep.dept_name,
           dg.diagnosis_ID
    FROM Appointment a
    JOIN Patient p ON p.patient_ID = a.patient_ID
    JOIN Doctor d ON d.doctor_ID = a.doctor_ID
    JOIN Department dep ON dep.dept_ID = d.dept_ID
    LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
    ORDER BY a.appoint_date DESC, a.appoint_time DESC
    SQL);

$diagnoses = fetch_all($db, <<<'SQL'
    SELECT dg.diagnosis_ID, dg.diagnosis, dg.diagnosis_date, dg.appointment_ID,
           dg.doctor_ID, p.patient_ID, p.patient_name, d.doctor_name,
           a.status AS appointment_status
    FROM Diagnosis dg
    JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
    JOIN Patient p ON p.patient_ID = a.patient_ID
    JOIN Doctor d ON d.doctor_ID = dg.doctor_ID
    ORDER BY dg.diagnosis_ID DESC
    SQL);

respond_ok([
    'patients' => $patients,
    'doctors' => $doctors,
    'departments' => $departments,
    'rooms' => $rooms,
    'medicines' => $medicines,
    'appointments' => $appointments,
    'diagnoses' => $diagnoses,
]);
