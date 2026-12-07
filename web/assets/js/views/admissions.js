import { api } from '../api.js';
import {
  icon,
  esc,
  avatar,
  pageHeader,
  searchControl,
  statusBadge,
  emptyState,
  openModal,
  formFooter,
  formToObject,
  setButtonBusy,
  showFormError,
  formatDate,
  formatMoney,
  todayISO,
  toast,
  confirmDialog,
} from '../ui.js';
import {
  getLookups,
  invalidateLookups,
  notifyDataChanged,
  orderOptions,
  patientOptionLabel,
  doctorOptionLabel,
} from '../store.js';

async function openAdmissionForm({ admission = null, onSaved } = {}) {
  let lookups;
  try {
    lookups = await getLookups({ refresh: true });
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(admission);
  const formId = 'admission-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit admission' : 'Admit patient',
    subtitle: isEdit
      ? `Update the stay for ${admission.patient_name}.`
      : 'Assign a bed, attending doctor and daily rate to an inpatient stay.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="admission_patient">Patient <span class="req">*</span></label>
          <select class="select" id="admission_patient" name="patient_ID" required>
            ${orderOptions(lookups.patients, {
              value: 'patient_ID',
              label: patientOptionLabel,
              selected: admission?.patient_ID ?? '',
              placeholder: 'Select a patient…',
            })}
          </select>
        </div>
        <div class="field span-2">
          <label for="admission_room">Room <span class="req">*</span></label>
          <select class="select" id="admission_room" name="room_ID" required>
            ${orderOptions(lookups.rooms, {
              value: 'room_ID',
              label: (room) =>
                `${room.room_number} · ${room.room_type || 'General'} (${room.available_beds}/${room.bed_count} beds free)`,
              selected: admission?.room_ID ?? '',
              placeholder: 'Select a room…',
            })}
          </select>
          <p class="field-help">A room can only hold as many active admissions as it has beds.</p>
        </div>
        <div class="field span-2">
          <label for="admission_doctor">Attending doctor <span class="req">*</span></label>
          <select class="select" id="admission_doctor" name="doctor_ID" required>
            ${orderOptions(lookups.doctors, {
              value: 'doctor_ID',
              label: doctorOptionLabel,
              selected: admission?.doctor_ID ?? '',
              placeholder: 'Select a doctor…',
            })}
          </select>
        </div>
        <div class="field">
          <label for="admit_date">Admit date <span class="req">*</span></label>
          <input class="input" id="admit_date" name="admit_date" type="date" value="${esc(admission?.admit_date ?? todayISO())}" required>
        </div>
        <div class="field">
          <label for="daily_rate">Daily rate (USD) <span class="req">*</span></label>
          <input class="input" id="daily_rate" name="daily_rate" type="number" min="0" step="0.01" value="${esc(admission?.daily_rate ?? '')}" placeholder="0.00" required>
        </div>
        <div class="field span-2">
          <label for="discharge_date">Discharge date</label>
          <input class="input" id="discharge_date" name="discharge_date" type="date" value="${esc(admission?.discharge_date ?? '')}">
          <p class="field-help">Leave blank while the patient is still admitted. Set a date to close the stay.</p>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save admission' : 'Admit patient',
    }),
  });

  const form = modal.querySelector('form');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[data-submit]');
    setButtonBusy(submit, true);

    try {
      const payload = formToObject(form);
      const response = isEdit
        ? await api.put(`admissions.php?id=${admission.admission_ID}`, payload)
        : await api.post('admissions.php', payload);

      close();
      invalidateLookups();
      notifyDataChanged();
      toast(isEdit ? 'Admission updated.' : 'Patient admitted.');
      onSaved?.(response.admission);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

export async function render(root, params) {
  const data = await api.get('admissions.php', { limit: 500 });
  const state = {
    rows: data.admissions ?? [],
    search: params.get('search') ?? '',
    status: '',
  };

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient care',
      title: 'Admissions',
      description: 'Track inpatient stays, bed allocation, attending doctors and discharge dates.',
      actions: `<button type="button" class="btn btn-primary" data-new-admission>${icon('bed', 16)} Admit patient</button>`,
    })}

    <article class="card table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          ${searchControl({
            id: 'admissionSearch',
            placeholder: 'Search patient, room, doctor or ward type…',
            value: state.search,
            label: 'Search admissions',
          })}
          <select class="select" id="admissionStatus" aria-label="Filter by stay status">
            <option value="">All stays</option>
            <option value="Admitted">Currently admitted</option>
            <option value="Discharged">Discharged</option>
          </select>
        </div>
        <div class="toolbar-right">
          <span class="result-count" id="admissionCount">—</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Patient</th>
              <th>Room</th>
              <th>Doctor</th>
              <th>Admitted</th>
              <th>Discharge</th>
              <th>Daily rate</th>
              <th>Status</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="admissionRows"></tbody>
        </table>
      </div>

      <footer class="table-footer">
        <span>Active stays occupy a bed until a discharge date is recorded.</span>
        <span id="admissionUpdated"></span>
      </footer>
    </article>`;

  const tbody = root.querySelector('#admissionRows');
  const count = root.querySelector('#admissionCount');
  const searchInput = root.querySelector('#admissionSearch');
  const statusFilter = root.querySelector('#admissionStatus');

  const filtered = () => {
    const query = state.search.trim().toLowerCase();

    return state.rows.filter((admission) => {
      if (state.status && admission.stay_status !== state.status) return false;
      if (!query) return true;

      return [
        admission.patient_name,
        admission.patient_phone,
        admission.doctor_name,
        admission.room_number,
        admission.room_type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  };

  const paint = () => {
    const rows = filtered();
    count.textContent = `${rows.length} of ${state.rows.length} stays`;
    root.querySelector('#admissionUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())}`;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8">${emptyState({
        iconName: 'bed',
        title: state.rows.length === 0 ? 'No admissions recorded' : 'No matching admissions',
        message:
          state.rows.length === 0
            ? 'Admit a patient to start tracking inpatient stays.'
            : 'Try a different search term or clear the stay filter.',
        action:
          state.rows.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-admission>${icon('plus', 14)} Admit patient</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-filters>Clear filters</button>',
      })}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map(
        (admission) => `
          <tr>
            <td>
              <div class="person">
                ${avatar(admission.patient_name, { size: 'sm' })}
                <div class="person-copy">
                  <span class="person-name">${esc(admission.patient_name)}</span>
                  <span class="person-sub">${esc(admission.patient_phone)} · #${admission.patient_ID}</span>
                </div>
              </div>
            </td>
            <td>
              <span class="strong-text">Room ${esc(admission.room_number)}</span>
              <span class="person-sub">${esc(admission.room_type || 'General')} · ${admission.room_occupied}/${admission.bed_count} beds occupied</span>
            </td>
            <td>
              <span class="strong-text">${esc(admission.doctor_name)}</span>
              <span class="person-sub">Attending physician</span>
            </td>
            <td class="nowrap">${esc(formatDate(admission.admit_date))}</td>
            <td class="nowrap">${admission.discharge_date ? esc(formatDate(admission.discharge_date)) : '<span class="muted">—</span>'}</td>
            <td class="nowrap">${esc(formatMoney(admission.daily_rate))}</td>
            <td>${statusBadge(admission.stay_status)}</td>
            <td>
              <div class="row-actions">
                ${
                  admission.stay_status === 'Admitted'
                    ? `<button type="button" class="icon-btn icon-btn-sm" data-action="discharge" data-id="${admission.admission_ID}" aria-label="Discharge ${esc(admission.patient_name)}" title="Discharge today">${icon('log-out', 15)}</button>`
                    : ''
                }
                <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${admission.admission_ID}" aria-label="Edit admission" title="Edit">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${admission.admission_ID}" aria-label="Delete admission" title="Delete">${icon('trash', 15)}</button>
              </div>
            </td>
          </tr>`
      )
      .join('');
  };

  const load = async () => {
    const refreshed = await api.get('admissions.php', { limit: 500 });
    state.rows = refreshed.admissions ?? [];
    paint();
  };

  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    paint();
  });

  statusFilter.addEventListener('change', () => {
    state.status = statusFilter.value;
    paint();
  });

  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-clear-filters]')) {
      state.search = '';
      state.status = '';
      searchInput.value = '';
      statusFilter.value = '';
      paint();
      return;
    }

    if (event.target.closest('[data-new-admission]')) {
      openAdmissionForm({ onSaved: () => load() });
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    const admission = state.rows.find(
      (row) => String(row.admission_ID) === button.dataset.id
    );
    if (!admission) return;

    if (button.dataset.action === 'discharge') {
      const confirmed = await confirmDialog({
        title: 'Discharge patient?',
        message: `Discharge ${admission.patient_name} from room ${admission.room_number} today? The bed will become available immediately.`,
        confirmText: 'Discharge today',
        tone: 'primary',
      });
      if (!confirmed) return;

      try {
        await api.put(`admissions.php?id=${admission.admission_ID}`, {
          discharge_date: todayISO(),
        });
        invalidateLookups();
        notifyDataChanged();
        toast(`${admission.patient_name} discharged.`);
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    if (button.dataset.action === 'edit') {
      openAdmissionForm({ admission, onSaved: () => load() });
      return;
    }

    if (button.dataset.action === 'delete') {
      const confirmed = await confirmDialog({
        title: 'Delete admission record?',
        message: `Delete the stay record for ${admission.patient_name}? Admissions referenced by billing charges cannot be deleted.`,
        confirmText: 'Delete admission',
      });
      if (!confirmed) return;

      try {
        await api.del(`admissions.php?id=${admission.admission_ID}`);
        invalidateLookups();
        notifyDataChanged();
        toast('Admission record deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();
}
