-- ============================================================================
-- HOSPITAL MANAGEMENT SYSTEM (HMS) - ROLE-BASED DML DEMONSTRATION
-- File    : HMS_DML_Roles.sql
-- Schema  : HMS  (run HMS.sql first)
-- ============================================================================
-- PURPOSE
--   Demonstrate, with commented SQL, the data operations performed by the
--   two application positions:
--
--   1. RECEPTIONIST
--      Administrative position
--      Position: Patient Registration and Hospital Administration Officer
--      Main responsibilities:
--        1. Patient Registration Officer   - Register new patients and manage
--                                            their personal information.
--        2. Appointment Coordinator        - Create, schedule, reschedule and
--                                            cancel patient appointments.
--        3. Admission Officer              - Register patient admissions and
--                                            manage admission information.
--        4. Room Allocation Officer        - Check room availability and assign
--                                            rooms to admitted patients.
--        5. Billing Officer                - Create invoices, manage bill items
--                                            and update billing status.
--        6. Patient Information Officer    - Search and verify patient
--                                            information.
--        7. Hospital Information Assistant - View doctor and department
--                                            information.
--
--   2. DOCTOR
--      Medical position
--      Position: Medical Examination and Treatment Officer
--      Main responsibilities:
--        1. Patient Examination Officer   - Examine patients and evaluate
--                                           their health conditions.
--        2. Diagnosis Officer             - Identify medical conditions and
--                                           record diagnoses.
--        3. Medical Record Officer        - Create and maintain patients'
--                                           medical records, if included in
--                                           the system.
--        4. Prescription Officer          - Prescribe appropriate medicines
--                                           and dosage.
--        5. Medication Management Officer - Review available medicines and
--                                           select appropriate medications.
--        6. Treatment Coordinator         - Monitor patients' treatment
--                                           progress.
--        7. Patient Consultation Officer  - Manage consultations and update
--                                           appointment status.
--
--   3. SUMMARY OF POSITIONS
--      User          Position                        Main responsibility
--      ------------  ------------------------------  ---------------------
--      Receptionist  Patient Registration Officer    Patient
--      Receptionist  Appointment Coordinator         Appointment
--      Receptionist  Admission Officer               Admission
--      Receptionist  Room Allocation Officer         Room
--      Receptionist  Billing Officer                 Billing, Bill_Item
--      Receptionist  Patient Information Officer     Patient
--      Doctor        Patient Examination Officer     Patient
--      Doctor        Diagnosis Officer               Diagnosis
--      Doctor        Prescription Officer            Prescription
--      Doctor        Medication Management Officer   Medicines
--      Doctor        Treatment Coordinator          Patient treatment
--      Doctor        Patient Consultation Officer   Appointment
--
-- HOW TO RUN
--   1. Execute HMS.sql once to create the database and the 25 sample rows
--      in every table.
--   2. Optional on MySQL 5.7: execute HMS_Triggers_5_7.sql, because 5.7
--      ignores CHECK constraints.
--   3. Execute this whole file in one session (it ends with COMMIT).
--   4. Read the comment above every statement to see which position is acting
--      and which business rule / constraint is being exercised.
--
-- DEMO IDS
--   The 25 sample rows use IDs 1-25, so this demo uses:
--       Patient      26 (registered by the receptionist)
--       Appointment  26 (receptionist booking, completed by the doctor)
--                    27 (scheduled, rescheduled and cancelled)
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
-- Also remove a cancelled slot that could belong to any demo patient.
DELETE FROM Appointment  WHERE appointment_ID BETWEEN 26 AND 40;


-- ############################################################################
-- ROLE 1 - RECEPTIONIST
-- Position: Patient Registration and Hospital Administration Officer
-- Part A covers responsibilities 1, 2, 3, 4, 6 and 7. Responsibility 5
-- (Billing Officer) is Part B at the bottom, because an invoice can include
-- the prescription that the doctor creates.
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 1.1 PATIENT REGISTRATION OFFICER
-- Register new patients and manage their personal information.
-- Business rule: patient_name, gender, date_of_birth, phone_number,
--                address and blood_type are required; phone_number is UNIQUE.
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

-- Manage personal information: correct the phone number and address.
UPDATE Patient
SET phone_number = '099-900-2626',
    address      = '45 Demo Road, Phnom Penh'
WHERE patient_ID = 26;

SELECT patient_ID, patient_name, phone_number, address
FROM Patient
WHERE patient_ID = 26;

-- Prove the unique-phone rule. INSERT IGNORE is silently skipped because of
-- uq_patient_phone; without IGNORE the statement would raise ER_DUP_ENTRY.
INSERT IGNORE INTO Patient
    (patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type)
VALUES
    (29, 'Duplicate Phone', 'Female', '1990-01-01', '099-900-2626',
     'Nowhere', 'A+');

SELECT COUNT(*) AS patients_with_that_phone
FROM Patient
WHERE phone_number = '099-900-2626';

-- ----------------------------------------------------------------------------
-- 1.2 APPOINTMENT COORDINATOR
-- Create, schedule, reschedule and cancel patient appointments.
-- Business rule: a doctor cannot have two bookings at the same date and time.
-- uq_appointment_slot (doctor_ID, appoint_date, appoint_time) enforces this at
-- the database level.
-- ----------------------------------------------------------------------------
-- Check the requested slot first; the result should be 0.
SELECT COUNT(*) AS conflicting_bookings
FROM Appointment
WHERE doctor_ID    = 3
  AND appoint_date = '2026-12-10'
  AND appoint_time = '09:00:00';

-- Create the consultation for patient 26 with doctor 3.
INSERT INTO Appointment
    (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status)
VALUES
    (26, '09:00:00', '2026-12-10', 3, 26, 'Scheduled');

-- Prove the no-double-booking rule: a second booking for the same doctor,
-- date and time is ignored. The first booking stays untouched.
INSERT IGNORE INTO Appointment
    (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status)
VALUES
    (29, '09:00:00', '2026-12-10', 3, 26, 'Scheduled');

-- Schedule a second appointment with doctor 4 for a later follow-up.
SELECT COUNT(*) AS conflicting_followup_slot
FROM Appointment
WHERE doctor_ID    = 4
  AND appoint_date = '2026-12-20'
  AND appoint_time = '14:00:00';

INSERT INTO Appointment
    (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status)
VALUES
    (27, '14:00:00', '2026-12-20', 4, 26, 'Scheduled');

-- Reschedule appointment 27 to a new date and time.
UPDATE Appointment
SET appoint_date = '2026-12-21',
    appoint_time = '15:00:00'
WHERE appointment_ID = 27
  AND doctor_ID      = 4
  AND status         = 'Scheduled';

-- Cancel the rescheduled appointment. The status guard prevents cancelling a
-- booking that is already Completed, Cancelled or No-Show.
UPDATE Appointment
SET status = 'Cancelled'
WHERE appointment_ID = 27
  AND patient_ID     = 26
  AND status         = 'Scheduled';

-- Show the coordinator's bookings for this patient.
SELECT appointment_ID, appoint_date, appoint_time, doctor_ID, patient_ID, status
FROM Appointment
WHERE patient_ID = 26
ORDER BY appointment_ID;

-- ----------------------------------------------------------------------------
-- 1.3 ADMISSION OFFICER
-- Register patient admissions and manage admission information.
-- discharge_date is NULL while the patient is still in the room. The CHECK
-- rule requires discharge_date >= admit_date when it is set.
-- Room 1 is a General Ward with 4 beds and a 50.00 daily rate.
-- ----------------------------------------------------------------------------
INSERT INTO Admission
    (admission_ID, patient_ID, room_ID, doctor_ID, admit_date, discharge_date, daily_rate)
VALUES
    (26, 26, 1, 3, '2026-12-10', NULL, 50.00);

-- Manage the admission record: record the discharge.
UPDATE Admission
SET discharge_date = '2026-12-12'
WHERE admission_ID = 26
  AND discharge_date IS NULL;

SELECT admission_ID, patient_ID, room_ID, doctor_ID,
       admit_date, discharge_date, daily_rate
FROM Admission
WHERE admission_ID = 26;

-- ----------------------------------------------------------------------------
-- 1.4 ROOM ALLOCATION OFFICER
-- Check room availability and assign rooms to admitted patients.
-- The availability query counts only current inpatients (discharge_date IS
-- NULL), so discharged patients free their beds automatically. Admission 26
-- uses room 1; the assignment record is shown below. Because admission 26 has
-- already been discharged, room 1 appears with all 4 beds free again.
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

SELECT ad.admission_ID,
       p.patient_name,
       r.room_number,
       r.room_type,
       ad.admit_date,
       ad.discharge_date
FROM Admission ad
JOIN Room    r ON r.room_ID    = ad.room_ID
JOIN Patient p ON p.patient_ID = ad.patient_ID
WHERE ad.admission_ID = 26;

-- ----------------------------------------------------------------------------
-- 1.6 PATIENT INFORMATION OFFICER
-- Search and verify patient information. The front desk uses name or phone
-- fragments to identify a caller, then confirms the exact unique phone.
-- ----------------------------------------------------------------------------
SELECT patient_ID, patient_name, gender, date_of_birth,
       phone_number, address, blood_type
FROM Patient
WHERE patient_name LIKE '%Dara%'
   OR phone_number LIKE '099-900-%'
ORDER BY patient_name;

SELECT COUNT(*) AS matching_patients,
       COUNT(DISTINCT phone_number) AS distinct_phones
FROM Patient
WHERE patient_name LIKE '%Dara%'
   OR phone_number LIKE '099-900-%';

-- ----------------------------------------------------------------------------
-- 1.7 HOSPITAL INFORMATION ASSISTANT
-- View doctor and department information used to answer patient questions and
-- to route a caller to the right specialist.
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


-- ############################################################################
-- ROLE 2 - DOCTOR
-- Position: Medical Examination and Treatment Officer
-- The doctor demo uses doctor_ID = 3 (Dr. Lim Rith, Orthopedics).
-- Tables used: Doctor, Appointment, Patient, Diagnosis, Prescription,
--              Medicine, Admission, Room.
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 2.1 PATIENT EXAMINATION OFFICER
-- Examine patients and evaluate their health conditions.
-- A patient is assigned to the doctor through an appointment. First the
-- doctor reviews the assigned patient list, then gathers the clinical
-- information needed for the visit.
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

-- Examination view for appointment 26: demographics, age, current visit and
-- any existing diagnosis. This schema has no separate Examination table, so
-- findings are recorded in Diagnosis.notes by the next responsibility.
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
-- 2.2 DIAGNOSIS OFFICER
-- Identify medical conditions and record diagnoses.
-- Business rule: one primary diagnosis per appointment.
-- uq_diagnosis_appointment (appointment_ID) enforces it.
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

-- ----------------------------------------------------------------------------
-- 2.3 MEDICAL RECORD OFFICER
-- Create and maintain patients' medical records, if included in the system.
-- This schema has no separate MedicalRecord table, so the diagnosis row and
-- its notes are the clinical record for the visit.
-- ----------------------------------------------------------------------------
-- Update the record after the X-ray. The doctor_ID predicate stops a doctor
-- from editing another doctor's record.
UPDATE Diagnosis
SET notes = 'X-ray clear; prescribed rest and pain relief. Review in one week.'
WHERE diagnosis_ID = 26
  AND doctor_ID    = 3;

SELECT a.appointment_ID,
       a.appoint_date,
       a.status AS appointment_status,
       p.patient_ID,
       p.patient_name,
       dg.diagnosis_ID,
       dg.diagnosis,
       dg.notes,
       doc.doctor_name AS recorded_by
FROM Diagnosis dg
JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
JOIN Patient p     ON p.patient_ID     = a.patient_ID
JOIN Doctor doc    ON doc.doctor_ID    = dg.doctor_ID
WHERE dg.diagnosis_ID = 26;

-- ----------------------------------------------------------------------------
-- 2.4 PRESCRIPTION OFFICER
-- Prescribe appropriate medicines and dosage.
-- Business rule: the same medicine cannot be prescribed twice for one
-- diagnosis. uq_prescription_diag_med (diagnosis_ID, medicine_ID) enforces it.
-- duration is a number of days; dose is the free-text instruction.
-- ----------------------------------------------------------------------------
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
-- 2.5 MEDICATION MANAGEMENT OFFICER
-- Review available medicines and select appropriate medications.
-- ----------------------------------------------------------------------------
SELECT medicine_ID, name, unit_price, stock_qty
FROM Medicine
WHERE stock_qty > 0
ORDER BY name;

-- Confirm the medicine that was prescribed for diagnosis 26.
SELECT pr.prescription_ID,
       m.medicine_ID,
       m.name,
       m.unit_price,
       m.stock_qty,
       pr.duration,
       pr.dose
FROM Prescription pr
JOIN Medicine m ON m.medicine_ID = pr.medicine_ID
WHERE pr.diagnosis_ID = 26;

-- ----------------------------------------------------------------------------
-- 2.6 TREATMENT COORDINATOR
-- Monitor patients' treatment progress.
-- The first query follows the patient's visits, diagnoses and prescriptions.
-- The second shows the doctor's admitted patients and their stay status.
-- ----------------------------------------------------------------------------
SELECT a.appointment_ID,
       a.appoint_date,
       a.appoint_time,
       a.status,
       dg.diagnosis,
       dg.notes,
       m.name AS medicine_name,
       pr.dose,
       pr.duration
FROM Appointment a
LEFT JOIN Diagnosis dg    ON dg.appointment_ID = a.appointment_ID
LEFT JOIN Prescription pr ON pr.diagnosis_ID   = dg.diagnosis_ID
LEFT JOIN Medicine m      ON m.medicine_ID     = pr.medicine_ID
WHERE a.patient_ID = 26
ORDER BY a.appoint_date DESC, a.appoint_time DESC;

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

-- ----------------------------------------------------------------------------
-- 2.7 PATIENT CONSULTATION OFFICER
-- Manage consultations and update appointment status.
-- The doctor reviews the consultation schedule, then closes the completed
-- consultation. Allowed status values: Scheduled, Completed, Cancelled,
-- No-Show (enforced by ck_appointment_status when CHECK is available).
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

UPDATE Appointment
SET status = 'Completed'
WHERE appointment_ID = 26
  AND doctor_ID      = 3
  AND status         = 'Scheduled';

SELECT appointment_ID, appoint_date, appoint_time, doctor_ID, status
FROM Appointment
WHERE appointment_ID = 26;


-- ############################################################################
-- ROLE 1 - RECEPTIONIST (PART B)
-- Responsibility 5: Billing Officer
-- This part runs after the consultation so bill items can reference the
-- prescription the doctor created.
-- ############################################################################

-- ----------------------------------------------------------------------------
-- 1.5 BILLING OFFICER
-- Create invoices, manage bill items, and update billing status.
-- ----------------------------------------------------------------------------

-- 1.5.1 CREATE AN INVOICE
-- payment_status defaults to 'Unpaid'; allowed values are
-- 'Unpaid', 'Paid' and 'Partial'.
-- ----------------------------------------------------------------------------
INSERT INTO Billing
    (bill_ID, patient_ID, bill_date, payment_status)
VALUES
    (26, 26, '2026-12-12', 'Unpaid');

-- ----------------------------------------------------------------------------
-- 1.5.2 MANAGE BILL ITEMS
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
-- 1.5.3 UPDATE BILLING STATUS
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


COMMIT;


-- ============================================================================
-- OPTIONAL: DATABASE-LEVEL ACCOUNTS (DCL, NOT PART OF THE DML ABOVE)
-- MySQL 5.7 has no CREATE ROLE, so one account per position is created instead.
-- Run these as an administrator (root) only if you want separate logins.
--
-- WARNING: GRANT is table-level. Row-level rules (for example, a doctor
-- editing only their own diagnoses) cannot be expressed in GRANT. Those
-- rules must still be enforced by the application's WHERE clauses, as the
-- doctor section demonstrates. For stronger database enforcement, expose
-- filtered views or use stored procedures with a bound ID parameter.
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
-- FLUSH PRIVILEGES;
-- ============================================================================
