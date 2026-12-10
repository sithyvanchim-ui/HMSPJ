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
  setButtonBusy,
  showFormError,
  formatDate,
  formatTime,
  formatMoney,
  formatNumber,
  statusBadge,
  todayISO,
  ageFromDate,
  toast,
  confirmDialog,
} from '../ui.js';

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

function weekday(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date);
}

function emptyRow(colspan, title, message) {
  return `<tr><td colspan="${colspan}">${emptyState({ iconName: 'calendar', title, message })}</td></tr>`;
}

function diagnosisFromAppointment(appointment) {
  if (!appointment?.diagnosis_ID) return null;
  return {
    diagnosis_ID: appointment.diagnosis_ID,
    diagnosis: appointment.diagnosis,
    notes: appointment.diagnosis_notes,
    diagnosis_date: appointment.diagnosis_date,
    appointment_ID: appointment.appointment_ID,
    patient_name: appointment.patient_name,
    appoint_date: appointment.appoint_date,
  };
}

/* --------------------------------------------------------------------------
   Clinical forms
   -------------------------------------------------------------------------- */

function openDiagnosisForm({ appointment, diagnosis = null, onSaved } = {}) {
  const isEdit = Boolean(diagnosis?.diagnosis_ID);
  const formId = 'doctor-diagnosis-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Update diagnosis' : 'Record examination',
    subtitle: isEdit
      ? `Amend the clinical record for ${diagnosis.patient_name}.`
      : `Examine ${appointment.patient_name} · ${formatDate(appointment.appoint_date)} at ${formatTime(appointment.appoint_time)}`,
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <div class="readonly-box">
            <div>
              <strong>${esc(diagnosis?.patient_name || appointment.patient_name)}</strong>
              <span>Appointment #${appointment.appointment_ID} · ${esc(formatDate(appointment.appoint_date))}</span>
            </div>
          </div>
        </div>
        <div class="field span-2">
          <label for="dx_diagnosis">Diagnosis <span class="req">*</span></label>
          <input class="input" id="dx_diagnosis" name="diagnosis" value="${esc(diagnosis?.diagnosis ?? '')}" placeholder="Primary diagnosis" required maxlength="255">
        </div>
        <div class="field">
          <label for="dx_date">Diagnosis date <span class="req">*</span></label>
          <input class="input" id="dx_date" name="diagnosis_date" type="date" value="${esc(diagnosis?.diagnosis_date?.slice?.(0, 10) ?? todayISO())}" required>
        </div>
        <div class="field">
          <label>Attending clinician</label>
          <div class="readonly-box"><div><strong data-doctor-name>You</strong><span>Signed in physician</span></div></div>
        </div>
        <div class="field span-2">
          <label for="dx_notes">Clinical notes</label>
          <textarea class="textarea" id="dx_notes" name="notes" rows="4" placeholder="Findings, treatment plan and follow-up">${esc(diagnosis?.notes ?? '')}</textarea>
        </div>
        <p class="field-help span-2">Saving records the diagnosis and marks the appointment as completed when it was still scheduled.</p>
      </form>`,
    footer: formFooter(formId, { submitLabel: isEdit ? 'Save diagnosis' : 'Save examination' }),
  });

  const form = modal.querySelector(`#${formId}`);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = modal.querySelector('[data-submit]');
    const data = Object.fromEntries(new FormData(form));
    setButtonBusy(submit, true, 'Saving…');

    try {
      if (isEdit) {
        const result = await api.put(`portal.php?action=diagnosis&id=${diagnosis.diagnosis_ID}`, data);
        toast('Diagnosis updated.');
        close();
        onSaved?.(result.diagnosis);
        return;
      }

      const result = await api.post('portal.php', {
        action: 'diagnosis',
        appointment_ID: appointment.appointment_ID,
        ...data,
      });
      toast('Examination saved and appointment completed.');
      close();
      onSaved?.(result.diagnosis);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

async function openPrescriptionForm({ diagnosis, prescription = null, onSaved } = {}) {
  let medicines;

  try {
    medicines = (await api.get('portal.php', { action: 'medicines' })).medicines ?? [];
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(prescription?.prescription_ID);
  const formId = 'doctor-prescription-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Update prescription' : 'Prescribe medicine',
    subtitle: `${esc(diagnosis.patient_name || 'Patient')} · ${esc(diagnosis.diagnosis)}`,
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="rx_medicine">Medicine <span class="req">*</span></label>
          ${
            isEdit
              ? `<div class="readonly-box"><div><strong>${esc(prescription.medicine_name)}</strong><span>Medicine cannot be changed — remove and re-add instead</span></div></div>`
              : `<select class="select" id="rx_medicine" name="medicine_ID" required>
                  <option value="">Choose a medicine…</option>
                  ${medicines
                    .map(
                      (medicine) => `<option value="${medicine.medicine_ID}">
                        ${esc(medicine.name)} · ${esc(formatMoney(medicine.unit_price))} · ${formatNumber(medicine.stock_qty)} in stock
                      </option>`
                    )
                    .join('')}
                </select>`
          }
        </div>
        <div class="field">
          <label for="rx_dose">Dose</label>
          <input class="input" id="rx_dose" name="dose" value="${esc(prescription?.dose ?? '')}" placeholder="e.g. 1 tablet twice daily" maxlength="50">
        </div>
        <div class="field">
          <label for="rx_duration">Duration (days)</label>
          <input class="input" id="rx_duration" name="duration" type="number" min="1" max="3650" value="${esc(prescription?.duration ?? '')}" placeholder="e.g. 7">
        </div>
        ${
          isEdit
            ? ''
            : `<p class="field-help span-2">${icon('info', 14)} Prescribing does not deduct stock automatically; the pharmacy dispenses and adjusts inventory.</p>`
        }
      </form>`,
    footer: formFooter(formId, { submitLabel: isEdit ? 'Save prescription' : 'Prescribe medicine' }),
  });

  const form = modal.querySelector(`#${formId}`);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = modal.querySelector('[data-submit]');
    const data = Object.fromEntries(new FormData(form));

    if (!isEdit && !data.medicine_ID) {
      showFormError(form, 'Choose a medicine to prescribe.');
      return;
    }

    setButtonBusy(submit, true, 'Saving…');
    try {
      if (isEdit) {
        const result = await api.put(`portal.php?action=prescription&id=${prescription.prescription_ID}`, {
          duration: data.duration,
          dose: data.dose,
        });
        toast('Prescription updated.');
        close();
        onSaved?.(result.prescription);
        return;
      }

      const result = await api.post('portal.php', {
        action: 'prescription',
        diagnosis_ID: diagnosis.diagnosis_ID,
        ...data,
      });
      toast(`${result.medicine.name} prescribed.`);
      close();
      onSaved?.(result.prescription);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

async function openPrescriptionManager({ diagnosis, onSaved } = {}) {
  let prescriptions;

  try {
    prescriptions = (await api.get('portal.php', { action: 'prescriptions' })).prescriptions ?? [];
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const rows = prescriptions.filter(
    (prescription) => Number(prescription.diagnosis_ID) === Number(diagnosis.diagnosis_ID)
  );

  const { modal, close } = openModal({
    title: 'Prescribed medicines',
    subtitle: `${esc(diagnosis.patient_name || 'Patient')} · ${esc(diagnosis.diagnosis)} · ${esc(formatDate(diagnosis.diagnosis_date))}`,
    size: 'lg',
    body: `
      <div class="detail-section-head">
        <h4>${icon('pill', 16)} Medicines on this diagnosis <span class="count-pill">${rows.length}</span></h4>
        <button type="button" class="btn btn-primary btn-sm" data-add-medicine>${icon('plus', 14)} Prescribe</button>
      </div>
      <div class="mini-table-wrap">
        <table class="mini-table">
          <thead><tr><th>Medicine</th><th>Dose</th><th>Duration</th><th>Unit price</th><th class="align-right">Actions</th></tr></thead>
          <tbody>
            ${
              rows.length === 0
                ? '<tr><td colspan="5" class="muted">No medicines prescribed for this diagnosis yet.</td></tr>'
                : rows
                    .map(
                      (prescription) => `
                        <tr>
                          <td class="strong-text">${esc(prescription.medicine_name)}</td>
                          <td>${esc(prescription.dose || '—')}</td>
                          <td>${prescription.duration ? `${esc(prescription.duration)} days` : '—'}</td>
                          <td>${esc(formatMoney(prescription.unit_price))}</td>
                          <td class="align-right">
                            <button type="button" class="btn btn-outline btn-sm" data-edit-prescription="${prescription.prescription_ID}">${icon('edit', 13)} Edit</button>
                          </td>
                        </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>`,
    footer: `<button type="button" class="btn btn-outline" data-close-modal>Close</button>`,
  });

  const reopen = () => {
    close();
    onSaved?.();
    openPrescriptionManager({ diagnosis, onSaved });
  };

  modal.querySelector('[data-add-medicine]')?.addEventListener('click', () => {
    close();
    openPrescriptionForm({
      diagnosis,
      onSaved: () => {
        onSaved?.();
        openPrescriptionManager({ diagnosis, onSaved });
      },
    });
  });

  modal.querySelectorAll('[data-edit-prescription]').forEach((button) => {
    button.addEventListener('click', () => {
      const prescription = rows.find(
        (row) => Number(row.prescription_ID) === Number(button.dataset.editPrescription)
      );
      if (!prescription) return;
      close();
      openPrescriptionForm({
        diagnosis,
        prescription,
        onSaved: () => {
          onSaved?.();
          openPrescriptionManager({ diagnosis, onSaved });
        },
      });
    });
  });
}

async function setAppointmentStatus(appointment, status) {
  if (status === 'Cancelled' || status === 'No-Show') {
    const confirmed = await confirmDialog({
      title: status === 'Cancelled' ? 'Cancel this appointment?' : 'Mark as no-show?',
      message:
        status === 'Cancelled'
          ? 'The slot is released and the patient will see the cancellation.'
          : 'The visit will be recorded as missed.',
      confirmText: status === 'Cancelled' ? 'Cancel appointment' : 'Mark no-show',
      cancelText: 'Keep status',
    });
    if (!confirmed) return;
  }

  try {
    await api.post('portal.php', {
      action: 'appointment_status',
      appointment_ID: appointment.appointment_ID,
      status,
    });
    toast(`Appointment marked ${status.toLowerCase()}.`);
  } catch (error) {
    toast(error.message, 'error');
  }
}

/* --------------------------------------------------------------------------
   Doctor pages
   -------------------------------------------------------------------------- */

export async function renderDashboard(root) {
  const data = await api.get('portal.php', { action: 'overview' });
  const { profile, stats, today_appointments: todayAppointments, next_appointments: nextAppointments, recent_diagnoses: diagnoses, active_admissions: admissions } = data;

  const todayLabel = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Doctor · Medical Examination and Treatment Officer',
      title: `Welcome, ${profile.doctor_name}`,
      description: `${esc(profile.specialization || 'Physician')} · ${esc(profile.dept_name)} · ${esc(todayLabel)}`,
      actions: `
        <a class="btn btn-outline" href="#/schedule">${icon('calendar', 16)} Full schedule</a>
        <a class="btn btn-primary" href="#/doctor-patients">${icon('users', 16)} My patients</a>`,
    })}

    <section class="stats-grid">
      ${statCard({
        iconName: 'calendar',
        label: 'Today’s clinic',
        value: formatNumber(stats.today_appointments),
        meta: `<strong>${formatNumber(stats.upcoming_appointments)}</strong> upcoming booking(s)`,
      })}
      ${statCard({
        iconName: 'users',
        label: 'Patients under care',
        value: formatNumber(stats.patients),
        meta: 'Distinct patients seen by you',
      })}
      ${statCard({
        iconName: 'file',
        label: 'Diagnoses recorded',
        value: formatNumber(stats.diagnoses),
        meta: `<strong>${formatNumber(stats.awaiting_records)}</strong> visit(s) awaiting notes`,
      })}
      ${statCard({
        iconName: 'bed',
        label: 'Inpatients',
        value: formatNumber(stats.active_admissions),
        meta: 'Active admissions assigned to you',
      })}
    </section>

    <section class="portal-grid">
      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Today’s schedule</h3>
            <p>${formatNumber(todayAppointments.length)} appointment(s) for ${esc(formatDate(todayISO()))}</p>
          </div>
          <a class="link" href="#/schedule">All bookings ${icon('chevron-right', 13)}</a>
        </header>
        <div class="dashboard-table-wrap">
          <table class="table-accent">
            <thead><tr><th>Time</th><th>Patient</th><th>Status</th><th>Record</th><th class="align-right">Action</th></tr></thead>
            <tbody>
              ${
                todayAppointments.length === 0
                  ? emptyRow(5, 'No appointments today', 'Use your full schedule to review upcoming bookings.')
                  : todayAppointments
                      .map((appointment) => {
                        const diagnosis = diagnosisFromAppointment(appointment);
                        return `
                          <tr>
                            <td>
                              <div class="date-cell">
                                ${dateTile(appointment.appoint_date)}
                                <div class="date-cell-copy">
                                  <strong>${esc(formatTime(appointment.appoint_time))}</strong>
                                  <span>${esc(weekday(appointment.appoint_date))}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div class="person">
                                ${avatar(appointment.patient_name, { size: 'sm' })}
                                <div class="person-copy">
                                  <span class="person-name">${esc(appointment.patient_name)}</span>
                                  <span class="person-sub">#${appointment.appointment_ID} · ${esc(appointment.patient_phone || '')}</span>
                                </div>
                              </div>
                            </td>
                            <td>${statusBadge(appointment.status)}</td>
                            <td>${diagnosis ? '<span class="badge badge-green"><span class="badge-dot"></span>Recorded</span>' : '<span class="badge badge-amber"><span class="badge-dot"></span>Pending</span>'}</td>
                            <td class="align-right">
                              <button type="button" class="btn btn-soft btn-sm" data-examine="${appointment.appointment_ID}">
                                ${diagnosis ? 'Edit record' : 'Examine'}
                              </button>
                            </td>
                          </tr>`;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Next appointments</h3>
            <p>Patients due in the coming days</p>
          </div>
          <a class="link" href="#/schedule">Schedule ${icon('chevron-right', 13)}</a>
        </header>
        <div class="portal-list">
          ${
            nextAppointments.length === 0
              ? emptyState({ iconName: 'calendar', title: 'No upcoming appointments', message: 'New bookings will appear here automatically.' })
              : nextAppointments
                  .map(
                    (appointment) => `
                      <div class="portal-list-item">
                        <span class="portal-list-icon">${icon('calendar', 18)}</span>
                        <span class="portal-list-copy">
                          <strong>${esc(appointment.patient_name)}</strong>
                          <span>${esc(formatDate(appointment.appoint_date))} · ${esc(formatTime(appointment.appoint_time))}</span>
                          <span>#${appointment.appointment_ID} · ${esc(appointment.status)}</span>
                        </span>
                        ${statusBadge(appointment.status)}
                      </div>`
                  )
                  .join('')
          }
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Recent diagnoses</h3>
            <p>Your latest clinical records</p>
          </div>
          <a class="link" href="#/doctor-records">Records ${icon('chevron-right', 13)}</a>
        </header>
        <div class="portal-list">
          ${
            diagnoses.length === 0
              ? emptyState({ iconName: 'file', title: 'No diagnoses recorded', message: 'Examine a patient to create your first record.' })
              : diagnoses
                  .map(
                    (diagnosis) => `
                      <button type="button" class="portal-list-item portal-list-button" data-open-diagnosis="${diagnosis.diagnosis_ID}">
                        <span class="portal-list-icon">${icon('file', 18)}</span>
                        <span class="portal-list-copy">
                          <strong>${esc(diagnosis.patient_name)} · ${esc(diagnosis.diagnosis)}</strong>
                          <span>${esc(formatDate(diagnosis.diagnosis_date))} · ${formatNumber(diagnosis.prescription_count)} medicine(s)</span>
                          <span>${esc(diagnosis.notes || 'No clinical notes')}</span>
                        </span>
                        ${icon('chevron-right', 15)}
                      </button>`
                  )
                  .join('')
          }
        </div>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Inpatients under your care</h3>
            <p>Admitted patients and their rooms</p>
          </div>
          <a class="link" href="#/doctor-admissions">Admissions ${icon('chevron-right', 13)}</a>
        </header>
        <div class="portal-list">
          ${
            admissions.length === 0
              ? emptyState({ iconName: 'bed', title: 'No active admissions', message: 'Patients you admit will be listed here.' })
              : admissions
                  .map(
                    (admission) => `
                      <a class="portal-list-item" href="#/doctor-patient?id=${admission.patient_ID}">
                        <span class="portal-list-icon">${icon('bed', 18)}</span>
                        <span class="portal-list-copy">
                          <strong>${esc(admission.patient_name)} · Room ${esc(admission.room_number)}</strong>
                          <span>${esc(admission.room_type)} · admitted ${esc(formatDate(admission.admit_date))}</span>
                          <span>${esc(formatMoney(admission.daily_rate))} / day · ${esc(admission.patient_phone || '')}</span>
                        </span>
                        ${icon('chevron-right', 15)}
                      </a>`
                  )
                  .join('')
          }
        </div>
      </article>
    </section>`;

  const appointmentsById = new Map(
    [...todayAppointments, ...nextAppointments].map((appointment) => [appointment.appointment_ID, appointment])
  );

  root.querySelectorAll('[data-examine]').forEach((button) => {
    button.addEventListener('click', () => {
      const appointment = appointmentsById.get(Number(button.dataset.examine)) ?? todayAppointments.find(
        (row) => Number(row.appointment_ID) === Number(button.dataset.examine)
      );
      if (!appointment) return;
      openDiagnosisForm({
        appointment,
        diagnosis: diagnosisFromAppointment(appointment),
        onSaved: () => renderDashboard(root),
      });
    });
  });

  root.querySelectorAll('[data-open-diagnosis]').forEach((button) => {
    button.addEventListener('click', () => {
      const diagnosis = diagnoses.find(
        (row) => Number(row.diagnosis_ID) === Number(button.dataset.openDiagnosis)
      );
      if (diagnosis) {
        openPrescriptionManager({
          diagnosis: {
            ...diagnosis,
            appointment_ID: diagnosis.appointment_ID,
            patient_name: diagnosis.patient_name,
          },
          onSaved: () => renderDashboard(root),
        });
      }
    });
  });
}

export async function renderSchedule(root) {
  const state = { scope: 'upcoming' };

  const load = async () =>
    (await api.get('portal.php', { action: 'appointments', scope: state.scope })).appointments ?? [];

  const paint = (appointments) => {
    rows.innerHTML =
      appointments.length === 0
        ? emptyRow(6, 'No appointments in this view', 'Switch scope or wait for new bookings.')
        : appointments
            .map((appointment) => {
              const diagnosis = diagnosisFromAppointment(appointment);
              return `
                <tr>
                  <td>
                    <div class="date-cell">
                      ${dateTile(appointment.appoint_date)}
                      <div class="date-cell-copy">
                        <strong>${esc(weekday(appointment.appoint_date))} · ${esc(formatTime(appointment.appoint_time))}</strong>
                        <span>${esc(formatDate(appointment.appoint_date))}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="person">
                      ${avatar(appointment.patient_name, { size: 'sm' })}
                      <div class="person-copy">
                        <span class="person-name">${esc(appointment.patient_name)}</span>
                        <span class="person-sub">#${appointment.patient_ID} · ${esc(appointment.patient_phone || '')}</span>
                      </div>
                    </div>
                  </td>
                  <td>${statusBadge(appointment.status)}</td>
                  <td>${diagnosis ? `<span class="strong-text">${esc(diagnosis.diagnosis)}</span><span class="person-sub">${esc(formatDate(diagnosis.diagnosis_date))}</span>` : '<span class="muted">Not recorded</span>'}</td>
                  <td class="nowrap">${diagnosis ? '<span class="badge badge-green"><span class="badge-dot"></span>Recorded</span>' : '<span class="badge badge-amber"><span class="badge-dot"></span>Pending</span>'}</td>
                  <td class="align-right">
                    <div class="row-actions">
                      <button type="button" class="btn btn-soft btn-sm" data-examine="${appointment.appointment_ID}">
                        ${diagnosis ? icon('edit', 13) : icon('file', 13)} ${diagnosis ? 'Edit record' : 'Examine'}
                      </button>
                      ${
                        diagnosis
                          ? `<button type="button" class="btn btn-outline btn-sm" data-medicines="${appointment.appointment_ID}">${icon('pill', 13)} Medicines</button>`
                          : ''
                      }
                      ${
                        appointment.status === 'Scheduled'
                          ? `<button type="button" class="btn btn-outline btn-sm" data-status="${appointment.appointment_ID}" data-status-value="No-Show">No-show</button>`
                          : ''
                      }
                    </div>
                  </td>
                </tr>`;
            })
            .join('');

    count.textContent = `${appointments.length} appointment(s)`;

    rows.querySelectorAll('[data-examine]').forEach((button) => {
      button.addEventListener('click', () => {
        const appointment = appointments.find(
          (row) => Number(row.appointment_ID) === Number(button.dataset.examine)
        );
        if (!appointment) return;
        openDiagnosisForm({
          appointment,
          diagnosis: diagnosisFromAppointment(appointment),
          onSaved: refresh,
        });
      });
    });

    rows.querySelectorAll('[data-medicines]').forEach((button) => {
      button.addEventListener('click', () => {
        const appointment = appointments.find(
          (row) => Number(row.appointment_ID) === Number(button.dataset.medicines)
        );
        if (!appointment) return;
        const diagnosis = diagnosisFromAppointment(appointment);
        if (!diagnosis) return;
        openPrescriptionManager({ diagnosis, onSaved: refresh });
      });
    });

    rows.querySelectorAll('[data-status]').forEach((button) => {
      button.addEventListener('click', async () => {
        const appointment = appointments.find(
          (row) => Number(row.appointment_ID) === Number(button.dataset.status)
        );
        if (!appointment) return;
        await setAppointmentStatus(appointment, button.dataset.statusValue);
        await refresh();
      });
    });
  };

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Clinical schedule',
      title: 'Appointment schedule',
      description: 'Review upcoming and past consultations, record examinations and manage visit outcomes.',
      actions: `<a class="btn btn-outline" href="#/doctor-patients">${icon('users', 16)} My patients</a>`,
    })}

    <section class="card table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <div class="segmented" role="tablist" aria-label="Appointment scope">
            <button type="button" class="segmented-btn is-active" data-scope="upcoming">Upcoming</button>
            <button type="button" class="segmented-btn" data-scope="past">Past</button>
            <button type="button" class="segmented-btn" data-scope="all">All</button>
          </div>
        </div>
        <div class="toolbar-right"><span class="muted" data-count></span></div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Date &amp; time</th><th>Patient</th><th>Status</th><th>Diagnosis</th><th>Record state</th><th class="align-right">Actions</th></tr></thead>
          <tbody data-rows></tbody>
        </table>
      </div>
    </section>`;

  const rows = root.querySelector('[data-rows]');
  const count = root.querySelector('[data-count]');

  const refresh = async () => {
    rows.innerHTML = `<tr><td colspan="6"><div class="boot-loader"><span class="spinner" style="--spinner-size:22px"></span><p>Loading schedule…</p></div></td></tr>`;
    try {
      paint(await load());
    } catch (error) {
      rows.innerHTML = `<tr><td colspan="6">${emptyState({ iconName: 'alert-circle', title: 'Could not load schedule', message: error.message })}</td></tr>`;
    }
  };

  root.querySelectorAll('[data-scope]').forEach((button) => {
    button.addEventListener('click', () => {
      state.scope = button.dataset.scope;
      root.querySelectorAll('[data-scope]').forEach((tab) => tab.classList.toggle('is-active', tab === button));
      refresh();
    });
  });

  await refresh();
}

export async function renderPatients(root, params) {
  const search = params.get('search') ?? '';
  const data = await api.get('portal.php', { action: 'patients', search });
  const patients = data.patients ?? [];

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient panel',
      title: 'My patients',
      description: 'Patients who have consulted you or been admitted under your care. Open a record to review history and examine.',
      actions: `<a class="btn btn-outline" href="#/schedule">${icon('calendar', 16)} Schedule</a>`,
    })}

    <section class="card table-card">
      <div class="table-toolbar">
        <form class="toolbar-left" data-patient-search>
          ${searchControl({ id: 'doctor-patient-search', placeholder: 'Search my patients…', value: search })}
        </form>
        <div class="toolbar-right"><span class="muted">${formatNumber(patients.length)} patient(s)</span></div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Patient</th><th>Age</th><th>Phone</th><th>Blood</th><th>Visits</th><th>Last visit</th><th>Status</th><th class="align-right">Actions</th></tr></thead>
          <tbody>
            ${
              patients.length === 0
                ? `<tr><td colspan="8">${emptyState({ iconName: 'users', title: 'No assigned patients', message: search ? 'No patient matches this search.' : 'Patients appear once they book with you.' })}</td></tr>`
                : patients
                    .map((patient) => {
                      const age = ageFromDate(patient.date_of_birth);
                      return `
                        <tr>
                          <td>
                            <div class="person">
                              ${avatar(patient.patient_name, { size: 'sm' })}
                              <div class="person-copy">
                                <span class="person-name">${esc(patient.patient_name)}</span>
                                <span class="person-sub">#${patient.patient_ID}</span>
                              </div>
                            </div>
                          </td>
                          <td>${age !== null ? `${age} yrs` : '—'}</td>
                          <td class="nowrap">${esc(patient.phone_number)}</td>
                          <td>${patient.blood_type ? `<span class="blood-chip">${esc(patient.blood_type)}</span>` : '—'}</td>
                          <td>${formatNumber(patient.visit_count)}</td>
                          <td class="nowrap">${patient.last_visit ? esc(formatDate(patient.last_visit)) : '—'}</td>
                          <td>${patient.is_admitted ? statusBadge('Admitted') : statusBadge('Outpatient')}${patient.current_room ? `<span class="person-sub">Room ${esc(patient.current_room)}</span>` : ''}</td>
                          <td class="align-right"><a class="btn btn-soft btn-sm" href="#/doctor-patient?id=${patient.patient_ID}">${icon('eye', 13)} Open</a></td>
                        </tr>`;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>`;

  root.querySelector('[data-patient-search]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = event.currentTarget.querySelector('input').value.trim();
    window.location.hash = value ? `#/doctor-patients?search=${encodeURIComponent(value)}` : '#/doctor-patients';
  });

  root.querySelector('#doctor-patient-search')?.addEventListener('input', (event) => {
    window.clearTimeout(root._patientTimer);
    root._patientTimer = window.setTimeout(() => {
      const value = event.target.value.trim();
      if (value.length === 1) return;
      window.location.hash = value ? `#/doctor-patients?search=${encodeURIComponent(value)}` : '#/doctor-patients';
    }, 420);
  });
}

export async function renderPatient(root, params) {
  const patientId = params.get('id');
  if (!patientId) {
    root.innerHTML = `<div class="card">${emptyState({ iconName: 'users', title: 'Patient not selected', message: 'Open a patient from your patient list.' })}</div>`;
    return;
  }

  let data;

  try {
    data = await api.get('portal.php', { action: 'patient', patient_ID: patientId });
  } catch (error) {
    root.innerHTML = `<div class="card">${emptyState({ iconName: 'alert-circle', title: 'Patient unavailable', message: error.message })}</div>`;
    return;
  }

  const { patient, visits, prescriptions, admissions } = data;
  const age = ageFromDate(patient.date_of_birth);

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Patient record',
      title: patient.patient_name,
      description: `Patient #${patient.patient_ID} · ${age !== null ? `${age} years` : 'Age not set'} · ${esc(patient.phone_number)}`,
      actions: `<a class="btn btn-outline" href="#/doctor-patients">${icon('chevron-left', 16)} Back to patients</a>`,
    })}

    <section class="profile-layout">
      <article class="card profile-summary">
        <div class="profile-summary-head">
          ${avatar(patient.patient_name, { size: 'lg' })}
          <div>
            <h3>${esc(patient.patient_name)}</h3>
            <p>#${patient.patient_ID}</p>
          </div>
        </div>
        <dl class="profile-facts">
          <div><dt>Gender</dt><dd>${esc(patient.gender || 'Not set')}</dd></div>
          <div><dt>Date of birth</dt><dd>${esc(patient.date_of_birth ? formatDate(patient.date_of_birth) : 'Not set')}</dd></div>
          <div><dt>Blood type</dt><dd>${patient.blood_type ? `<span class="blood-chip">${esc(patient.blood_type)}</span>` : 'Unknown'}</dd></div>
          <div><dt>Phone</dt><dd>${esc(patient.phone_number)}</dd></div>
          <div><dt>Address</dt><dd>${esc(patient.address || 'Not set')}</dd></div>
          <div><dt>Status</dt><dd>${patient.is_admitted ? statusBadge('Admitted') : statusBadge('Outpatient')}</dd></div>
        </dl>
        ${
          patient.current_room
            ? `<div class="admission-banner admission-banner-compact">
                <span class="admission-icon">${icon('bed', 19)}</span>
                <div><strong>Current room</strong><span>${esc(patient.current_room)}</span></div>
              </div>`
            : ''
        }
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Visit timeline</h3>
            <p>Examine pending visits or amend existing records</p>
          </div>
          <span class="muted">${formatNumber(visits.length)} visit(s)</span>
        </header>
        <div class="portal-history-body">
          ${
            visits.length === 0
              ? emptyState({ iconName: 'calendar', title: 'No visits yet', message: 'This patient has no consultations with you.' })
              : `<ol class="timeline">
                  ${visits
                    .map((visit) => {
                      const diagnosis = diagnosisFromAppointment(visit);
                      return `
                        <li class="timeline-item">
                          <span class="timeline-dot ${visit.diagnosis_ID ? 'is-recorded' : ''}"></span>
                          <div class="timeline-content">
                            <div class="timeline-head">
                              <div>
                                <strong>${esc(visit.diagnosis || 'Not yet examined')}</strong>
                                <span>${esc(formatDate(visit.appoint_date))} · ${esc(formatTime(visit.appoint_time))} · ${esc(visit.doctor_name)}</span>
                              </div>
                              ${statusBadge(visit.status)}
                            </div>
                            <p class="timeline-sub">${esc(visit.specialization || '')} · ${esc(visit.dept_name)}</p>
                            ${visit.notes ? `<p class="record-notes">${esc(visit.notes)}</p>` : ''}
                            ${
                              visit.medicines?.length
                                ? `<div class="timeline-meds">
                                    ${visit.medicines
                                      .map(
                                        (medicine) => `
                                          <span class="med-chip">${icon('pill', 13)} <span><strong>${esc(medicine.medicine_name)}</strong>${medicine.dose ? ` · ${esc(medicine.dose)}` : ''}${medicine.duration ? ` · ${medicine.duration} days` : ''}</span></span>`
                                      )
                                      .join('')}
                                  </div>`
                                : ''
                            }
                            <div class="timeline-actions">
                              <button type="button" class="btn btn-soft btn-sm" data-examine="${visit.appointment_ID}">
                                ${icon('file', 13)} ${diagnosis ? 'Edit diagnosis' : 'Examine patient'}
                              </button>
                              ${
                                diagnosis
                                  ? `<button type="button" class="btn btn-outline btn-sm" data-medicines="${visit.appointment_ID}">${icon('pill', 13)} Manage medicines</button>`
                                  : ''
                              }
                            </div>
                          </div>
                        </li>`;
                    })
                    .join('')}
                </ol>`
          }
        </div>
      </article>
    </section>

    <section class="portal-grid portal-grid-spaced">
      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Prescription history</h3>
            <p>All medicines prescribed to this patient</p>
          </div>
        </header>
        <div class="dashboard-table-wrap">
          <table class="table-accent">
            <thead><tr><th>Medicine</th><th>Diagnosis</th><th>Dose</th><th>Duration</th><th>Date</th></tr></thead>
            <tbody>
              ${
                prescriptions.length === 0
                  ? `<tr><td colspan="5">${emptyState({ iconName: 'pill', title: 'No prescriptions', message: 'Prescribe medicines from a diagnosis.' })}</td></tr>`
                  : prescriptions
                      .map(
                        (prescription) => `
                          <tr>
                            <td class="strong-text">${esc(prescription.medicine_name)}</td>
                            <td>${esc(prescription.diagnosis)}</td>
                            <td>${esc(prescription.dose || '—')}</td>
                            <td>${prescription.duration ? `${esc(prescription.duration)} days` : '—'}</td>
                            <td class="nowrap">${esc(formatDate(prescription.diagnosis_date))}</td>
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
            <h3>Admission history</h3>
            <p>Rooms and stays under your care</p>
          </div>
        </header>
        <div class="portal-list">
          ${
            admissions.length === 0
              ? emptyState({ iconName: 'bed', title: 'No admissions', message: 'This patient has no inpatient stays.' })
              : admissions
                  .map(
                    (admission) => `
                      <div class="portal-list-item">
                        <span class="portal-list-icon">${icon('bed', 18)}</span>
                        <span class="portal-list-copy">
                          <strong>Room ${esc(admission.room_number)} · ${esc(admission.room_type)}</strong>
                          <span>${esc(formatDate(admission.admit_date))} → ${admission.discharge_date ? esc(formatDate(admission.discharge_date)) : 'present'}</span>
                          <span>${esc(admission.stay_status)} · ${esc(formatMoney(admission.daily_rate))} / day</span>
                        </span>
                        ${statusBadge(admission.stay_status)}
                      </div>`
                  )
                  .join('')
          }
        </div>
      </article>
    </section>`;

  root.querySelectorAll('[data-examine]').forEach((button) => {
    button.addEventListener('click', () => {
      const visit = visits.find((row) => Number(row.appointment_ID) === Number(button.dataset.examine));
      if (!visit) return;
      openDiagnosisForm({
        appointment: { ...visit, patient_name: patient.patient_name },
        diagnosis: diagnosisFromAppointment(visit),
        onSaved: () => renderPatient(root, params),
      });
    });
  });

  root.querySelectorAll('[data-medicines]').forEach((button) => {
    button.addEventListener('click', () => {
      const visit = visits.find((row) => Number(row.appointment_ID) === Number(button.dataset.medicines));
      if (!visit) return;
      const diagnosis = diagnosisFromAppointment(visit);
      if (!diagnosis) return;
      openPrescriptionManager({
        diagnosis: { ...diagnosis, patient_name: patient.patient_name },
        onSaved: () => renderPatient(root, params),
      });
    });
  });
}

export async function renderRecords(root, params) {
  const search = params.get('search') ?? '';
  const data = await api.get('portal.php', { action: 'diagnoses', search });
  const diagnoses = data.diagnoses ?? [];

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Clinical records',
      title: 'Diagnoses & treatment',
      description: 'Every diagnosis you have recorded, with prescription counts and quick access to treatment plans.',
      actions: `<a class="btn btn-outline" href="#/schedule">${icon('calendar', 16)} Go to schedule</a>`,
    })}

    <section class="card table-card">
      <div class="table-toolbar">
        <form class="toolbar-left" data-record-search>
          ${searchControl({ id: 'record-search', placeholder: 'Search diagnosis, notes or patient…', value: search })}
        </form>
        <div class="toolbar-right"><span class="muted">${formatNumber(diagnoses.length)} record(s)</span></div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Patient</th><th>Diagnosis</th><th>Date</th><th>Visit status</th><th>Medicines</th><th class="align-right">Actions</th></tr></thead>
          <tbody>
            ${
              diagnoses.length === 0
                ? `<tr><td colspan="6">${emptyState({ iconName: 'file', title: 'No diagnosis records', message: search ? 'No record matches this search.' : 'Examine a patient from your schedule to create a record.' })}</td></tr>`
                : diagnoses
                    .map(
                      (diagnosis) => `
                        <tr>
                          <td>
                            <div class="person">
                              ${avatar(diagnosis.patient_name, { size: 'sm' })}
                              <div class="person-copy">
                                <span class="person-name">${esc(diagnosis.patient_name)}</span>
                                <span class="person-sub">#${diagnosis.patient_ID} · ${esc(diagnosis.patient_phone || '')}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span class="strong-text">${esc(diagnosis.diagnosis)}</span>
                            <span class="record-note-cell">${esc(diagnosis.notes || 'No notes')}</span>
                          </td>
                          <td class="nowrap">${esc(formatDate(diagnosis.diagnosis_date))}</td>
                          <td>${statusBadge(diagnosis.appointment_status)}</td>
                          <td>${formatNumber(diagnosis.prescription_count)}</td>
                          <td class="align-right">
                            <div class="row-actions">
                              <button type="button" class="btn btn-soft btn-sm" data-edit-diagnosis="${diagnosis.diagnosis_ID}">${icon('edit', 13)} Edit</button>
                              <button type="button" class="btn btn-outline btn-sm" data-manage-medicines="${diagnosis.diagnosis_ID}">${icon('pill', 13)} Medicines</button>
                            </div>
                          </td>
                        </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>`;

  root.querySelector('[data-record-search]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = event.currentTarget.querySelector('input').value.trim();
    window.location.hash = value ? `#/doctor-records?search=${encodeURIComponent(value)}` : '#/doctor-records';
  });

  root.querySelectorAll('[data-edit-diagnosis]').forEach((button) => {
    button.addEventListener('click', () => {
      const diagnosis = diagnoses.find(
        (row) => Number(row.diagnosis_ID) === Number(button.dataset.editDiagnosis)
      );
      if (!diagnosis) return;
      openDiagnosisForm({
        appointment: diagnosis,
        diagnosis: { ...diagnosis, patient_name: diagnosis.patient_name },
        onSaved: () => renderRecords(root, params),
      });
    });
  });

  root.querySelectorAll('[data-manage-medicines]').forEach((button) => {
    button.addEventListener('click', () => {
      const diagnosis = diagnoses.find(
        (row) => Number(row.diagnosis_ID) === Number(button.dataset.manageMedicines)
      );
      if (!diagnosis) return;
      openPrescriptionManager({ diagnosis, onSaved: () => renderRecords(root, params) });
    });
  });
}

export async function renderPrescriptions(root) {
  const data = await api.get('portal.php', { action: 'prescriptions' });
  const prescriptions = data.prescriptions ?? [];

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Treatment',
      title: 'Prescriptions written',
      description: 'All medicines you have prescribed, linked to diagnoses and patients.',
      actions: `<a class="btn btn-outline" href="#/doctor-records">${icon('file', 16)} Medical records</a>`,
    })}

    <section class="card table-card">
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Patient</th><th>Medicine</th><th>Dose</th><th>Duration</th><th>Diagnosis</th><th>Date</th></tr></thead>
          <tbody>
            ${
              prescriptions.length === 0
                ? `<tr><td colspan="6">${emptyState({ iconName: 'pill', title: 'No prescriptions written', message: 'Add medicines from a diagnosis in your records.' })}</td></tr>`
                : prescriptions
                    .map(
                      (prescription) => `
                        <tr>
                          <td>${esc(prescription.patient_name)}</td>
                          <td class="strong-text">${esc(prescription.medicine_name)}</td>
                          <td>${esc(prescription.dose || '—')}</td>
                          <td>${prescription.duration ? `${esc(prescription.duration)} days` : '—'}</td>
                          <td>${esc(prescription.diagnosis)}</td>
                          <td class="nowrap">${esc(formatDate(prescription.diagnosis_date))}</td>
                        </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>`;
}

export async function renderAdmissions(root) {
  const data = await api.get('portal.php', { action: 'admissions' });
  const admissions = data.admissions ?? [];

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Inpatient care',
      title: 'My admissions',
      description: 'Patients admitted under your care, their rooms and estimated stay costs.',
      actions: `<a class="btn btn-outline" href="#/doctor-patients">${icon('users', 16)} My patients</a>`,
    })}

    <section class="card table-card">
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Patient</th><th>Room</th><th>Admitted</th><th>Discharged</th><th>Nights</th><th>Daily rate</th><th>Status</th><th class="align-right">Estimated cost</th></tr></thead>
          <tbody>
            ${
              admissions.length === 0
                ? `<tr><td colspan="8">${emptyState({ iconName: 'bed', title: 'No admissions assigned', message: 'Patients admitted under your care will appear here.' })}</td></tr>`
                : admissions
                    .map(
                      (admission) => `
                        <tr>
                          <td>
                            <div class="person">
                              ${avatar(admission.patient_name, { size: 'sm' })}
                              <div class="person-copy">
                                <span class="person-name">${esc(admission.patient_name)}</span>
                                <span class="person-sub">#${admission.patient_ID} · ${esc(admission.patient_phone || '')}</span>
                              </div>
                            </div>
                          </td>
                          <td><span class="strong-text">${esc(admission.room_number)}</span><span class="person-sub">${esc(admission.room_type)}</span></td>
                          <td class="nowrap">${esc(formatDate(admission.admit_date))}</td>
                          <td class="nowrap">${admission.discharge_date ? esc(formatDate(admission.discharge_date)) : '—'}</td>
                          <td>${formatNumber(admission.nights)}</td>
                          <td>${esc(formatMoney(admission.daily_rate))}</td>
                          <td>${statusBadge(admission.stay_status)}</td>
                          <td class="align-right strong-text">${esc(formatMoney(admission.estimated_cost))}</td>
                        </tr>`
                    )
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>`;
}

export async function renderProfile(root) {
  const data = await api.get('portal.php', { action: 'profile' });
  const profile = data.profile;

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Clinician profile',
      title: profile.doctor_name,
      description: `${esc(profile.specialization || 'Physician')} · ${esc(profile.dept_name)}`,
      actions: `<a class="btn btn-outline" href="#/dashboard">${icon('dashboard', 16)} Dashboard</a>`,
    })}

    <section class="profile-layout">
      <article class="card profile-summary">
        <div class="profile-summary-head">
          ${avatar(profile.doctor_name, { size: 'lg' })}
          <div>
            <h3>${esc(profile.doctor_name)}</h3>
            <p>Doctor #${profile.doctor_ID}</p>
          </div>
        </div>
        <dl class="profile-facts">
          <div><dt>Specialization</dt><dd>${esc(profile.specialization || 'General practice')}</dd></div>
          <div><dt>Department</dt><dd>${esc(profile.dept_name)}</dd></div>
          <div><dt>Location</dt><dd>${esc(profile.dept_location || 'Hospital campus')}</dd></div>
          <div><dt>Department phone</dt><dd>${esc(profile.dept_phoneNumber || '—')}</dd></div>
          <div><dt>Direct phone</dt><dd>${esc(profile.phone_number || '—')}</dd></div>
          <div><dt>Email</dt><dd>${esc(profile.email || '—')}</dd></div>
        </dl>
      </article>

      <article class="card">
        <header class="panel-header">
          <div class="panel-title">
            <h3>Practice at a glance</h3>
            <p>Workload linked to your clinician ID</p>
          </div>
        </header>
        <div class="profile-metrics">
          <div class="profile-metric"><strong>${formatNumber(profile.appointment_count)}</strong><span>Total appointments</span></div>
          <div class="profile-metric"><strong>${formatNumber(profile.upcoming_count)}</strong><span>Upcoming visits</span></div>
          <div class="profile-metric"><strong>${formatNumber(profile.patient_count)}</strong><span>Patients treated</span></div>
          <div class="profile-metric"><strong>${formatNumber(profile.diagnosis_count)}</strong><span>Diagnoses recorded</span></div>
          <div class="profile-metric"><strong>${formatNumber(profile.active_admissions)}</strong><span>Active admissions</span></div>
        </div>
        <div class="portal-list">
          <a class="portal-list-item" href="#/schedule">
            <span class="portal-list-icon">${icon('calendar', 18)}</span>
            <span class="portal-list-copy"><strong>Appointment schedule</strong><span>Review bookings and record examinations</span></span>
            ${icon('chevron-right', 15)}
          </a>
          <a class="portal-list-item" href="#/doctor-patients">
            <span class="portal-list-icon">${icon('users', 18)}</span>
            <span class="portal-list-copy"><strong>Patient records</strong><span>Open histories, prescriptions and admissions</span></span>
            ${icon('chevron-right', 15)}
          </a>
        </div>
      </article>
    </section>`;
}
