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
  formatMoney,
  ageFromDate,
  setButtonBusy,
  toast,
  confirmDialog,
} from '../ui.js';
import { openPatientForm, openPatientDetail } from './shared.js';

function emptyRow(colspan, { title, message, action = '' }) {
  return `<tr><td colspan="${colspan}">${emptyState({ iconName: 'users', title, message, action })}</td></tr>`;
}

export async function render(root, params) {
  const state = {
    rows: [],
    search: params.get('search') ?? '',
    gender: '',
    admission: '',
  };

  const newPatientButton = `<button type="button" class="btn btn-primary" data-new-patient>${icon('user-plus', 16)} New patient</button>`;

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient care',
      title: 'Patients',
      description: 'Registry of every patient treated at the hospital, including contact details, blood group and visit history.',
      actions: newPatientButton,
    })}

    <article class="card table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          ${searchControl({
            id: 'patientSearch',
            placeholder: 'Search name, phone, address or blood type…',
            value: state.search,
            label: 'Search patients',
          })}
          <select class="select" id="patientGender" aria-label="Filter by gender">
            <option value="">All genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
          <select class="select" id="patientAdmission" aria-label="Filter by admission status">
            <option value="">All patients</option>
            <option value="admitted">Admitted</option>
            <option value="outpatient">Outpatients</option>
          </select>
        </div>
        <div class="toolbar-right">
          <span class="result-count" id="patientCount">Loading…</span>
          <button type="button" class="icon-btn" id="patientReload" aria-label="Reload patients" title="Reload">${icon('refresh', 17)}</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Patient</th>
              <th>Contact</th>
              <th>Gender / Blood</th>
              <th>Date of birth</th>
              <th>Visits</th>
              <th>Status</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="patientRows">
            <tr><td colspan="7">${emptyState({ iconName: 'users', title: 'Loading patients…', message: 'Fetching records from the hospital database.' })}</td></tr>
          </tbody>
        </table>
      </div>

      <footer class="table-footer">
        <span>Patient records are stored in the HMS MySQL database.</span>
        <span id="patientUpdated"></span>
      </footer>
    </article>`;

  const tbody = root.querySelector('#patientRows');
  const count = root.querySelector('#patientCount');
  const searchInput = root.querySelector('#patientSearch');
  const genderSelect = root.querySelector('#patientGender');
  const admissionSelect = root.querySelector('#patientAdmission');
  const reloadButton = root.querySelector('#patientReload');

  const filtered = () => {
    const query = state.search.trim().toLowerCase();

    return state.rows.filter((patient) => {
      if (state.gender && patient.gender !== state.gender) return false;
      if (state.admission === 'admitted' && !Number(patient.is_admitted)) return false;
      if (state.admission === 'outpatient' && Number(patient.is_admitted)) return false;
      if (!query) return true;

      return [
        patient.patient_name,
        patient.phone_number,
        patient.address,
        patient.blood_type,
        patient.patient_ID,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  };

  const paint = () => {
    const rows = filtered();
    count.textContent = `Showing ${rows.length} of ${state.rows.length} patients`;

    if (rows.length === 0) {
      tbody.innerHTML = emptyRow(7, {
        title: state.rows.length === 0 ? 'No patients registered' : 'No matching patients',
        message:
          state.rows.length === 0
            ? 'Register the first patient to begin building the hospital registry.'
            : 'Try a different search term or clear the filters.',
        action:
          state.rows.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-patient>${icon('plus', 14)} New patient</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-filters>Clear filters</button>',
      });
      return;
    }

    tbody.innerHTML = rows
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
            <td>
              <span class="strong-text">${esc(patient.phone_number)}</span>
              <span class="person-sub">${esc(patient.address || 'No address on file')}</span>
            </td>
            <td>
              <span>${esc(patient.gender || '—')}</span>
              ${patient.blood_type ? `<span class="blood-chip">${esc(patient.blood_type)}</span>` : ''}
            </td>
            <td class="nowrap">${patient.date_of_birth ? esc(formatDate(patient.date_of_birth)) : '<span class="muted">—</span>'}</td>
            <td><span class="count-pill">${Number(patient.appointment_count) || 0}</span></td>
            <td>${
              patient.is_admitted
                ? '<span class="badge badge-blue"><span class="badge-dot"></span>Admitted</span>'
                : '<span class="badge badge-gray"><span class="badge-dot"></span>Outpatient</span>'
            }</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-btn-sm" data-action="view" data-id="${patient.patient_ID}" aria-label="View ${esc(patient.patient_name)}" title="View record">${icon('eye', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${patient.patient_ID}" aria-label="Edit ${esc(patient.patient_name)}" title="Edit">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${patient.patient_ID}" aria-label="Delete ${esc(patient.patient_name)}" title="Delete">${icon('trash', 15)}</button>
              </div>
            </td>
          </tr>`;
      })
      .join('');
  };

  const load = async () => {
    const data = await api.get('patients.php', { limit: 300 });
    state.rows = data.patients ?? [];
    paint();
    root.querySelector('#patientUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())}`;
  };

  const applyFilters = () => {
    state.search = searchInput.value;
    state.gender = genderSelect.value;
    state.admission = admissionSelect.value;
    paint();
  };

  searchInput.addEventListener('input', applyFilters);
  genderSelect.addEventListener('change', applyFilters);
  admissionSelect.addEventListener('change', applyFilters);

  reloadButton.addEventListener('click', async () => {
    reloadButton.disabled = true;
    reloadButton.innerHTML = '<span class="spinner" style="--spinner-size:15px"></span>';
    try {
      await load();
      toast('Patient list refreshed.', 'info');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      reloadButton.disabled = false;
      reloadButton.innerHTML = icon('refresh', 17);
    }
  });

  root.addEventListener('click', async (event) => {
    const clear = event.target.closest('[data-clear-filters]');
    if (clear) {
      state.search = '';
      state.gender = '';
      state.admission = '';
      searchInput.value = '';
      genderSelect.value = '';
      admissionSelect.value = '';
      paint();
      searchInput.focus();
      return;
    }

    const newButton = event.target.closest('[data-new-patient]');
    if (newButton) {
      openPatientForm({ onSaved: () => load() });
      return;
    }

    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;

    const patient = state.rows.find(
      (row) => String(row.patient_ID) === actionButton.dataset.id
    );
    if (!patient) return;

    if (actionButton.dataset.action === 'view') {
      openPatientDetail(patient.patient_ID, { onChanged: () => load() });
      return;
    }

    if (actionButton.dataset.action === 'edit') {
      openPatientForm({ patient, onSaved: () => load() });
      return;
    }

    if (actionButton.dataset.action === 'delete') {
      const confirmed = await confirmDialog({
        title: 'Delete patient record?',
        message: `Delete ${patient.patient_name}? Patients with appointments, admissions or bills cannot be deleted.`,
        confirmText: 'Delete patient',
      });
      if (!confirmed) return;

      try {
        await api.del(`patients.php?id=${patient.patient_ID}`);
        toast('Patient record deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  await load();

  const openId = Number(params.get('open'));
  if (openId) {
    const clean = new URLSearchParams(params);
    clean.delete('open');
    const suffix = clean.toString();
    window.history.replaceState(null, '', `#/patients${suffix ? `?${suffix}` : ''}`);
    openPatientDetail(openId, { onChanged: () => load() });
  }
}
