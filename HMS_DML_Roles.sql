-- ============================================================================
-- HOSPITAL MANAGEMENT SYSTEM (HMS) - ROLE-BASED DML DEMONSTRATION
-- File    : HMS_DML_Roles.sql
-- Schema  : HMS  (run HMS.sql first)
-- ============================================================================
-- PURPOSE
--   Demonstrate, with commented SQL, the data operations performed by the
--   three application users:
--       1. Receptionist  - front desk, scheduling, admissions and billing
--       2. Doctor        - profile, schedule, patients, diagnosis,
--                          prescriptions, medical history and admissions
--       3. Patient       - self-service account, profile, booking and history
--
-- HOW TO RUN
--   1. Execute HMS.sql once to create the database and the 25 sample rows
--      in every table.
--   2. Optional on MySQL 5.7: execute HMS_Triggers_5_7.sql, because 5.7
--      ignores CHECK constraints.
--   3. Execute this whole file in one session (it ends with COMMIT).
--   4. Read the comment above every statement to see which role is acting
--      and which business rule / constraint is being exercised.
--
-- DEMO IDS
--   The 25 sample rows use IDs 1-25, so this demo uses:
--       Patient      26 (registered by the receptionist)
--                    30 (self-registered by the patient)
--       Appointment  26 (receptionist booking)
--                    27 (patient self-booking)
--       Diagnosis    26
--       Prescription 26
--       Admission    26
--       Billing      26
--       Bill_item    26, 27, 28
--   The RESET block below deletes only the 26-40 range, which makes the file
--   safe to re-run. Do not store real records in that range on a demo copy.
--
-- IMPORTANT NOTES
--   * MySQL 5.7 parses but does NOT enforce CHECK constraints. Run
--     HMS_Triggers_5_7.sql to enforce the same rules with triggers.
--     PRIMARY KEY / UNIQUE / FOREIGN KEY are always enforced.
--   * GRANT privileges are table-level. "A patient may only see their own
--     rows" cannot be expressed in GRANT; every patient query below filters
--     on the logged-in patient_ID in its WHERE clause. The application must
--     take that ID from the authenticated session, never from user input.
--   * Optional database accounts are at the bottom of the file (commented)
--     because creating users needs administrator rights.
-- ============================================================================

USE HMS;

START TRANSACTION;

-- ============================================================================
-- 0. RESET DEMO ROWS
--    Deleted in child-to-parent order so foreign keys never block the reset.
--    This is what makes the script idempotent (safe to run again).
-- ============================================================================
DELETE FROM Bill_item    WHERE bill_ID       BETWEEN 26 AND 40; -- child of Billing
DELETE FROM Billing      WHERE bill_ID       BETWEEN 26 AND 40;
DELETE FROM Prescription WHERE prescription_ID BETWEEN 26 AND 40; -- child of Diagnosis
DELETE FROM Diagnosis    WHERE diagnosis_ID  BETWEEN 26 AND 40; -- child of Appointment
DELETE FROM Admission    WHERE admission_ID  BETWEEN 26 AND 40; -- child of Patient/Room/Doctor
DELETE FROM Appointment  WHERE patient_ID    BETWEEN 26 AND 40; -- child of Patient/Doctor
DELETE FROM Patient      WHERE patient_ID    BETWEEN 26 AND 40;


-- ############################################################################
-- ROLE 1 - RECEPTIONIST (PART A): PATIENT, SCHEDULING, ROOMS & ADMISSIONS
-- Operations 1-7 of the front-desk menu:
--   1 register patients          5 assign appointments to doctors
--   2 update patient information 6 manage room availability
--   3 register/manage appointments 7 create admission records
--   4 view doctor schedules
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 1.1 REGISTER NEW PATIENTS
-- Business rule: patient_name, gender, date_of_birth, phone_number,
--                address and blood_type are required; phone_number is UNIQUE.
-- The uq_patient_phone constraint rejects a second patient with the same
-- phone number.
-- ----------------------------------------------------------------------------
INSERT INTO Patient
    (patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type)
VALUES
    (26, 'Demo Chan Dara', 'Male', '1994-05-17', '099-900-0026',
     '12 Demo Street, Phnom Penh', 'O+');

-- Show the newly created profile.
SELECT patient_ID, patient_name, gender, date_of_birth,
       phone_number, address, blood_type
FROM Patient
WHERE patient_ID = 26;

-- ----------------------------------------------------------------------------
-- 1.2 UPDATE PATIENT INFORMATION
-- The receptionist may correct a phone number, address or other profile data.
-- ----------------------------------------------------------------------------
UPDATE Patient
SET phone_number = '099-900-2626',
    address      = '45 Demo Road, Phnom Penh'
WHERE patient_ID = 26;

-- ----------------------------------------------------------------------------
-- 1.3 PROVE THE UNIQUE PHONE RULE
-- This INSERT IGNORE tries to register a second patient with the phone number
-- that now belongs to patient 26. MySQL silently skips it because of
-- uq_patient_phone. Without IGNORE the statement would raise ER_DUP_ENTRY.
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO Patient
    (patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type)
VALUES
    (29, 'Duplicate Phone', 'Female', '1990-01-01', '099-900-2626',
     'Nowhere', 'A+');

-- Only one patient owns that phone number.
SELECT COUNT(*) AS patients_with_that_phone
FROM Patient
WHERE phone_number = '099-900-2626';

-- ----------------------------------------------------------------------------
-- 1.4 VIEW DOCTOR SCHEDULES
-- The front desk checks which slots a doctor already has before assigning a
-- new appointment. LEFT JOIN keeps a doctor visible even with no bookings.
-- ----------------------------------------------------------------------------
SELECT doc.doctor_ID,
       doc.doctor_name,
       doc.specialization,
       dep.dept_name,
       a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       p.patient_name
FROM Doctor doc
JOIN Department dep       ON dep.dept_ID   = doc.dept_ID
LEFT JOIN Appointment a   ON a.doctor_ID   = doc.doctor_ID
LEFT JOIN Patient p       ON p.patient_ID  = a.patient_ID
WHERE doc.doctor_ID = 3
ORDER BY a.appoint_date, a.appoint_time;

-- Also look up the specialists offered by a department, used to choose the
-- doctor when taking a booking.
SELECT dep.dept_ID,
       dep.dept_name,
       dep.dept_location,
       dep.dept_phoneNumber,
       doc.doctor_ID,
       doc.doctor_name,
       doc.specialization
FROM Department dep
JOIN Doctor doc ON doc.dept_ID = dep.dept_ID
WHERE dep.dept_name = 'Orthopedics'
ORDER BY doc.doctor_name;

-- ----------------------------------------------------------------------------
-- 1.5 REGISTER AN APPOINTMENT AND ASSIGN THE DOCTOR
-- The receptionist registers the patient's request and assigns doctor 3 at
-- 2026-12-10 09:00. Business rule: a doctor cannot have two bookings at the
-- same date and time. uq_appointment_slot (doctor_ID, appoint_date,
-- appoint_time) enforces this at the database level, so even two receptionists
-- booking at the same instant cannot create an overlapping slot.
-- ----------------------------------------------------------------------------
-- Check the requested slot first; the result should be 0.
SELECT COUNT(*) AS conflicting_bookings
FROM Appointment
WHERE doctor_ID    = 3
  AND appoint_date = '2026-12-10'
  AND appoint_time = '09:00:00';

-- Create the booking. status defaults to 'Scheduled' but is written explicitly
-- here so the intent is clear.
INSERT INTO Appointment
    (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status)
VALUES
    (26, '09:00:00', '2026-12-10', 3, 26, 'Scheduled');

-- ----------------------------------------------------------------------------
-- 1.6 PROVE THE NO-DOUBLE-BOOKING RULE
-- A second booking for the same doctor, date and time is ignored. The first
-- booking stays untouched.
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO Appointment
    (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status)
VALUES
    (29, '09:00:00', '2026-12-10', 3, 26, 'Scheduled');

SELECT appointment_ID, appoint_date, appoint_time, doctor_ID, patient_ID, status
FROM Appointment
WHERE doctor_ID    = 3
  AND appoint_date = '2026-12-10'
  AND appoint_time = '09:00:00';

-- ----------------------------------------------------------------------------
-- 1.7 MANAGE APPOINTMENT STATUS
-- Allowed values: 'Scheduled', 'Completed', 'Cancelled', 'No-Show'
-- (enforced by ck_appointment_status when CHECK is available).
-- ----------------------------------------------------------------------------
UPDATE Appointment
SET status = 'Completed'
WHERE appointment_ID = 26;

SELECT appointment_ID, appoint_date, appoint_time, status
FROM Appointment
WHERE appointment_ID = 26;

-- ----------------------------------------------------------------------------
-- 1.8 MANAGE ROOM AVAILABILITY
-- Counts only current inpatients (discharge_date IS NULL), so discharged
-- patients free their beds automatically. This is the list used to choose a
-- room when admitting.
-- ----------------------------------------------------------------------------
SELECT r.room_ID,
       r.room_number,
       r.room_type,
       r.bed_count,
       COUNT(ad.admission_ID)                 AS occupied_beds,
       r.bed_count - COUNT(ad.admission_ID)   AS available_beds
FROM Room r
LEFT JOIN Admission ad
       ON ad.room_ID = r.room_ID
      AND ad.discharge_date IS NULL
GROUP BY r.room_ID, r.room_number, r.room_type, r.bed_count
HAVING available_beds > 0
ORDER BY r.room_number;

-- ----------------------------------------------------------------------------
-- 1.9 CREATE A PATIENT ADMISSION RECORD
-- discharge_date is NULL while the patient is still in the room. The CHECK
-- rule requires discharge_date >= admit_date when it is set.
-- Room 1 is a General Ward with 4 beds and a 50.00 daily rate.
-- ----------------------------------------------------------------------------
INSERT INTO Admission
    (admission_ID, patient_ID, room_ID, doctor_ID, admit_date, discharge_date, daily_rate)
VALUES
    (26, 26, 1, 3, '2026-12-10', NULL, 50.00);

SELECT admission_ID, patient_ID, room_ID, doctor_ID,
       admit_date, discharge_date, daily_rate
FROM Admission
WHERE admission_ID = 26;

-- ----------------------------------------------------------------------------
-- 1.10 DISCHARGE THE PATIENT AND FREE THE BED
-- The condition stops an existing discharge date from being overwritten, and
-- the CHECK rule guarantees discharge_date >= admit_date.
-- ----------------------------------------------------------------------------
UPDATE Admission
SET discharge_date = '2026-12-12'
WHERE admission_ID = 26
  AND discharge_date IS NULL;

SELECT admission_ID, admit_date, discharge_date, daily_rate
FROM Admission
WHERE admission_ID = 26;



-- ############################################################################
-- ROLE 2 - DOCTOR: PROFILE, SCHEDULE, PATIENTS, DIAGNOSIS & PRESCRIPTIONS
-- The doctor demo uses doctor_ID = 3 (Dr. Lim Rith, Orthopedics).
-- Tables used: Doctor, Department, Appointment, Patient, Diagnosis,
--              Prescription, Medicine, Admission, Room.
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 2.1 VIEW THEIR OWN PROFILE AND DEPARTMENT
-- The doctor reads their own Doctor row and its owning Department row.
-- ----------------------------------------------------------------------------
SELECT d.doctor_ID,
       d.doctor_name,
       d.specialization,
       d.phone_number,
       d.email,
       dep.dept_ID,
       dep.dept_name,
       dep.dept_location,
       dep.dept_phoneNumber
FROM Doctor d
JOIN Department dep ON dep.dept_ID = d.dept_ID
WHERE d.doctor_ID = 3;

-- ----------------------------------------------------------------------------
-- 2.2 VIEW THEIR APPOINTMENT SCHEDULES
-- Lists every booking for the logged-in doctor, newest first. The patient name
-- is included so the doctor knows who is coming in, while full demographics
-- are shown in the next operation.
-- ----------------------------------------------------------------------------
SELECT a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       p.patient_ID,
       p.patient_name
FROM Appointment a
JOIN Patient p ON p.patient_ID = a.patient_ID
WHERE a.doctor_ID = 3
ORDER BY a.appoint_date DESC, a.appoint_time DESC;

-- ----------------------------------------------------------------------------
-- 2.3 VIEW ASSIGNED PATIENT INFORMATION
-- A patient is assigned to the doctor through an appointment. DISTINCT avoids
-- repeating a patient who has multiple visits.
-- ----------------------------------------------------------------------------
SELECT DISTINCT
       p.patient_ID,
       p.patient_name,
       p.gender,
       p.date_of_birth,
       p.blood_type,
       p.phone_number,
       p.address
FROM Patient p
JOIN Appointment a ON a.patient_ID = p.patient_ID
WHERE a.doctor_ID = 3
ORDER BY p.patient_name;

-- ----------------------------------------------------------------------------
-- 2.4 EXAMINE PATIENTS
-- This schema has no separate Examination table; examination findings are
-- recorded in Diagnosis.notes by operation 2.5. This query gathers the
-- information the doctor reviews during the examination: demographics, the
-- current appointment, and any existing diagnosis for that visit.
-- ----------------------------------------------------------------------------
SELECT p.patient_ID,
       p.patient_name,
       p.gender,
       TIMESTAMPDIFF(YEAR, p.date_of_birth, CURDATE()) AS age,
       p.blood_type,
       p.phone_number,
       p.address,
       a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       dg.diagnosis AS existing_diagnosis,
       dg.notes     AS existing_notes
FROM Appointment a
JOIN Patient p       ON p.patient_ID      = a.patient_ID
LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
WHERE a.doctor_ID     = 3
  AND a.appointment_ID = 26;

-- ----------------------------------------------------------------------------
-- 2.5 CREATE AND UPDATE DIAGNOSIS RECORDS
-- Business rule: one primary diagnosis per appointment.
-- uq_diagnosis_appointment (appointment_ID) enforces it, so the doctor creates
-- one diagnosis here and updates its text/notes on later visits.
-- ----------------------------------------------------------------------------
INSERT INTO Diagnosis
    (diagnosis_ID, diagnosis, notes, diagnosis_date, appointment_ID, doctor_ID)
VALUES
    (26, 'Acute knee pain',
     'Patient reports pain after a fall; X-ray ordered.',
     '2026-12-10', 26, 3);

-- Prove the one-diagnosis-per-appointment rule: the second row is ignored.
INSERT IGNORE INTO Diagnosis
    (diagnosis_ID, diagnosis, notes, diagnosis_date, appointment_ID, doctor_ID)
VALUES
    (29, 'Second opinion', 'Should be ignored by uq_diagnosis_appointment.',
     '2026-12-10', 26, 3);

SELECT diagnosis_ID, appointment_ID, doctor_ID, diagnosis, notes
FROM Diagnosis
WHERE appointment_ID = 26;

-- Update the diagnosis notes after the X-ray. The doctor_ID predicate stops a
-- doctor from editing another doctor's record.
UPDATE Diagnosis
SET notes = 'X-ray clear; prescribed rest and pain relief. Review in one week.'
WHERE diagnosis_ID = 26
  AND doctor_ID    = 3;

SELECT diagnosis_ID, diagnosis, notes
FROM Diagnosis
WHERE diagnosis_ID = 26;

-- ----------------------------------------------------------------------------
-- 2.6 PRESCRIBE MEDICINES
-- First browse medicines that are in stock, then create the prescription.
-- Business rule: the same medicine cannot be prescribed twice for one
-- diagnosis. uq_prescription_diag_med (diagnosis_ID, medicine_ID) enforces it.
-- duration is a number of days; dose is the free-text instruction.
-- ----------------------------------------------------------------------------
SELECT medicine_ID, name, unit_price, stock_qty
FROM Medicine
WHERE stock_qty > 0
ORDER BY name;

INSERT INTO Prescription
    (prescription_ID, diagnosis_ID, medicine_ID, doctor_ID, duration, dose)
VALUES
    (26, 26, 1, 3, 7, 'One tablet every 8 hours');

-- Prove the no-duplicate-medicine rule: the same medicine (1) for the same
-- diagnosis (26) is ignored. A different medicine would still be allowed.
INSERT IGNORE INTO Prescription
    (prescription_ID, diagnosis_ID, medicine_ID, doctor_ID, duration, dose)
VALUES
    (29, 26, 1, 3, 3, 'Duplicate medicine - should be ignored');

SELECT prescription_ID, diagnosis_ID, medicine_ID, doctor_ID, duration, dose
FROM Prescription
WHERE diagnosis_ID = 26;

-- ----------------------------------------------------------------------------
-- 2.7 REVIEW PATIENT MEDICAL HISTORY
-- Shows the patient's full visit history: appointments, diagnoses,
-- prescriptions, medicines and the doctor who treated each visit.
-- LEFT JOINs keep visits that have no diagnosis or prescription yet.
-- ----------------------------------------------------------------------------
SELECT a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       doc.doctor_name,
       dg.diagnosis,
       dg.notes,
       m.name AS medicine_name,
       pr.dose,
       pr.duration
FROM Appointment a
JOIN Doctor doc        ON doc.doctor_ID     = a.doctor_ID
LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
LEFT JOIN Prescription pr ON pr.diagnosis_ID = dg.diagnosis_ID
LEFT JOIN Medicine m   ON m.medicine_ID     = pr.medicine_ID
WHERE a.patient_ID = 26
ORDER BY a.appoint_date DESC, a.appoint_time DESC;

-- ----------------------------------------------------------------------------
-- 2.8 VIEW PATIENT ADMISSION INFORMATION WHEN RELEVANT
-- Shows every admission where this doctor is the attending doctor, including
-- current stays (discharge_date IS NULL) and historical stays, with room data.
-- Admission 3 already exists in the sample data.
-- ----------------------------------------------------------------------------
SELECT ad.admission_ID,
       ad.admit_date,
       ad.discharge_date,
       ad.daily_rate,
       r.room_number,
       r.room_type,
       r.bed_count,
       p.patient_ID,
       p.patient_name,
       CASE WHEN ad.discharge_date IS NULL THEN 'Currently admitted'
            ELSE 'Discharged' END AS stay_status
FROM Admission ad
JOIN Room    r ON r.room_ID    = ad.room_ID
JOIN Patient p ON p.patient_ID = ad.patient_ID
WHERE ad.doctor_ID = 3
ORDER BY ad.admit_date DESC;


-- ############################################################################
-- ROLE 1 - RECEPTIONIST (PART B): BILLING & PAYMENT
-- Operations 8-10 of the front-desk menu:
--   8 generate patient bills  9 add billing items  10 record payment
-- This part runs after the consultation so bill items can reference the
-- prescription the doctor created. Everything else was done in Part A.
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 3.1 GENERATE A PATIENT BILL
-- payment_status defaults to 'Unpaid'; allowed values are
-- 'Unpaid', 'Paid' and 'Partial'.
-- ----------------------------------------------------------------------------
INSERT INTO Billing
    (bill_ID, patient_ID, bill_date, payment_status)
VALUES
    (26, 26, '2026-12-12', 'Unpaid');

-- ----------------------------------------------------------------------------
-- 3.2 ADD BILLING ITEMS
-- Each row is one charge. appointment_ID, admission_ID and prescription_ID are
-- all optional (NULL allowed), so an item can point to whichever service it
-- charges. quantity must be greater than 0 (ck_bill_item_qty).
-- ----------------------------------------------------------------------------
INSERT INTO Bill_item
    (bill_item_ID, bill_ID, appointment_ID, admission_ID, prescription_ID, unit_price, quantity)
VALUES
    -- Consultation for appointment 26: 40.00 x 1
    (26, 26, 26,   NULL, NULL, 40.00, 1),
    -- Two nights in room 1 at 50.00 per night
    (27, 26, NULL, 26,   NULL, 50.00, 2),
    -- Seven days of Paracetamol from prescription 26 at 0.25 per unit
    (28, 26, NULL, NULL, 26,   0.25, 7);

SELECT bill_item_ID, bill_ID, appointment_ID, admission_ID, prescription_ID,
       unit_price, quantity,
       (unit_price * quantity) AS line_total
FROM Bill_item
WHERE bill_ID = 26
ORDER BY bill_item_ID;

-- ----------------------------------------------------------------------------
-- 3.3 RECORD PAYMENT INFORMATION
-- A deposit can be recorded as 'Partial'; once the balance is cleared the
-- receptionist marks the bill 'Paid'.
-- ----------------------------------------------------------------------------
UPDATE Billing
SET payment_status = 'Partial'
WHERE bill_ID = 26;

UPDATE Billing
SET payment_status = 'Paid'
WHERE bill_ID = 26
  AND payment_status IN ('Unpaid', 'Partial');

-- Billing has no total_amount column in this schema, so the total is derived
-- from the line items on demand.
SELECT b.bill_ID,
       b.patient_ID,
       b.bill_date,
       b.payment_status,
       COUNT(bi.bill_item_ID)              AS line_items,
       SUM(bi.unit_price * bi.quantity)    AS bill_total
FROM Billing b
LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
WHERE b.bill_ID = 26
GROUP BY b.bill_ID, b.patient_ID, b.bill_date, b.payment_status;


-- ############################################################################
-- ROLE 3 - PATIENT: SELF-SERVICE ACCOUNT, BOOKING AND MEDICAL HISTORY
-- The patient only acts on their own patient_ID. In the application that ID
-- comes from the authenticated session, never from a request parameter.
-- The demo follows patient 26, who already has an appointment, diagnosis,
-- prescription, admission and bill from the earlier sections.
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 4.1 REGISTER AN ACCOUNT OR MANAGE PERSONAL INFORMATION
-- The schema stores the patient profile in Patient; there is no separate
-- credentials table. "Registering an account" therefore means creating the
-- Patient row (a real application would also add a login row pointing at
-- patient_ID). "Managing personal information" means updating that same row.
-- ----------------------------------------------------------------------------
-- A) Self-registration: a new patient creates their own profile.
--    uq_patient_phone guarantees the phone number is not already in use.
INSERT INTO Patient
    (patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type)
VALUES
    (30, 'Self Registered Patient', 'Female', '1998-02-14',
     '099-900-0030', '10 Self Service Street, Phnom Penh', 'B+');

SELECT patient_ID, patient_name, phone_number, address
FROM Patient
WHERE patient_ID = 30;

-- B) Returning patient manages personal information.
--    patient_ID is bound from the session, so this can only edit the
--    logged-in patient's own row.
UPDATE Patient
SET phone_number = '099-900-9926',
    address      = '78 New Demo Road, Phnom Penh'
WHERE patient_ID = 26;

-- ----------------------------------------------------------------------------
-- 4.2 VIEW THEIR OWN PROFILE
-- The patient can read only the row that matches their session patient_ID.
-- ----------------------------------------------------------------------------
SELECT patient_ID, patient_name, gender, date_of_birth,
       phone_number, address, blood_type
FROM Patient
WHERE patient_ID = 26;

-- ----------------------------------------------------------------------------
-- 4.3 SEARCH FOR AVAILABLE DOCTORS
-- Search by specialization or department, and exclude any doctor who already
-- has a Scheduled or Completed booking at the requested date and time.
-- Change the date/time literals to the slot the patient is considering.
-- ----------------------------------------------------------------------------
SELECT doc.doctor_ID,
       doc.doctor_name,
       doc.specialization,
       dep.dept_name,
       dep.dept_location,
       dep.dept_phoneNumber
FROM Doctor doc
JOIN Department dep ON dep.dept_ID = doc.dept_ID
WHERE (doc.specialization LIKE '%Orthopedic%'
       OR dep.dept_name     LIKE '%Orthopedic%')
  AND NOT EXISTS (
      SELECT 1
      FROM Appointment a
      WHERE a.doctor_ID    = doc.doctor_ID
        AND a.appoint_date = '2026-12-15'
        AND a.appoint_time = '10:30:00'
        AND a.status IN ('Scheduled','Completed')
  )
ORDER BY dep.dept_name, doc.doctor_name;

-- ----------------------------------------------------------------------------
-- 4.4 BOOK AN APPOINTMENT
-- The patient chooses doctor 3 from the availability search above.
-- uq_appointment_slot (doctor_ID, appoint_date, appoint_time) guarantees that
-- two patients cannot book the same doctor at the same date and time.
-- ----------------------------------------------------------------------------
INSERT INTO Appointment
    (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status)
VALUES
    (27, '10:30:00', '2026-12-15', 3, 26, 'Scheduled');

-- ----------------------------------------------------------------------------
-- 4.5 VIEW APPOINTMENT SCHEDULES AND STATUS
-- Shows every booking belonging to the logged-in patient, with doctor and
-- department details and the current status.
-- ----------------------------------------------------------------------------
SELECT a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       doc.doctor_name,
       doc.specialization,
       dep.dept_name
FROM Appointment a
JOIN Doctor doc     ON doc.doctor_ID = a.doctor_ID
JOIN Department dep ON dep.dept_ID   = doc.dept_ID
WHERE a.patient_ID = 26
ORDER BY a.appoint_date, a.appoint_time;

-- ----------------------------------------------------------------------------
-- 4.6 VIEW THEIR DIAGNOSIS AND MEDICAL HISTORY
-- LEFT JOIN keeps appointments that have no diagnosis yet, so the patient sees
-- the complete visit history rather than only diagnosed visits.
-- ----------------------------------------------------------------------------
SELECT a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       doc.doctor_name,
       dg.diagnosis,
       dg.notes
FROM Appointment a
JOIN Doctor doc      ON doc.doctor_ID     = a.doctor_ID
LEFT JOIN Diagnosis dg ON dg.appointment_ID = a.appointment_ID
WHERE a.patient_ID = 26
ORDER BY a.appoint_date DESC, a.appoint_time DESC;

-- ----------------------------------------------------------------------------
-- 4.7 VIEW PRESCRIBED MEDICINES
-- Joins the patient's diagnoses to prescriptions and medicine so the patient
-- sees the drug, dose, duration and prescriber.
-- ----------------------------------------------------------------------------
SELECT a.appointment_ID,
       dg.diagnosis_date,
       dg.diagnosis,
       m.name       AS medicine_name,
       m.unit_price,
       pr.dose,
       pr.duration,
       doc.doctor_name AS prescribed_by
FROM Appointment a
JOIN Diagnosis dg     ON dg.appointment_ID = a.appointment_ID
JOIN Prescription pr  ON pr.diagnosis_ID   = dg.diagnosis_ID
JOIN Medicine m       ON m.medicine_ID     = pr.medicine_ID
JOIN Doctor doc       ON doc.doctor_ID     = pr.doctor_ID
WHERE a.patient_ID = 26
ORDER BY dg.diagnosis_date DESC;

-- ----------------------------------------------------------------------------
-- 4.8 VIEW THEIR BILLS AND PAYMENT STATUS
-- Shows one row per line item and labels what each charge refers to.
-- A LEFT JOIN keeps a bill visible even before any line item is added.
-- ----------------------------------------------------------------------------
SELECT b.bill_ID,
       b.bill_date,
       b.payment_status,
       bi.bill_item_ID,
       bi.unit_price,
       bi.quantity,
       (bi.unit_price * bi.quantity) AS line_total,
       CASE
           WHEN bi.appointment_ID  IS NOT NULL THEN 'Appointment'
           WHEN bi.admission_ID    IS NOT NULL THEN 'Admission'
           WHEN bi.prescription_ID IS NOT NULL THEN 'Prescription'
           ELSE 'Other'
       END AS charge_type
FROM Billing b
LEFT JOIN Bill_item bi ON bi.bill_ID = b.bill_ID
WHERE b.patient_ID = 26
ORDER BY b.bill_ID, bi.bill_item_ID;

-- ----------------------------------------------------------------------------
-- 4.9 VIEW ROOM AND ADMISSION INFORMATION
-- Shows the patient's stay history, room type, bed count and daily rate.
-- discharge_date IS NULL means the patient is still admitted.
-- ----------------------------------------------------------------------------
SELECT ad.admission_ID,
       ad.admit_date,
       ad.discharge_date,
       ad.daily_rate,
       r.room_number,
       r.room_type,
       r.bed_count,
       CASE WHEN ad.discharge_date IS NULL THEN 'Currently admitted'
            ELSE 'Discharged' END AS stay_status
FROM Admission ad
JOIN Room r ON r.room_ID = ad.room_ID
WHERE ad.patient_ID = 26
ORDER BY ad.admit_date DESC;

COMMIT;


-- ============================================================================
-- OPTIONAL: DATABASE-LEVEL ACCOUNTS (DCL, NOT PART OF THE DML ABOVE)
-- MySQL 5.7 has no CREATE ROLE, so one account per role is created instead.
-- Run these as an administrator (root) only if you want separate logins.
--
-- WARNING: GRANT is table-level. It cannot say "patients may only see their
-- own rows". That rule still has to be enforced by the application's WHERE
-- clauses (as demonstrated in section 4). For stronger database enforcement,
-- expose read-only views that filter by CURRENT_USER() or use stored
-- procedures with a bound patient_ID parameter.
--
-- CREATE USER 'receptionist'@'localhost' IDENTIFIED BY 'Recep#2026';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Patient      TO 'receptionist'@'localhost';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Appointment  TO 'receptionist'@'localhost';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Admission    TO 'receptionist'@'localhost';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Billing      TO 'receptionist'@'localhost';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Bill_item    TO 'receptionist'@'localhost';
-- GRANT SELECT
--     ON HMS.Department   TO 'receptionist'@'localhost';
-- GRANT SELECT
--     ON HMS.Doctor       TO 'receptionist'@'localhost';
-- GRANT SELECT
--     ON HMS.Room         TO 'receptionist'@'localhost';
--
-- CREATE USER 'doctor'@'localhost' IDENTIFIED BY 'Doctor#2026';
-- GRANT SELECT
--     ON HMS.Patient      TO 'doctor'@'localhost';
-- GRANT SELECT, UPDATE
--     ON HMS.Appointment  TO 'doctor'@'localhost';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Diagnosis    TO 'doctor'@'localhost';
-- GRANT SELECT, INSERT
--     ON HMS.Prescription TO 'doctor'@'localhost';
-- GRANT SELECT
--     ON HMS.Medicine     TO 'doctor'@'localhost';
-- GRANT SELECT
--     ON HMS.Admission    TO 'doctor'@'localhost';
-- GRANT SELECT
--     ON HMS.Room         TO 'doctor'@'localhost';
--
-- CREATE USER 'patient'@'localhost' IDENTIFIED BY 'Patient#2026';
-- GRANT SELECT
--     ON HMS.Patient      TO 'patient'@'localhost';
-- GRANT SELECT, INSERT, UPDATE
--     ON HMS.Appointment  TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Doctor       TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Department   TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Diagnosis    TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Prescription TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Medicine     TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Admission    TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Room         TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Billing      TO 'patient'@'localhost';
-- GRANT SELECT
--     ON HMS.Bill_item    TO 'patient'@'localhost';
--
-- FLUSH PRIVILEGES;
-- ============================================================================
