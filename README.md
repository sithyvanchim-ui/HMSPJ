# Hospital Management System (HMS)

A full-stack hospital management app built with **vanilla HTML, CSS and JavaScript** on the front end and **PHP 8 + PDO/MySQL** on the back end. It runs against the existing `HMS` database defined in `HMS.sql`; the schema is not modified.

The app provides the two hospital positions from the course brief, plus an optional administrator console:

- **Receptionist** - Patient Registration and Hospital Administration Officer: register and update patients, coordinate appointments, manage admissions and room allocation, issue bills, search patient information and view doctor/department details.
- **Doctor** - Medical Examination and Treatment Officer: review the clinic schedule, examine assigned patients, record and maintain diagnoses, prescribe medicines, monitor treatment progress and update consultation status.
- **Administrator** - system console for full hospital CRUD across patients, doctors, appointments, admissions, medical records, billing, pharmacy, departments and rooms.

## Positions and responsibilities

### 1. Receptionist

**Administrative position**

**Position:** Patient Registration and Hospital Administration Officer

**Main responsibilities:**

1. **Patient Registration Officer** - Register new patients and manage their personal information.
2. **Appointment Coordinator** - Create, schedule, reschedule, and cancel patient appointments.
3. **Admission Officer** - Register patient admissions and manage admission information.
4. **Room Allocation Officer** - Check room availability and assign rooms to admitted patients.
5. **Billing Officer** - Create invoices, manage bill items, and update billing status.
6. **Patient Information Officer** - Search and verify patient information.
7. **Hospital Information Assistant** - View doctor and department information.

### 2. Doctor

**Medical position**

**Position:** Medical Examination and Treatment Officer

**Main responsibilities:**

1. **Patient Examination Officer** - Examine patients and evaluate their health conditions.
2. **Diagnosis Officer** - Identify medical conditions and record diagnoses.
3. **Medical Record Officer** - Create and maintain patients' medical records, if included in the system.
4. **Prescription Officer** - Prescribe appropriate medicines and dosage.
5. **Medication Management Officer** - Review available medicines and select appropriate medications.
6. **Treatment Coordinator** - Monitor patients' treatment progress.
7. **Patient Consultation Officer** - Manage consultations and update appointment status.

### 3. Summary of positions

| User | Position | Main responsibility |
| ---- | -------- | ------------------- |
| Receptionist | Patient Registration Officer | Patient |
| Receptionist | Appointment Coordinator | Appointment |
| Receptionist | Admission Officer | Admission |
| Receptionist | Room Allocation Officer | Room |
| Receptionist | Billing Officer | Billing, Bill_Item |
| Receptionist | Patient Information Officer | Patient |
| Doctor | Patient Examination Officer | Patient |
| Doctor | Diagnosis Officer | Diagnosis |
| Doctor | Prescription Officer | Prescription |
| Doctor | Medication Management Officer | Medicines |
| Doctor | Treatment Coordinator | Patient treatment |
| Doctor | Patient Consultation Officer | Appointment |

## Highlights

- **Session-based sign-in** for doctors, plus one-click receptionist and administrator demo workspaces.
- **Role-aware navigation and routing** - each workspace only sees the pages and actions it is allowed to use.
- **Live doctor workspace** with clinic KPIs, a filtered schedule, examination forms, diagnosis editing, prescription management and assigned-patient records.
- **Reception dashboard** with patient flow, bed availability, today's appointment list, recent patients and outstanding bills.
- **Full staff CRUD** for patients, doctors, appointments, admissions, diagnoses, prescriptions, bills, bill items, medicines, departments and rooms.
- **Global search** scoped by role: assigned patients for doctors, and patients/doctors/appointments for staff.
- **Live notifications** for staff: low stock, outstanding payments and today's appointments.
- **Database-backed health indicator** showing the connected MySQL version.
- **Responsive layout** with a collapsible sidebar, horizontally scrollable tables and bottom-sheet modals on small screens.
- **No build step** - no framework, bundler or Composer dependencies.

## Tech stack

| Layer    | Technology                                  |
| -------- | ------------------------------------------- |
| Frontend | HTML5, CSS3, modern JavaScript (ES modules) |
| Backend  | PHP 8.1+ with PDO                           |
| Database | MySQL 5.7+ / MariaDB (tested on MySQL 5.7.24) |
| Server   | Apache (MAMP PRO) or the PHP built-in server |

## Project structure

```text
HMSPj/
├── .env                    # local database credentials (gitignored)
├── .env.example            # configuration template
├── .gitignore
├── HMS.sql                 # immutable schema + sample data
├── HMS_DML_Roles.sql       # optional course DML demo (role workflows)
└── web/
    ├── index.html          # application shell, sidebar, top bar
    ├── favicon.svg
    ├── api/
    │   ├── bootstrap.php   # error handling, JSON headers, session start
    │   ├── config.php      # .env loader and configuration
    │   ├── db.php          # PDO connection
    │   ├── helpers.php     # request parsing, validation, response helpers
    │   ├── auth_helpers.php# session, role guards, user payloads
    │   ├── auth.php        # me, options, demo, login, logout
    │   ├── portal.php      # doctor portal and receptionist overview actions
    │   ├── health.php
    │   ├── dashboard.php
    │   ├── notifications.php
    │   ├── lookups.php
    │   ├── patients.php
    │   ├── doctors.php
    │   ├── appointments.php
    │   ├── admissions.php
    │   ├── diagnoses.php
    │   ├── prescriptions.php
    │   ├── bills.php
    │   ├── bill_items.php
    │   ├── departments.php
    │   ├── rooms.php
    │   └── medicines.php
    └── assets/
        ├── css/styles.css
        └── js/
            ├── app.js      # auth gate, role router, search, notifications, DB health
            ├── api.js      # fetch wrapper, error handling, 401 event
            ├── ui.js       # modals, toasts, formatting, icons, form helpers
            ├── store.js    # session state and cached lookups
            └── views/
                ├── login.js
                ├── doctor.js
                ├── reception.js
                ├── dashboard.js
                ├── patients.js
                ├── doctors.js
                ├── appointments.js
                ├── admissions.js
                ├── records.js
                ├── billing.js
                ├── pharmacy.js
                ├── facilities.js
                └── shared.js
```

## Requirements

- PHP **8.1 or newer** with the `pdo_mysql` extension enabled
- MySQL **5.7 or newer** (or MariaDB)
- A modern browser

The project was developed and verified with:

- PHP 8.3.1 (MAMP)
- MySQL 5.7.24 (MAMP)
- Chrome / Edge

## Setup

### 1. Import the database

`HMS.sql` creates the `HMS` database, its tables and sample rows. The optional `HMS_DML_Roles.sql` script adds the receptionist and doctor role-workflow demo records (patient, appointment, diagnosis, prescription, admission and billing data) used by the sign-in helper.

Using the MySQL CLI:

```powershell
& "C:\MAMP\bin\mysql\bin\mysql.exe" -uroot -proot -e "SOURCE D:/path/to/HMSPj/HMS.sql"
& "C:\MAMP\bin\mysql\bin\mysql.exe" -uroot -proot -e "SOURCE D:/path/to/HMSPj/HMS_DML_Roles.sql"
```

Or import both files through phpMyAdmin.

> **MySQL 5.7 note:** `CHECK` constraints are parsed but not enforced by MySQL 5.7. The API validates the same rules in PHP, so the application remains consistent. The app never changes the schema.

### 2. Configure the environment

Copy `.env.example` to `.env` and adjust the values:

```dotenv
APP_DEBUG=true
APP_TIMEZONE=Asia/Phnom_Penh

DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=HMS
DB_USER=root
DB_PASS=root
```

`.env` lives in the project root, **outside** `web/`, so it is never served by the web server. Set `APP_DEBUG=false` outside local development to hide internal error details.

### 3. Start the server

**Option A - PHP built-in server**

From the project root:

```powershell
& "C:\MAMP\bin\php\php8.3.1\php.exe" `
  -c "C:\MAMP\conf\php8.3.1\php.ini" `
  -S 127.0.0.1:8090 `
  -t "D:\Year2_SE_Term1\DATABASE_DESIGN\HMSPj\web"
```

Open <http://127.0.0.1:8090>.

**Option B - MAMP PRO / Apache (Windows)**

MAMP PRO serves `C:\MAMP\htdocs` on port 80. Expose the project by creating a directory junction (no files are copied):

```powershell
New-Item -ItemType Junction `
  -Path "C:\MAMP\htdocs\hms" `
  -Target "D:\Year2_SE_Term1\DATABASE_DESIGN\HMSPj\web"
```

Start **Apache** and **MySQL** from MAMP PRO, then open:

<http://localhost/hms/>

The junction points at the live source tree, so edits are reflected immediately. To remove it later:

```powershell
Remove-Item "C:\MAMP\htdocs\hms"
```

> The API uses relative `api/` URLs, so the app works both at the site root and under a subpath such as `/hms/`.

**Option C - temporary public link (Cloudflare Quick Tunnel)**

With Apache and MySQL already running:

```powershell
cloudflared tunnel --url http://localhost:80
```

The console prints a public HTTPS URL such as `<https://words-here.trycloudflare.com>`. The root opens a redirect to the app; the app itself is at `<URL>/hms/`.

- The URL is temporary and changes every time `cloudflared` restarts.
- It stays live only while `cloudflared`, Apache and MySQL keep running.
- Stop the tunnel with `Ctrl+C` (or `Get-Process cloudflared | Stop-Process`).
- Sign-in is required, but the public demo deliberately exposes one-click receptionist and administrator workspaces. Only share it for short demos, and never with real patient data.

## Demo sign-in

The sign-in screen prefills the demo records returned by `auth.php?action=options`.

| Workspace | How to sign in | Demo account |
| --------- | -------------- | ------------ |
| Receptionist | One-click demo | `Reception Desk` - Patient Registration and Hospital Administration Officer |
| Doctor | Doctor ID + hospital email, or one-click demo | Doctor **#3** (`Dr. Lim Rith`), email `rith.lim@hospital.com` - Medical Examination and Treatment Officer |
| Administrator | One-click demo | `System Administrator` |

The health indicator under the sign-in card confirms that PHP can reach the `HMS` database.

### Role access

| Capability | Doctor | Receptionist | Admin |
| ---------- | :----: | :----------: | :---: |
| Sign in with a record | yes | demo | demo |
| View own profile | view | - | - |
| Search doctors | - | directory | directory |
| Manage all appointments | view schedule | all patients | all patients |
| View diagnoses/prescriptions | own records | - | all |
| Examine patients | yes | - | yes |
| Create/update diagnoses | yes | - | yes |
| Prescribe medicines | yes | - | yes |
| Patient registry CRUD | - | yes | yes |
| Admissions and rooms | view own | manage | manage |
| Billing and payments | - | manage | manage |
| Pharmacy inventory | view prescribed | - | CRUD |
| Departments and rooms CRUD | - | rooms | yes |
| Notifications/search | patients | all | all |

> The doctor portal always scopes queries with the authenticated `doctor_ID` from the session. Request-supplied IDs are only used for staff actions, and doctors can only open patients they have treated or admitted.

## API reference

All endpoints return JSON with a consistent envelope.

Success:

```json
{
  "success": true,
  "data": { }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "validation_error",
    "message": "Please correct the highlighted fields.",
    "details": { "phone_number": "Phone number is required." }
  }
}
```

Validation failures return `422`, missing records `404`, duplicate values and relational conflicts `409`, unauthenticated requests `401`, insufficient roles `403`, and unexpected failures `500`. All queries use prepared statements.

### Authentication

| Endpoint | Methods | Notes |
| -------- | ------- | ----- |
| `auth.php?action=me` | `GET` | Current session and user payload |
| `auth.php?action=options` | `GET` | Demo doctor ID, email and staff workspaces |
| `auth.php` | `POST` | `action=demo` (`role=doctor\|receptionist\|admin`), `action=login` (doctor), `action=logout` |

The session cookie is `HMSSESSID` (`HttpOnly`, `SameSite=Lax`, path `/`, `Secure` behind HTTPS). Login regenerates the session ID; logout destroys the session and clears the cookie.

### Role-scoped portal

| Endpoint | Methods | Actions |
| -------- | ------- | ------- |
| `portal.php` | `GET` | `overview`, `profile`, `appointments`, `history`, `prescriptions`, `admissions`, `medicines`, `patients` (doctor), `patient` (doctor, assigned), `diagnoses` (doctor) |
| `portal.php` | `POST` | `diagnosis`, `prescription`, `appointment_status` (doctor) |
| `portal.php` | `PUT` | `diagnosis`, `prescription` (doctor) |

The doctor portal is scoped to the signed-in doctor. Receptionist and administrator dashboards use `portal.php?action=overview` and the staff CRUD endpoints.

### Staff CRUD

These endpoints require an admin or receptionist session through `require_staff()`:

| Endpoint               | Methods                  | Filters / notes |
| ---------------------- | ------------------------ | --------------- |
| `health.php`           | `GET`                    | Database and PHP version |
| `dashboard.php`        | `GET`                    | Staff dashboard aggregates, chart, schedule, recent bills, low stock |
| `notifications.php`    | `GET`                    | Low-stock, unpaid-bill and today's-appointment alerts |
| `lookups.php`          | `GET`                    | Form option lists for all entities |
| `patients.php`         | `GET` `POST` `PUT` `DELETE` | `id` for one patient with related records; `search`, `limit` |
| `doctors.php`          | `GET` `POST` `PUT` `DELETE` | `search`, `dept_ID`, `limit` |
| `appointments.php`     | `GET` `POST` `PUT` `DELETE` | `search`, `status`, `date`, `doctor_id`, `patient_id`, `limit` |
| `admissions.php`       | `GET` `POST` `PUT` `DELETE` | `search`, `active=1`, `limit`; `PUT` also discharges |
| `diagnoses.php`        | `GET` `POST` `PUT` `DELETE` | `search`, `doctor_id`, `limit` |
| `prescriptions.php`    | `GET` `POST` `PUT` `DELETE` | `diagnosis_id`, `limit` |
| `bills.php`            | `GET` `POST` `PUT` `DELETE` | `id` for bill detail with items; `patient_id` + `options=1`; `search`, `status`, `limit` |
| `bill_items.php`       | `GET` `POST` `PUT` `DELETE` | `id`, `bill_id` |
| `departments.php`      | `GET` `POST` `PUT` `DELETE` | Department list with doctor counts |
| `rooms.php`            | `GET` `POST` `PUT` `DELETE` | Room list with occupied/available beds |
| `medicines.php`        | `GET` `POST` `PUT` `DELETE` | `search`, `limit` |

`PUT` and `DELETE` use the record ID in the query string, for example:

```text
PUT    /api/patients.php?id=25
DELETE /api/patients.php?id=25
```

Request bodies are JSON. Dates use `YYYY-MM-DD`, times use `HH:MM`, and money is stored as USD.

## Business rules enforced by the API

- A room cannot hold more active admissions than its `bed_count`; admissions and discharges run in a transaction.
- A patient cannot have two active admissions at the same time.
- A doctor cannot be booked twice for the same date and time.
- An appointment can have only one diagnosis; a diagnosis can have only one prescription per medicine.
- Bill totals are computed from `SUM(unit_price * quantity)` across bill items; there is no stored total to drift.
- Deleting a record that other rows depend on returns a friendly `409` instead of a raw foreign-key error.
- Low stock is defined as `stock_qty <= 100`, consistently on the dashboard, pharmacy page and notifications.
- Doctor portal queries are always scoped to the authenticated `doctor_ID`. Staff-facing CRUD is restricted to admin/receptionist sessions.

## Frontend architecture

- `app.js` owns the auth gate, role router (`#/dashboard`, `#/schedule`, `#/patients?...`), role-specific sidebar, global search, notification panel, database health chip and sign-out handling.
- `ui.js` provides modal management (stacked dialogs, focus trapping, Escape/backdrop close), toasts, confirmation dialogs, formatting and reusable form controls.
- `doctor.js` renders the clinician dashboard, schedule with examination actions, assigned patients, patient detail, diagnosis/prescription management, admissions and profile.
- `reception.js` renders the reception dashboard with patient flow, bed availability and billing snapshots; other receptionist pages reuse the staff CRUD views.
- `api.js` wraps `fetch`, parses the JSON envelope, throws errors that forms can display inline and emits `hms:unauthorized` when a staff endpoint returns `401`.
- Tables filter client-side against capped result sets; the staff views reuse the existing instant filters and deep links.

### Doctor examination flow

1. Open **Appointment schedule** and choose **Examine** on a scheduled visit.
2. Saving a diagnosis creates the `Diagnosis` row and marks the appointment `Completed` when needed.
3. **Medicines** opens the prescription manager; prescribing inserts a `Prescription` row for the diagnosis.
4. The diagnosis and its medicines immediately appear in the doctor's records and the patient's clinical record.

## Verification performed

- Every staff API resource was exercised through a full create -> read -> update -> delete lifecycle, including guard cases for room capacity, duplicate admissions, appointment slot conflicts, duplicate diagnoses, foreign-key conflicts and invalid input.
- Auth checks passed: staff endpoints return `401` without a session and `403` for doctor sessions; doctor portal actions are scoped to the authenticated record.
- A browser-driven role suite (Chrome DevTools Protocol) covered the sign-in screen, role-scoped search, the receptionist overview and staff pages, the doctor dashboard/schedule/patients/records/prescriptions/admissions/profile, doctor schedule drilldown, and the admin workspace. All checks passed with no JavaScript console errors or failed network requests.
- A full role workflow suite passed: receptionist patient registration and appointment booking, doctor diagnosis creation and medicine prescription, and patient-record confirmation on the doctor side. Test data was cleaned up afterwards.
- The demo database was restored to the base records plus `HMS_DML_Roles.sql` after testing (27 patients, 27 appointments at the time of writing).
- All JavaScript files pass `node --check` (ES modules, piped with `--input-type=module`); all PHP files pass `php -l`.

Useful checks:

```powershell
Get-ChildItem web\assets\js -Recurse -Filter *.js | ForEach-Object {
  Get-Content $_.FullName -Raw | node --input-type=module --check
}
Get-ChildItem web\api -Filter *.php | ForEach-Object { & "C:\MAMP\bin\php\php8.3.1\php.exe" -l $_.FullName }
```

## Troubleshooting

**`could not find driver` / PDO MySQL missing**

`pdo_mysql` is not enabled for the PHP binary you are running. With MAMP, start PHP with the MAMP configuration file:

```powershell
& "C:\MAMP\bin\php\php8.3.1\php.exe" -c "C:\MAMP\conf\php8.3.1\php.ini" -S 127.0.0.1:8090 -t web
```

Check that `php.ini` contains `extension=pdo_mysql`.

**Database connection refused**

Make sure MySQL is running and that `DB_HOST`, `DB_PORT`, `DB_USER` and `DB_PASS` in `.env` match your server. With MAMP, start MySQL from the MAMP control panel or:

```powershell
& "C:\MAMP\bin\mysql\bin\mysqld.exe" --defaults-file="C:\MAMP\conf\mysql\my.ini"
```

**The API says the database is unavailable but credentials look right**

Confirm `.env` is in the project root (next to `HMS.sql`), not inside `web/`. The loader reads it once per request.

**`This action conflicts with related records`**

The row you are deleting is referenced by another table (for example a patient with appointments). Delete or reassign the dependent records first.

**`ONLY_FULL_GROUP_BY` errors**

The queries are written for MySQL 5.7's default SQL mode by grouping every non-aggregated column. If you modify a grouped query, do the same.

**Port 8090 is already in use**

Choose another port, for example `-S 127.0.0.1:8091`, and open that address instead.

**Changes to CSS or JavaScript are not visible**

Hard-reload the browser (Ctrl+F5). Assets are served directly without cache-busting hashes.

## Known limitations

- **Demo authentication only.** Doctor sign-in uses `doctor_ID` + hospital email, and receptionist/admin access is a one-click demo. This matches the fixed HMS schema, which has no password or roles table, and is suitable only for a course demo. Add real authentication, authorization and CSRF protection before any production use.
- Client-side filtering with capped result sets; there is no server-side pagination yet.
- Single hospital, single currency (USD).
- The database schema is fixed by the course requirements and is not modified by the app.
