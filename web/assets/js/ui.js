const ICONS = {
  dashboard:
    '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/>',
  users:
    '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user:
    '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  stethoscope:
    '<path d="M4 3v6a5 5 0 0 0 10 0V3"/><path d="M4 3H2.5M14 3h1.5"/><path d="M9 14v3a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="13" r="2"/>',
  calendar:
    '<rect x="3" y="4" width="18" height="18" rx="2.5"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  bed:
    '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M2 16h20"/><path d="M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/><path d="M2 20h20"/>',
  receipt:
    '<path d="M5 3h14v18l-2.5-1.6L14 21l-2-1.6L10 21l-2.5-1.6L5 21V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  pill:
    '<path d="M10.5 20.5 3.5 13.5a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7Z"/><path d="m8.5 8.5 7 7"/>',
  file:
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>',
  building:
    '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h1M12 6h1M16 6h1M8 10h1M12 10h1M16 10h1M8 14h1M12 14h1M16 14h1"/>',
  search:
    '<circle cx="11" cy="11" r="7.5"/><line x1="21" y1="21" x2="16.7" y2="16.7"/>',
  bell:
    '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash:
    '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off':
    '<path d="M17.94 17.94A10.1 10.1 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
  'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
  'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
  'chevron-left': '<polyline points="15 18 9 12 15 6"/>',
  'arrow-right': '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  'arrow-up-right': '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  'check-circle':
    '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><polyline points="22 4 12 14.01 9 11.01"/>',
  'alert-triangle':
    '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  'alert-circle':
    '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  refresh:
    '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7a2 2 0 0 1 1.7 2.05Z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2.5 6 12 13 21.5 6"/>',
  'map-pin': '<path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="3"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  'credit-card': '<rect x="2" y="5" width="20" height="14" rx="2.5"/><line x1="2" y1="10" x2="22" y2="10"/>',
  database:
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/>',
  'user-plus':
    '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="17" y1="11" x2="23" y2="11"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  'more-horizontal': '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.65 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  inbox:
    '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.5 4.2 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-7.8A2 2 0 0 0 16.7 3H7.3a2 2 0 0 0-1.8 1.2Z"/>',
  download:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="3" x2="12" y2="15"/>',
};

export function icon(name, size = 18, className = '') {
  const content = ICONS[name] || ICONS.info;
  return `<svg class="icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${content}</svg>`;
}

export function hydrateIcons(scope = document) {
  scope.querySelectorAll('[data-icon]').forEach((element) => {
    const size = Number(element.dataset.size || 19);
    element.innerHTML = icon(element.dataset.icon, size);
  });
}

export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;

  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;

  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function formatDate(value, options = {}) {
  const date = parseDate(value);
  if (!date || Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatDateShort(value) {
  return formatDate(value, { year: undefined });
}

export function formatTime(value) {
  if (!value) return '—';
  const parts = String(value).split(':');
  const hour = Number(parts[0]);
  const minute = Number(parts[1] ?? 0);
  if (Number.isNaN(hour)) return '—';

  const date = new Date(2000, 0, 1, hour, minute);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatDateTime(dateValue, timeValue) {
  if (!dateValue) return '—';
  return `${formatDateShort(dateValue)} · ${formatTime(timeValue)}`;
}

export function formatMoney(value) {
  const number = Number(value);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(number) ? number : 0);
}

export function formatNumber(value) {
  const number = Number(value);
  return new Intl.NumberFormat('en-US').format(Number.isFinite(number) ? number : 0);
}

export function ageFromDate(dateValue) {
  const date = parseDate(dateValue);
  if (!date) return null;

  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const month = today.getMonth() - date.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < date.getDate())) age -= 1;

  return age >= 0 ? age : null;
}

export function todayISO() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function initials(name) {
  const words = String(name || '')
    .replace(/^(dr|mr|mrs|ms|miss|prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return '—';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

const AVATAR_VARIANTS = ['blue', 'green', 'violet', 'amber', 'teal', 'rose'];

function hashString(value) {
  return String(value).split('').reduce((hash, char) => ((hash << 5) - hash + char.charCodeAt(0)) | 0, 0);
}

export function avatar(name, { size = 'md', className = '' } = {}) {
  const variant = AVATAR_VARIANTS[Math.abs(hashString(String(name))) % AVATAR_VARIANTS.length];
  return `<span class="avatar avatar-${size} avatar-${variant} ${className}" aria-hidden="true">${esc(initials(name))}</span>`;
}

const STATUS_VARIANTS = {
  scheduled: 'blue',
  completed: 'green',
  cancelled: 'red',
  'no-show': 'amber',
  paid: 'green',
  unpaid: 'red',
  partial: 'amber',
  admitted: 'blue',
  discharged: 'gray',
  outpatient: 'gray',
  available: 'green',
  full: 'red',
  'in stock': 'green',
  'low stock': 'amber',
  'out of stock': 'red',
  active: 'green',
  inactive: 'gray',
};

export function statusBadge(status, { dot = true } = {}) {
  if (!status) return '<span class="muted">—</span>';
  const key = String(status).toLowerCase();
  const variant = STATUS_VARIANTS[key] || 'gray';
  return `<span class="badge badge-${variant}">${dot ? '<span class="badge-dot"></span>' : ''}${esc(status)}</span>`;
}

export function stockLabel(stock) {
  if (Number(stock) <= 0) return 'Out of stock';
  if (Number(stock) <= 100) return 'Low stock';
  return 'In stock';
}

export function pageHeader({ eyebrow = '', title, description = '', actions = '' }) {
  return `
    <div class="page-heading">
      <div class="page-heading-copy">
        ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}
        <h2>${esc(title)}</h2>
        ${description ? `<p class="page-subtitle">${description}</p>` : ''}
      </div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </div>`;
}

export function searchControl({ id, placeholder = 'Search…', value = '', label = 'Search' }) {
  return `
    <label class="search-control toolbar-search" for="${esc(id)}">
      ${icon('search', 18)}
      <input type="search" id="${esc(id)}" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off" aria-label="${esc(label)}">
    </label>`;
}

export function formFooter(formId, { submitLabel = 'Save changes', cancelLabel = 'Cancel', tone = 'primary' } = {}) {
  return `
    <button type="button" class="btn btn-outline" data-close-modal>${esc(cancelLabel)}</button>
    <button type="submit" form="${esc(formId)}" class="btn btn-${tone}" data-submit>${esc(submitLabel)}</button>`;
}

export function emptyState({ iconName = 'inbox', title = 'Nothing here yet', message = '', action = '' } = {}) {
  return `
    <div class="empty-state">
      <span class="empty-state-icon">${icon(iconName, 26)}</span>
      <h4>${esc(title)}</h4>
      ${message ? `<p>${esc(message)}</p>` : ''}
      ${action ? `<div class="empty-action">${action}</div>` : ''}
    </div>`;
}

export function skeletonTable(rows = 6, cols = 6) {
  const widths = ['42%', '70%', '54%', '38%', '62%', '48%', '58%'];
  return `
    <div class="skeleton-table" role="status" aria-label="Loading data" style="--cols:${cols}">
      ${Array.from({ length: rows }, (_, rowIndex) => `
        <div class="skeleton-row">
          ${Array.from({ length: cols }, (_, colIndex) => `
            <span class="skeleton-cell" style="--w:${widths[(rowIndex + colIndex) % widths.length]}"></span>`).join('')}
        </div>`).join('')}
    </div>`;
}

export function spinner(size = 16) {
  return `<span class="spinner" style="--spinner-size:${size}px" aria-hidden="true"></span>`;
}

export function setButtonBusy(button, busy, label = 'Saving…') {
  if (!button) return;

  if (busy) {
    if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `${spinner(15)}<span>${esc(label)}</span>`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}

export function formToObject(form) {
  const data = {};
  new FormData(form).forEach((value, key) => {
    data[key] = typeof value === 'string' ? value.trim() : value;
  });
  return data;
}

export function showFormError(form, error) {
  const message = typeof error === 'string' ? error : error?.message || 'Something went wrong.';

  let box = form.querySelector('[data-form-error]');
  if (!box) {
    box = document.createElement('div');
    box.className = 'form-error';
    box.dataset.formError = '';
    form.prepend(box);
  }

  box.textContent = message;
  box.hidden = false;
  form.querySelectorAll('.is-invalid').forEach((field) => field.classList.remove('is-invalid'));

  let firstInvalid = null;
  if (error && typeof error === 'object' && error.details) {
    Object.keys(error.details).forEach((name) => {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLElement) {
        field.classList.add('is-invalid');
        if (!firstInvalid) firstInvalid = field;
      }
    });
  }

  if (firstInvalid) firstInvalid.focus();
  form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export function debounce(callback, delay = 260) {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(...args), delay);
  };
}

export function toast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const iconName = type === 'success' ? 'check-circle' : type === 'error' ? 'alert-circle' : 'info';
  const element = document.createElement('div');
  element.className = `toast toast-${type}`;
  element.innerHTML = `
    <span class="toast-icon">${icon(iconName, 18)}</span>
    <span class="toast-message">${esc(message)}</span>
    <button type="button" class="toast-close" aria-label="Dismiss notification">${icon('x', 14)}</button>`;

  const remove = () => {
    element.classList.add('is-leaving');
    window.setTimeout(() => element.remove(), 180);
  };

  element.querySelector('.toast-close')?.addEventListener('click', remove);
  root.appendChild(element);
  window.setTimeout(remove, 4600);
}

let modalCounter = 0;
const modalClosers = new Set();

function syncBodyScroll() {
  document.body.classList.toggle('modal-open', document.querySelectorAll('.modal-layer').length > 0);
}

export function openModal({ title, subtitle = '', body = '', footer = '', size = 'md', onClose }) {
  const root = document.getElementById('modal-root');
  const layer = document.createElement('div');
  const titleId = `modal-title-${++modalCounter}`;
  layer.className = 'modal-layer';
  layer.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop></div>
    <section class="modal modal-${size}" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1">
      <header class="modal-header">
        <div class="modal-heading">
          <h3 id="${titleId}">${esc(title)}</h3>
          ${subtitle ? `<p>${subtitle}</p>` : ''}
        </div>
        <button type="button" class="icon-btn modal-close" aria-label="Close dialog">${icon('x', 18)}</button>
      </header>
      <div class="modal-body">${body}</div>
      ${footer ? `<footer class="modal-footer">${footer}</footer>` : ''}
    </section>`;

  root.appendChild(layer);
  syncBodyScroll();

  const modal = layer.querySelector('.modal');
  const previouslyFocused = document.activeElement;
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    modalClosers.delete(close);
    document.removeEventListener('keydown', onKeydown);
    layer.classList.remove('is-visible');
    layer.classList.add('is-closing');
    window.setTimeout(() => {
      layer.remove();
      syncBodyScroll();
      if (typeof onClose === 'function') onClose();
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus?.({ preventScroll: true });
      }
    }, 170);
  };

  const onKeydown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = [...modal.querySelectorAll(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter((element) => element.offsetParent !== null);

    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  layer.querySelector('.modal-close')?.addEventListener('click', close);
  layer.querySelector('[data-modal-backdrop]')?.addEventListener('click', close);
  layer.querySelectorAll('[data-close-modal]').forEach((button) => button.addEventListener('click', close));
  document.addEventListener('keydown', onKeydown);
  modalClosers.add(close);

  requestAnimationFrame(() => {
    layer.classList.add('is-visible');
    modal.focus({ preventScroll: true });
    const firstField = modal.querySelector('input:not([type="hidden"]), select, textarea, .btn-primary');
    if (firstField) {
      window.setTimeout(() => firstField.focus({ preventScroll: true }), 90);
    }
  });

  return { layer, modal, close };
}

export function closeAllModals() {
  [...modalClosers].forEach((close) => close());
}

export function confirmDialog({
  title = 'Delete this record?',
  message = 'This action cannot be undone.',
  confirmText = 'Delete',
  cancelText = 'Cancel',
  tone = 'danger',
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const { layer, close } = openModal({
      title,
      size: 'sm',
      body: `
        <div class="confirm-body">
          <span class="confirm-icon ${tone === 'danger' ? 'confirm-icon-danger' : 'confirm-icon-info'}">
            ${icon(tone === 'danger' ? 'alert-triangle' : 'info', 24)}
          </span>
          <p>${esc(message)}</p>
        </div>`,
      footer: `
        <button type="button" class="btn btn-outline" data-close-modal>${esc(cancelText)}</button>
        <button type="button" class="btn btn-${tone === 'danger' ? 'danger' : 'primary'}" data-confirm>${esc(confirmText)}</button>`,
      onClose: () => settle(false),
    });

    layer.querySelector('[data-confirm]')?.addEventListener('click', () => {
      settle(true);
      close();
    });
  });
}
