import { api } from './api.js';
import { icon, hydrateIcons, esc, avatar, debounce, closeAllModals, formatDate, formatTime, toast } from './ui.js';
import { clearSession, getSession, isStaff, setSession } from './store.js';
import * as loginView from './views/login.js';
import * as dashboardView from './views/dashboard.js';
import * as patientsView from './views/patients.js';
import * as doctorsView from './views/doctors.js';
import * as appointmentsView from './views/appointments.js';
import * as admissionsView from './views/admissions.js';
import * as recordsView from './views/records.js';
import * as billingView from './views/billing.js';
import * as pharmacyView from './views/pharmacy.js';
import * as facilitiesView from './views/facilities.js';
import * as receptionView from './views/reception.js';
import * as doctorView from './views/doctor.js';

/* --------------------------------------------------------------------------
   Role-aware route & navigation config
   -------------------------------------------------------------------------- */

const ADMIN_ROUTES = {
  dashboard: { title: 'Dashboard', render: dashboardView.render },
  patients: { title: 'Patients', render: patientsView.render },
  doctors: { title: 'Doctors', render: doctorsView.render },
  appointments: { title: 'Appointments', render: appointmentsView.render },
  admissions: { title: 'Admissions', render: admissionsView.render },
  records: { title: 'Medical Records', render: recordsView.render },
  billing: { title: 'Billing', render: billingView.render },
  pharmacy: { title: 'Pharmacy', render: pharmacyView.render },
  facilities: { title: 'Departments & Rooms', render: facilitiesView.render },
};

const RECEPTIONIST_ROUTES = {
  dashboard: { title: 'Front Desk', render: receptionView.render },
  patients: { title: 'Patients', render: patientsView.render },
  doctors: { title: 'Doctors', render: doctorsView.render },
  appointments: { title: 'Appointments', render: appointmentsView.render },
  admissions: { title: 'Admissions', render: admissionsView.render },
  billing: { title: 'Billing', render: billingView.render },
  facilities: { title: 'Departments & Rooms', render: facilitiesView.render },
};

const DOCTOR_ROUTES = {
  dashboard: { title: 'Doctor Overview', render: doctorView.renderDashboard },
  schedule: { title: 'My Schedule', render: doctorView.renderSchedule },
  'doctor-patients': { title: 'My Patients', render: doctorView.renderPatients },
  'doctor-patient': { title: 'Patient Record', render: doctorView.renderPatient },
  'doctor-records': { title: 'Diagnoses & Treatment', render: doctorView.renderRecords },
  'doctor-prescriptions': { title: 'Prescriptions', render: doctorView.renderPrescriptions },
  'doctor-admissions': { title: 'Admissions', render: doctorView.renderAdmissions },
  'doctor-profile': { title: 'My Profile', render: doctorView.renderProfile },
};

const ROUTES_BY_ROLE = {
  admin: ADMIN_ROUTES,
  receptionist: RECEPTIONIST_ROUTES,
  doctor: DOCTOR_ROUTES,
};

const NAV_BY_ROLE = {
  admin: [
    { label: 'Overview', links: [{ route: 'dashboard', label: 'Dashboard', icon: 'dashboard' }] },
    {
      label: 'Patient care',
      links: [
        { route: 'patients', label: 'Patients', icon: 'users' },
        { route: 'doctors', label: 'Doctors', icon: 'stethoscope' },
        { route: 'appointments', label: 'Appointments', icon: 'calendar' },
        { route: 'admissions', label: 'Admissions', icon: 'bed' },
        { route: 'records', label: 'Medical Records', icon: 'file' },
      ],
    },
    {
      label: 'Operations',
      links: [
        { route: 'billing', label: 'Billing', icon: 'receipt' },
        { route: 'pharmacy', label: 'Pharmacy', icon: 'pill' },
        { route: 'facilities', label: 'Departments & Rooms', icon: 'building' },
      ],
    },
  ],
  receptionist: [
    { label: 'Reception', links: [{ route: 'dashboard', label: 'Front Desk', icon: 'dashboard' }] },
    {
      label: 'Patient flow',
      links: [
        { route: 'patients', label: 'Patients', icon: 'users' },
        { route: 'appointments', label: 'Appointments', icon: 'calendar' },
        { route: 'doctors', label: 'Doctor Schedules', icon: 'stethoscope' },
      ],
    },
    {
      label: 'Operations',
      links: [
        { route: 'admissions', label: 'Admissions & Beds', icon: 'bed' },
        { route: 'billing', label: 'Billing & Payments', icon: 'receipt' },
        { route: 'facilities', label: 'Rooms & Departments', icon: 'building' },
      ],
    },
  ],
  doctor: [
    {
      label: 'My clinic',
      links: [
        { route: 'dashboard', label: 'Clinic Overview', icon: 'dashboard' },
        { route: 'schedule', label: 'Appointment Schedule', icon: 'calendar' },
        { route: 'doctor-patients', label: 'My Patients', icon: 'users' },
      ],
    },
    {
      label: 'Clinical work',
      links: [
        { route: 'doctor-records', label: 'Diagnoses & Treatment', icon: 'file' },
        { route: 'doctor-prescriptions', label: 'Prescriptions', icon: 'pill' },
        { route: 'doctor-admissions', label: 'Admissions', icon: 'bed' },
      ],
    },
    {
      label: 'Account',
      links: [{ route: 'doctor-profile', label: 'My Profile', icon: 'user' }],
    },
  ],
};

const SEARCH_PLACEHOLDERS = {
  admin: 'Search patient records, doctors, appointments…',
  receptionist: 'Search patient records, doctors, appointments…',
  doctor: 'Search your patients by name, phone or blood type…',
};

const page = document.getElementById('app');
const sidebar = document.getElementById('sidebar');
const sidebarScrim = document.getElementById('sidebarScrim');
const menuToggle = document.getElementById('menuToggle');
const sidebarNav = document.getElementById('sidebarNav');
const dbChip = document.getElementById('dbChip');
const sidebarDbText = document.getElementById('sidebarDbText');
const searchWrap = document.getElementById('globalSearchWrap');
const searchForm = document.getElementById('globalSearchForm');
const searchInput = document.getElementById('globalSearch');
const searchResults = document.getElementById('searchResults');
const notificationsBtn = document.getElementById('notificationsBtn');
const notificationWrap = document.getElementById('notificationWrap');
const notifPanel = document.getElementById('notifPanel');
const notifBadge = document.getElementById('notifBadge');
const logoutBtn = document.getElementById('logoutBtn');
const profileAvatarWrap = document.getElementById('profileAvatarWrap');
const profileName = document.getElementById('profileName');
const profileRole = document.getElementById('profileRole');

let currentUser = null;
let renderSequence = 0;
let searchSequence = 0;
let searchItems = [];
let searchActiveIndex = -1;
let notifUnread = 0;

/* --------------------------------------------------------------------------
   Router
   -------------------------------------------------------------------------- */

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const name = (pathPart || 'dashboard').split('/')[0] || 'dashboard';

  return { name, params: new URLSearchParams(queryPart ?? '') };
}

function routesForCurrentUser() {
  return ROUTES_BY_ROLE[currentUser?.role] ?? {};
}

function setActiveNav(routeName) {
  sidebarNav.querySelectorAll('[data-route]').forEach((link) => {
    const active = link.dataset.route === routeName;
    link.classList.toggle('is-active', active);
    if (active) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function errorState(error) {
  return `
    <div class="error-state">
      <span class="error-state-icon">${icon('alert-circle', 27)}</span>
      <h3>Could not load this page</h3>
      <p>${esc(error?.message || 'An unexpected error occurred while talking to the hospital API.')}</p>
      <button type="button" class="btn btn-primary" data-retry>${icon('refresh', 16)} Try again</button>
    </div>`;
}

async function renderRoute() {
  if (!currentUser) return;

  const routes = routesForCurrentUser();
  const { name, params } = parseHash();
  const routeName = routes[name] ? name : 'dashboard';

  if (!routes[name]) {
    window.history.replaceState(null, '', '#/dashboard');
  }

  const route = routes[routeName];
  if (!route) return;

  const sequence = ++renderSequence;
  closeAllModals();
  setActiveNav(routeName);
  document.title = `${route.title} · Hospital Management System`;
  hideSearchResults();
  closeNotifications();
  closeSidebar();

  const container = document.createElement('div');
  container.className = 'route-view';
  container.innerHTML = `
    <div class="boot-loader">
      <span class="spinner" style="--spinner-size:26px"></span>
      <p>Loading ${esc(route.title.toLowerCase())}…</p>
    </div>`;
  page.replaceChildren(container);

  try {
    await route.render(container, params);

    if (!container.isConnected || sequence !== renderSequence) return;

    hydrateIcons(container);
    page.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  } catch (error) {
    if (!container.isConnected || sequence !== renderSequence) return;

    container.innerHTML = errorState(error);
    hydrateIcons(container);
    container.querySelector('[data-retry]')?.addEventListener('click', renderRoute);
  }
}

function navigate(href) {
  if (!href) return;
  if (window.location.hash === href) {
    renderRoute();
  } else {
    window.location.hash = href;
  }
}

/* --------------------------------------------------------------------------
   Role chrome
   -------------------------------------------------------------------------- */

function buildNavigation(role) {
  const groups = NAV_BY_ROLE[role] ?? [];

  sidebarNav.innerHTML = groups
    .map(
      (group) => `
        <p class="nav-label">${esc(group.label)}</p>
        ${group.links
          .map(
            (link) => `
              <a class="nav-link" href="#/${esc(link.route)}" data-route="${esc(link.route)}">
                <span class="nav-icon" data-icon="${esc(link.icon)}"></span>
                <span>${esc(link.label)}</span>
              </a>`
          )
          .join('')}`
    )
    .join('');

  hydrateIcons(sidebarNav);
}

function applyRoleChrome() {
  if (!currentUser) return;

  buildNavigation(currentUser.role);
  document.body.dataset.role = currentUser.role;

  profileAvatarWrap.innerHTML = avatar(currentUser.name, { size: 'md' });
  profileName.textContent = currentUser.name;
  profileRole.textContent = currentUser.subtitle || currentUser.role_label || currentUser.role;

  const staff = isStaff();
  notificationWrap.hidden = !staff;
  searchWrap.hidden = false;
  logoutBtn.hidden = false;

  searchInput.placeholder = SEARCH_PLACEHOLDERS[currentUser.role] ?? 'Search…';
  searchInput.setAttribute(
    'aria-label',
    currentUser.role === 'doctor' ? 'Search your patients' : 'Search hospital records'
  );

  if (!staff) {
    notifBadge.hidden = true;
    closeNotifications();
  }
}

/* --------------------------------------------------------------------------
   Authentication screens
   -------------------------------------------------------------------------- */

function showLogin() {
  currentUser = null;
  clearSession();
  document.body.classList.add('auth-mode');
  document.body.removeAttribute('data-role');
  logoutBtn.hidden = true;
  notificationWrap.hidden = true;
  hideSearchResults();
  closeNotifications();
  closeSidebar();

  document.title = 'Sign in · Hospital Management System';
  page.innerHTML = `
    <div class="boot-loader">
      <span class="spinner" style="--spinner-size:26px"></span>
      <p>Connecting to the hospital database…</p>
    </div>`;

  loginView
    .render(page, { onSignedIn: startApp })
    .catch((error) => {
      page.innerHTML = errorState(error);
      page.querySelector('[data-retry]')?.addEventListener('click', showLogin);
    })
    .finally(() => hydrateIcons(page));
}

function startApp(user) {
  currentUser = user;
  setSession(user);
  document.body.classList.remove('auth-mode');
  applyRoleChrome();

  const routes = routesForCurrentUser();
  const { name } = parseHash();
  if (!routes[name]) {
    window.history.replaceState(null, '', '#/dashboard');
  }

  renderRoute();
  refreshNotifications();
  hydrateIcons(document);
}

async function signOut() {
  try {
    await api.post('auth.php', { action: 'logout' });
  } catch {
    // The local session is cleared regardless so the UI cannot stay stuck.
  }

  if (window.location.hash !== '#/dashboard') {
    window.history.replaceState(null, '', '#/dashboard');
  }

  toast('You have signed out.');
  showLogin();
}

async function boot() {
  hydrateIcons(document);
  setDbState('checking', 'Checking DB');
  checkHealth();

  try {
    const data = await api.get('auth.php', { action: 'me' });
    if (data?.authenticated && data.user) {
      startApp(data.user);
      return;
    }
  } catch {
    // Fall through to the sign-in screen; it shows the database status.
  }

  showLogin();
}

/* --------------------------------------------------------------------------
   Mobile sidebar
   -------------------------------------------------------------------------- */

function openSidebar() {
  sidebar.classList.add('is-open');
  sidebarScrim.classList.add('is-visible');
  menuToggle.setAttribute('aria-expanded', 'true');
}

function closeSidebar() {
  sidebar.classList.remove('is-open');
  sidebarScrim.classList.remove('is-visible');
  menuToggle.setAttribute('aria-expanded', 'false');
}

menuToggle.addEventListener('click', () => {
  if (sidebar.classList.contains('is-open')) {
    closeSidebar();
  } else {
    openSidebar();
  }
});

sidebarScrim.addEventListener('click', closeSidebar);

sidebarNav.addEventListener('click', (event) => {
  if (event.target.closest('[data-route]')) closeSidebar();
});

/* --------------------------------------------------------------------------
   Database health
   -------------------------------------------------------------------------- */

function setDbState(state, text) {
  dbChip.classList.remove('is-checking', 'is-offline');
  const chipDot = dbChip.querySelector('.status-dot');
  chipDot?.classList.remove('status-dot-pending', 'is-offline');
  dbChip.classList.toggle('is-checking', state === 'checking');
  dbChip.classList.toggle('is-offline', state === 'offline');

  if (state === 'checking') chipDot?.classList.add('status-dot-pending');
  if (state === 'offline') chipDot?.classList.add('is-offline');

  dbChip.querySelector('span:last-child').textContent = text;

  sidebarDbText.innerHTML = `<span class="status-dot ${
    state === 'offline' ? 'is-offline' : state === 'checking' ? 'status-dot-pending' : ''
  }"></span>${esc(text)}`;
}

async function checkHealth() {
  setDbState('checking', 'Checking DB');

  try {
    const health = await api.health();
    setDbState('online', `MySQL ${health.server_version}`);
    dbChip.title = `Connected to ${health.database} · PHP ${health.php_version} · ${health.server_time}`;
  } catch {
    setDbState('offline', 'Database offline');
    dbChip.title = 'The API or MySQL database is not reachable.';
  }
}

dbChip.addEventListener('click', () => {
  checkHealth();
});

/* --------------------------------------------------------------------------
   Global search
   -------------------------------------------------------------------------- */

function hideSearchResults() {
  searchResults.hidden = true;
  searchResults.innerHTML = '';
  searchInput.setAttribute('aria-expanded', 'false');
  searchItems = [];
  searchActiveIndex = -1;
}

function showSearchHtml(html) {
  searchResults.innerHTML = html;
  searchResults.hidden = false;
  searchInput.setAttribute('aria-expanded', 'true');
}

function updateSearchActive() {
  searchResults.querySelectorAll('[data-search-index]').forEach((button) => {
    const index = Number(button.dataset.searchIndex);
    button.classList.toggle('is-active', index === searchActiveIndex);
  });

  if (searchActiveIndex >= 0) {
    searchResults
      .querySelector(`[data-search-index="${searchActiveIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }
}

function resultButton(item, index) {
  return `
    <button type="button" class="search-result" data-search-href="${esc(item.href)}" data-search-index="${index}">
      ${avatar(item.title, { size: 'sm' })}
      <span class="person-copy">
        <span class="person-name">${esc(item.title)}</span>
        <span class="person-sub">${esc(item.subtitle)}</span>
      </span>
      ${item.badge ? `<span class="soft-badge">${esc(item.badge)}</span>` : ''}
      <span class="search-result-chevron">${icon('chevron-right', 14)}</span>
    </button>`;
}

function searchEnterHref(query) {
  if (currentUser?.role === 'doctor') {
    return `#/doctor-patients?search=${encodeURIComponent(query)}`;
  }
  return `#/patients?search=${encodeURIComponent(query)}`;
}

async function performSearch(query) {
  const trimmed = query.trim();
  if (trimmed.length < 2 || !currentUser) {
    hideSearchResults();
    return;
  }

  const sequence = ++searchSequence;
  searchItems = [];
  searchActiveIndex = -1;
  showSearchHtml(`
    <div class="search-loading">
      <span class="spinner" style="--spinner-size:15px"></span>
      Searching ${currentUser.role === 'doctor' ? 'your patients' : 'patients, doctors and appointments'}…
    </div>`);

  try {
    if (currentUser.role === 'doctor') {
      const data = await api.get('portal.php', { action: 'patients', search: trimmed });
      if (sequence !== searchSequence) return;

      searchItems = (data.patients ?? []).map((patient) => ({
        title: patient.patient_name,
        subtitle: `${patient.phone_number} · ${patient.blood_type || 'Blood type unknown'}`,
        badge: 'My patient',
        href: `#/doctor-patient?id=${patient.patient_ID}`,
      }));

      if (searchItems.length === 0) {
        showSearchHtml(`<div class="search-empty">No of your patients match “${esc(trimmed)}”.</div>`);
        return;
      }

      showSearchHtml(`
        <p class="search-group-label">My patients</p>
        ${searchItems.map((item, index) => resultButton(item, index)).join('')}
        <div class="search-footer">Press Enter to search your patient panel for “${esc(trimmed)}”.</div>`);
    } else {
      const [patients, doctors, appointments] = await Promise.all([
        api.get('patients.php', { search: trimmed, limit: 5 }),
        api.get('doctors.php', { search: trimmed, limit: 5 }),
        api.get('appointments.php', { search: trimmed, limit: 5 }),
      ]);

      if (sequence !== searchSequence) return;

      const patientItems = (patients.patients ?? []).map((patient) => ({
        title: patient.patient_name,
        subtitle: `${patient.phone_number} · ${patient.gender || 'Gender not set'}${patient.blood_type ? ` · ${patient.blood_type}` : ''}`,
        badge: 'Patient',
        href: `#/patients?open=${patient.patient_ID}`,
      }));

      const doctorItems = (doctors.doctors ?? []).map((doctor) => ({
        title: doctor.doctor_name,
        subtitle: `${doctor.specialization || 'General practice'} · ${doctor.dept_name}`,
        badge: 'Doctor',
        href: `#/doctors?search=${encodeURIComponent(doctor.doctor_name)}`,
      }));

      const appointmentItems = (appointments.appointments ?? []).map((appointment) => ({
        title: appointment.patient_name,
        subtitle: `${appointment.doctor_name} · ${formatDate(appointment.appoint_date)} at ${formatTime(appointment.appoint_time)}`,
        badge: 'Appointment',
        href: `#/appointments?search=${encodeURIComponent(appointment.patient_name)}`,
      }));

      searchItems = [...patientItems, ...doctorItems, ...appointmentItems];

      if (searchItems.length === 0) {
        showSearchHtml(`
          <div class="search-empty">No patients, doctors or appointments match “${esc(trimmed)}”.</div>
          <div class="search-footer">Press Enter to search patient records for “${esc(trimmed)}”.</div>`);
        return;
      }

      const groups = [];

      if (patientItems.length > 0) {
        groups.push(`
          <p class="search-group-label">Patients</p>
          ${patientItems.map((item, index) => resultButton(item, index)).join('')}`);
      }

      if (doctorItems.length > 0) {
        groups.push(`
          <p class="search-group-label">Doctors</p>
          ${doctorItems
            .map((item, index) => resultButton(item, patientItems.length + index))
            .join('')}`);
      }

      if (appointmentItems.length > 0) {
        groups.push(`
          <p class="search-group-label">Appointments</p>
          ${appointmentItems
            .map((item, index) =>
              resultButton(item, patientItems.length + doctorItems.length + index)
            )
            .join('')}`);
      }

      showSearchHtml(`
        ${groups.join('')}
        <div class="search-footer">Press Enter to search all patient records for “${esc(trimmed)}”.</div>`);
    }

    searchResults.querySelectorAll('[data-search-href]').forEach((button) => {
      button.addEventListener('click', () => {
        const href = button.dataset.searchHref;
        searchInput.value = '';
        hideSearchResults();
        navigate(href);
      });
    });
  } catch {
    if (sequence !== searchSequence) return;
    showSearchHtml(`
      <div class="search-empty">Search is unavailable right now. Check the database connection.</div>`);
  }
}

const debouncedSearch = debounce((value) => performSearch(value), 240);

searchInput.addEventListener('input', () => {
  debouncedSearch(searchInput.value);
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    if (searchItems.length === 0) return;
    event.preventDefault();
    searchActiveIndex = (searchActiveIndex + 1) % searchItems.length;
    updateSearchActive();
    return;
  }

  if (event.key === 'ArrowUp') {
    if (searchItems.length === 0) return;
    event.preventDefault();
    searchActiveIndex =
      (searchActiveIndex - 1 + searchItems.length) % searchItems.length;
    updateSearchActive();
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();

    if (searchActiveIndex >= 0 && searchItems[searchActiveIndex]) {
      const item = searchItems[searchActiveIndex];
      searchInput.value = '';
      hideSearchResults();
      navigate(item.href);
      return;
    }

    const query = searchInput.value.trim();
    if (query.length >= 1) {
      searchInput.value = '';
      hideSearchResults();
      navigate(searchEnterHref(query));
    }
    return;
  }

  if (event.key === 'Escape') {
    hideSearchResults();
    searchInput.blur();
  }
});

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;
  searchInput.value = '';
  hideSearchResults();
  navigate(searchEnterHref(query));
});

searchInput.addEventListener('focus', () => {
  if (searchInput.value.trim().length >= 2 && searchItems.length > 0 && searchResults.hidden) {
    searchResults.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  }
});

document.addEventListener('click', (event) => {
  if (!searchWrap.contains(event.target)) hideSearchResults();
});

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchInput.focus();
    searchInput.select();
  }

  if (event.key === 'Escape') {
    closeSidebar();
  }
});

/* --------------------------------------------------------------------------
   Notifications
   -------------------------------------------------------------------------- */

function closeNotifications() {
  notifPanel.hidden = true;
  notificationsBtn.setAttribute('aria-expanded', 'false');
}

function notificationIcon(type) {
  if (type === 'warning') return icon('alert-triangle', 16);
  if (type === 'danger') return icon('alert-circle', 16);
  if (type === 'success') return icon('check-circle', 16);
  return icon('info', 16);
}

function renderNotifications(data) {
  const notifications = data.notifications ?? [];
  notifUnread = Number(data.unread) || 0;

  notifBadge.hidden = notifUnread === 0;
  notifBadge.textContent = notifUnread > 9 ? '9+' : String(notifUnread);

  const items = notifications
    .map((notification) => {
      const content = `
        <span class="notif-icon notif-icon-${esc(notification.type)}">${notificationIcon(notification.type)}</span>
        <span class="notif-copy">
          <strong>${esc(notification.title)}</strong>
          <p>${esc(notification.message)}</p>
        </span>`;

      return notification.href
        ? `<a class="notif-item" href="${esc(notification.href)}">${content}</a>`
        : `<div class="notif-item">${content}</div>`;
    })
    .join('');

  notifPanel.innerHTML = `
    <div class="notif-head">
      <strong>Notifications</strong>
      <span>${notifUnread} requiring attention</span>
    </div>
    ${items}
    <div class="notif-foot">Live alerts from the hospital database</div>`;

  notifPanel.querySelectorAll('a.notif-item').forEach((link) => {
    link.addEventListener('click', closeNotifications);
  });
}

async function refreshNotifications() {
  if (!isStaff()) {
    notifBadge.hidden = true;
    return;
  }

  try {
    const data = await api.get('notifications.php');
    renderNotifications(data);
  } catch {
    notifBadge.hidden = true;
  }
}

notificationsBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  if (!isStaff()) return;
  const willOpen = notifPanel.hidden;

  if (willOpen) {
    notifPanel.hidden = false;
    notificationsBtn.setAttribute('aria-expanded', 'true');
    refreshNotifications();
  } else {
    closeNotifications();
  }
});

notifPanel.addEventListener('click', (event) => {
  event.stopPropagation();
});

document.addEventListener('click', (event) => {
  if (!notifPanel.contains(event.target) && !notificationsBtn.contains(event.target)) {
    closeNotifications();
  }
});

/* --------------------------------------------------------------------------
   Session events & boot
   -------------------------------------------------------------------------- */

logoutBtn.addEventListener('click', signOut);

document.addEventListener('hms:data-changed', () => {
  if (isStaff()) refreshNotifications();
  checkHealth();
});

document.addEventListener('hms:session-updated', () => {
  if (currentUser) {
    const session = getSession();
    if (session) currentUser = session;
    applyRoleChrome();
  }
});

document.addEventListener('hms:unauthorized', () => {
  if (!currentUser) return;
  currentUser = null;
  clearSession();
  toast('Your session expired. Please sign in again.', 'error');
  showLogin();
});

window.addEventListener('hashchange', renderRoute);

hydrateIcons(document);
boot();

window.setInterval(() => {
  if (document.visibilityState === 'visible') checkHealth();
}, 60000);
