# Hospital Management System (HMS)

A full-stack hospital administration dashboard built with **vanilla HTML, CSS and JavaScript** on the front end and **PHP 8 + PDO/MySQL** on the back end. It runs against the existing `HMS` database defined in `HMS.sql`; the schema is not modified.

The app covers the daily work of a hospital front desk and administrator: registering patients, managing doctors, booking appointments, admitting and discharging patients, recording diagnoses and prescriptions, issuing bills, tracking pharmacy stock, and maintaining departments and rooms.

## Highlights

- **Live dashboard** — four KPI cards, bed-occupancy chart, latest patient records, today's appointment schedule with status breakdown, recent bills and pharmacy alerts.
- **Full CRUD** for patients, doctors, appointments, admissions, diagnoses, prescriptions, bills, bill items, medicines, departments and rooms.
- **Global search** across patient records, doctors and appointments, with deep links into the relevant page or detail modal.
- **Live notifications** derived from current data: low stock, outstanding payments and today's appointments.
- **Database-backed health indicator** showing the connected MySQL version.
- **Responsive layout** with a collapsible sidebar, horizontally scrollable tables and bottom-sheet modals on small screens.
- **No build step** — no framework, no bundler, no Composer dependencies.

## Tech stack

| Layer    | Technology                                  |
| -------- | ------------------------------------------- |
| Frontend | HTML5, CSS3, modern JavaScript (ES modules) |
| Backend  | PHP 8.1+ with PDO                           |
| Database | MySQL 5.7+ / MariaDB (tested on MySQL 5.7.24) |
| Server   | PHP built-in development server             |

## Project structure

```text
HMSPj/
├─ .env                    # local database credentials (gitignored)
├─ .env.example            # configuration template
├─ .gitignore
├─ HMS.sql                 # schema + 25 sample rows per table
├─ HMS_DML_Roles.sql       # optional course DML demonstration (not used by the app)
└─ web/
   ├─ index.html           # application shell
   ├─ api/
   │  ├─ bootstrap.php     # error handling, JSON headers, exception mapping
   │  ├─ config.php        # .env loader and configuration
   │  ├─ db.php            # PDO connection
   │  ├─ helpers.php       # request parsing, validation, response helpers
   │  ├─ health.php
   │  ├─ dashboard.php
   │  ├─ notifications.php
   │  ├─ lookups.php
   │  ├─ patients.php
   │  ├─ doctors.php
   │  ├─ appointments.php
   │  ├─ admissions.php
   │  ├─ diagnoses.php
   │  ├─ prescriptions.php
   │  ├─ bills.php
   │  ├─ bill_items.php
   │  ├─ departments.php
   │  ├─ rooms.php
   │  └─ medicines.php
   └─ assets/
      ├─ css/styles.css
      └─ js/
         ├─ app.js         # hash router, global search, notifications, DB health
         ├─ api.js         # fetch wrapper and API error handling
         ├─ ui.js          # modals, toasts, formatting, icons, form helpers
         ├─ store.js       # cached lookups
         └─ views/         # one module per page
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

`HMS.sql` creates the `HMS` database, its tables and 25 sample rows per table.

Using the MySQL CLI:

```powershell
& "C:\MAMP\bin\mysql\bin\mysql.exe" -uroot -proot -e "SOURCE D:/path/to/HMSPj/HMS.sql"
```

Or import `HMS.sql` through phpMyAdmin.

> **MySQL 5.7 note:** `CHECK` constraints are parsed but not enforced by MySQL 5.7. The API validates the same rules in PHP, so the application remains consistent. The optional `HMS_DML_Roles.sql` is a course demonstration script and is not required to run the app.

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

### 3. Start the PHP server

From the project root:

```powershell
php -S 127.0.0.1:8090 -t web
```

With MAMP on Windows, point PHP at the MAMP `php.ini` so `pdo_mysql` is loaded:

```powershell
& "C:\MAMP\bin\php\php8.3.1\php.exe" `
  -c "C:\MAMP\conf\php8.3.1\php.ini" `
  -S 127.0.0.1:8090 `
  -t "D:\Year2_SE_Term1\DATABASE_DESIGN\HMSPj\web"
```

### 4. Open the app

<http://127.0.0.1:8090>

The database chip in the top bar should read `MySQL 5.7.24` (or your server version). The API is served from the same origin under `/api/`.

## Configuration reference

| Variable        | Default            | Purpose                                      |
| --------------- | ------------------ | -------------------------------------------- |
| `APP_DEBUG`     | `false`            | Include exception details in API error responses |
| `APP_TIMEZONE`  | `Asia/Phnom_Penh`  | PHP timezone used for dates and reports      |
| `DB_HOST`       | `127.0.0.1`        | MySQL host                                   |
| `DB_PORT`       | `3306`             | MySQL port                                   |
| `DB_NAME`       | `HMS`              | Database name                                |
| `DB_USER`       | `root`             | MySQL user                                   |
| `DB_PASS`       | *(empty)*          | MySQL password                               |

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

Validation failures return `422`, missing records `404`, duplicate values and relational conflicts `409`, and unexpected failures `500`. All queries use prepared statements.

| Endpoint               | Methods                  | Filters / notes |
| ---------------------- | ------------------------ | --------------- |
| `health.php`           | `GET`                    | Database and PHP version |
| `dashboard.php`        | `GET`                    | Dashboard aggregates, chart, schedule, recent bills, low stock |
| `notifications.php`    | `GET`                    | Derived low-stock, unpaid-bill and today's-appointment alerts |
| `lookups.php`          | `GET`                    | Form option lists for all entities |
| `patients.php`         | `GET` `POST` `PUT` `DELETE` | `id` for one patient with related records; `search`, `limit` |
| `doctors.php`          | `GET` `POST` `PUT` `DELETE` | `search`, `dept_ID`, `limit` |
| `appointments.php`     | `GET` `POST` `PUT` `DELETE` | `search`, `status`, `date`, `doctor_id`, `patient_id`, `limit` |
| `admissions.php`       | `GET` `POST` `PUT` `DELETE` | `search`, `active=1`, `limit`; `PUT` also discharges |
| `diagnoses.php`        | `GET` `POST` `PUT` `DELETE` | `search`, `doctor_id`, `limit` |
| `prescriptions.php`    | `GET` `POST` `PUT` `DELETE` | `diagnosis_id`, `limit` |
| `bills.php`            | `GET` `POST` `PUT` `DELETE` | `id` for bill detail with items; `patient_id` + `options=1` for billing options; `search`, `status`, `limit` |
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
- An appointment can have only one diagnosis.
- Prescriptions are unique per diagnosis and medicine.
- Bill totals are computed from `SUM(unit_price * quantity)` across bill items; there is no stored total to drift.
- Deleting a record that other rows depend on returns a friendly `409` instead of a raw foreign-key error.
- Low stock is defined as `stock_qty <= 100`, consistently on the dashboard, pharmacy page and notifications.

## Frontend architecture

- `app.js` owns the hash router (`#/patients`, `#/appointments?date=...`), global search, notification panel, database health chip, and sidebar behavior.
- Each page is an ES module in `assets/js/views/` exporting a `render(container, params)` function.
- `api.js` wraps `fetch`, parses the JSON envelope and throws errors that forms can display inline.
- `ui.js` provides modal management (stacked dialogs, focus trapping, Escape/backdrop close), toasts, confirmation dialogs, formatting and reusable form controls.
- Table filters run client-side against the loaded rows, so filtering is instant. Lists are capped at 200–500 rows per request depending on the endpoint.
- Navigating to another route automatically closes any open modal, including stacked forms.

## Verification performed

- Every API resource was exercised through a full create → read → update → delete lifecycle, including guard cases for room capacity, duplicate admissions, appointment slot conflicts, duplicate diagnoses, foreign-key conflicts and invalid input.
- A browser-driven suite (Chrome DevTools Protocol) covered the dashboard, global search, patient detail actions, patient/doctor/appointment/medicine/department/room CRUD, admission and discharge, bill detail with add/edit/delete charges, medical-record tabs, notifications and responsive layouts. All checks passed with no JavaScript console errors.
- The test data was cleaned up afterwards; each core table returned to its original **25 rows**.
- All JavaScript files pass `node --check`; all PHP files pass `php -l`.

Useful checks:

```powershell
Get-ChildItem web\assets\js -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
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

- **No authentication or roles.** The app is an admin/front-desk dashboard intended for local or trusted-network use. Do not expose it publicly without adding authentication, authorization and CSRF protection.
- Client-side filtering with capped result sets; there is no server-side pagination yet.
- Single hospital, single currency (USD).
- The database schema is fixed by the course requirements and is not modified by the app.
#   H M S P J  
 