import { api } from '../api.js';
import {
  icon,
  esc,
  avatar,
  pageHeader,
  emptyState,
  formatDate,
  formatTime,
  formatMoney,
  formatNumber,
  statusBadge,
} from '../ui.js';
import { openPatientForm, openAppointmentForm } from './shared.js';

function statCard({ iconName, label, value, meta }) {
  return `
    <article class="stat-card">
      <span class="stat-icon">${icon(iconName, 23)}</span>
      <div class="stat-info">
        <div class="stat-label">${esc(label)}</div>
        <div class="stat-value">${esc(String(value))}</div>
        <div class="stat-meta">${meta}</div>
      </div>
    </article>`;
}

function dateTile(dateValue) {
  const date = dateValue ? new Date(`${String(dateValue).slice(0, 10)}T00:00:00`) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date);
  return `<span class="date-tile"><strong>${day}</strong><span>${esc(month)}</span></span>`;
}

function emptyRow(colspan, title, message) {
  return `<tr><td colspan="${colspan}">${emptyState({ iconName: 'calendar', title, message })}</td></tr>`;
}

export async function render(root) {
  const data = await api.get('portal.php', { action: 'overview' });
  const stats = data.stats;
  const todayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Receptionist · Patient Registration and Hospital Administration Officer',
      title: 'Front desk overview',
      description: `Patient registration, appointments, rooms, admissions and billing for ${esc(todayLabel)}.`,
      actions: `
        <button type="button" class="btn btn-outline" data-new-patient>${icon('user-plus', 16)} New patient</button>
        <button type="button" class="btn btn-primary" data-new-appointment>${icon('plus', 16)} New appointment</button>`,
    })}

    <section class="stats-grid">
      ${statCard({
        iconName: 'users',
        label: 'Registered patients',
        value: formatNumber(stats.patients),
        meta: `<strong>${formatNumber(stats.admitted)}</strong> currently admitted`,
      })}
      ${statCard({
        iconName: 'calendar',
        label: 'Appointments today',
        value: formatNumber(stats.appointments_today),
        meta: `<strong>${formatNumber(stats.scheduled_today)}</strong> still scheduled`,
      })}
      ${statCard({
        iconName: 'bed',
        label: 'Beds available',
        value: formatNumber(stats.available_beds),
        meta: `<strong>${formatNumber(stats.occupied_beds)}</strong> occupied <span class="stat-divider">·</span> ${formatNumber(stats.total_beds)} total`,
      })}
      ${statCard({
        iconName: 'receipt',
        label: 'Outstanding balance',
        value: formatMoney(stats.outstanding),
        meta: `<strong>${formatNumber(stats.open_bills)}</strong> open bill(s)`,
      })}
    </section>

    <section class="portal-grid">
      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Today’s appointment desk</h3>
            <p>${formatNumber(data.today_schedule.length)} booking(s) for today</p>
          </div>
          <a class="link" href="#/appointments">All appointments ${icon('chevron-right', 13)}</a>
        </header>
        <div class="dashboard-table-wrap">
          <table class="table-accent">
            <thead><tr><th>Time</th><th>Patient</th><th>Doctor</th><th>Status</th></tr></thead>
            <tbody>
              ${
                data.today_schedule.length === 0
                  ? emptyRow(4, 'No appointments today', 'Create a booking to start today’s clinic list.')
                  : data.today_schedule
                      .map(
                        (appointment) => `
                          <tr>
                            <td>
                              <div class="date-cell">
                                ${dateTile(appointment.appoint_date)}
                                <div class="date-cell-copy">
                                  <strong>${esc(formatTime(appointment.appoint_time))}</strong>
                                  <span>#${appointment.appointment_ID}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div class="person">
                                ${avatar(appointment.patient_name, { size: 'sm' })}
                                <div class="person-copy">
                                  <span class="person-name">${esc(appointment.patient_name)}</span>
                                  <span class="person-sub">${esc(appointment.patient_phone || '')}</span>
                                </div>
                              </div>
                            </td>
                            <td><span class="strong-text">${esc(appointment.doctor_name)}</span><span class="person-sub">${esc(appointment.dept_name)}</span></td>
                            <td>${statusBadge(appointment.status)}</td>
                          </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Room availability</h3>
            <p>Live bed counts across the wards</p>
          </div>
          <a class="link" href="#/facilities">Manage rooms ${icon('chevron-right', 13)}</a>
        </header>
        <div class="portal-list portal-list-scroll">
          ${
            data.rooms.length === 0
              ? emptyState({ iconName: 'bed', title: 'No rooms configured', message: 'Add rooms in Departments & Rooms.' })
              : data.rooms
                  .map(
                    (room) => `
                      <div class="portal-list-item">
                        <span class="portal-list-icon">${icon('bed', 18)}</span>
                        <span class="portal-list-copy">
                          <strong>Room ${esc(room.room_number)} · ${esc(room.room_type)}</strong>
                          <span>${formatNumber(room.available_beds)} of ${formatNumber(room.bed_count)} beds available</span>
                          <span class="bed-bar"><span style="width:${Math.round((Number(room.occupied_beds) / Math.max(1, Number(room.bed_count))) * 100)}%"></span></span>
                        </span>
                        <span class="badge ${Number(room.available_beds) > 0 ? 'badge-green' : 'badge-red'}">${Number(room.available_beds)} free</span>
                      </div>`
                  )
                  .join('')
          }
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Recently registered patients</h3>
            <p>Newest records in the patient registry</p>
          </div>
          <a class="link" href="#/patients">Patient registry ${icon('chevron-right', 13)}</a>
        </header>
        <div class="dashboard-table-wrap">
          <table class="table-accent">
            <thead><tr><th>Patient</th><th>Phone</th><th>Blood</th><th></th></tr></thead>
            <tbody>
              ${
                data.recent_patients.length === 0
                  ? emptyRow(4, 'No patients yet', 'Register the first patient at the desk.')
                  : data.recent_patients
                      .map(
                        (patient) => `
                          <tr>
                            <td>
                              <div class="person">
                                ${avatar(patient.patient_name, { size: 'sm' })}
                                <div class="person-copy">
                                  <span class="person-name">${esc(patient.patient_name)}</span>
                                  <span class="person-sub">#${patient.patient_ID} · ${esc(String(patient.age ?? '—'))} yrs</span>
                                </div>
                              </div>
                            </td>
                            <td class="nowrap">${esc(patient.phone_number)}</td>
                            <td>${patient.blood_type ? `<span class="blood-chip">${esc(patient.blood_type)}</span>` : '—'}</td>
                            <td class="align-right"><a class="link" href="#/patients?open=${patient.patient_ID}">View</a></td>
                          </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Bills awaiting payment</h3>
            <p>${formatNumber(stats.open_bills)} open bill(s) · ${formatMoney(stats.outstanding)} outstanding</p>
          </div>
          <a class="link" href="#/billing">Billing ${icon('chevron-right', 13)}</a>
        </header>
        <div class="dashboard-table-wrap">
          <table class="table-accent">
            <thead><tr><th>Bill</th><th>Patient</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              ${
                data.open_bills.length === 0
                  ? emptyRow(4, 'All bills settled', 'No payment is outstanding right now.')
                  : data.open_bills
                      .map(
                        (bill) => `
                          <tr>
                            <td><span class="strong-text">#${bill.bill_ID}</span><span class="person-sub">${esc(formatDate(bill.bill_date))}</span></td>
                            <td>${esc(bill.patient_name)}<span class="person-sub">${esc(bill.patient_phone || '')}</span></td>
                            <td class="strong-text">${esc(formatMoney(bill.total))}</td>
                            <td>${statusBadge(bill.payment_status)}</td>
                          </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </article>
    </section>`;

  root.querySelector('[data-new-patient]')?.addEventListener('click', () =>
    openPatientForm({ onSaved: () => render(root) })
  );

  root.querySelector('[data-new-appointment]')?.addEventListener('click', () =>
    openAppointmentForm({ onSaved: () => render(root) })
  );
}
