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
  formatTime,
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
} from '../store.js';

const PAYMENT_STATUSES = ['Unpaid', 'Paid', 'Partial'];
const CHARGE_TYPES = [
  { value: 'appointment', label: 'Appointment consultation' },
  { value: 'admission', label: 'Admission / room stay' },
  { value: 'prescription', label: 'Prescription medicine' },
  { value: 'other', label: 'Other charge' },
];

function statusClass(status) {
  return String(status || '').toLowerCase().replace(/\s+/g, '-');
}

async function openBillForm({ bill = null, onSaved } = {}) {
  let lookups;
  try {
    lookups = await getLookups();
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const isEdit = Boolean(bill);
  const formId = 'bill-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit bill' : 'New bill',
    subtitle: isEdit
      ? `Update the bill date or payment status for bill #${bill.bill_ID}.`
      : 'Open a new invoice for a patient. Charges are added from the bill detail view.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        ${
          isEdit
            ? `<div class="field span-2">
                <label>Patient</label>
                <div class="readonly-box">
                  ${avatar(bill.patient_name, { size: 'sm' })}
                  <div>
                    <strong>${esc(bill.patient_name)}</strong>
                    <span>Bill #${bill.bill_ID} · ${esc(bill.patient_phone || '')}</span>
                  </div>
                </div>
              </div>`
            : `<div class="field span-2">
                <label for="bill_patient">Patient <span class="req">*</span></label>
                <select class="select" id="bill_patient" name="patient_ID" required>
                  ${orderOptions(lookups.patients, {
                    value: 'patient_ID',
                    label: patientOptionLabel,
                    selected: bill?.patient_ID ?? '',
                    placeholder: 'Select a patient…',
                  })}
                </select>
              </div>`
        }
        <div class="field">
          <label for="bill_date">Bill date <span class="req">*</span></label>
          <input class="input" id="bill_date" name="bill_date" type="date" value="${esc(bill?.bill_date ?? todayISO())}" required>
        </div>
        <div class="field">
          <label for="bill_status">Payment status</label>
          <select class="select" id="bill_status" name="payment_status">
            ${orderOptions(
              PAYMENT_STATUSES.map((status) => ({ status })),
              { value: 'status', label: 'status', selected: bill?.payment_status ?? 'Unpaid', placeholder: null }
            )}
          </select>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save bill' : 'Create bill',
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
        ? await api.put(`bills.php?id=${bill.bill_ID}`, payload)
        : await api.post('bills.php', payload);

      close();
      invalidateLookups();
      notifyDataChanged();
      toast(isEdit ? 'Bill updated.' : 'Bill created.');
      onSaved?.(response.bill);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

async function openBillItemForm({ bill, onSaved } = {}) {
  let options;
  try {
    options = await api.get('bills.php', { patient_id: bill.patient_ID, options: 1 });
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const formId = 'bill-item-form';
  const referenceSets = {
    appointment: (options.appointments ?? []).map((appointment) => ({
      id: appointment.appointment_ID,
      label: `#${appointment.appointment_ID} · ${appointment.appoint_date} ${String(appointment.appoint_time).slice(0, 5)} · ${appointment.doctor_name} · ${appointment.dept_name}`,
      price: '',
    })),
    admission: (options.admissions ?? []).map((admission) => ({
      id: admission.admission_ID,
      label: `#${admission.admission_ID} · Room ${admission.room_number} (${admission.room_type || 'General'}) · admitted ${admission.admit_date}`,
      price: admission.daily_rate,
    })),
    prescription: (options.prescriptions ?? []).map((prescription) => ({
      id: prescription.prescription_ID,
      label: `#${prescription.prescription_ID} · ${prescription.medicine_name} · ${prescription.diagnosis}`,
      price: prescription.medicine_price,
    })),
    other: [],
  };

  const { modal, close } = openModal({
    title: 'Add charge',
    subtitle: `Add a line item to bill #${bill.bill_ID} for ${bill.patient_name}.`,
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="charge_type">Charge type <span class="req">*</span></label>
          <select class="select" id="charge_type" name="charge_type" required>
            ${CHARGE_TYPES.map(
              (type) => `<option value="${type.value}">${esc(type.label)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="field span-2" id="charge_reference_field">
          <label for="charge_reference">Reference record <span class="req">*</span></label>
          <select class="select" id="charge_reference" name="reference_id" required></select>
          <p class="field-help" id="charge_reference_help"></p>
        </div>
        <div class="field">
          <label for="charge_price">Unit price (USD) <span class="req">*</span></label>
          <input class="input" id="charge_price" name="unit_price" type="number" min="0" step="0.01" placeholder="0.00" required>
        </div>
        <div class="field">
          <label for="charge_quantity">Quantity <span class="req">*</span></label>
          <input class="input" id="charge_quantity" name="quantity" type="number" min="1" step="1" value="1" required>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: 'Add charge',
    }),
  });

  const form = modal.querySelector('form');
  const typeSelect = form.querySelector('#charge_type');
  const referenceField = form.querySelector('#charge_reference_field');
  const referenceSelect = form.querySelector('#charge_reference');
  const referenceHelp = form.querySelector('#charge_reference_help');
  const priceInput = form.querySelector('#charge_price');

  const paintReferences = () => {
    const chargeType = typeSelect.value;
    const references = referenceSets[chargeType] ?? [];
    const other = chargeType === 'other';

    referenceField.hidden = other;
    referenceSelect.required = !other;

    if (other) {
      referenceSelect.innerHTML = '';
      referenceHelp.textContent = 'Use "Other" for services that are not linked to an appointment, admission or prescription.';
      return;
    }

    referenceSelect.innerHTML = references.length
      ? `<option value="">Select a reference…</option>${references
          .map(
            (reference) =>
              `<option value="${reference.id}">${esc(reference.label)}</option>`
          )
          .join('')}`
      : '<option value="">No records available for this patient</option>';

    referenceHelp.textContent = references.length
      ? 'Only records that belong to this patient can be charged.'
      : 'This patient has no records of this type. Choose another charge type.';
  };

  typeSelect.addEventListener('change', paintReferences);

  referenceSelect.addEventListener('change', () => {
    const chargeType = typeSelect.value;
    const references = referenceSets[chargeType] ?? [];
    const selected = references.find(
      (reference) => String(reference.id) === referenceSelect.value
    );
    if (selected?.price) {
      priceInput.value = Number(selected.price).toFixed(2);
    }
  });

  paintReferences();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[data-submit]');
    setButtonBusy(submit, true);

    try {
      const payload = formToObject(form);
      payload.bill_ID = bill.bill_ID;
      if (payload.charge_type === 'other') {
        payload.reference_id = null;
      }

      await api.post('bill_items.php', payload);
      close();
      notifyDataChanged();
      toast('Charge added to bill.');
      onSaved?.();
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

function openBillItemEditForm({ item, onSaved } = {}) {
  const formId = 'bill-item-edit-form';

  const { modal, close } = openModal({
    title: 'Edit charge',
    subtitle: `Update unit price or quantity for charge #${item.bill_item_ID}.`,
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <div class="readonly-box">
            <div>
              <strong>${esc(item.charge_label || 'Charge')}</strong>
              <span>Line item #${item.bill_item_ID}</span>
            </div>
          </div>
        </div>
        <div class="field">
          <label for="item_price">Unit price (USD) <span class="req">*</span></label>
          <input class="input" id="item_price" name="unit_price" type="number" min="0" step="0.01" value="${esc(item.unit_price)}" required>
        </div>
        <div class="field">
          <label for="item_quantity">Quantity <span class="req">*</span></label>
          <input class="input" id="item_quantity" name="quantity" type="number" min="1" step="1" value="${esc(item.quantity)}" required>
        </div>
      </form>`,
    footer: formFooter(formId, { submitLabel: 'Save charge' }),
  });

  const form = modal.querySelector('form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[data-submit]');
    setButtonBusy(submit, true);

    try {
      await api.put(`bill_items.php?id=${item.bill_item_ID}`, formToObject(form));
      close();
      notifyDataChanged();
      toast('Charge updated.');
      onSaved?.();
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

async function openBillDetail(billId, { onChanged } = {}) {
  let bill;
  try {
    bill = (await api.get('bills.php', { id: billId })).bill;
  } catch (error) {
    toast(error.message, 'error');
    return;
  }

  const { modal, close } = openModal({
    title: `Bill #${bill.bill_ID}`,
    subtitle: `${bill.patient_name} · ${formatDate(bill.bill_date)}`,
    size: 'xl',
    body: '',
    footer: '<span class="muted">Loading…</span>',
  });

  const body = modal.querySelector('.modal-body');
  const footer = modal.querySelector('.modal-footer');

  const paint = (current) => {
    body.innerHTML = `
      <div class="detail-hero">
        ${avatar(current.patient_name, { size: 'xl' })}
        <div class="detail-hero-copy">
          <h3>${esc(current.patient_name)}</h3>
          <p>${esc(current.patient_phone)} · ${esc(current.address || 'Address not on file')}</p>
        </div>
        <div class="detail-hero-badges">${statusBadge(current.payment_status)}</div>
      </div>

      <div class="bill-summary">
        <div class="bill-summary-copy">
          <h4>Invoice summary</h4>
          <p>Bill date ${esc(formatDate(current.bill_date))} · ${current.item_count} charge(s) · Patient #${current.patient_ID}</p>
        </div>
        <div class="bill-total">
          <span>Total amount</span>
          <strong>${esc(formatMoney(current.total))}</strong>
        </div>
      </div>

      <div class="bill-section-head">
        <h4>Charges</h4>
        <button type="button" class="btn btn-soft btn-sm" data-add-charge>${icon('plus', 13)} Add charge</button>
      </div>

      <div class="bill-items-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Charge</th><th>Unit price</th><th>Qty</th><th class="align-right">Line total</th><th class="align-right">Actions</th></tr></thead>
            <tbody>
              ${
                current.items.length === 0
                  ? `<tr><td colspan="5">${emptyState({
                      iconName: 'receipt',
                      title: 'No charges on this bill',
                      message: 'Add a consultation, admission or prescription charge to build the invoice.',
                      action: `<button type="button" class="btn btn-primary btn-sm" data-add-charge>${icon('plus', 14)} Add charge</button>`,
                    })}</td></tr>`
                  : current.items
                      .map(
                        (item) => `
                          <tr>
                            <td>
                              <span class="strong-text">${esc(item.charge_label)}</span>
                              <span class="person-sub">Item #${item.bill_item_ID}</span>
                            </td>
                            <td class="nowrap">${esc(formatMoney(item.unit_price))}</td>
                            <td>${esc(String(item.quantity))}</td>
                            <td class="align-right nowrap strong-text">${esc(formatMoney(item.line_total))}</td>
                            <td>
                              <div class="row-actions">
                                <button type="button" class="icon-btn icon-btn-sm" data-edit-charge="${item.bill_item_ID}" aria-label="Edit charge" title="Edit">${icon('edit', 15)}</button>
                                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-delete-charge="${item.bill_item_ID}" aria-label="Remove charge" title="Remove">${icon('trash', 15)}</button>
                              </div>
                            </td>
                          </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>`;

    footer.innerHTML = `
      <button type="button" class="btn btn-outline" data-close-modal>Close</button>
      <button type="button" class="btn btn-primary" data-edit-bill>${icon('edit', 16)} Edit bill</button>`;

    footer.querySelector('[data-close-modal]')?.addEventListener('click', close);
    footer.querySelector('[data-edit-bill]')?.addEventListener('click', () => {
      close();
      openBillForm({
        bill: current,
        onSaved: () => {
          onChanged?.();
        },
      });
    });

    body.querySelectorAll('[data-add-charge]').forEach((button) => {
      button.addEventListener('click', () =>
        openBillItemForm({
          bill: current,
          onSaved: async () => {
            await refresh();
            onChanged?.();
          },
        })
      );
    });

    body.querySelectorAll('[data-edit-charge]').forEach((button) => {
      button.addEventListener('click', () => {
        const item = current.items.find(
          (row) => String(row.bill_item_ID) === button.dataset.editCharge
        );
        if (!item) return;

        openBillItemEditForm({
          item,
          onSaved: async () => {
            await refresh();
            onChanged?.();
          },
        });
      });
    });

    body.querySelectorAll('[data-delete-charge]').forEach((button) => {
      button.addEventListener('click', async () => {
        const item = current.items.find(
          (row) => String(row.bill_item_ID) === button.dataset.deleteCharge
        );
        if (!item) return;

        const confirmed = await confirmDialog({
          title: 'Remove charge?',
          message: `Remove "${item.charge_label}" (${formatMoney(item.line_total)}) from this bill?`,
          confirmText: 'Remove charge',
        });
        if (!confirmed) return;

        try {
          await api.del(`bill_items.php?id=${item.bill_item_ID}`);
          toast('Charge removed.');
          await refresh();
          onChanged?.();
        } catch (error) {
          toast(error.message, 'error');
        }
      });
    });
  };

  const refresh = async () => {
    const data = await api.get('bills.php', { id: billId });
    bill = data.bill;
    paint(bill);
  };

  paint(bill);
}

export async function render(root) {
  const data = await api.get('bills.php', { limit: 500 });
  const state = {
    rows: data.bills ?? [],
    search: '',
    status: '',
  };

  const outstanding = state.rows
    .filter((bill) => bill.payment_status !== 'Paid')
    .reduce((sum, bill) => sum + Number(bill.total || 0), 0);

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Operations',
      title: 'Billing',
      description: `${formatMoney(outstanding)} outstanding across ${state.rows.filter((bill) => bill.payment_status !== 'Paid').length} open bill(s). Payment status can be changed directly in the table.`,
      actions: `<button type="button" class="btn btn-primary" data-new-bill>${icon('plus', 16)} New bill</button>`,
    })}

    <article class="card table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          ${searchControl({
            id: 'billSearch',
            placeholder: 'Search patient, phone or bill number…',
            label: 'Search bills',
          })}
          <select class="select" id="billStatus" aria-label="Filter by payment status">
            <option value="">All payment statuses</option>
            ${PAYMENT_STATUSES.map((status) => `<option value="${status}">${status}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-right">
          <span class="result-count" id="billCount">—</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Bill</th>
              <th>Patient</th>
              <th>Bill date</th>
              <th>Items</th>
              <th class="align-right">Total</th>
              <th>Payment</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="billRows"></tbody>
        </table>
      </div>

      <footer class="table-footer">
        <span>Totals include every charge line attached to the bill.</span>
        <span id="billUpdated"></span>
      </footer>
    </article>`;

  const tbody = root.querySelector('#billRows');
  const count = root.querySelector('#billCount');
  const searchInput = root.querySelector('#billSearch');
  const statusFilter = root.querySelector('#billStatus');

  const filtered = () => {
    const query = state.search.trim().toLowerCase();

    return state.rows.filter((bill) => {
      if (state.status && bill.payment_status !== state.status) return false;
      if (!query) return true;

      return [bill.patient_name, bill.patient_phone, bill.bill_ID]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  };

  const paint = () => {
    const rows = filtered();
    count.textContent = `${rows.length} of ${state.rows.length} bills`;
    root.querySelector('#billUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())}`;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7">${emptyState({
        iconName: 'receipt',
        title: state.rows.length === 0 ? 'No bills recorded' : 'No matching bills',
        message:
          state.rows.length === 0
            ? 'Create a bill to start charging consultations, admissions and medicines.'
            : 'Try a different search term or payment status.',
        action:
          state.rows.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-bill>${icon('plus', 14)} New bill</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-filters>Clear filters</button>',
      })}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map(
        (bill) => `
          <tr>
            <td class="nowrap">
              <span class="strong-text">#${bill.bill_ID}</span>
              <span class="person-sub">${bill.item_count} item(s)</span>
            </td>
            <td>
              <div class="person">
                ${avatar(bill.patient_name, { size: 'sm' })}
                <div class="person-copy">
                  <span class="person-name">${esc(bill.patient_name)}</span>
                  <span class="person-sub">${esc(bill.patient_phone)}</span>
                </div>
              </div>
            </td>
            <td class="nowrap">${esc(formatDate(bill.bill_date))}</td>
            <td><span class="count-pill">${Number(bill.item_count) || 0}</span></td>
            <td class="align-right nowrap strong-text">${esc(formatMoney(bill.total))}</td>
            <td>
              <select class="inline-select status-${statusClass(bill.payment_status)}" data-payment-id="${bill.bill_ID}" aria-label="Change payment status for bill ${bill.bill_ID}">
                ${PAYMENT_STATUSES.map(
                  (status) =>
                    `<option value="${status}"${status === bill.payment_status ? ' selected' : ''}>${status}</option>`
                ).join('')}
              </select>
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-btn-sm" data-action="view" data-id="${bill.bill_ID}" aria-label="View bill" title="View bill">${icon('eye', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${bill.bill_ID}" aria-label="Edit bill" title="Edit">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${bill.bill_ID}" aria-label="Delete bill" title="Delete">${icon('trash', 15)}</button>
              </div>
            </td>
          </tr>`
      )
      .join('');
  };

  const load = async () => {
    const refreshed = await api.get('bills.php', { limit: 500 });
    state.rows = refreshed.bills ?? [];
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

  root.addEventListener('change', async (event) => {
    const select = event.target.closest('[data-payment-id]');
    if (!select) return;

    const bill = state.rows.find(
      (row) => String(row.bill_ID) === select.dataset.paymentId
    );
    if (!bill) return;

    const previous = bill.payment_status;
    const next = select.value;
    if (previous === next) return;

    select.disabled = true;
    try {
      await api.put(`bills.php?id=${bill.bill_ID}`, { payment_status: next });
      bill.payment_status = next;
      select.className = `inline-select status-${statusClass(next)}`;
      toast(`Bill #${bill.bill_ID} marked ${next.toLowerCase()}.`);
      notifyDataChanged();
      await load();
    } catch (error) {
      select.value = previous;
      toast(error.message, 'error');
    } finally {
      select.disabled = false;
    }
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

    if (event.target.closest('[data-new-bill]')) {
      openBillForm({ onSaved: () => load() });
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    const bill = state.rows.find(
      (row) => String(row.bill_ID) === button.dataset.id
    );
    if (!bill) return;

    if (button.dataset.action === 'view') {
      openBillDetail(bill.bill_ID, { onChanged: () => load() });
      return;
    }

    if (button.dataset.action === 'edit') {
      openBillForm({
        bill: {
          ...bill,
          patient_phone: bill.patient_phone,
        },
        onSaved: () => load(),
      });
      return;
    }

    if (button.dataset.action === 'delete') {
      const confirmed = await confirmDialog({
        title: 'Delete bill?',
        message: `Delete bill #${bill.bill_ID} for ${bill.patient_name}? Bills that still contain charges cannot be deleted.`,
        confirmText: 'Delete bill',
      });
      if (!confirmed) return;

      try {
        await api.del(`bills.php?id=${bill.bill_ID}`);
        toast('Bill deleted.');
        notifyDataChanged();
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();
}
