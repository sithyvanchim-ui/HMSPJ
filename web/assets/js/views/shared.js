import { api } from '../api.js';
import {
  openModal,
  toast,
  icon,
  esc,
  avatar,
  statusBadge,
  formFooter,
  formToObject,
  setButtonBusy,
  showFormError,
  formatDate,
  formatDateShort,
  formatTime,
  formatDateTime,
  formatMoney,
  ageFromDate,
  todayISO,
} from '../ui.js';
import {
  getLookups,
  invalidateLookups,
  notifyDataChanged,
  orderOptions,
  patientOptionLabel,
  doctorOptionLabel,
} from '../store.js';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['Male', 'Female', 'Other'];
const APPOINTMENT_STATUSES = ['Scheduled', 'Completed', 'Cancelled', 'No-Show'];

function bindSubmit(form, handler) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('[data-submit]');
    setButtonBusy(button, true);

    try {
      await handler();
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(button, false);
    }
  });
}

function metaItem(label, value) {
  return `<div class="meta-item"><span>${esc(label)}</span><strong>${esc(value || '—')}</strong></div>`;
}

function mutationDone(message) {
  invalidateLookups();
  notifyDataChanged();
  toast(message);
}

function miniEmpty(colspan, text) {
  return `<tr><td colspan="${colspan}"><div class="detail-empty">${esc(text)}</div></td></tr>`;
}

/* --------------------------------------------------------------------------
   Patients
   -------------------------------------------------------------------------- */

export function openPatientForm({ patient = null, onSaved } = {}) {
  const isEdit = Boolean(patient);
  const formId = 'patient-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit patient' : 'Register patient',
    subtitle: isEdit
      ? `Update the demographics for ${patient.patient_name}.`
      : 'Add a new patient record to the hospital database.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field">
          <label for="patient_name">Patient name <span class="req">*</span></label>
          <input class="input" id="patient_name" name="patient_name" value="${esc(patient?.patient_name ?? '')}" placeholder="Full name" required autocomplete="off">
        </div>
        <div class="field">
          <label for="phone_number">Phone number <span class="req">*</span></label>
          <input class="input" id="phone_number" name="phone_number" value="${esc(patient?.phone_number ?? '')}" placeholder="Contact number" required autocomplete="off">
        </div>
        <div class="field">
          <label for="gender">Gender</label>
          <select class="select" id="gender" name="gender">
            ${orderOptions(
              GENDERS.map((gender) => ({ gender })),
              { value: 'gender', label: 'gender', selected: patient?.gender ?? '', placeholder: 'Not specified' }
            )}
          </select>
        </div>
        <div class="field">
          <label for="date_of_birth">Date of birth</label>
          <input class="input" id="date_of_birth" name="date_of_birth" type="date" value="${esc(patient?.date_of_birth ?? '')}">
        </div>
        <div class="field">
          <label for="blood_type">Blood type</label>
          <select class="select" id="blood_type" name="blood_type">
            ${orderOptions(
              BLOOD_TYPES.map((blood) => ({ blood })),
              { value: 'blood', label: 'blood', selected: patient?.blood_type ?? '', placeholder: 'Unknown' }
            )}
          </select>
        </div>
        <div class="field span-2">
          <label for="address">Home address</label>
          <textarea class="textarea" id="address" name="address" rows="2" placeholder="Street, city">${esc(patient?.address ?? '')}</textarea>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save changes' : 'Register patient',
    }),
  });

  const form = modal.querySelector('form');
  bindSubmit(form, async () => {
    const payload = formToObject(form);
    const response = isEdit
      ? await api.put(`patients.php?id=${patient.patient_ID}`, payload)
      : await api.post('patients.php', payload);

    close();
    mutationDone(isEdit ? 'Patient details updated.' : 'Patient registered.');
    onSaved?.(response.patient);
  });
}

export async function openPatientDetail(patientId, { onChanged } = {}) {
  let data;

  try {
    data = await api.get('patients.php', { id: patientId });
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const patient = data.patient;
  const appointments = data.appointments ?? [];
  const admissions = data.admissions ?? [];
  const bills = data.bills ?? [];

  const appointmentRows =
    appointments.length === 0
      ? miniEmpty(5, 'No appointments recorded for this patient.')
      : appointments
          .map(
            (appointment) => `
              <tr>
                <td class="nowrap">${esc(formatDateTime(appointment.appoint_date, appointment.appoint_time))}</td>
                <td>
                  <span class="strong-text">${esc(appointment.doctor_name)}</span>
                  <span class="person-sub">${esc(appointment.specialization || appointment.dept_name || '')}</span>
                </td>
                <td>${esc(appointment.dept_name)}</td>
                <td class="diagnosis-cell">
                  ${appointment.diagnosis ? `<strong>${esc(appointment.diagnosis)}</strong><span>#${appointment.diagnosis_ID}</span>` : '<span class="muted">No record</span>'}
                </td>
                <td>${statusBadge(appointment.status)}</td>
              </tr>`
          )
          .join('');

  const admissionRows =
    admissions.length === 0
      ? miniEmpty(6, 'No admissions recorded for this patient.')
      : admissions
          .map(
            (admission) => `
              <tr>
                <td class="nowrap"><span class="strong-text">${esc(admission.room_number)}</span></td>
                <td>${esc(admission.room_type)}</td>
                <td>${esc(admission.doctor_name)}</td>
                <td class="nowrap">${esc(formatDate(admission.admit_date))}</td>
                <td class="nowrap">${admission.discharge_date ? esc(formatDate(admission.discharge_date)) : '<span class="badge badge-blue"><span class="badge-dot"></span>Active</span>'}</td>
                <td class="nowrap">${esc(formatMoney(admission.daily_rate))}</td>
              </tr>`
          )
          .join('');

  const billRows =
    bills.length === 0
      ? miniEmpty(5, 'No bills recorded for this patient.')
      : bills
          .map(
            (bill) => `
              <tr>
                <td class="nowrap"><span class="strong-text">#${bill.bill_ID}</span></td>
                <td class="nowrap">${esc(formatDate(bill.bill_date))}</td>
                <td>${esc(String(bill.item_count))} item(s)</td>
                <td class="nowrap strong-text">${esc(formatMoney(bill.total))}</td>
                <td>${statusBadge(bill.payment_status)}</td>
              </tr>`
          )
          .join('');

  const { modal, close } = openModal({
    title: patient.patient_name,
    subtitle: `Patient record · #${patient.patient_ID}`,
    size: 'xl',
    body: `
      <div class="detail-hero">
        ${avatar(patient.patient_name, { size: 'xl' })}
        <div class="detail-hero-copy">
          <h3>${esc(patient.patient_name)}</h3>
          <p>${esc(patient.phone_number)} · ${patient.is_admitted ? 'Currently admitted' : 'Outpatient'}</p>
        </div>
        <div class="detail-hero-badges">
          ${patient.gender ? `<span class="badge badge-gray">${esc(patient.gender)}</span>` : ''}
          ${patient.blood_type ? `<span class="blood-chip">${esc(patient.blood_type)}</span>` : ''}
          ${statusBadge(patient.is_admitted ? 'Admitted' : 'Outpatient')}
        </div>
      </div>

      <div class="detail-meta-grid">
        ${metaItem('Patient ID', `#${patient.patient_ID}`)}
        ${metaItem('Date of birth', patient.date_of_birth ? `${formatDate(patient.date_of_birth)} (${patient.age} yrs)` : '—')}
        ${metaItem('Gender', patient.gender)}
        ${metaItem('Phone', patient.phone_number)}
        ${metaItem('Address', patient.address)}
        ${metaItem('Appointments', `${appointments.length} recorded`)}
      </div>

      <section class="detail-section">
        <div class="detail-section-head">
          <h4>Appointments <span class="count-pill">${appointments.length}</span></h4>
        </div>
        <div class="mini-table-wrap">
          <table class="mini-table">
            <thead><tr><th>Date &amp; time</th><th>Doctor</th><th>Department</th><th>Diagnosis</th><th>Status</th></tr></thead>
            <tbody>${appointmentRows}</tbody>
          </table>
        </div>
      </section>

      <section class="detail-section">
        <div class="detail-section-head">
          <h4>Admissions <span class="count-pill">${admissions.length}</span></h4>
        </div>
        <div class="mini-table-wrap">
          <table class="mini-table">
            <thead><tr><th>Room</th><th>Type</th><th>Doctor</th><th>Admitted</th><th>Discharge</th><th>Daily rate</th></tr></thead>
            <tbody>${admissionRows}</tbody>
          </table>
        </div>
      </section>

      <section class="detail-section">
        <div class="detail-section-head">
          <h4>Billing history <span class="count-pill">${bills.length}</span></h4>
        </div>
        <div class="mini-table-wrap">
          <table class="mini-table">
            <thead><tr><th>Bill</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>${billRows}</tbody>
          </table>
        </div>
      </section>`,
    footer: `
      <button type="button" class="btn btn-outline" data-close-modal>Close</button>
      <button type="button" class="btn btn-outline" data-book-appointment>${icon('calendar', 16)} Book appointment</button>
      <button type="button" class="btn btn-primary" data-edit-patient>${icon('edit', 16)} Edit patient</button>`,
  });

  modal.querySelector('[data-edit-patient]')?.addEventListener('click', () => {
    close();
    openPatientForm({
      patient,
      onSaved: () => onChanged?.(),
    });
  });

  modal.querySelector('[data-book-appointment]')?.addEventListener('click', () => {
    close();
    openAppointmentForm({
      defaults: { patient_ID: patient.patient_ID },
      onSaved: () => onChanged?.(),
    });
  });
}

/* --------------------------------------------------------------------------
   Appointments
   -------------------------------------------------------------------------- */

export async function openAppointmentForm({ appointment = null, defaults = {}, onSaved } = {}) {
  let lookups;
  try {
    lookups = await getLookups();
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(appointment);
  const formId = 'appointment-form';
  const values = { ...defaults, ...(appointment ?? {}) };
  const time = values.appoint_time ? String(values.appoint_time).slice(0, 5) : '';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit appointment' : 'New appointment',
    subtitle: isEdit
      ? `Update the booking for ${appointment.patient_name}.`
      : 'Book a patient with a doctor and reserve the time slot.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="appointment_patient">Patient <span class="req">*</span></label>
          <select class="select" id="appointment_patient" name="patient_ID" required>
            ${orderOptions(lookups.patients, {
              value: 'patient_ID',
              label: patientOptionLabel,
              selected: values.patient_ID ?? '',
              placeholder: 'Select a patient…',
            })}
          </select>
        </div>
        <div class="field span-2">
          <label for="appointment_doctor">Doctor <span class="req">*</span></label>
          <select class="select" id="appointment_doctor" name="doctor_ID" required>
            ${orderOptions(lookups.doctors, {
              value: 'doctor_ID',
              label: doctorOptionLabel,
              selected: values.doctor_ID ?? '',
              placeholder: 'Select a doctor…',
            })}
          </select>
        </div>
        <div class="field">
          <label for="appoint_date">Date <span class="req">*</span></label>
          <input class="input" id="appoint_date" name="appoint_date" type="date" value="${esc(values.appoint_date ?? todayISO())}" required>
        </div>
        <div class="field">
          <label for="appoint_time">Time <span class="req">*</span></label>
          <input class="input" id="appoint_time" name="appoint_time" type="time" value="${esc(time)}" required>
        </div>
        <div class="field">
          <label for="appointment_status">Status</label>
          <select class="select" id="appointment_status" name="status">
            ${orderOptions(
              APPOINTMENT_STATUSES.map((status) => ({ status })),
              { value: 'status', label: 'status', selected: values.status ?? 'Scheduled', placeholder: null }
            )}
          </select>
        </div>
        <p class="field-help">Bookings are checked against the doctor's existing slots to prevent double-booking.</p>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save changes' : 'Book appointment',
    }),
  });

  const form = modal.querySelector('form');
  bindSubmit(form, async () => {
    const payload = formToObject(form);
    const response = isEdit
      ? await api.put(`appointments.php?id=${appointment.appointment_ID}`, payload)
      : await api.post('appointments.php', payload);

    close();
    mutationDone(isEdit ? 'Appointment updated.' : 'Appointment booked.');
    onSaved?.(response.appointment);
  });
}

/* --------------------------------------------------------------------------
   Diagnoses & prescriptions
   -------------------------------------------------------------------------- */

export async function openDiagnosisForm({ appointment = null, diagnosis = null, onSaved } = {}) {
  let lookups;
  try {
    lookups = await getLookups();
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(diagnosis);
  const formId = 'diagnosis-form';
  const fixedAppointmentId = diagnosis?.appointment_ID ?? appointment?.appointment_ID ?? null;
  const existing = new Set((lookups.diagnoses ?? []).map((row) => String(row.appointment_ID)));
  const availableAppointments = (lookups.appointments ?? []).filter(
    (row) => !existing.has(String(row.appointment_ID)) || String(row.appointment_ID) === String(fixedAppointmentId)
  );

  let appointmentField = '';

  if (isEdit) {
    appointmentField = `
      <div class="field span-2">
        <label>Appointment</label>
        <div class="readonly-box">
          ${avatar(diagnosis.patient_name, { size: 'sm' })}
          <div>
            <strong>${esc(diagnosis.patient_name)} · ${esc(formatDateTime(diagnosis.appoint_date, diagnosis.appoint_time))}</strong>
            <span>${esc(diagnosis.doctor_name)} · ${esc(diagnosis.dept_name)}</span>
          </div>
        </div>
      </div>`;
  } else if (appointment) {
    appointmentField = `
      <div class="field span-2">
        <label>Appointment</label>
        <div class="readonly-box">
          ${avatar(appointment.patient_name, { size: 'sm' })}
          <div>
            <strong>${esc(appointment.patient_name)} · ${esc(formatDateTime(appointment.appoint_date, appointment.appoint_time))}</strong>
            <span>${esc(appointment.doctor_name)} · ${esc(appointment.dept_name)}</span>
          </div>
        </div>
      </div>`;
  } else {
    appointmentField = `
      <div class="field span-2">
        <label for="diagnosis_appointment">Appointment <span class="req">*</span></label>
        <select class="select" id="diagnosis_appointment" name="appointment_ID" required>
          ${orderOptions(availableAppointments, {
            value: 'appointment_ID',
            label: (row) => `#${row.appointment_ID} · ${row.patient_name} · ${formatDateShort(row.appoint_date)} ${formatTime(row.appoint_time)} · ${row.doctor_name}`,
            selected: diagnosis?.appointment_ID ?? appointment?.appointment_ID ?? '',
            placeholder: availableAppointments.length ? 'Select an appointment…' : 'No appointments available',
          })}
        </select>
        <p class="field-help">Only appointments without an existing diagnosis are listed.</p>
      </div>`;
  }

  const doctorField = isEdit
    ? ''
    : `<div class="field">
        <label for="diagnosis_doctor">Doctor <span class="req">*</span></label>
        <select class="select" id="diagnosis_doctor" name="doctor_ID" required>
          ${orderOptions(lookups.doctors, {
            value: 'doctor_ID',
            label: doctorOptionLabel,
            selected: diagnosis?.doctor_ID ?? appointment?.doctor_ID ?? '',
            placeholder: 'Select a doctor…',
          })}
        </select>
      </div>`;

  const { modal, close } = openModal({
    title: isEdit ? 'Edit medical record' : 'New diagnosis',
    subtitle: isEdit
      ? `Update the clinical notes for ${diagnosis.patient_name}.`
      : 'Record a diagnosis against a completed or scheduled appointment.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        ${appointmentField}
        ${doctorField}
        <div class="field">
          <label for="diagnosis_date">Diagnosis date <span class="req">*</span></label>
          <input class="input" id="diagnosis_date" name="diagnosis_date" type="date" value="${esc(diagnosis?.diagnosis_date ?? todayISO())}" required>
        </div>
        <div class="field span-2">
          <label for="diagnosis_text">Diagnosis <span class="req">*</span></label>
          <input class="input" id="diagnosis_text" name="diagnosis" value="${esc(diagnosis?.diagnosis ?? '')}" placeholder="e.g. Acute bronchitis" required maxlength="255">
        </div>
        <div class="field span-2">
          <label for="diagnosis_notes">Clinical notes</label>
          <textarea class="textarea" id="diagnosis_notes" name="notes" rows="4" placeholder="Symptoms, findings, treatment plan…">${esc(diagnosis?.notes ?? '')}</textarea>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save record' : 'Create record',
    }),
  });

  const form = modal.querySelector('form');
  const appointmentSelect = form.elements.namedItem('appointment_ID');
  const doctorSelect = form.elements.namedItem('doctor_ID');

  appointmentSelect?.addEventListener('change', () => {
    const selected = availableAppointments.find(
      (row) => String(row.appointment_ID) === String(appointmentSelect.value)
    );
    if (selected && doctorSelect) {
      doctorSelect.value = String(selected.doctor_ID);
    }
  });

  bindSubmit(form, async () => {
    const payload = formToObject(form);
    if (!appointment) payload.appointment_ID = fixedAppointmentId;
    if (isEdit) {
      delete payload.appointment_ID;
      delete payload.doctor_ID;
    }

    const response = isEdit
      ? await api.put(`diagnoses.php?id=${diagnosis.diagnosis_ID}`, payload)
      : await api.post('diagnoses.php', payload);

    close();
    mutationDone(isEdit ? 'Medical record updated.' : 'Diagnosis recorded.');
    onSaved?.(response.diagnosis);
  });
}

export async function openPrescriptionForm({ diagnosisId = null, prescription = null, onSaved } = {}) {
  let lookups;
  try {
    lookups = await getLookups({ refresh: true });
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(prescription);
  const formId = 'prescription-form';
  const diagnoses = lookups.diagnoses ?? [];
  const selectedDiagnosisId = prescription?.diagnosis_ID ?? diagnosisId ?? '';

  const diagnosisField = isEdit
    ? `<div class="field span-2">
        <label>Diagnosis</label>
        <div class="readonly-box">
          <div>
            <strong>${esc(prescription.patient_name)} · ${esc(prescription.diagnosis)}</strong>
            <span>${esc(prescription.doctor_name)} · ${esc(formatDate(prescription.diagnosis_date))}</span>
          </div>
        </div>
      </div>`
    : `<div class="field span-2">
        <label for="prescription_diagnosis">Diagnosis <span class="req">*</span></label>
        <select class="select" id="prescription_diagnosis" name="diagnosis_ID" required>
          ${orderOptions(diagnoses, {
            value: 'diagnosis_ID',
            label: (row) => `#${row.diagnosis_ID} · ${row.patient_name} · ${row.diagnosis}`,
            selected: selectedDiagnosisId,
            placeholder: diagnoses.length ? 'Select a diagnosis…' : 'No diagnoses available',
          })}
        </select>
      </div>`;

  const medicineField = isEdit
    ? ''
    : `<div class="field span-2">
        <label for="prescription_medicine">Medicine <span class="req">*</span></label>
        <select class="select" id="prescription_medicine" name="medicine_ID" required>
          ${orderOptions(lookups.medicines, {
            value: 'medicine_ID',
            label: (row) => `${row.name} · ${formatMoney(row.unit_price)} · ${row.stock_qty} in stock`,
            selected: prescription?.medicine_ID ?? '',
            placeholder: 'Select a medicine…',
          })}
        </select>
      </div>`;

  const doctorField = isEdit
    ? ''
    : `<div class="field span-2">
        <label for="prescription_doctor">Prescribing doctor <span class="req">*</span></label>
        <select class="select" id="prescription_doctor" name="doctor_ID" required>
          ${orderOptions(lookups.doctors, {
            value: 'doctor_ID',
            label: doctorOptionLabel,
            selected: prescription?.doctor_ID ?? '',
            placeholder: 'Select a doctor…',
          })}
        </select>
      </div>`;

  const { modal, close } = openModal({
    title: isEdit ? 'Edit prescription' : 'New prescription',
    subtitle: isEdit
      ? `Adjust the dose and duration for ${prescription.medicine_name}.`
      : 'Prescribe a medicine against a recorded diagnosis.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        ${diagnosisField}
        ${medicineField}
        ${doctorField}
        <div class="field">
          <label for="prescription_duration">Duration (days)</label>
          <input class="input" id="prescription_duration" name="duration" type="number" min="1" max="3650" step="1" value="${esc(prescription?.duration ?? '')}" placeholder="e.g. 7">
        </div>
        <div class="field">
          <label for="prescription_dose">Dose</label>
          <input class="input" id="prescription_dose" name="dose" value="${esc(prescription?.dose ?? '')}" placeholder="e.g. 1 tablet twice daily" maxlength="50">
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save prescription' : 'Add prescription',
    }),
  });

  const form = modal.querySelector('form');
  const diagnosisSelect = form.elements.namedItem('diagnosis_ID');
  const doctorSelect = form.elements.namedItem('doctor_ID');

  diagnosisSelect?.addEventListener('change', () => {
    const selected = diagnoses.find(
      (row) => String(row.diagnosis_ID) === String(diagnosisSelect.value)
    );
    if (selected?.doctor_ID && doctorSelect) {
      doctorSelect.value = String(selected.doctor_ID);
    }
  });

  if (diagnosisSelect?.value) {
    const selected = diagnoses.find(
      (row) => String(row.diagnosis_ID) === String(diagnosisSelect.value)
    );
    if (selected?.doctor_ID && doctorSelect) {
      doctorSelect.value = String(selected.doctor_ID);
    }
  }

  bindSubmit(form, async () => {
    const payload = formToObject(form);
    if (isEdit) {
      delete payload.diagnosis_ID;
      delete payload.medicine_ID;
      delete payload.doctor_ID;
    }

    const response = isEdit
      ? await api.put(`prescriptions.php?id=${prescription.prescription_ID}`, payload)
      : await api.post('prescriptions.php', payload);

    close();
    mutationDone(isEdit ? 'Prescription updated.' : 'Prescription added.');
    onSaved?.(response.prescription);
  });
}
