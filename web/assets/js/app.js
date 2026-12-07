import { api } from './api.js';
import { icon, hydrateIcons, esc, avatar, debounce, closeAllModals, formatDate, formatTime } from './ui.js';
import * as dashboardView from './views/dashboard.js';
import * as patientsView from './views/patients.js';
import * as doctorsView from './views/doctors.js';
import * as appointmentsView from './views/appointments.js';
import * as admissionsView from './views/admissions.js';
import * as recordsView from './views/records.js';
import * as billingView from './views/billing.js';
import * as pharmacyView from './views/pharmacy.js';
import * as facilitiesView from './views/facilities.js';

const ROUTES = {
  dashboard: { title: 'Dashboard', view: dashboardView },
  patients: { title: 'Patients', view: patientsView },
  doctors: { title: 'Doctors', view: doctorsView },
  appointments: { title: 'Appointments', view: appointmentsView },
  admissions: { title: 'Admissions', view: admissionsView },
  records: { title: 'Medical Records', view: recordsView },
  billing: { title: 'Billing', view: billingView },
  pharmacy: { title: 'Pharmacy', view: pharmacyView },
  facilities: { title: 'Departments & Rooms', view: facilitiesView },
};

const page = document.getElementById('app');
const sidebar = document.getElementById('sidebar');
const sidebarScrim = document.getElementById('sidebarScrim');
const menuToggle = document.getElementById('menuToggle');
const navLinks = [...document.querySelectorAll('[data-route]')];
const dbChip = document.getElementById('dbChip');
const sidebarDbText = document.getElementById('sidebarDbText');
const searchWrap = document.getElementById('globalSearchWrap');
const searchForm = document.getElementById('globalSearchForm');
const searchInput = document.getElementById('globalSearch');
const searchResults = document.getElementById('searchResults');
const notificationsBtn = document.getElementById('notificationsBtn');
const notifPanel = document.getElementById('notifPanel');
const notifBadge = document.getElementById('notifBadge');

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

function setActiveNav(routeName) {
  navLinks.forEach((link) => {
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
  const { name, params } = parseHash();
  const routeName = ROUTES[name] ? name : 'dashboard';

  if (!ROUTES[name]) {
    window.history.replaceState(null, '', '#/dashboard');
  }

  const sequence = ++renderSequence;
  closeAllModals();
  setActiveNav(routeName);
  document.title = `${ROUTES[routeName].title} · Hospital Management System`;
  hideSearchResults();
  closeNotifications();
  closeSidebar();

  const container = document.createElement('div');
  container.className = 'route-view';
  container.innerHTML = `
    <div class="boot-loader">
      <span class="spinner" style="--spinner-size:26px"></span>
      <p>Loading ${esc(ROUTES[routeName].title.toLowerCase())}…</p>
    </div>`;
  page.replaceChildren(container);

  try {
    await ROUTES[routeName].view.render(container, params);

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

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    closeSidebar();
  });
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

async function performSearch(query) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    hideSearchResults();
    return;
  }

  const sequence = ++searchSequence;
  searchItems = [];
  searchActiveIndex = -1;
  showSearchHtml(`
    <div class="search-loading">
      <span class="spinner" style="--spinner-size:15px"></span>
      Searching patients, doctors and appointments…
    </div>`);

  try {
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
    if (query.length >= 2 || query.length === 1) {
      searchInput.value = '';
      hideSearchResults();
      navigate(`#/patients?search=${encodeURIComponent(query)}`);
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
  navigate(`#/patients?search=${encodeURIComponent(query)}`);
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
  try {
    const data = await api.get('notifications.php');
    renderNotifications(data);
  } catch {
    notifBadge.hidden = true;
  }
}

notificationsBtn.addEventListener('click', (event) => {
  event.stopPropagation();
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
   Boot
   -------------------------------------------------------------------------- */

document.addEventListener('hms:data-changed', () => {
  refreshNotifications();
  checkHealth();
});

window.addEventListener('hashchange', renderRoute);

if (!window.location.hash) {
  window.history.replaceState(null, '', '#/dashboard');
}

hydrateIcons(document);
setDbState('checking', 'Checking DB');
checkHealth();
refreshNotifications();
renderRoute();

window.setInterval(() => {
  if (document.visibilityState === 'visible') checkHealth();
}, 60000);
