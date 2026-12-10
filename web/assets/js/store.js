import { api } from './api.js';
import { esc } from './ui.js';

let lookupsPromise = null;
let sessionUser = null;

export function setSession(user) {
  sessionUser = user ?? null;
}

export function getSession() {
  return sessionUser;
}

export function clearSession() {
  sessionUser = null;
}

export function isStaff() {
  return sessionUser?.role === 'admin' || sessionUser?.role === 'receptionist';
}

export function isDoctor() {
  return sessionUser?.role === 'doctor';
}

/**
 * Lookup data (patients, doctors, departments, rooms, medicines and
 * appointment/diagnosis references) is shared by most forms. Cache it for the
 * lifetime of the tab and explicitly invalidate it after a mutation.
 */
export function getLookups({ refresh = false } = {}) {
  if (refresh) lookupsPromise = null;

  if (!lookupsPromise) {
    lookupsPromise = api.get('lookups.php').catch((error) => {
      lookupsPromise = null;
      throw error;
    });
  }

  return lookupsPromise;
}

export function invalidateLookups() {
  lookupsPromise = null;
}

export function notifyDataChanged(detail = {}) {
  document.dispatchEvent(new CustomEvent('hms:data-changed', { detail }));
}

export function orderOptions(
  items,
  { value, label, selected = '', placeholder = 'Select…', disabled = null }
) {
  const selectedValue = selected === null || selected === undefined ? '' : String(selected);
  const head = placeholder === null ? '' : `<option value="">${esc(placeholder)}</option>`;

  return (
    head +
    items
      .map((item) => {
        const itemValue = typeof value === 'function' ? value(item) : item[value];
        const itemLabel = typeof label === 'function' ? label(item) : item[label];
        const isDisabled = typeof disabled === 'function' ? disabled(item) : false;
        const isSelected = String(itemValue) === selectedValue;

        return `<option value="${esc(String(itemValue))}"${isSelected ? ' selected' : ''}${isDisabled ? ' disabled' : ''}>${esc(itemLabel)}</option>`;
      })
      .join('')
  );
}

export function patientOptionLabel(patient) {
  return `${patient.patient_name} · ${patient.phone_number}`;
}

export function doctorOptionLabel(doctor) {
  const suffix = doctor.specialization ? ` · ${doctor.specialization}` : '';
  return `${doctor.doctor_name}${suffix}`;
}

export function appointmentOptionLabel(appointment) {
  return `#${appointment.appointment_ID} · ${appointment.patient_name} · ${appointment.appoint_date} ${String(appointment.appoint_time).slice(0, 5)} · ${appointment.doctor_name}`;
}
