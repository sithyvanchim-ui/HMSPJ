CREATE DATABASE HMS;
USE HMS;

CREATE TABLE Department (
    dept_ID           INT          NOT NULL AUTO_INCREMENT,
    dept_name         VARCHAR(100) NOT NULL,
    dept_location     VARCHAR(100),
    dept_phoneNumber  VARCHAR(20),
    CONSTRAINT pk_department       PRIMARY KEY (dept_ID),
    CONSTRAINT uq_department_name  UNIQUE (dept_name),
    CONSTRAINT uq_department_phone UNIQUE (dept_phoneNumber)
);

CREATE TABLE Doctor (
    doctor_ID       INT          NOT NULL AUTO_INCREMENT,
    doctor_name     VARCHAR(100) NOT NULL,
    specialization  VARCHAR(100),
    phone_number    VARCHAR(20),
    email           VARCHAR(100),
    dept_ID         INT          NOT NULL,
    CONSTRAINT pk_doctor       PRIMARY KEY (doctor_ID),
    CONSTRAINT uq_doctor_email UNIQUE (email),
    CONSTRAINT uq_doctor_phone UNIQUE (phone_number),
    CONSTRAINT ck_doctor_email CHECK (email IS NULL OR email LIKE '%_@_%._%'),
    CONSTRAINT fk_doctor_dept  FOREIGN KEY (dept_ID) REFERENCES Department(dept_ID)
        ON DELETE RESTRICT
);

CREATE TABLE Patient (
    patient_ID     INT          NOT NULL AUTO_INCREMENT,
    patient_name   VARCHAR(100) NOT NULL,
    gender         VARCHAR(10),
    date_of_birth  DATE,
    phone_number   VARCHAR(20)  NOT NULL,
    address        VARCHAR(255),
    blood_type     VARCHAR(3),
    CONSTRAINT pk_patient        PRIMARY KEY (patient_ID),
    CONSTRAINT uq_patient_phone  UNIQUE (phone_number),
    CONSTRAINT ck_patient_gender CHECK (gender IN ('Male','Female','Other')),
    CONSTRAINT ck_patient_blood  CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'))
);

CREATE TABLE Appointment (
    appointment_ID  INT         NOT NULL AUTO_INCREMENT,
    appoint_time    TIME        NOT NULL,
    appoint_date    DATE        NOT NULL,
    doctor_ID       INT         NOT NULL,
    patient_ID      INT         NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'Scheduled',
    CONSTRAINT pk_appointment         PRIMARY KEY (appointment_ID),
    CONSTRAINT uq_appointment_slot    UNIQUE (doctor_ID, appoint_date, appoint_time),
    CONSTRAINT ck_appointment_status  CHECK (status IN ('Scheduled','Completed','Cancelled','No-Show')),
    CONSTRAINT fk_appointment_doctor  FOREIGN KEY (doctor_ID)  REFERENCES Doctor(doctor_ID)   ON DELETE RESTRICT,
    CONSTRAINT fk_appointment_patient FOREIGN KEY (patient_ID) REFERENCES Patient(patient_ID) ON DELETE RESTRICT
);

CREATE TABLE Diagnosis (
    diagnosis_ID    INT          NOT NULL AUTO_INCREMENT,
    diagnosis       VARCHAR(255) NOT NULL,
    notes           TEXT,
    diagnosis_date  DATE         NOT NULL,
    appointment_ID  INT          NOT NULL,
    doctor_ID       INT          NOT NULL,
    CONSTRAINT pk_diagnosis             PRIMARY KEY (diagnosis_ID),
    CONSTRAINT uq_diagnosis_appointment UNIQUE (appointment_ID),
    CONSTRAINT fk_diagnosis_appointment FOREIGN KEY (appointment_ID) REFERENCES Appointment(appointment_ID) ON DELETE RESTRICT,
    CONSTRAINT fk_diagnosis_doctor      FOREIGN KEY (doctor_ID)      REFERENCES Doctor(doctor_ID)           ON DELETE RESTRICT
);

CREATE TABLE Medicine (
    medicine_ID  INT           NOT NULL AUTO_INCREMENT,
    name         VARCHAR(100)  NOT NULL,
    unit_price   DECIMAL(10,2) NOT NULL,
    stock_qty    INT           NOT NULL DEFAULT 0,
    CONSTRAINT pk_medicine       PRIMARY KEY (medicine_ID),
    CONSTRAINT uq_medicine_name  UNIQUE (name),
    CONSTRAINT ck_medicine_price CHECK (unit_price >= 0),
    CONSTRAINT ck_medicine_stock CHECK (stock_qty >= 0)
);

CREATE TABLE Prescription (
    prescription_ID  INT         NOT NULL AUTO_INCREMENT,
    diagnosis_ID     INT         NOT NULL,
    medicine_ID      INT         NOT NULL,
    doctor_ID        INT         NOT NULL,
    duration         INT,                       
    dose             VARCHAR(50),
    CONSTRAINT pk_prescription           PRIMARY KEY (prescription_ID),
    CONSTRAINT uq_prescription_diag_med  UNIQUE (diagnosis_ID, medicine_ID),
    CONSTRAINT ck_prescription_duration  CHECK (duration IS NULL OR duration > 0),
    CONSTRAINT fk_prescription_diagnosis FOREIGN KEY (diagnosis_ID) REFERENCES Diagnosis(diagnosis_ID) ON DELETE RESTRICT,
    CONSTRAINT fk_prescription_medicine  FOREIGN KEY (medicine_ID)  REFERENCES Medicine(medicine_ID)   ON DELETE RESTRICT,
    CONSTRAINT fk_prescription_doctor    FOREIGN KEY (doctor_ID)    REFERENCES Doctor(doctor_ID)       ON DELETE RESTRICT
);

CREATE TABLE Room (
    room_ID      INT         NOT NULL AUTO_INCREMENT,
    room_number  VARCHAR(10) NOT NULL,
    room_type    VARCHAR(50),
    bed_count    INT         NOT NULL,
    CONSTRAINT pk_room        PRIMARY KEY (room_ID),
    CONSTRAINT uq_room_number UNIQUE (room_number),
    CONSTRAINT ck_room_beds   CHECK (bed_count > 0)
);

CREATE TABLE Admission (
    admission_ID    INT           NOT NULL AUTO_INCREMENT,
    patient_ID      INT           NOT NULL,
    room_ID         INT           NOT NULL,
    doctor_ID       INT           NOT NULL,
    admit_date      DATE          NOT NULL,
    discharge_date  DATE,
    daily_rate      DECIMAL(10,2) NOT NULL,
    CONSTRAINT pk_admission         PRIMARY KEY (admission_ID),
    CONSTRAINT ck_admission_dates   CHECK (discharge_date IS NULL OR discharge_date >= admit_date),
    CONSTRAINT ck_admission_rate    CHECK (daily_rate >= 0),
    CONSTRAINT fk_admission_patient FOREIGN KEY (patient_ID) REFERENCES Patient(patient_ID) ON DELETE RESTRICT,
    CONSTRAINT fk_admission_room    FOREIGN KEY (room_ID)    REFERENCES Room(room_ID)       ON DELETE RESTRICT,
    CONSTRAINT fk_admission_doctor  FOREIGN KEY (doctor_ID)  REFERENCES Doctor(doctor_ID)   ON DELETE RESTRICT
);

CREATE TABLE Billing (
    bill_ID         INT         NOT NULL AUTO_INCREMENT,
    patient_ID      INT         NOT NULL,
    bill_date       DATE        NOT NULL,
    payment_status  VARCHAR(20) NOT NULL DEFAULT 'Unpaid',
    CONSTRAINT pk_billing         PRIMARY KEY (bill_ID),
    CONSTRAINT ck_billing_status  CHECK (payment_status IN ('Unpaid','Paid','Partial')),
    CONSTRAINT fk_billing_patient FOREIGN KEY (patient_ID) REFERENCES Patient(patient_ID) ON DELETE RESTRICT
);

CREATE TABLE Bill_item (
    bill_item_ID     INT           NOT NULL AUTO_INCREMENT,
    bill_ID          INT           NOT NULL,
    appointment_ID   INT           NULL,
    admission_ID     INT           NULL,
    prescription_ID  INT           NULL,
    unit_price       DECIMAL(10,2) NOT NULL,
    quantity         INT           NOT NULL DEFAULT 1,
    CONSTRAINT pk_bill_item              PRIMARY KEY (bill_item_ID),
    CONSTRAINT ck_bill_item_price        CHECK (unit_price >= 0),
    CONSTRAINT ck_bill_item_qty          CHECK (quantity > 0),
    CONSTRAINT fk_bill_item_bill         FOREIGN KEY (bill_ID)         REFERENCES Billing(bill_ID)               ON DELETE RESTRICT,
    CONSTRAINT fk_bill_item_appointment  FOREIGN KEY (appointment_ID)  REFERENCES Appointment(appointment_ID)   ON DELETE RESTRICT,
    CONSTRAINT fk_bill_item_admission    FOREIGN KEY (admission_ID)    REFERENCES Admission(admission_ID)       ON DELETE RESTRICT,
    CONSTRAINT fk_bill_item_prescription FOREIGN KEY (prescription_ID) REFERENCES Prescription(prescription_ID) ON DELETE RESTRICT
);

-- ==========================================
-- SAMPLE DATA (25 rows per table)
-- ==========================================

INSERT INTO Department (dept_ID, dept_name, dept_location, dept_phoneNumber) VALUES
(1,'Cardiology','Building A - Floor 2','023-101-1001'),
(2,'Neurology','Building A - Floor 3','023-101-1002'),
(3,'Orthopedics','Building B - Floor 1','023-101-1003'),
(4,'Pediatrics','Building B - Floor 2','023-101-1004'),
(5,'Oncology','Building C - Floor 1','023-101-1005'),
(6,'Dermatology','Building C - Floor 2','023-101-1006'),
(7,'Radiology','Building D - Floor 1','023-101-1007'),
(8,'Emergency','Building D - Ground','023-101-1008'),
(9,'General Surgery','Building E - Floor 1','023-101-1009'),
(10,'Internal Medicine','Building E - Floor 2','023-101-1010'),
(11,'Gynecology','Building F - Floor 1','023-101-1011'),
(12,'Urology','Building F - Floor 2','023-101-1012'),
(13,'Ophthalmology','Building G - Floor 1','023-101-1013'),
(14,'ENT','Building G - Floor 2','023-101-1014'),
(15,'Psychiatry','Building H - Floor 1','023-101-1015'),
(16,'Anesthesiology','Building H - Floor 2','023-101-1016'),
(17,'Nephrology','Building I - Floor 1','023-101-1017'),
(18,'Pulmonology','Building I - Floor 2','023-101-1018'),
(19,'Gastroenterology','Building J - Floor 1','023-101-1019'),
(20,'Endocrinology','Building J - Floor 2','023-101-1020'),
(21,'Hematology','Building K - Floor 1','023-101-1021'),
(22,'Rehabilitation','Building K - Floor 2','023-101-1022'),
(23,'Pathology','Building L - Floor 1','023-101-1023'),
(24,'Pharmacy','Building L - Floor 2','023-101-1024'),
(25,'Infectious Disease','Building M - Floor 1','023-101-1025');

INSERT INTO Doctor (doctor_ID, doctor_name, specialization, phone_number, email, dept_ID) VALUES
(1,'Dr. Sok Dara','Cardiology','010-100-001','dara.sok@hospital.com',1),
(2,'Dr. Chan Srey','Neurology','010-100-002','srey.chan@hospital.com',2),
(3,'Dr. Lim Rith','Orthopedics','010-100-003','rith.lim@hospital.com',3),
(4,'Dr. Nary Sophy','Pediatrics','010-100-004','sophy.nary@hospital.com',4),
(5,'Dr. Kim Piseth','Oncology','010-100-005','piseth.kim@hospital.com',5),
(6,'Dr. Ly Sokha','Dermatology','010-100-006','sokha.ly@hospital.com',6),
(7,'Dr. Chea Kalyan','Radiology','010-100-007','kalyan.chea@hospital.com',7),
(8,'Dr. Vann Daro','Emergency Medicine','010-100-008','daro.vann@hospital.com',8),
(9,'Dr. Ho Vicheka','General Surgery','010-100-009','vicheka.ho@hospital.com',9),
(10,'Dr. Oun Leakhena','Internal Medicine','010-100-010','leakhena.oun@hospital.com',10),
(11,'Dr. Roeun Maly','Gynecology','010-100-011','maly.roeun@hospital.com',11),
(12,'Dr. Seng Virak','Urology','010-100-012','virak.seng@hospital.com',12),
(13,'Dr. Keo Sovan','Ophthalmology','010-100-013','sovan.keo@hospital.com',13),
(14,'Dr. Pich Borey','ENT','010-100-014','borey.pich@hospital.com',14),
(15,'Dr. Tan Monika','Psychiatry','010-100-015','monika.tan@hospital.com',15),
(16,'Dr. Yim Kosal','Anesthesiology','010-100-016','kosal.yim@hospital.com',16),
(17,'Dr. Chhum Chenda','Nephrology','010-100-017','chenda.chhum@hospital.com',17),
(18,'Dr. Hour Narun','Pulmonology','010-100-018','narun.hour@hospital.com',18),
(19,'Dr. San Vibol','Gastroenterology','010-100-019','vibol.san@hospital.com',19),
(20,'Dr. Pov Bopha','Endocrinology','010-100-020','bopha.pov@hospital.com',20),
(21,'Dr. Mom Sokunthea','Hematology','010-100-021','sokunthea.mom@hospital.com',21),
(22,'Dr. Ros Panha','Rehabilitation','010-100-022','panha.ros@hospital.com',22),
(23,'Dr. Toch Nika','Pathology','010-100-023','nika.toch@hospital.com',23),
(24,'Dr. Em Sothea','Pharmacy','010-100-024','sothea.em@hospital.com',24),
(25,'Dr. Khem Ratanak','Infectious Disease','010-100-025','ratanak.khem@hospital.com',25);

INSERT INTO Patient (patient_ID, patient_name, gender, date_of_birth, phone_number, address, blood_type) VALUES
(1,'Khun Dara','Male','1990-03-14','012-200-001','Phnom Penh','A+'),
(2,'Sok Sreypov','Female','1985-07-22','012-200-002','Siem Reap','B+'),
(3,'Lim Chanthy','Female','2001-11-05','012-200-003','Battambang','O+'),
(4,'Chhay Rith','Male','1978-01-19','012-200-004','Kandal','AB+'),
(5,'Neang Soman','Female','1995-09-30','012-200-005','Takeo','A-'),
(6,'Vann Borey','Male','1988-06-12','012-200-006','Preah Sihanouk','O-'),
(7,'Chea Lina','Female','2003-12-08','012-200-007','Kampong Cham','B-'),
(8,'Heng Visal','Male','1992-04-27','012-200-008','Kampot','AB-'),
(9,'Phan Nita','Female','1982-02-16','012-200-009','Kampong Thom','A+'),
(10,'Sar Pheakdey','Male','1975-08-21','012-200-010','Pursat','O+'),
(11,'Mao Sreymom','Female','1998-10-02','012-200-011','Svay Rieng','B+'),
(12,'Kruy Sopheap','Male','1969-05-24','012-200-012','Banteay Meanchey','AB+'),
(13,'Un Sreyneang','Female','2000-01-11','012-200-013','Kep','A-'),
(14,'Oem Ratha','Male','1991-07-17','012-200-014','Oddar Meanchey','O-'),
(15,'Meas Sokun','Female','1987-03-29','012-200-015','Mondulkiri','B-'),
(16,'Pich Vannak','Male','1972-12-03','012-200-016','Ratanakiri','AB-'),
(17,'Samnang Kimsan','Other','1997-06-18','012-200-017','Prey Veng','A+'),
(18,'Nhep Sovann','Male','1984-09-09','012-200-018','Kratie','O+'),
(19,'Prak Maly','Female','2002-02-25','012-200-019','Stung Treng','B+'),
(20,'Tep Kakada','Male','1994-11-13','012-200-020','Pailin','AB+'),
(21,'Hem Sreylin','Female','1980-04-04','012-200-021','Koh Kong','A-'),
(22,'Ly Veasna','Male','1993-08-15','012-200-022','Tbong Khmum','O-'),
(23,'Chin Reaksmey','Female','1999-05-06','012-200-023','Preah Vihear','B-'),
(24,'Bun Narita','Female','1986-10-31','012-200-024','Phnom Penh','AB-'),
(25,'Sorn Kimheng','Male','1979-12-26','012-200-025','Siem Reap','A+');

INSERT INTO Appointment (appointment_ID, appoint_time, appoint_date, doctor_ID, patient_ID, status) VALUES
(1,'08:00:00','2026-12-01',1,1,'Scheduled'),
(2,'08:30:00','2026-12-01',2,2,'Completed'),
(3,'09:00:00','2026-12-01',3,3,'Scheduled'),
(4,'09:30:00','2026-12-01',4,4,'Cancelled'),
(5,'10:00:00','2026-12-01',5,5,'Completed'),
(6,'10:30:00','2026-12-01',6,6,'Scheduled'),
(7,'11:00:00','2026-12-01',7,7,'No-Show'),
(8,'11:30:00','2026-12-01',8,8,'Completed'),
(9,'12:00:00','2026-12-01',9,9,'Scheduled'),
(10,'12:30:00','2026-12-01',10,10,'Completed'),
(11,'13:00:00','2026-12-01',11,11,'Scheduled'),
(12,'13:30:00','2026-12-01',12,12,'Completed'),
(13,'14:00:00','2026-12-01',13,13,'Scheduled'),
(14,'14:30:00','2026-12-01',14,14,'Cancelled'),
(15,'15:00:00','2026-12-01',15,15,'Completed'),
(16,'08:00:00','2026-12-02',16,16,'Scheduled'),
(17,'08:30:00','2026-12-02',17,17,'Completed'),
(18,'09:00:00','2026-12-02',18,18,'Scheduled'),
(19,'09:30:00','2026-12-02',19,19,'Completed'),
(20,'10:00:00','2026-12-02',20,20,'No-Show'),
(21,'10:30:00','2026-12-02',21,21,'Scheduled'),
(22,'11:00:00','2026-12-02',22,22,'Completed'),
(23,'11:30:00','2026-12-02',23,23,'Scheduled'),
(24,'12:00:00','2026-12-02',24,24,'Completed'),
(25,'12:30:00','2026-12-02',25,25,'Scheduled');

INSERT INTO Diagnosis (diagnosis_ID, diagnosis, notes, diagnosis_date, appointment_ID, doctor_ID) VALUES
(1,'Hypertension','Blood pressure monitored','2026-12-01',1,1),
(2,'Migraine','Recurring headache','2026-12-01',2,2),
(3,'Knee sprain','Follow-up physiotherapy','2026-12-01',3,3),
(4,'Pediatric fever','Fever and dehydration','2026-12-01',4,4),
(5,'Stage I tumor','Further imaging required','2026-12-01',5,5),
(6,'Contact dermatitis','Avoid allergen','2026-12-01',6,6),
(7,'Chest infection','X-ray ordered','2026-12-01',7,7),
(8,'Minor fracture','Cast applied','2026-12-01',8,8),
(9,'Post-operative infection','Antibiotics prescribed','2026-12-01',9,9),
(10,'Type 2 diabetes','Diet and glucose monitoring','2026-12-01',10,10),
(11,'Cervicitis','Repeat screening advised','2026-12-01',11,11),
(12,'Urinary tract infection','Urine culture performed','2026-12-01',12,12),
(13,'Conjunctivitis','Eye drops prescribed','2026-12-01',13,13),
(14,'Otitis media','Ear examination completed','2026-12-01',14,14),
(15,'General anxiety','Counseling recommended','2026-12-01',15,15),
(16,'Post-surgical pain','Pain management reviewed','2026-12-02',16,16),
(17,'Kidney stones','Ultrasound scheduled','2026-12-02',17,17),
(18,'Asthma','Inhaler technique reviewed','2026-12-02',18,18),
(19,'Gastritis','Dietary changes advised','2026-12-02',19,19),
(20,'Hypothyroidism','Thyroid levels checked','2026-12-02',20,20),
(21,'Anemia','Iron supplements advised','2026-12-02',21,21),
(22,'Muscle strain','Rehabilitation plan set','2026-12-02',22,22),
(23,'Elevated liver enzymes','Laboratory follow-up','2026-12-02',23,23),
(24,'Drug interaction review','Prescription reconciled','2026-12-02',24,24),
(25,'Bacterial infection','Culture-sensitive treatment','2026-12-02',25,25);

INSERT INTO Medicine (medicine_ID, name, unit_price, stock_qty) VALUES
(1,'Paracetamol',0.25,500),(2,'Amoxicillin',0.80,300),(3,'Ibuprofen',0.35,400),
(4,'Metformin',0.45,250),(5,'Omeprazole',0.50,280),(6,'Cetirizine',0.30,350),
(7,'Azithromycin',1.20,180),(8,'Diclofenac',0.55,220),(9,'Amlodipine',0.40,260),
(10,'Losartan',0.60,240),(11,'Atorvastatin',0.75,200),(12,'Salbutamol',1.10,150),
(13,'Insulin',8.50,80),(14,'Dexamethasone',0.90,160),(15,'Ciprofloxacin',1.00,190),
(16,'Metronidazole',0.65,210),(17,'Furosemide',0.45,230),(18,'Prednisone',0.55,170),
(19,'Levothyroxine',0.70,200),(20,'Ferrous Sulfate',0.20,330),(21,'Hydrochlorothiazide',0.35,220),
(22,'Ceftriaxone',3.00,120),(23,'Domperidone',0.30,270),(24,'Clopidogrel',1.30,140),
(25,'Vitamin B Complex',0.25,450);

INSERT INTO Prescription (prescription_ID, diagnosis_ID, medicine_ID, doctor_ID, duration, dose) VALUES
(1,1,9,1,30,'One tablet daily'),
(2,2,3,2,7,'One tablet twice daily'),
(3,3,8,3,10,'One tablet twice daily'),
(4,4,1,4,5,'One tablet every 6 hours'),
(5,5,14,5,14,'One tablet daily'),
(6,6,6,6,7,'One tablet daily'),
(7,7,7,7,5,'One tablet daily'),
(8,8,8,8,14,'One tablet twice daily'),
(9,9,15,9,10,'One tablet twice daily'),
(10,10,4,10,30,'One tablet twice daily'),
(11,11,2,11,7,'One tablet twice daily'),
(12,12,15,12,7,'One tablet twice daily'),
(13,13,23,13,5,'One tablet before meals'),
(14,14,2,14,7,'One tablet twice daily'),
(15,15,6,15,30,'One tablet daily'),
(16,16,3,16,7,'One tablet every 8 hours'),
(17,17,17,17,14,'One tablet daily'),
(18,18,12,18,30,'Two puffs as needed'),
(19,19,5,19,14,'One capsule daily'),
(20,20,19,20,30,'One tablet daily'),
(21,21,20,21,30,'One tablet twice daily'),
(22,22,3,22,10,'One tablet twice daily'),
(23,23,13,23,30,'As directed'),
(24,24,24,24,30,'One tablet daily'),
(25,25,22,25,7,'One injection daily');

INSERT INTO Room (room_ID, room_number, room_type, bed_count) VALUES
(1,'101','General Ward',4),(2,'102','General Ward',4),(3,'103','General Ward',4),
(4,'104','Private',1),(5,'105','Private',1),(6,'201','ICU',2),(7,'202','ICU',2),
(8,'203','Emergency',3),(9,'204','Emergency',3),(10,'301','Pediatrics',4),(11,'302','Pediatrics',4),
(12,'303','Maternity',3),(13,'304','Maternity',3),(14,'401','Surgery',2),(15,'402','Surgery',2),
(16,'403','Recovery',4),(17,'404','Recovery',4),(18,'501','Oncology',2),(19,'502','Oncology',2),
(20,'503','Neurology',2),(21,'504','Cardiology',2),(22,'601','Isolation',1),(23,'602','Isolation',1),
(24,'603','Rehabilitation',4),(25,'604','VIP',1);

INSERT INTO Admission (admission_ID, patient_ID, room_ID, doctor_ID, admit_date, discharge_date, daily_rate) VALUES
(1,1,21,1,'2026-11-01','2026-11-05',130.00),(2,2,20,2,'2026-11-02','2026-11-06',110.00),
(3,3,10,3,'2026-11-03',NULL,80.00),(4,4,14,4,'2026-11-04','2026-11-09',180.00),
(5,5,18,5,'2026-11-05',NULL,140.00),(6,6,1,6,'2026-11-06','2026-11-08',50.00),
(7,7,12,7,'2026-11-07','2026-11-10',120.00),(8,8,15,8,'2026-11-08',NULL,180.00),
(9,9,8,9,'2026-11-09','2026-11-11',100.00),(10,10,6,10,'2026-11-10','2026-11-15',300.00),
(11,11,2,11,'2026-11-11',NULL,50.00),(12,12,19,12,'2026-11-12','2026-11-18',140.00),
(13,13,22,13,'2026-11-13','2026-11-14',160.00),(14,14,7,14,'2026-11-14',NULL,300.00),
(15,15,16,15,'2026-11-15','2026-11-20',90.00),(16,16,5,16,'2026-11-16','2026-11-17',150.00),
(17,17,23,17,'2026-11-17',NULL,160.00),(18,18,9,18,'2026-11-18','2026-11-21',100.00),
(19,19,11,19,'2026-11-19',NULL,80.00),(20,20,4,20,'2026-11-20','2026-11-22',150.00),
(21,21,24,21,'2026-11-21','2026-11-25',70.00),(22,22,17,22,'2026-11-22',NULL,90.00),
(23,23,3,23,'2026-11-23','2026-11-26',50.00),(24,24,13,24,'2026-11-24',NULL,120.00),
(25,25,25,25,'2026-11-25','2026-11-28',250.00);

INSERT INTO Billing (bill_ID, patient_ID, bill_date, payment_status) VALUES
(1,1,'2026-11-05','Paid'),(2,2,'2026-11-06','Partial'),
(3,3,'2026-11-07','Unpaid'),(4,4,'2026-11-09','Paid'),
(5,5,'2026-11-10','Unpaid'),(6,6,'2026-11-08','Paid'),
(7,7,'2026-11-10','Partial'),(8,8,'2026-11-11','Unpaid'),
(9,9,'2026-11-11','Paid'),(10,10,'2026-11-15','Partial'),
(11,11,'2026-11-12','Unpaid'),(12,12,'2026-11-18','Paid'),
(13,13,'2026-11-14','Paid'),(14,14,'2026-11-15','Unpaid'),
(15,15,'2026-11-20','Paid'),(16,16,'2026-11-17','Partial'),
(17,17,'2026-11-18','Unpaid'),(18,18,'2026-11-21','Paid'),
(19,19,'2026-11-20','Unpaid'),(20,20,'2026-11-22','Paid'),
(21,21,'2026-11-25','Partial'),(22,22,'2026-11-23','Unpaid'),
(23,23,'2026-11-26','Paid'),(24,24,'2026-11-25','Partial'),
(25,25,'2026-11-28','Paid');

-- Each bill item is the medication charge for that visit:
-- prescription i belongs to bill i, priced per unit and billed for the
-- prescribed number of days (quantity).
INSERT INTO Bill_item (bill_item_ID, bill_ID, appointment_ID, admission_ID, prescription_ID, unit_price, quantity) VALUES
(1,1,1,1,1,0.40,30),
(2,2,2,2,2,0.35,7),
(3,3,3,3,3,0.55,10),
(4,4,4,4,4,0.25,5),
(5,5,5,5,5,0.90,14),
(6,6,6,6,6,0.30,7),
(7,7,7,7,7,1.20,5),
(8,8,8,8,8,0.55,14),
(9,9,9,9,9,1.00,10),
(10,10,10,10,10,0.45,30),
(11,11,11,11,11,0.80,7),
(12,12,12,12,12,1.00,7),
(13,13,13,13,13,0.30,5),
(14,14,14,14,14,0.80,7),
(15,15,15,15,15,0.30,30),
(16,16,16,16,16,0.35,7),
(17,17,17,17,17,0.45,14),
(18,18,18,18,18,1.10,30),
(19,19,19,19,19,0.50,14),
(20,20,20,20,20,0.70,30),
(21,21,21,21,21,0.20,30),
(22,22,22,22,22,0.35,10),
(23,23,23,23,23,8.50,30),
(24,24,24,24,24,1.30,30),
(25,25,25,25,25,3.00,7);



