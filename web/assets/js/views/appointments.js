import { api } from '../api.js';
import {
  icon,
  esc,
  avatar,
  pageHeader,
  searchControl,
  statusBadge,
  emptyState,
  formatDate,
  formatDateShort,
  formatTime,
  toast,
  confirmDialog,
} from '../ui.js';
import { getLookups, notifyDataChanged, orderOptions } from '../store.js';
import { openAppointmentForm, openDiagnosisForm } from './shared.js';

const STATUSES = ['Scheduled', 'Completed', 'Cancelled', 'No-Show'];

function statusClass(status) {
  return String(status || '').toLowerCase().replace(/\s+/g, '-');
}

function dateTile(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date);
  return `<span class="date-tile"><strong>${date.getDate()}</strong><span>${esc(month)}</span></span>`;
}

function weekday(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date);
}

export async function render(root, params) {
  const [appointmentData, lookups] = await Promise.all([
    api.get('appointments.php', { limit: 500 }),
    getLookups(),
  ]);

  const state = {
    rows: appointmentData.appointments ?? [],
    search: params.get('search') ?? '',
    status: params.get('status') ?? '',
    date: params.get('date') ?? '',
    doctor: params.get('doctor_ID') ?? '',
  };

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient care',
      title: 'Appointments',
      description: 'Book, reschedule and track every consultation. Status changes are saved instantly to the database.',
      actions: `<button type="button" class="btn btn-primary" data-new-appointment>${icon('plus', 16)} New appointment</button>`,
    })}

    <article class="card table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          ${searchControl({
            id: 'appointmentSearch',
            placeholder: 'Search patient, phone, doctor or department…',
            label: 'Search appointments',
          })}
          <select class="select" id="appointmentStatus" aria-label="Filter by status">
            <option value="">All statuses</option>
            ${STATUSES.map((status) => `<option value="${status}"${status === state.status ? ' selected' : ''}>${status}</option>`).join('')}
          </select>
          <input class="input filter-date" type="date" id="appointmentDate" aria-label="Filter by date" value="${esc(state.date)}">
          <select class="select" id="appointmentDoctor" aria-label="Filter by doctor">
            <option value="">All doctors</option>
            ${lookups.doctors
              .map(
                (doctor) =>
                  `<option value="${doctor.doctor_ID}"${String(doctor.doctor_ID) === String(state.doctor) ? ' selected' : ''}>${esc(doctor.doctor_name)}</option>`
              )
              .join('')}
          </select>
          <button type="button" class="btn btn-ghost btn-sm" data-clear-filters>${icon('x', 13)} Clear</button>
        </div>
        <div class="toolbar-right">
          <span class="result-count" id="appointmentCount">—</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Patient</th>
              <th>Doctor</th>
              <th>Date &amp; time</th>
              <th>Status</th>
              <th>Medical record</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="appointmentRows"></tbody>
        </table>
      </div>

      <footer class="table-footer">
        <span>Appointment slots are unique per doctor, date and time.</span>
        <span id="appointmentUpdated"></span>
      </footer>
    </article>`;

  const tbody = root.querySelector('#appointmentRows');
  const count = root.querySelector('#appointmentCount');
  const searchInput = root.querySelector('#appointmentSearch');
  const statusSelect = root.querySelector('#appointmentStatus');
  const dateInput = root.querySelector('#appointmentDate');
  const doctorSelect = root.querySelector('#appointmentDoctor');

  const filtered = () => {
    const query = state.search.trim().toLowerCase();

    return state.rows.filter((appointment) => {
      if (state.status && appointment.status !== state.status) return false;
      if (state.date && String(appointment.appoint_date).slice(0, 10) !== state.date) return false;
      if (state.doctor && String(appointment.doctor_ID) !== state.doctor) return false;
      if (!query) return true;

      return [
        appointment.patient_name,
        appointment.patient_phone,
        appointment.doctor_name,
        appointment.specialization,
        appointment.dept_name,
        appointment.appointment_ID,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  };

  const paint = () => {
    const rows = filtered();
    count.textContent = `${rows.length} of ${state.rows.length} appointments`;
    root.querySelector('#appointmentUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())}`;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">${emptyState({
        iconName: 'calendar',
        title: state.rows.length === 0 ? 'No appointments booked' : 'No matching appointments',
        message:
          state.rows.length === 0
            ? 'Book the first appointment to populate the schedule.'
            : 'Try another search term, status, date or doctor filter.',
        action:
          state.rows.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-appointment>${icon('plus', 14)} New appointment</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-filters>Clear filters</button>',
      })}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((appointment) => {
        const record = appointment.diagnosis_ID
          ? `<a class="badge badge-green" href="#/records?tab=diagnoses&search=${encodeURIComponent(appointment.patient_name)}" title="Open medical record"><span class="badge-dot"></span>Recorded</a>`
          : `<button type="button" class="btn btn-soft btn-sm" data-action="diagnose" data-id="${appointment.appointment_ID}">${icon('file', 13)} Add record</button>`;

        return `
          <tr>
            <td>
              <div class="person">
                ${avatar(appointment.patient_name, { size: 'sm' })}
                <div class="person-copy">
                  <span class="person-name">${esc(appointment.patient_name)}</span>
                  <span class="person-sub">${esc(appointment.patient_phone)} · #${appointment.patient_ID}</span>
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
            <td>
              <select class="inline-select status-${statusClass(appointment.status)}" data-status-id="${appointment.appointment_ID}" aria-label="Change status for ${esc(appointment.patient_name)}">
                ${STATUSES.map(
                  (status) =>
                    `<option value="${status}"${status === appointment.status ? ' selected' : ''}>${status}</option>`
                ).join('')}
              </select>
            </td>
            <td>${record}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${appointment.appointment_ID}" aria-label="Edit appointment" title="Edit">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${appointment.appointment_ID}" aria-label="Delete appointment" title="Delete">${icon('trash', 15)}</button>
              </div>
            </td>
          </tr>`;
      })
      .join('');
  };

  const applyFilters = () => {
    state.search = searchInput.value;
    state.status = statusSelect.value;
    state.date = dateInput.value;
    state.doctor = doctorSelect.value;
    paint();
  };

  const load = async () => {
    const data = await api.get('appointments.php', { limit: 500 });
    state.rows = data.appointments ?? [];
    paint();
  };

  searchInput.addEventListener('input', applyFilters);
  statusSelect.addEventListener('change', applyFilters);
  dateInput.addEventListener('change', applyFilters);
  doctorSelect.addEventListener('change', applyFilters);

  root.addEventListener('change', async (event) => {
    const select = event.target.closest('[data-status-id]');
    if (!select) return;

    const appointment = state.rows.find(
      (row) => String(row.appointment_ID) === select.dataset.statusId
    );
    if (!appointment) return;

    const previous = appointment.status;
    const next = select.value;
    if (previous === next) return;

    select.disabled = true;
    try {
      await api.put(`appointments.php?id=${appointment.appointment_ID}`, { status: next });
      appointment.status = next;
      select.className = `inline-select status-${statusClass(next)}`;
      toast(`Appointment marked ${next.toLowerCase()}.`);
      notifyDataChanged();
      await load();
    } catch (error) {
      select.value = previous;
      toast(error.message, 'error');
    } finally {
      select.disabled = false;
    }
  });

  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-clear-filters]')) {
      searchInput.value = '';
      statusSelect.value = '';
      dateInput.value = '';
      doctorSelect.value = '';
      applyFilters();
      return;
    }

    if (event.target.closest('[data-new-appointment]')) {
      openAppointmentForm({
        defaults: {
          patient_ID: params.get('patient_ID') ?? '',
          doctor_ID: params.get('doctor_ID') ?? '',
        },
        onSaved: () => load(),
      });
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    const appointment = state.rows.find(
      (row) => String(row.appointment_ID) === button.dataset.id
    );
    if (!appointment) return;

    if (button.dataset.action === 'diagnose') {
      openDiagnosisForm({
        appointment,
        onSaved: () => load(),
      });
      return;
    }

    if (button.dataset.action === 'edit') {
      openAppointmentForm({ appointment, onSaved: () => load() });
      return;
    }

    if (button.dataset.action === 'delete') {
      const confirmed = await confirmDialog({
        title: 'Delete appointment?',
        message: `Delete the ${appointment.appoint_date} appointment for ${appointment.patient_name}? Appointments with a diagnosis or bill item cannot be deleted.`,
        confirmText: 'Delete appointment',
      });
      if (!confirmed) return;

      try {
        await api.del(`appointments.php?id=${appointment.appointment_ID}`);
        toast('Appointment deleted.');
        notifyDataChanged();
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();

  searchInput.value = state.search;

  if (params.get('new') === '1' || params.get('patient_ID') || params.get('doctor_ID')) {
    openAppointmentForm({
      defaults: {
        patient_ID: params.get('patient_ID') ?? '',
        doctor_ID: params.get('doctor_ID') ?? '',
      },
      onSaved: () => load(),
    });
  }
}
