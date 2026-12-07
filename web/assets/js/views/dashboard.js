import { api } from '../api.js';
import {
  icon,
  esc,
  avatar,
  statusBadge,
  pageHeader,
  emptyState,
  formatDate,
  formatDateShort,
  formatTime,
  formatMoney,
  formatNumber,
  ageFromDate,
  setButtonBusy,
} from '../ui.js';
import { openAppointmentForm } from './shared.js';

function statCard({ iconName, label, value, meta, arrow = true }) {
  return `
    <article class="stat-card">
      <span class="stat-icon">${icon(iconName, 23)}</span>
      <div class="stat-info">
        <div class="stat-label">${esc(label)}</div>
        <div class="stat-value">${esc(String(value))}</div>
        <div class="stat-meta">${meta}</div>
      </div>
      ${arrow ? `<span class="stat-arrow">${icon('arrow-up-right', 15)}</span>` : ''}
    </article>`;
}

function dateTile(dateValue) {
  const date = dateValue ? new Date(`${String(dateValue).slice(0, 10)}T00:00:00`) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date);
  return `<span class="date-tile"><strong>${day}</strong><span>${esc(month)}</span></span>`;
}

function weekday(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date);
}

function renderChart(chart) {
  if (!chart || chart.length === 0) {
    return emptyState({
      iconName: 'activity',
      title: 'No bed data available',
      message: 'Add rooms and beds in Departments & Rooms to see occupancy here.',
    });
  }

  const maxBeds = Math.max(1, ...chart.map((ward) => Number(ward.total)));
  const yLabels = Array.from({ length: 5 }, (_, index) =>
    Math.round(maxBeds - (maxBeds / 4) * index)
  );

  const groups = chart
    .map((ward) => {
      const occupiedPct = Math.max(0, Math.min(100, (Number(ward.occupied) / maxBeds) * 100));
      const availablePct = Math.max(0, Math.min(100, (Number(ward.available) / maxBeds) * 100));

      return `
        <div class="chart-group" title="${esc(ward.label)}: ${ward.occupied} occupied, ${ward.available} available (${ward.total} beds)">
          <div class="chart-columns">
            <span class="chart-bar chart-bar-occupied" style="height:${occupiedPct}%"></span>
            <span class="chart-bar chart-bar-available" style="height:${availablePct}%"></span>
          </div>
          <span class="chart-label">${esc(ward.label)}</span>
        </div>`;
    })
    .join('');

  return `
    <div class="chart-wrap">
      <div class="chart-y-axis" aria-hidden="true">
        ${yLabels.map((label) => `<span>${label}</span>`).join('')}
      </div>
      <div class="chart-plot">
        <div class="chart-gridlines" aria-hidden="true">
          ${Array.from({ length: 5 }, () => '<span></span>').join('')}
        </div>
        <div class="chart-groups">${groups}</div>
      </div>
    </div>`;
}

function renderPatientRows(patients) {
  if (!patients || patients.length === 0) {
    return `<tr><td colspan="5">${emptyState({
      iconName: 'users',
      title: 'No patients yet',
      message: 'Register the first patient to see records here.',
    })}</td></tr>`;
  }

  return patients
    .map((patient) => {
      const age = ageFromDate(patient.date_of_birth);
      return `
        <tr>
          <td>
            <div class="person">
              ${avatar(patient.patient_name, { size: 'sm' })}
              <div class="person-copy">
                <span class="person-name">${esc(patient.patient_name)}</span>
                <span class="person-sub">#${patient.patient_ID}${age !== null ? ` · ${age} yrs` : ''}</span>
              </div>
            </div>
          </td>
          <td class="nowrap">${esc(patient.phone_number)}</td>
          <td>${patient.blood_type ? `<span class="blood-chip">${esc(patient.blood_type)}</span>` : '<span class="muted">—</span>'}</td>
          <td>${
            patient.is_admitted
              ? '<span class="badge badge-blue"><span class="badge-dot"></span>Admitted</span>'
              : '<span class="badge badge-gray"><span class="badge-dot"></span>Outpatient</span>'
          }</td>
          <td class="nowrap"><a class="link" href="#/patients?open=${patient.patient_ID}">View</a></td>
        </tr>`;
    })
    .join('');
}

function renderScheduleRows(schedule) {
  if (!schedule || schedule.length === 0) {
    return `<tr><td colspan="4">${emptyState({
      iconName: 'calendar',
      title: 'No appointments scheduled',
      message: 'Book an appointment to populate the schedule.',
    })}</td></tr>`;
  }

  return schedule
    .map(
      (appointment) => `
        <tr>
          <td>
            <div class="person">
              ${avatar(appointment.patient_name, { size: 'sm' })}
              <div class="person-copy">
                <span class="person-name">${esc(appointment.patient_name)}</span>
                <span class="person-sub">#${appointment.appointment_ID}</span>
              </div>
            </div>
          </td>
          <td>
            <span class="strong-text">${esc(appointment.doctor_name)}</span>
            <span class="person-sub">${esc(appointment.dept_name)}</span>
          </td>
          <td>
            <div class="date-cell">
              ${dateTile(appointment.appoint_date)}
              <div class="date-cell-copy">
                <strong>${esc(weekday(appointment.appoint_date))} · ${esc(formatTime(appointment.appoint_time))}</strong>
                <span>${esc(formatDateShort(appointment.appoint_date))}</span>
              </div>
            </div>
          </td>
          <td>${statusBadge(appointment.status)}</td>
        </tr>`
    )
    .join('');
}

function renderBillRows(bills) {
  if (!bills || bills.length === 0) {
    return `<tr><td colspan="5" class="muted">No bills recorded yet.</td></tr>`;
  }

  return bills
    .map(
      (bill) => `
        <tr>
          <td class="nowrap"><span class="strong-text">#${bill.bill_ID}</span></td>
          <td>${esc(bill.patient_name)}</td>
          <td class="nowrap">${esc(formatDate(bill.bill_date))}</td>
          <td class="nowrap strong-text">${esc(formatMoney(bill.total))}</td>
          <td>${statusBadge(bill.payment_status)}</td>
        </tr>`
    )
    .join('');
}

function renderLowStock(items) {
  if (!items || items.length === 0) {
    return emptyState({
      iconName: 'check-circle',
      title: 'Stock levels are healthy',
      message: 'No medicines are below the low-stock threshold.',
    });
  }

  return `<div class="mini-list">${items
    .map((item) => {
      const stock = Number(item.stock_qty);
      const width = Math.max(4, Math.min(100, Math.round((stock / 300) * 100)));
      return `
        <a class="mini-list-item" href="#/pharmacy?search=${encodeURIComponent(item.name)}">
          <span class="mini-list-icon ${stock <= 0 ? 'is-danger' : 'is-warning'}">${icon('pill', 18)}</span>
          <span class="mini-list-copy">
            <strong>${esc(item.name)}</strong>
            <span>${stock <= 0 ? 'Out of stock' : `${stock} units remaining`}</span>
            <span class="stock-bar ${stock <= 0 ? 'is-out' : 'is-low'}"><span style="width:${width}%"></span></span>
          </span>
          <span class="mini-list-meta">${esc(formatMoney(item.unit_price))}</span>
        </a>`;
    })
    .join('')}</div>`;
}

export async function render(root) {
  const data = await api.get('dashboard.php');
  const stats = data.stats;
  const scheduleMode = data.schedule_mode === 'upcoming' ? 'Upcoming appointments' : 'Recent appointments';
  const todayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const view = `
    ${pageHeader({
      eyebrow: 'Dashboard overview',
      title: 'Good day, Admin',
      description: `Here is what is happening across the hospital today · ${esc(todayLabel)}`,
      actions: `
        <button type="button" class="btn btn-outline" data-refresh>${icon('refresh', 16)} Refresh</button>
        <button type="button" class="btn btn-primary" data-new-appointment>${icon('plus', 16)} New appointment</button>`,
    })}

    <section class="stats-grid">
      ${statCard({
        iconName: 'calendar',
        label: 'Total appointments',
        value: formatNumber(stats.appointments),
        meta: `<strong>${stats.appointments_today}</strong> today <span class="stat-divider">·</span> ${stats.scheduled} scheduled`,
      })}
      ${statCard({
        iconName: 'users',
        label: 'Registered patients',
        value: formatNumber(stats.patients),
        meta: `<strong>${stats.outpatients}</strong> outpatients <span class="stat-divider">·</span> ${stats.admitted} admitted`,
      })}
      ${statCard({
        iconName: 'stethoscope',
        label: 'Doctors on staff',
        value: formatNumber(stats.doctors),
        meta: `<strong>${stats.departments}</strong> departments <span class="stat-divider">·</span> ${stats.rooms} rooms`,
      })}
      ${statCard({
        iconName: 'bed',
        label: 'Beds available',
        value: formatNumber(stats.available_beds),
        meta: `<strong>${stats.occupied_beds}</strong> occupied <span class="stat-divider">·</span> ${stats.total_beds} total`,
      })}
    </section>

    <section class="dashboard-main">
      <div class="dashboard-column">
        <article class="card chart-card">
          <header class="panel-header chart-header">
            <div class="panel-title">
              <h3>Bed occupancy by ward type</h3>
              <p>Live occupied versus available beds across ${stats.rooms} rooms</p>
            </div>
            <div class="legend">
              <span class="legend-item"><span class="legend-dot"></span>Occupied</span>
              <span class="legend-item"><span class="legend-dot legend-dot--light"></span>Available</span>
            </div>
          </header>
          ${renderChart(data.bed_chart)}
        </article>

        <article class="card records-card">
          <header class="panel-header">
            <div class="panel-title">
              <h3>Latest patient records</h3>
              <p>Recently registered patients and their current status</p>
            </div>
            <div class="panel-actions">
              <a class="link" href="#/patients">All patients ${icon('chevron-right', 13)}</a>
            </div>
          </header>
          <div class="dashboard-table-wrap">
            <table class="table-accent">
              <thead>
                <tr><th>Patient</th><th>Phone</th><th>Blood</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>${renderPatientRows(data.patients)}</tbody>
            </table>
          </div>
        </article>
      </div>

      <article class="card schedule-card">
        <header class="panel-header schedule-header">
          <div class="panel-title">
            <h3>Appointment schedule</h3>
            <p>${esc(scheduleMode)} · ${data.schedule.length} booking(s)</p>
          </div>
          <div class="panel-actions">
            <button type="button" class="btn btn-soft btn-sm" data-new-appointment>${icon('plus', 14)} Create new</button>
          </div>
        </header>
        <div class="dashboard-table-scroll">
          <table class="dashboard-table">
            <thead><tr><th>Patient</th><th>Doctor</th><th>Date &amp; time</th><th>Status</th></tr></thead>
            <tbody>${renderScheduleRows(data.schedule)}</tbody>
          </table>
        </div>
        <div class="schedule-footer">
          <a class="btn btn-outline btn-sm" href="#/appointments">View all appointments ${icon('arrow-right', 14)}</a>
        </div>
        <div class="schedule-status" aria-label="Appointment status breakdown">
          ${Object.entries(data.status_counts)
            .map(
              ([label, total]) => `
                <div class="schedule-status-item">
                  <strong>${formatNumber(total)}</strong>
                  <span>${esc(label)}</span>
                </div>`
            )
            .join('')}
        </div>
      </article>
    </section>

    <section class="dashboard-lower">
      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Recent bills</h3>
            <p>${stats.open_bills} open bill(s) · ${formatMoney(stats.outstanding)} outstanding</p>
          </div>
          <div class="panel-actions">
            <a class="link" href="#/billing">All billing ${icon('chevron-right', 13)}</a>
          </div>
        </header>
        <div class="dashboard-table-wrap">
          <table class="table-accent">
            <thead><tr><th>Bill</th><th>Patient</th><th>Date</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>${renderBillRows(data.bills)}</tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Pharmacy alerts</h3>
            <p>${stats.low_stock} medicine(s) at or below the restock threshold</p>
          </div>
          <div class="panel-actions">
            <a class="link" href="#/pharmacy">Pharmacy ${icon('chevron-right', 13)}</a>
          </div>
        </header>
        ${renderLowStock(data.low_stock)}
      </article>
    </section>`;

  root.innerHTML = view;

  root.querySelectorAll('[data-new-appointment]').forEach((button) => {
    button.addEventListener('click', () =>
      openAppointmentForm({
        onSaved: () => render(root).catch(() => {}),
      })
    );
  });

  root.querySelector('[data-refresh]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    setButtonBusy(button, true, 'Refreshing…');
    try {
      await render(root);
    } catch {
      window.location.reload();
    } finally {
      setButtonBusy(button, false);
    }
  });
}
