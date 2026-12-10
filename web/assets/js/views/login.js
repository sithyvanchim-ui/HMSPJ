import { api } from '../api.js';
import { icon, esc, hydrateIcons, setButtonBusy, showFormError, toast } from '../ui.js';

function demoLine(label, value) {
  return `<span class="auth-demo-line"><span>${esc(label)}</span><strong>${esc(value)}</strong></span>`;
}

export async function render(root, { onSignedIn } = {}) {
  let options = null;

  try {
    options = await api.get('auth.php', { action: 'options' });
  } catch {
    options = null;
  }

  const demoDoctor = options?.demo_doctor ?? null;

  root.innerHTML = `
    <div class="auth-screen">
      <section class="auth-hero">
        <div class="auth-hero-inner">
          <a class="auth-brand" href="#/dashboard" aria-label="Hospital Management System">
            <span class="brand-mark">${icon('plus', 22)}</span>
            <span class="brand-text">
              <strong>Hospital</strong>
              <small>Management System</small>
            </span>
          </a>

          <div class="auth-hero-copy">
            <p class="eyebrow">MediCore HMS</p>
            <h1>One hospital.<br>Two positions, connected.</h1>
            <p class="auth-hero-lead">
              A complete reception and clinical workspace built on the live HMS
              database — patients, appointments, records, admissions and billing in one place.
            </p>
          </div>

          <ul class="auth-benefits">
            <li>
              <span class="auth-benefit-icon">${icon('calendar', 18)}</span>
              <span><strong>Receptionist</strong> registers patients, coordinates appointments, allocates rooms and manages billing.</span>
            </li>
            <li>
              <span class="auth-benefit-icon">${icon('stethoscope', 18)}</span>
              <span><strong>Doctor</strong> examines patients, records diagnoses, prescribes medicines and monitors treatment.</span>
            </li>
          </ul>

          <p class="auth-footnote">
            ${icon('database', 14)}
            Demo environment · Live MySQL data · No real patient information
          </p>
        </div>
      </section>

      <section class="auth-panel">
        <div class="auth-card">
          <header class="auth-card-head">
            <p class="eyebrow">Secure demo access</p>
            <h2>Sign in to your workspace</h2>
            <p>Choose a position to continue. The receptionist workspace is a one-click demo; doctors sign in with their hospital record.</p>
          </header>

          <div class="auth-tabs" role="tablist" aria-label="Choose sign-in type">
            <button type="button" class="auth-tab is-active" data-auth-tab="receptionist" role="tab" aria-selected="true">
              ${icon('building', 16)} Receptionist
            </button>
            <button type="button" class="auth-tab" data-auth-tab="doctor" role="tab" aria-selected="false">
              ${icon('stethoscope', 16)} Doctor
            </button>
          </div>

          <div class="auth-pane" data-auth-pane="receptionist">
            <div class="auth-role-grid">
              <button type="button" class="auth-role-card" data-demo="receptionist">
                <span class="auth-role-icon">${icon('calendar', 21)}</span>
                <span>
                  <strong>Reception desk</strong>
                  <small>Patient Registration and Hospital Administration Officer · patients, appointments, rooms, admissions and billing</small>
                </span>
                ${icon('arrow-right', 16, 'auth-role-arrow')}
              </button>
            </div>
            <p class="auth-hint">${icon('info', 14)} The receptionist workspace is a shared demo account — no password is stored in the HMS schema.</p>
          </div>

          <div class="auth-pane" data-auth-pane="doctor" hidden>
            <div class="auth-position">
              <strong>Medical Examination and Treatment Officer</strong>
              <span>Examine patients, record diagnoses, prescribe medicines and coordinate treatment.</span>
            </div>

            <form class="auth-form" data-doctor-signin novalidate>
              <div class="field">
                <label for="doctor_id">Doctor ID</label>
                <input class="input" id="doctor_id" name="doctor_ID" type="number" min="1" inputmode="numeric"
                  value="${demoDoctor ? esc(demoDoctor.doctor_ID) : ''}" placeholder="e.g. 3" required>
              </div>
              <div class="field">
                <label for="doctor_email">Hospital email</label>
                <input class="input" id="doctor_email" name="email" type="email"
                  value="${demoDoctor ? esc(demoDoctor.email ?? '') : ''}" placeholder="name@hospital.com" required>
              </div>
              <button type="submit" class="btn btn-primary auth-submit">${icon('stethoscope', 16)} Sign in as doctor</button>
              ${
                demoDoctor
                  ? `<div class="auth-demo-box">
                      <p>${icon('check-circle', 15)} Demo clinician ready</p>
                      ${demoLine('Doctor', `${demoDoctor.doctor_name} · #${demoDoctor.doctor_ID}`)}
                      ${demoLine('Department', demoDoctor.dept_name)}
                      ${demoDoctor.email ? demoLine('Email', demoDoctor.email) : ''}
                      <button type="button" class="btn btn-soft btn-sm" data-demo="doctor">${icon('arrow-right', 14)} One-click demo sign in</button>
                    </div>`
                  : ''
              }
            </form>
          </div>

          <div class="auth-admin-row">
            <span>${icon('settings', 14)} System console</span>
            <button type="button" class="auth-admin-link" data-demo="admin">
              Administrator demo ${icon('arrow-right', 13)}
            </button>
          </div>

          <p class="auth-card-foot">${icon('database', 14)} Connected to the HMS MySQL database · <span data-auth-health>checking…</span></p>
        </div>
      </section>
    </div>`;

  hydrateIcons(root);

  const signIn = async (payload, button) => {
    const form = button.closest('form');
    form?.querySelector('[data-form-error]')?.setAttribute('hidden', '');
    setButtonBusy(button, true, 'Signing in…');
    try {
      const result = await api.post('auth.php', payload);
      toast(`Welcome, ${result.user.name}.`);
      onSignedIn?.(result.user);
    } catch (error) {
      if (form) showFormError(form, error);
      else toast(error.message, 'error');
    } finally {
      setButtonBusy(button, false);
    }
  };

  root.querySelectorAll('[data-auth-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      root.querySelectorAll('[data-auth-tab]').forEach((tab) => {
        const active = tab === button;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      root.querySelectorAll('[data-auth-pane]').forEach((pane) => {
        pane.hidden = pane.dataset.authPane !== button.dataset.authTab;
      });
    });
  });

  root.querySelector('[data-doctor-signin]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('[type="submit"]');
    const data = Object.fromEntries(new FormData(form));
    signIn({ action: 'login', role: 'doctor', doctor_ID: data.doctor_ID, email: data.email }, submit);
  });

  root.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', () => {
      signIn({ action: 'demo', role: button.dataset.demo }, button);
    });
  });

  const healthLabel = root.querySelector('[data-auth-health]');
  if (healthLabel) {
    try {
      const health = await api.health();
      healthLabel.textContent = `MySQL ${health.server_version} · PHP ${health.php_version}`;
    } catch {
      healthLabel.textContent = 'database unreachable';
    }
  }

  root.querySelector('input')?.focus({ preventScroll: true });
}
