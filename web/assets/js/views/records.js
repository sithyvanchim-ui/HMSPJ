import { api } from '../api.js';
import {
  icon,
  esc,
  avatar,
  pageHeader,
  searchControl,
  emptyState,
  formatDate,
  formatMoney,
  toast,
  confirmDialog,
} from '../ui.js';
import { openDiagnosisForm, openPrescriptionForm } from './shared.js';

function diagnosisHeader() {
  return `
    <tr>
      <th>Patient</th>
      <th>Diagnosis</th>
      <th>Doctor</th>
      <th>Date</th>
      <th>Prescriptions</th>
      <th class="align-right">Actions</th>
    </tr>`;
}

function prescriptionHeader() {
  return `
    <tr>
      <th>Patient</th>
      <th>Medicine</th>
      <th>Dose &amp; duration</th>
      <th>Doctor</th>
      <th>Diagnosis</th>
      <th class="align-right">Actions</th>
    </tr>`;
}

export async function render(root, params) {
  const [diagnosisData, prescriptionData] = await Promise.all([
    api.get('diagnoses.php', { limit: 500 }),
    api.get('prescriptions.php', { limit: 500 }),
  ]);

  const state = {
    tab: params.get('tab') === 'prescriptions' ? 'prescriptions' : 'diagnoses',
    search: params.get('search') ?? '',
    diagnoses: diagnosisData.diagnoses ?? [],
    prescriptions: prescriptionData.prescriptions ?? [],
  };

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient care',
      title: 'Medical records',
      description: 'Clinical diagnoses and prescriptions linked to appointments, ready for review and follow-up.',
      actions: `
        <button type="button" class="btn btn-outline" data-new-prescription>${icon('pill', 16)} New prescription</button>
        <button type="button" class="btn btn-primary" data-new-diagnosis>${icon('plus', 16)} New diagnosis</button>`,
    })}

    <article class="card table-card">
      <div class="record-tabs">
        <div class="tabs" role="tablist" aria-label="Medical record type">
          <button type="button" class="tab is-active" role="tab" data-tab="diagnoses" aria-selected="true">
            ${icon('file', 15)} Diagnoses <span class="count-pill" id="diagnosisTabCount">0</span>
          </button>
          <button type="button" class="tab" role="tab" data-tab="prescriptions" aria-selected="false">
            ${icon('pill', 15)} Prescriptions <span class="count-pill" id="prescriptionTabCount">0</span>
          </button>
        </div>
        <div class="record-toolbar">
          ${searchControl({
            id: 'recordSearch',
            placeholder: 'Search records…',
            value: state.search,
            label: 'Search medical records',
          })}
          <span class="result-count" id="recordCount">—</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead id="recordHead"></thead>
          <tbody id="recordRows"></tbody>
        </table>
      </div>

      <footer class="table-footer">
        <span>Only one diagnosis can be attached to each appointment.</span>
        <span id="recordUpdated"></span>
      </footer>
    </article>`;

  const head = root.querySelector('#recordHead');
  const tbody = root.querySelector('#recordRows');
  const count = root.querySelector('#recordCount');
  const searchInput = root.querySelector('#recordSearch');
  const tabButtons = [...root.querySelectorAll('[data-tab]')];

  const updateBadges = () => {
    root.querySelector('#diagnosisTabCount').textContent = state.diagnoses.length;
    root.querySelector('#prescriptionTabCount').textContent = state.prescriptions.length;
  };

  const filteredDiagnoses = () => {
    const query = state.search.trim().toLowerCase();
    if (!query) return state.diagnoses;

    return state.diagnoses.filter((diagnosis) =>
      [
        diagnosis.patient_name,
        diagnosis.diagnosis,
        diagnosis.notes,
        diagnosis.doctor_name,
        diagnosis.dept_name,
        diagnosis.diagnosis_ID,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  };

  const filteredPrescriptions = () => {
    const query = state.search.trim().toLowerCase();
    if (!query) return state.prescriptions;

    return state.prescriptions.filter((prescription) =>
      [
        prescription.patient_name,
        prescription.medicine_name,
        prescription.dose,
        prescription.doctor_name,
        prescription.diagnosis,
        prescription.prescription_ID,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  };

  const paint = () => {
    updateBadges();
    tabButtons.forEach((button) => {
      const active = button.dataset.tab === state.tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });

    head.innerHTML = state.tab === 'diagnoses' ? diagnosisHeader() : prescriptionHeader();

    if (state.tab === 'diagnoses') {
      const rows = filteredDiagnoses();
      count.textContent = `${rows.length} of ${state.diagnoses.length} diagnoses`;
      root.querySelector('#recordUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date())}`;

      if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">${emptyState({
          iconName: 'file',
          title: state.diagnoses.length === 0 ? 'No diagnoses recorded' : 'No matching diagnoses',
          message:
            state.diagnoses.length === 0
              ? 'Record a diagnosis against an appointment to start the clinical history.'
              : 'Try a different search term.',
          action:
            state.diagnoses.length === 0
              ? `<button type="button" class="btn btn-primary btn-sm" data-new-diagnosis>${icon('plus', 14)} New diagnosis</button>`
              : '<button type="button" class="btn btn-outline btn-sm" data-clear-search>Clear search</button>',
        })}</td></tr>`;
        return;
      }

      tbody.innerHTML = rows
        .map(
          (diagnosis) => `
            <tr>
              <td>
                <div class="person">
                  ${avatar(diagnosis.patient_name, { size: 'sm' })}
                  <div class="person-copy">
                    <span class="person-name">${esc(diagnosis.patient_name)}</span>
                    <span class="person-sub">#${diagnosis.patient_ID}</span>
                  </div>
                </div>
              </td>
              <td class="diagnosis-cell">
                <strong>${esc(diagnosis.diagnosis)}</strong>
                <span>${esc(diagnosis.notes || 'No clinical notes')}</span>
              </td>
              <td>
                <span class="strong-text">${esc(diagnosis.doctor_name)}</span>
                <span class="person-sub">${esc(diagnosis.dept_name)}</span>
              </td>
              <td class="nowrap">${esc(formatDate(diagnosis.diagnosis_date))}</td>
              <td><span class="count-pill">${Number(diagnosis.prescription_count) || 0}</span></td>
              <td>
                <div class="row-actions">
                  <button type="button" class="icon-btn icon-btn-sm" data-action="prescribe" data-id="${diagnosis.diagnosis_ID}" aria-label="Add prescription" title="Add prescription">${icon('pill', 15)}</button>
                  <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${diagnosis.diagnosis_ID}" aria-label="Edit diagnosis" title="Edit">${icon('edit', 15)}</button>
                  <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${diagnosis.diagnosis_ID}" aria-label="Delete diagnosis" title="Delete">${icon('trash', 15)}</button>
                </div>
              </td>
            </tr>`
        )
        .join('');
      return;
    }

    const rows = filteredPrescriptions();
    count.textContent = `${rows.length} of ${state.prescriptions.length} prescriptions`;
    root.querySelector('#recordUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())}`;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">${emptyState({
        iconName: 'pill',
        title: state.prescriptions.length === 0 ? 'No prescriptions recorded' : 'No matching prescriptions',
        message:
          state.prescriptions.length === 0
            ? 'Add a prescription to a diagnosis to build the medication plan.'
            : 'Try a different search term.',
        action:
          state.prescriptions.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-prescription>${icon('plus', 14)} New prescription</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-search>Clear search</button>',
      })}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map(
        (prescription) => `
          <tr>
            <td>
              <div class="person">
                ${avatar(prescription.patient_name, { size: 'sm' })}
                <div class="person-copy">
                  <span class="person-name">${esc(prescription.patient_name)}</span>
                  <span class="person-sub">#${prescription.patient_ID}</span>
                </div>
              </div>
            </td>
            <td>
              <span class="strong-text">${esc(prescription.medicine_name)}</span>
              <span class="person-sub">${esc(formatMoney(prescription.unit_price))} per unit</span>
            </td>
            <td>
              <span class="strong-text">${esc(prescription.dose || 'Dose not specified')}</span>
              <span class="person-sub">${prescription.duration ? `${prescription.duration} day(s)` : 'Duration not set'}</span>
            </td>
            <td>${esc(prescription.doctor_name)}</td>
            <td class="diagnosis-cell">
              <strong>${esc(prescription.diagnosis)}</strong>
              <span>${esc(formatDate(prescription.diagnosis_date))}</span>
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-btn-sm" data-action="edit-prescription" data-id="${prescription.prescription_ID}" aria-label="Edit prescription" title="Edit">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete-prescription" data-id="${prescription.prescription_ID}" aria-label="Delete prescription" title="Delete">${icon('trash', 15)}</button>
              </div>
            </td>
          </tr>`
      )
      .join('');
  };

  const load = async () => {
    const [diagnoses, prescriptions] = await Promise.all([
      api.get('diagnoses.php', { limit: 500 }),
      api.get('prescriptions.php', { limit: 500 }),
    ]);
    state.diagnoses = diagnoses.diagnoses ?? [];
    state.prescriptions = prescriptions.prescriptions ?? [];
    paint();
  };

  tabButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.tab = button.dataset.tab;
      state.search = '';
      searchInput.value = '';
      paint();
    });
  });

  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    paint();
  });

  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-clear-search]')) {
      state.search = '';
      searchInput.value = '';
      paint();
      return;
    }

    if (event.target.closest('[data-new-diagnosis]')) {
      openDiagnosisForm({ onSaved: () => load() });
      return;
    }

    if (event.target.closest('[data-new-prescription]')) {
      openPrescriptionForm({ onSaved: () => load() });
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    if (button.dataset.action === 'prescribe') {
      openPrescriptionForm({
        diagnosisId: Number(button.dataset.id),
        onSaved: () => load(),
      });
      return;
    }

    if (button.dataset.action === 'edit') {
      const diagnosis = state.diagnoses.find(
        (row) => String(row.diagnosis_ID) === button.dataset.id
      );
      if (!diagnosis) return;
      openDiagnosisForm({ diagnosis, onSaved: () => load() });
      return;
    }

    if (button.dataset.action === 'delete') {
      const diagnosis = state.diagnoses.find(
        (row) => String(row.diagnosis_ID) === button.dataset.id
      );
      if (!diagnosis) return;

      const confirmed = await confirmDialog({
        title: 'Delete diagnosis?',
        message: `Delete the record "${diagnosis.diagnosis}" for ${diagnosis.patient_name}? Diagnoses with prescriptions cannot be deleted.`,
        confirmText: 'Delete diagnosis',
      });
      if (!confirmed) return;

      try {
        await api.del(`diagnoses.php?id=${diagnosis.diagnosis_ID}`);
        toast('Diagnosis deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    if (button.dataset.action === 'edit-prescription') {
      const prescription = state.prescriptions.find(
        (row) => String(row.prescription_ID) === button.dataset.id
      );
      if (!prescription) return;
      openPrescriptionForm({ prescription, onSaved: () => load() });
      return;
    }

    if (button.dataset.action === 'delete-prescription') {
      const prescription = state.prescriptions.find(
        (row) => String(row.prescription_ID) === button.dataset.id
      );
      if (!prescription) return;

      const confirmed = await confirmDialog({
        title: 'Delete prescription?',
        message: `Remove ${prescription.medicine_name} from ${prescription.patient_name}'s plan? Prescriptions referenced by billing charges cannot be deleted.`,
        confirmText: 'Delete prescription',
      });
      if (!confirmed) return;

      try {
        await api.del(`prescriptions.php?id=${prescription.prescription_ID}`);
        toast('Prescription deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();
}
