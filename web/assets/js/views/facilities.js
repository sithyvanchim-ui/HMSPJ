import { api } from '../api.js';
import {
  icon,
  esc,
  pageHeader,
  emptyState,
  statusBadge,
  openModal,
  formFooter,
  formToObject,
  setButtonBusy,
  showFormError,
  formatNumber,
  toast,
  confirmDialog,
} from '../ui.js';
import { invalidateLookups, notifyDataChanged } from '../store.js';

function openDepartmentForm({ department = null, onSaved } = {}) {
  const isEdit = Boolean(department);
  const formId = 'department-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit department' : 'New department',
    subtitle: isEdit
      ? `Update the details for ${department.dept_name}.`
      : 'Create a clinical or administrative department.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field span-2">
          <label for="department_name">Department name <span class="req">*</span></label>
          <input class="input" id="department_name" name="dept_name" value="${esc(department?.dept_name ?? '')}" placeholder="e.g. Cardiology" required maxlength="100" autocomplete="off">
        </div>
        <div class="field">
          <label for="department_location">Location</label>
          <input class="input" id="department_location" name="dept_location" value="${esc(department?.dept_location ?? '')}" placeholder="e.g. Block B, Floor 3" maxlength="100">
        </div>
        <div class="field">
          <label for="department_phone">Phone number</label>
          <input class="input" id="department_phone" name="dept_phoneNumber" value="${esc(department?.dept_phoneNumber ?? '')}" placeholder="Extension or direct line" maxlength="20" autocomplete="off">
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save department' : 'Create department',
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
        ? await api.put(`departments.php?id=${department.dept_ID}`, payload)
        : await api.post('departments.php', payload);

      close();
      invalidateLookups();
      notifyDataChanged();
      toast(isEdit ? 'Department updated.' : 'Department created.');
      onSaved?.(response.department);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

function openRoomForm({ room = null, onSaved } = {}) {
  const isEdit = Boolean(room);
  const formId = 'room-form';

  const { modal, close } = openModal({
    title: isEdit ? 'Edit room' : 'New room',
    subtitle: isEdit
      ? `Update room ${room.room_number} and its bed capacity.`
      : 'Add a ward, private room or ICU bed space.',
    body: `
      <form id="${formId}" class="form-grid" novalidate>
        <div class="field">
          <label for="room_number">Room number <span class="req">*</span></label>
          <input class="input" id="room_number" name="room_number" value="${esc(room?.room_number ?? '')}" placeholder="e.g. 204" required maxlength="10" autocomplete="off">
        </div>
        <div class="field">
          <label for="room_type">Room type</label>
          <input class="input" id="room_type" name="room_type" value="${esc(room?.room_type ?? '')}" placeholder="e.g. General, ICU, Private" maxlength="50">
        </div>
        <div class="field span-2">
          <label for="room_beds">Bed count <span class="req">*</span></label>
          <input class="input" id="room_beds" name="bed_count" type="number" min="1" max="1000" step="1" value="${esc(room?.bed_count ?? '')}" placeholder="1" required>
          <p class="field-help">A room can only hold as many active admissions as its bed count.</p>
        </div>
      </form>`,
    footer: formFooter(formId, {
      submitLabel: isEdit ? 'Save room' : 'Create room',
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
        ? await api.put(`rooms.php?id=${room.room_ID}`, payload)
        : await api.post('rooms.php', payload);

      close();
      invalidateLookups();
      notifyDataChanged();
      toast(isEdit ? 'Room updated.' : 'Room created.');
      onSaved?.(response.room);
    } catch (error) {
      showFormError(form, error);
    } finally {
      setButtonBusy(submit, false);
    }
  });
}

function departmentCard(department) {
  return `
    <article class="card department-card">
      <span class="dept-icon">${icon('building', 18)}</span>
      <div class="dept-copy">
        <h4>${esc(department.dept_name)}</h4>
        <p>${esc(department.dept_location || 'Location not set')}</p>
        <div class="dept-meta">
          <span>${icon('phone', 12)} ${esc(department.dept_phoneNumber || 'No phone')}</span>
          <span>${icon('stethoscope', 12)} ${department.doctor_count} doctor(s)</span>
        </div>
      </div>
      <div class="dept-actions">
        <button type="button" class="icon-btn icon-btn-sm" data-edit-department="${department.dept_ID}" aria-label="Edit ${esc(department.dept_name)}" title="Edit">${icon('edit', 15)}</button>
        <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-delete-department="${department.dept_ID}" aria-label="Delete ${esc(department.dept_name)}" title="Delete">${icon('trash', 15)}</button>
      </div>
    </article>`;
}

function roomCard(room) {
  const beds = Number(room.bed_count) || 0;
  const occupied = Number(room.occupied_beds) || 0;
  const available = Math.max(0, beds - occupied);
  const percent = beds > 0 ? Math.min(100, Math.round((occupied / beds) * 100)) : 0;
  const progressClass = percent >= 100 ? 'progress progress-full' : percent >= 75 ? 'progress progress-warn' : 'progress';

  return `
    <article class="card room-card">
      <div class="room-head">
        <div>
          <div class="room-number"><span>${icon('bed', 15)}</span> Room ${esc(room.room_number)}</div>
          <p class="room-type">${esc(room.room_type || 'General')}</p>
        </div>
        <div class="room-actions">
          <button type="button" class="icon-btn icon-btn-sm" data-edit-room="${room.room_ID}" aria-label="Edit room ${esc(room.room_number)}" title="Edit">${icon('edit', 15)}</button>
          <button type="button" class="icon-btn icon-btn-sm icon-btn-danger" data-delete-room="${room.room_ID}" aria-label="Delete room ${esc(room.room_number)}" title="Delete">${icon('trash', 15)}</button>
        </div>
      </div>

      <div class="room-occupancy">
        <div class="occupancy-row">
          <span>Bed occupancy</span>
          <strong>${occupied} / ${beds}</strong>
        </div>
        <div class="${progressClass}"><span style="width:${percent}%"></span></div>
      </div>

      <div class="room-foot">
        <span>${formatNumber(available)} bed(s) available</span>
        ${statusBadge(available === 0 ? 'Full' : 'Available')}
      </div>
    </article>`;
}

export async function render(root) {
  const [departmentData, roomData] = await Promise.all([
    api.get('departments.php'),
    api.get('rooms.php'),
  ]);

  const state = {
    departments: departmentData.departments ?? [],
    rooms: roomData.rooms ?? [],
  };

  root.innerHTML = `
    ${pageHeader({
      eyebrow: 'Operations',
      title: 'Departments & Rooms',
      description: 'Hospital structure, clinical departments and live bed capacity across every ward.',
      actions: `
        <button type="button" class="btn btn-outline" data-new-department>${icon('building', 16)} New department</button>
        <button type="button" class="btn btn-primary" data-new-room>${icon('plus', 16)} New room</button>`,
    })}

    <section class="facility-section">
      <div class="facility-section-head">
        <div>
          <h3>Departments</h3>
          <p id="departmentSummary">—</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-new-department>${icon('plus', 14)} Add department</button>
      </div>
      <div id="departmentGrid" class="department-grid"></div>
    </section>

    <section class="facility-section">
      <div class="facility-section-head">
        <div>
          <h3>Rooms &amp; beds</h3>
          <p id="roomSummary">—</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-new-room>${icon('plus', 14)} Add room</button>
      </div>
      <div id="roomGrid" class="room-grid"></div>
    </section>`;

  const departmentGrid = root.querySelector('#departmentGrid');
  const roomGrid = root.querySelector('#roomGrid');

  const paint = () => {
    const totalDoctors = state.departments.reduce(
      (sum, department) => sum + Number(department.doctor_count || 0),
      0
    );
    const totalBeds = state.rooms.reduce((sum, room) => sum + Number(room.bed_count || 0), 0);
    const occupiedBeds = state.rooms.reduce(
      (sum, room) => sum + Number(room.occupied_beds || 0),
      0
    );

    root.querySelector('#departmentSummary').textContent = `${state.departments.length} department(s) · ${totalDoctors} doctor(s) assigned`;
    root.querySelector('#roomSummary').textContent = `${state.rooms.length} room(s) · ${totalBeds} beds · ${occupiedBeds} occupied`;

    departmentGrid.innerHTML =
      state.departments.length === 0
        ? emptyState({
            iconName: 'building',
            title: 'No departments yet',
            message: 'Create a department to organise doctors and services.',
            action: `<button type="button" class="btn btn-primary btn-sm" data-new-department>${icon('plus', 14)} New department</button>`,
          })
        : state.departments.map(departmentCard).join('');

    roomGrid.innerHTML =
      state.rooms.length === 0
        ? emptyState({
            iconName: 'bed',
            title: 'No rooms yet',
            message: 'Add rooms and bed capacity to enable admissions.',
            action: `<button type="button" class="btn btn-primary btn-sm" data-new-room>${icon('plus', 14)} New room</button>`,
          })
        : state.rooms.map(roomCard).join('');
  };

  const load = async () => {
    const [departments, rooms] = await Promise.all([
      api.get('departments.php'),
      api.get('rooms.php'),
    ]);
    state.departments = departments.departments ?? [];
    state.rooms = rooms.rooms ?? [];
    paint();
  };

  root.addEventListener('click', async (event) => {
    if (event.target.closest('[data-new-department]')) {
      openDepartmentForm({ onSaved: () => load() });
      return;
    }

    if (event.target.closest('[data-new-room]')) {
      openRoomForm({ onSaved: () => load() });
      return;
    }

    const editDepartment = event.target.closest('[data-edit-department]');
    if (editDepartment) {
      const department = state.departments.find(
        (row) => String(row.dept_ID) === editDepartment.dataset.editDepartment
      );
      if (department) openDepartmentForm({ department, onSaved: () => load() });
      return;
    }

    const deleteDepartment = event.target.closest('[data-delete-department]');
    if (deleteDepartment) {
      const department = state.departments.find(
        (row) => String(row.dept_ID) === deleteDepartment.dataset.deleteDepartment
      );
      if (!department) return;

      const confirmed = await confirmDialog({
        title: 'Delete department?',
        message: `Delete ${department.dept_name}? Departments with assigned doctors cannot be deleted.`,
        confirmText: 'Delete department',
      });
      if (!confirmed) return;

      try {
        await api.del(`departments.php?id=${department.dept_ID}`);
        toast('Department deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }

    const editRoom = event.target.closest('[data-edit-room]');
    if (editRoom) {
      const room = state.rooms.find(
        (row) => String(row.room_ID) === editRoom.dataset.editRoom
      );
      if (room) openRoomForm({ room, onSaved: () => load() });
      return;
    }

    const deleteRoom = event.target.closest('[data-delete-room]');
    if (deleteRoom) {
      const room = state.rooms.find(
        (row) => String(row.room_ID) === deleteRoom.dataset.deleteRoom
      );
      if (!room) return;

      const confirmed = await confirmDialog({
        title: 'Delete room?',
        message: `Delete room ${room.room_number}? Rooms referenced by admission records cannot be deleted.`,
        confirmText: 'Delete room',
      });
      if (!confirmed) return;

      try {
        await api.del(`rooms.php?id=${room.room_ID}`);
        toast('Room deleted.');
        await load();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  paint();
}
