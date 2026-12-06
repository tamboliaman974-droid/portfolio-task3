/* To-Do List - Aminuddin Tamboli (Task 3)
 *
 * Design: ONE state object is the single source of truth.
 *   user action -> update state -> save() -> render()
 * The DOM is never read to find out what the data is; it is only drawn from state.
 */
'use strict';

const STORAGE_KEY = 'todo.v1';
const FILTERS = ['all', 'active', 'completed'];

/* ---------- State ---------- */
const state = {
  tasks: [],        // [{ id, text, completed, createdAt }]
  filter: 'all',    // 'all' | 'active' | 'completed'
  editingId: null,  // id of the task being edited, or null
};

/* ---------- Persistence (localStorage) ---------- */
function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.tasks)) {
      // Keep only well-formed tasks, so corrupted storage can never break the app.
      state.tasks = data.tasks
        .filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
        .map((t) => ({
          id: t.id,
          text: t.text,
          completed: Boolean(t.completed),
          createdAt: Number(t.createdAt) || Date.now(),
        }));
    }
    if (FILTERS.includes(data.filter)) state.filter = data.filter;
  } catch (err) {
    console.warn('Could not read saved tasks:', err);
  }
}

function save() {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ tasks: state.tasks, filter: state.filter })
    );
  } catch (err) {
    console.warn('Could not save tasks (storage full or blocked):', err);
  }
}

/* ---------- DOM references ---------- */
const els = {
  addForm: document.getElementById('add-form'),
  input: document.getElementById('new-task'),
  error: document.getElementById('add-error'),
  filters: document.getElementById('filters'),
  count: document.getElementById('count'),
  list: document.getElementById('task-list'),
  empty: document.getElementById('empty'),
  toggleAll: document.getElementById('toggle-all'),
  clearCompleted: document.getElementById('clear-completed'),
};

/* ---------- Helpers ---------- */
function newId() {
  return window.crypto && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(16).slice(2);
}

function cleanText(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function visibleTasks() {
  if (state.filter === 'active') return state.tasks.filter((t) => !t.completed);
  if (state.filter === 'completed') return state.tasks.filter((t) => t.completed);
  return state.tasks;
}

/* ---------- CRUD operations (they only change state) ---------- */
function createTask(text) {
  state.tasks.unshift({ id: newId(), text, completed: false, createdAt: Date.now() }); // Create
}

function updateTask(id, changes) {
  const task = state.tasks.find((t) => t.id === id);                                   // Update
  if (task) Object.assign(task, changes);
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id);                                // Delete
}

/* ---------- Render (Read): build the DOM from state ---------- */
function buildTaskItem(task) {
  const li = document.createElement('li');
  li.className = 'task' + (task.completed ? ' done' : '') + (state.editingId === task.id ? ' editing' : '');
  li.dataset.id = task.id;

  if (state.editingId === task.id) {
    // Edit mode: a small form inside the item
    const form = document.createElement('form');
    form.className = 'edit-form';
    form.noValidate = true;

    const label = document.createElement('label');
    label.className = 'visually-hidden';
    label.htmlFor = 'edit-' + task.id;
    label.textContent = 'Edit task';

    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'edit-' + task.id;
    input.className = 'edit-input';
    input.maxLength = 120;
    input.value = task.text;
    input.autocomplete = 'off';

    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'btn btn-primary';
    save.textContent = 'Save';

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-secondary';
    cancel.dataset.action = 'cancel';
    cancel.textContent = 'Cancel';

    form.append(label, input, save, cancel);
    li.append(form);
    return li;
  }

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'toggle';
  checkbox.checked = task.completed;
  checkbox.id = 'chk-' + task.id;
  checkbox.setAttribute('aria-label', 'Mark "' + task.text + '" as ' + (task.completed ? 'not done' : 'done'));

  const text = document.createElement('span');
  text.className = 'task-text';
  text.textContent = task.text; // textContent (not innerHTML) so user text can never inject HTML

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'icon-btn';
  edit.dataset.action = 'edit';
  edit.textContent = 'Edit';
  edit.setAttribute('aria-label', 'Edit "' + task.text + '"');

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'icon-btn delete';
  del.dataset.action = 'delete';
  del.textContent = 'Delete';
  del.setAttribute('aria-label', 'Delete "' + task.text + '"');

  actions.append(edit, del);
  li.append(checkbox, text, actions);
  return li;
}

/* focusTarget: optional { id, selector } so keyboard users keep their place after a re-render */
function render(focusTarget) {
  // Task list
  const items = visibleTasks();
  els.list.replaceChildren(...items.map(buildTaskItem));

  // Empty message
  const emptyMessages = {
    all: 'No tasks yet. Add your first task above.',
    active: 'Nothing left to do. Great job!',
    completed: 'No completed tasks yet.',
  };
  els.empty.hidden = items.length > 0;
  els.empty.textContent = emptyMessages[state.filter];

  // Filter buttons
  els.filters.querySelectorAll('.filter').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === state.filter));
  });

  // Counter (announced to screen readers via aria-live)
  const left = state.tasks.filter((t) => !t.completed).length;
  els.count.textContent = state.tasks.length === 0
    ? 'No tasks'
    : left + (left === 1 ? ' task left' : ' tasks left') + ' of ' + state.tasks.length;

  // Bulk buttons
  const hasCompleted = state.tasks.some((t) => t.completed);
  els.toggleAll.disabled = state.tasks.length === 0;
  els.toggleAll.textContent = left > 0 ? 'Mark all as done' : 'Mark all as active';
  els.clearCompleted.disabled = !hasCompleted;

  // Restore focus
  if (focusTarget) {
    const li = els.list.querySelector('[data-id="' + focusTarget.id + '"]');
    const target = li && li.querySelector(focusTarget.selector);
    if (target) {
      target.focus();
      if (target.select) target.select();
    }
  }
}

function commit(focusTarget) {
  save();
  render(focusTarget);
}

/* ---------- Event handling ---------- */

// CREATE: add form
els.addForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = cleanText(els.input.value);
  if (!text) {
    els.error.textContent = 'Please type a task before adding it.';
    els.error.hidden = false;
    els.input.setAttribute('aria-invalid', 'true');
    els.input.focus();
    return;
  }
  els.error.hidden = true;
  els.error.textContent = '';
  els.input.removeAttribute('aria-invalid');
  createTask(text);
  els.input.value = '';
  // Make sure the new task is visible even if the "Completed" filter is on
  if (state.filter === 'completed') state.filter = 'all';
  commit();
  els.input.focus();
});

els.input.addEventListener('input', () => {
  if (!els.error.hidden) {
    els.error.hidden = true;
    els.input.removeAttribute('aria-invalid');
  }
});

// Delegated listeners: ONE listener on the <ul> handles every present and future task item.
// UPDATE (toggle done)
els.list.addEventListener('change', (event) => {
  const checkbox = event.target.closest('input.toggle');
  if (!checkbox) return;
  const id = checkbox.closest('li').dataset.id;
  updateTask(id, { completed: checkbox.checked });
  commit({ id, selector: '.toggle' });
});

// UPDATE (edit) and DELETE buttons
els.list.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const li = button.closest('li');
  const id = li.dataset.id;

  switch (button.dataset.action) {
    case 'edit':
      state.editingId = id;
      render({ id, selector: '.edit-input' });
      break;
    case 'cancel':
      state.editingId = null;
      render({ id, selector: '[data-action="edit"]' });
      break;
    case 'delete': {
      // Move focus to the next item (or the input) so keyboard users are not lost
      const next = li.nextElementSibling || li.previousElementSibling;
      deleteTask(id);
      if (state.editingId === id) state.editingId = null;
      commit(next ? { id: next.dataset.id, selector: '[data-action="edit"]' } : null);
      if (!next) els.input.focus();
      break;
    }
  }
});

// UPDATE (save edited text)
els.list.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target.closest('form.edit-form');
  if (!form) return;
  const id = form.closest('li').dataset.id;
  const input = form.querySelector('.edit-input');
  const text = cleanText(input.value);
  if (!text) {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  updateTask(id, { text });
  state.editingId = null;
  commit({ id, selector: '[data-action="edit"]' });
});

// Escape cancels editing
els.list.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !event.target.closest('.edit-form')) return;
  const id = event.target.closest('li').dataset.id;
  state.editingId = null;
  render({ id, selector: '[data-action="edit"]' });
});

// FILTERS (delegated on the container)
els.filters.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  state.filter = button.dataset.filter;
  state.editingId = null;
  commit();
});

// Bulk actions
els.toggleAll.addEventListener('click', () => {
  const markDone = state.tasks.some((t) => !t.completed);
  state.tasks.forEach((t) => { t.completed = markDone; });
  commit();
});

els.clearCompleted.addEventListener('click', () => {
  state.tasks = state.tasks.filter((t) => !t.completed);
  commit();
  els.input.focus();
});

// Keep several open tabs in sync
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  state.tasks = [];
  load();
  state.editingId = null;
  render();
});

/* ---------- Start ---------- */
load();
render();
