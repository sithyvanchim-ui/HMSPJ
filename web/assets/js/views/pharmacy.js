import { api } from '../api.js';
import {
  icon,
  esc,
  pageHeader,
  searchControl,
  statusBadge,
  stockLabel,
  emptyState,
  openModal,
  formFooter,
  formToObject,
  setButtonBusy,
  showFormError,
  formatMoney,
  formatNumber,
  toast,
  confirmDialog,
} from '../ui.js';
import { invalidateLookups, notifyDataChanged } from '../store.js';

const LOW_STOCK_THRESHOLD = 100;

function openMedicineForm({ medicine = null, onSaved } = {}) {
  const isEdit = Boolean(medicine);
  const formId = 'medicine-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit medicine' : 'New medicine',
    subtitle: isEdit
      ? `Update pricing and stock for ${medicine.name}.`
      : 'Add a medicine to the pharmacy inventory.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="medicine_name">Medicine name <span class="req">*</span></label>
          <input class="input" id="medicine_name" name="name" value="${esc(medicine?.name ?? '')}" placeholder="e.g. Amoxicillin 500mg" required maxlength="100" autocomplete="off">
        </div>
        <div class="field">
          <label for="medicine_price">Unit price (USD) <span class="req">*</span></label>
          <input class="input" id="medicine_price" name="unit_price" type="number" min="0" step="0.01" value="${esc(medicine?.unit_price ?? '')}" placeholder="0.00" required>
        </div>
        <div class="field">
          <label for="medicine_stock">Stock quantity <span class="req">*</span></label>
          <input class="input" id="medicine_stock" name="stock_qty" type="number" min="0" step="1" value="${esc(medicine?.stock_qty ?? '')}" placeholder="0" required>
          <p class="field-help">Items at or below ${LOW_STOCK_THRESHOLD} units are flagged for restocking.</p>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save medicine' : 'Add medicine',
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
        ? await api.put(`medicines.php?id=${medicine.medicine_ID}`, payload)
        : await api.post('medicines.php', payload);

      close();
      invalidateLookups();
      notifyDataChanged();
      toast(isEdit ? 'Medicine updated.' : 'Medicine added to inventory.');
      onSaved?.(response.medicine);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

export async function render(root, params) {
  const data = await api.get('medicines.php', { limit: 500 });
  const state = {
    rows: data.medicines ?? [],
    search: params.get('search') ?? '',
    stock: '',
  };

  const lowStock = state.rows.filter(
    (medicine) => Number(medicine.stock_qty) > 0 && Number(medicine.stock_qty) <= LOW_STOCK_THRESHOLD
  ).length;
  const outOfStock = state.rows.filter((medicine) => Number(medicine.stock_qty) <= 0).length;

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Operations',
      title: 'Pharmacy',
      description: `<span id="pharmacySummary">${state.rows.length} medicines in inventory · ${lowStock} low stock · ${outOfStock} out of stock.</span> Stock levels update live from the HMS database.`,
      actions: `<button type="button" class="btn btn-primary" data-new-medicine>${icon('plus', 16)} New medicine</button>`,
    })}

    <article class="card table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          ${searchControl({
            id: 'medicineSearch',
            placeholder: 'Search medicines…',
            value: state.search,
            label: 'Search medicines',
          })}
          <select class="select" id="medicineStock" aria-label="Filter by stock level">
            <option value="">All stock levels</option>
            <option value="in">In stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
        </div>
        <div class="toolbar-right">
          <span class="result-count" id="medicineCount">—</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Medicine</th>
              <th>Unit price</th>
              <th>Stock level</th>
              <th>Status</th>
              <th class="align-right">Inventory value</th>
              <th class="align-right">Actions</th>
            </tr>
          </thead>
          <tbody id="medicineRows"></tbody>
        </table>
      </div>

      <footer class="table-footer">
        <span>Restock threshold: ${LOW_STOCK_THRESHOLD} units or fewer.</span>
        <span id="medicineUpdated"></span>
      </footer>
    </article>`;

  const tbody = root.querySelector('#medicineRows');
  const count = root.querySelector('#medicineCount');
  const searchInput = root.querySelector('#medicineSearch');
  const stockFilter = root.querySelector('#medicineStock');

  const filtered = () => {
    const query = state.search.trim().toLowerCase();

    return state.rows.filter((medicine) => {
      const stock = Number(medicine.stock_qty);

      if (state.stock === 'out' && stock > 0) return false;
      if (state.stock === 'low' && !(stock > 0 && stock <= LOW_STOCK_THRESHOLD)) return false;
      if (state.stock === 'in' && stock <= LOW_STOCK_THRESHOLD) return false;
      if (!query) return true;

      return medicine.name.toLowerCase().includes(query);
    });
  };

  const paint = () => {
    const rows = filtered();
    const maxStock = Math.max(1, ...state.rows.map((medicine) => Number(medicine.stock_qty)));
    const lowStockCount = state.rows.filter(
      (medicine) => Number(medicine.stock_qty) > 0 && Number(medicine.stock_qty) <= LOW_STOCK_THRESHOLD
    ).length;
    const outOfStockCount = state.rows.filter((medicine) => Number(medicine.stock_qty) <= 0).length;
    count.textContent = `${rows.length} of ${state.rows.length} medicines`;
    root.querySelector('#pharmacySummary').textContent =
      `${state.rows.length} medicines in inventory · ${lowStockCount} low stock · ${outOfStockCount} out of stock.`;
    root.querySelector('#medicineUpdated').textContent = `Updated ${new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())}`;

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6">${emptyState({
        iconName: 'pill',
        title: state.rows.length === 0 ? 'No medicines in inventory' : 'No matching medicines',
        message:
          state.rows.length === 0
            ? 'Add the first medicine to start managing pharmacy stock.'
            : 'Try a different search term or stock filter.',
        action:
          state.rows.length === 0
            ? `<button type="button" class="btn btn-primary btn-sm" data-new-medicine>${icon('plus', 14)} New medicine</button>`
            : '<button type="button" class="btn btn-outline btn-sm" data-clear-filters>Clear filters</button>',
      })}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((medicine) => {
        const stock = Number(medicine.stock_qty);
        const label = stockLabel(stock);
        const barWidth = Math.max(2, Math.min(100, Math.round((stock / maxStock) * 100)));
        const barClass = stock <= 0 ? 'is-out' : stock <= LOW_STOCK_THRESHOLD ? 'is-low' : '';

        return `
          <tr>
            <td>
              <div class="person">
                <span class="medicine-icon">${icon('pill', 17)}</span>
                <div class="person-copy">
                  <span class="person-name">${esc(medicine.name)}</span>
                  <span class="person-sub">Medicine #${medicine.medicine_ID}</span>
                </div>
              </div>
            </td>
            <td class="nowrap">${esc(formatMoney(medicine.unit_price))}</td>
            <td>
              <div class="stock-cell">
                <div class="stock-topline">
                  <strong>${formatNumber(stock)} units</strong>
                  <span>${stock <= LOW_STOCK_THRESHOLD ? 'restock soon' : 'healthy'}</span>
                </div>
                <div class="stock-bar ${barClass}"><span style="width:${barWidth}%"></span></div>
              </div>
            </td>
            <td>${statusBadge(label)}</td>
            <td class="align-right nowrap strong-text">${esc(formatMoney(stock * Number(medicine.unit_price)))}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="icon-btn icon-btn-sm" data-action="edit" data-id="${medicine.medicine_ID}" aria-label="Edit ${esc(medicine.name)}" title="Edit">${icon('edit', 15)}</button>
                <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-action="delete" data-id="${medicine.medicine_ID}" aria-label="Delete ${esc(medicine.name)}" title="Delete">${icon('trash', 15)}</button>
              </div>
            </td>
          </tr>`;
      })
      .join('');
  };

  const load = async () => {
    const refreshed = await api.get('medicines.php', { limit: 500 });
    state.rows = refreshed.medicines ?? [];
    paint();
  };

  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    paint();
  });

  stockFilter.addEventListener('change', () => {
    state.stock = stockFilter.value;
    paint();
  });

  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-clear-filters]')) {
      state.search = '';
      state.stock = '';
      searchInput.value = '';
      stockFilter.value = '';
      paint();
      return;
    }

    if (event.target.closest('[data-new-medicine]')) {
      openMedicineForm({ onSaved: () => load() });
      return;
    }

    const button = event.target.closest('[data-action]');
    if (!button) return;

    const medicine = state.rows.find(
      (row) => String(row.medicine_ID) === button.dataset.id
    );
    if (!medicine) return;

    if (button.dataset.action === 'edit') {
      openMedicineForm({ medicine, onSaved: () => load() });
      return;
    }

    if (button.dataset.action === 'delete') {
      const confirmed = await confirmDialog({
        title: 'Delete medicine?',
        message: `Remove ${medicine.name} from pharmacy inventory? Medicines used by prescriptions cannot be deleted.`,
        confirmText: 'Delete medicine',
      });
      if (!confirmed) return;

      try {
        await api.del(`medicines.php?id=${medicine.medicine_ID}`);
        toast('Medicine deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();
}
