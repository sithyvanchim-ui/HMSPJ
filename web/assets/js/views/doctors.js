import { api } from '../api.js';
import {
  icon,
  esc,
  avatar,
  pageHeader,
  searchControl,
  emptyState,
  openModal,
  formFooter,
  formToObject,
  setButtonBusy,
  showFormError,
  toast,
  confirmDialog,
} from '../ui.js';
import {
  getLookups,
  invalidateLookups,
  notifyDataChanged,
  orderOptions,
  doctorOptionLabel,
} from '../store.js';
import { openAppointmentForm } from './shared.js';

async function openDoctorForm({ doctor = null, onSaved } = {}) {
  let lookups;
  try {
    lookups = await getLookups();
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(doctor);
  const formId = 'doctor-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit doctor' : 'Add doctor',
    subtitle: isEdit
      ? `Update the profile and department for ${doctor.doctor_name}.`
      : 'Add a physician to the hospital staff directory.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="doctor_name">Doctor name <span class="req">*</span></label>
          <input class="input" id="doctor_name" name="doctor_name" value="${esc(doctor?.doctor_name ?? '')}" placeholder="Dr. Full name" required autocomplete="off">
        </div>
        <div class="field">
          <label for="doctor_specialization">Specialization</label>
          <input class="input" id="doctor_specialization" name="specialization" value="${esc(doctor?.specialization ?? '')}" placeholder="e.g. Cardiology" maxlength="100">
        </div>
        <div class="field">
          <label for="doctor_dept">Department <span class="req">*</span></label>
          <select class="select" id="doctor_dept" name="dept_ID" required>
            ${orderOptions(lookups.departments, {
              value: 'dept_ID',
              label: 'dept_name',
              selected: doctor?.dept_ID ?? '',
              placeholder: 'Select a department…',
            })}
          </select>
        </div>
        <div class="field">
          <label for="doctor_phone">Phone number</label>
          <input class="input" id="doctor_phone" name="phone_number" value="${esc(doctor?.phone_number ?? '')}" placeholder="Contact number" autocomplete="off">
        </div>
        <div class="field">
          <label for="doctor_email">Email address</label>
          <input class="input" id="doctor_email" name="email" type="email" value="${esc(doctor?.email ?? '')}" placeholder="name@hospital.org" autocomplete="off">
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save changes' : 'Add doctor',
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
        ? await api.put(`doctors.php?id=${doctor.doctor_ID}`, payload)
        : await api.post('doctors.php', payload);

      close();
      invalidateLookups();
      notifyDataChanged();
      toast(isEdit ? 'Doctor profile updated.' : 'Doctor added to staff.');
      onSaved?.(response.doctor);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

function doctorCard(doctor) {
  return `
    <article class="card doctor-card">
      <div class="doctor-head">
        ${avatar(doctor.doctor_name, { size: 'lg' })}
        <div class="doctor-head-copy">
          <h3>${esc(doctor.doctor_name)}</h3>
          <p>${esc(doctor.specialization || 'General practice')}</p>
        </div>
        <span class="dept-chip" title="${esc(doctor.dept_name)}">${esc(doctor.dept_name)}</span>
      </div>

      <div class="doctor-contact">
        <span>${icon('phone', 14)} ${esc(doctor.phone_number || 'No phone on file')}</span>
        <span>${icon('mail', 14)} ${esc(doctor.email || 'No email on file')}</span>
        <span>${icon('map-pin', 14)} ${esc(doctor.dept_location || 'Location not set')}</span>
      </div>

      <div class="doctor-foot">
        <div class="doctor-metrics">
          <div class="doctor-metric">
            <strong>${Number(doctor.appointment_count) || 0}</strong>
            <span>Appointments</span>
          </div>
          <div class="doctor-metric">
            <strong>${Number(doctor.upcoming_count) || 0}</strong>
            <span>Upcoming</span>
          </div>
        </div>
        <div class="row-actions">
          <a class="icon-btn icon-btn-sm" href="#/appointments?doctor_ID=${doctor.doctor_ID}" aria-label="View schedule for ${esc(doctor.doctor_name)}" title="View schedule">${icon('clock', 15)}</a>
          <button type="button" class="icon-btn icon-btn-sm" data-action="book" data-id="${doctor.doctor_ID}" aria-label="Book ${esc(doctor.doctor_name)}" title="Book appointment">${icon('calendar', 15)}</button>
          <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${doctor.doctor_ID}" aria-label="Edit ${esc(doctor.doctor_name)}" title="Edit">${icon('edit', 15)}</button>
          <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${doctor.doctor_ID}" aria-label="Delete ${esc(doctor.doctor_name)}" title="Delete">${icon('trash', 15)}</button>
        </div>
      </div>
    </article>`;
}

export async function render(root, params) {
  const [doctorData, lookups] = await Promise.all([
    api.get('doctors.php', { limit: 300 }),
    getLookups(),
  ]);

  const state = {
    rows: doctorData.doctors ?? [],
    search: params.get('search') ?? '',
    dept: '',
  };

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient care',
      title: 'Doctors',
      description: 'Staff directory of physicians, their departments, contact details and appointment workload. Use the clock icon to open a doctor’s schedule.',
      actions: `<button type="button" class="btn btn-primary" data-new-doctor>${icon('user-plus', 16)} Add doctor</button>`,
    })}

    <article class="card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          ${searchControl({
            id: 'doctorSearch',
            placeholder: 'Search name, specialization, email or department…',
            value: state.search,
            label: 'Search doctors',
          })}
          <select class="select" id="doctorDeptFilter" aria-label="Filter by department">
            <option value="">All departments</option>
            ${lookups.departments
              .map(
                (department) =>
                  `<option value="${department.dept_ID}">${esc(department.dept_name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="toolbar-right">
          <span class="result-count" id="doctorCount">—</span>
        </div>
      </div>

      <div class="doctors-body">
        <div class="card-grid" id="doctorGrid"></div>
      </div>
    </article>`;

  const grid = root.querySelector('#doctorGrid');
  const count = root.querySelector('#doctorCount');
  const searchInput = root.querySelector('#doctorSearch');
  const deptSelect = root.querySelector('#doctorDeptFilter');

  const filtered = () => {
    const query = state.search.trim().toLowerCase();

    return state.rows.filter((doctor) => {
      if (state.dept && String(doctor.dept_ID) !== state.dept) return false;
      if (!query) return true;

      return [
        doctor.doctor_name,
        doctor.specialization,
        doctor.email,
        doctor.phone_number,
        doctor.dept_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  };

  const paint = () => {
    const rows = filtered();
    count.textContent = `${rows.length} of ${state.rows.length} doctors`;

    if (rows.length === 0) {
      grid.innerHTML = emptyState({
        iconName: 'stethoscope',
        title: state.rows.length === 0 ? 'No doctors on staff' : 'No matching doctors',
        message:
          state.rows.length === 0
            ? 'Add the first doctor to the staff directory.'
            : 'Try another search term or department filter.',
        action:
          state.rows.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-doctor>${icon('plus', 14)} Add doctor</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-filters>Clear filters</button>',
      });
      return;
    }

    grid.innerHTML = rows.map(doctorCard).join('');
  };

  const load = async () => {
    const data = await api.get('doctors.php', { limit: 300 });
    state.rows = data.doctors ?? [];
    paint();
  };

  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    paint();
  });

  deptSelect.addEventListener('change', () => {
    state.dept = deptSelect.value;
    paint();
  });

  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-clear-filters]')) {
      state.search = '';
      state.dept = '';
      searchInput.value = '';
      deptSelect.value = '';
      paint();
      return;
    }

    if (event.target.closest('[data-new-doctor]')) {
      openDoctorForm({ onSaved: () => load() });
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    const doctor = state.rows.find(
      (row) => String(row.doctor_ID) === button.dataset.id
    );
    if (!doctor) return;

    if (button.dataset.action === 'book') {
      openAppointmentForm({
        defaults: { doctor_ID: doctor.doctor_ID },
        onSaved: () => load(),
      });
      return;
    }

    if (button.dataset.action === 'edit') {
      openDoctorForm({ doctor, onSaved: () => load() });
      return;
    }

    if (button.dataset.action === 'delete') {
      const confirmed = await confirmDialog({
        title: 'Remove doctor?',
        message: `Remove ${doctor.doctor_name} from the staff directory? Doctors with appointments or clinical records cannot be deleted.`,
        confirmText: 'Remove doctor',
      });
      if (!confirmed) return;

      try {
        await api.del(`doctors.php?id=${doctor.doctor_ID}`);
        toast('Doctor removed from staff.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();
}
