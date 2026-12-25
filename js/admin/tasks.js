// ==========================================
// TASKS.JS (Admin Task Management & Role Logic)
// ==========================================

const { esc: escapeHTML, linkify } = Utils;

let allTasks = [];
let currentActiveTaskId = null;

// Column definitions for Kanban
const COLUMNS = [
    { id: 'assigned', title: 'Assigned', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.1)' },
    { id: 'in_progress', title: 'In Progress', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.1)' },
    { id: 'pending_verification', title: 'Review Pending', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.1)' },
    { id: 'completed', title: 'Completed', color: '#10B981', bg: 'rgba(16, 185, 129, 0.1)' },
    { id: 'cancelled', title: 'Cancelled', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.1)' }
];

document.addEventListener('DOMContentLoaded', async () => {
    if (!ApiClient.isSignedIn()) return; // auth.js redirects

    // 2. Initialize Data non-blockingly
    // Show immediate loading indicator on Kanban board
    const boardEl = document.getElementById('kanban-board');
    if (boardEl) {
        boardEl.innerHTML = `
            <div style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; color: var(--text-muted);">
                <i data-lucide="loader-2" class="spin" style="width: 28px; height: 28px; margin-bottom: 12px; color: var(--accent-primary);"></i>
                <span style="font-size: 14px; font-weight: 600;">Loading tasks...</span>
            </div>
        `;
        if (window.lucide) lucide.createIcons();
    }

    // Fetch tasks immediately so user sees them without waiting for heavy dropdowns
    fetchTasks();
    // Load dropdown options concurrently in background
    loadDropdownData();

    // 3. Event Listeners
    const searchInputEl = document.getElementById('task-search-input');
    if (searchInputEl) searchInputEl.addEventListener('input', debounceRender);
    const filterStatusEl = document.getElementById('filter-task-status');
    if (filterStatusEl) filterStatusEl.addEventListener('change', fetchTasks);
    
    // Event Delegation for clicking Task Cards on the Kanban board
    document.getElementById('kanban-board').addEventListener('click', (e) => {
        const card = e.target.closest('.task-card');
        if (card) {
            openTaskDetailsModal(card.dataset.id);
        }
    });
    document.getElementById('kanban-board').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('.task-card')) openTaskDetailsModal(e.target.dataset.id);
    });

    if (window.lucide) lucide.createIcons();
});

// --- HELPER: Format Deadline ---
function formatDeadline(dateString, status) {
    if (!dateString) return '<span style="color:var(--text-muted); display:inline-flex; align-items:center; gap:4px;"><i data-lucide="clock" style="width:12px; height:12px; display:inline;"></i> No Deadline</span>';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return escapeHTML(dateString);

    const formatted = date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    // Completed, cancelled, and review-pending tasks must NOT be flagged as Overdue or Due Soon
    const isResolvedOrSubmitted = ['completed', 'cancelled', 'pending_verification'].includes(status);
    if (isResolvedOrSubmitted) {
        return `<span style="color:var(--text-muted); display:inline-flex; align-items:center; gap:4px;"><i data-lucide="calendar" style="width:12px; height:12px; display:inline;"></i> ${formatted}</span>`;
    }

    const now = new Date();
    const isPast = date < now;
    const isSoon = (date - now) < (24 * 60 * 60 * 1000) && !isPast; // within 24 hrs
    
    if (isPast) return `<span class="deadline-danger" style="display:inline-flex; align-items:center; gap:4px;"><i data-lucide="alert-circle" style="width:12px; height:12px; display:inline;"></i> Overdue: ${formatted}</span>`;
    if (isSoon) return `<span class="deadline-warning" style="display:inline-flex; align-items:center; gap:4px;"><i data-lucide="clock" style="width:12px; height:12px; display:inline;"></i> Due Soon: ${formatted}</span>`;
    return `<span style="color:var(--text-muted); display:inline-flex; align-items:center; gap:4px;"><i data-lucide="calendar" style="width:12px; height:12px; display:inline;"></i> ${formatted}</span>`;
}

// ==========================================
// DATA FETCHING & RENDERING
// ==========================================
// Every page of a list, for dropdowns.
async function fetchAll(endpoint) {
    const rows = [];
    for (;;) {
        const { data, pagination } = await ApiClient.request(`${endpoint}${endpoint.includes('?') ? '&' : '?'}limit=500&offset=${rows.length}`);
        rows.push(...data);
        if (data.length === 0 || rows.length >= pagination.totalRecords) return rows;
    }
}

const fullName = (person) => `${person.first_name || ''} ${person.last_name || ''}`.trim() || person.email || 'User';

async function loadDropdownData() {
    const option = (value, label) => `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`;
    const assigneeSelect = document.getElementById('task-assignee');
    const eventSelect = document.getElementById('task-event');
    try {
        // Only active people can work on a task
        const [admins, volunteers] = await Promise.all([ApiClient.request('/admin/admins'), fetchAll('/admin/volunteers?status=active&sortBy=name')]);
        assigneeSelect.innerHTML = '<option value="">Select a person...</option>'
            + volunteers.map((v) => option(v.user_id, `${fullName(v)} (volunteer)`)).join('')
            + admins.data.map((a) => option(a.user_id, `${fullName(a)} (admin)`)).join('');
    } catch (e) {
        assigneeSelect.innerHTML = '<option value="">People could not be loaded</option>';
        console.error('Failed to load people:', e);
    }
    try {
        const events = await fetchAll('/admin/events?sortBy=date');
        eventSelect.innerHTML = '<option value="">No Event Linked</option>'
            + events.map((ev) => option(ev.event_id, `${ev.title} (${Utils.formatDate(ev.event_date)})`)).join('');
    } catch (e) {
        console.error('Failed to load events:', e);
    }
}

// Select a value that may be missing from the list, e.g. a deactivated person.
function selectOption(select, value, label) {
    if (value && !Array.from(select.options).some((o) => o.value === value)) select.add(new Option(label, value));
    select.value = value || '';
}

async function fetchTasks() {
    const statusFilter = document.getElementById('filter-task-status')?.value || '';
    const url = `/admin/tasks${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`;

    try {
        allTasks = await fetchAll(url);
        renderKanban();
    } catch (error) {
        console.error("Error fetching admin tasks:", error);
        const board = document.getElementById('kanban-board');
        if (board) {
            board.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #EF4444;">
                    <i data-lucide="alert-circle" style="width: 28px; height: 28px; margin: 0 auto 10px auto; display: block;"></i>
                    <p style="font-weight: 700; margin-bottom: 6px;">Failed to load tasks</p>
                    <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px;">${escapeHTML(error.message || 'Connection error with task server')}</p>
                    <button type="button" class="primary-btn" data-click="fetchTasks" style="margin: 0 auto; display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; font-size: 13px;">
                        <i data-lucide="refresh-cw" style="width: 14px; height: 14px;"></i> Retry
                    </button>
                </div>
            `;
            if (window.lucide) lucide.createIcons();
        }
    }
}

const debounceRender = Utils.debounce(() => renderKanban(), 200);

function renderKanban() {
    const board = document.getElementById('kanban-board');
    const searchTerm = document.getElementById('task-search-input').value.toLowerCase();
    const statusFilter = document.getElementById('filter-task-status').value;
    
    const filteredTasks = allTasks.filter(t => `${t.title} ${t.assignee_first || ''} ${t.assignee_last || ''}`.toLowerCase().includes(searchTerm));

    const visibleColumns = statusFilter 
        ? COLUMNS.filter(col => col.id === statusFilter)
        : COLUMNS;

    board.innerHTML = visibleColumns.map(col => {
        const colTasks = filteredTasks.filter(t => t.status === col.id);
        
        const tasksHtml = colTasks.map(task => {
            const isCancelled = task.status === 'cancelled';
            const cardOpacity = isCancelled ? '0.6' : '1';
            const titleStyle = isCancelled ? 'text-decoration: line-through; color: var(--text-muted);' : '';

            // The hour badge we created earlier!
            const hours = task.hours_awarded ? parseFloat(task.hours_awarded) : 0;
            const hoursHtml = hours > 0 
                ? `<span style="font-size: 11px; font-weight: 800; color: #10B981; background: rgba(16, 185, 129, 0.1); padding: 4px 8px; border-radius: 6px;"><i data-lucide="award" style="width:10px; display:inline; margin-right:2px;"></i>${hours}</span>` 
                : '';

            return `
            <div class="task-card" data-id="${escapeHTML(task.task_id)}" tabindex="0" role="button" style="opacity: ${cardOpacity};">
                <div style="display:flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                    <div class="task-card-title" style="${titleStyle}">${escapeHTML(task.title)}</div>
                    ${hoursHtml}
                </div>
                ${task.event_title ? `<div style="font-size:11px; color:var(--primary); margin-bottom: 8px; font-weight:500;">📍 ${escapeHTML(task.event_title)}</div>` : ''}
                <div class="task-meta">
                    <div class="task-assignee">
                        <div class="task-avatar">${escapeHTML((task.assignee_first || '?')[0])}</div>
                        ${escapeHTML(task.assignee_first || 'Unassigned')} ${escapeHTML(task.assignee_last)}
                    </div>
                </div>
                <div style="margin-top: 8px; font-size: 11px;">
                    ${formatDeadline(task.deadline, task.status)}
                </div>
            </div>
            `;
        }).join('');

        return `
            <div class="kanban-column">
                <div class="kanban-header" style="border-bottom-color: ${col.color};">
                    <span style="color: ${col.color}">${col.title}</span>
                    <span class="kanban-count">${colTasks.length}</span>
                </div>
                <div class="kanban-body">
                    ${tasksHtml || `<div style="text-align:center; color:var(--text-muted); font-size:12px; margin-top:20px;">No tasks here</div>`}
                </div>
            </div>
        `;
    }).join('');

    if (window.lucide) lucide.createIcons();
}

// ==========================================
// MODAL CONTROLS & DYNAMIC ROLE LOGIC
// ==========================================
function openCreateTaskModal() { 
    const titleEl = document.getElementById('taskModalTitle');
    if (titleEl) titleEl.innerText = "Create New Task";
    const editIdEl = document.getElementById('task-editing-id');
    if (editIdEl) editIdEl.value = "";
    document.getElementById('createTaskForm').reset();
    
    document.getElementById('task-deadline').min = Utils.toDateTimeInput(new Date());

    const btn = document.getElementById('submit-task-btn');
    if (btn) btn.innerText = "Assign Task";

    document.getElementById('createTaskModal').classList.add('active'); 
}

function closeCreateTaskModal() { 
    document.getElementById('createTaskModal').classList.remove('active');
    document.getElementById('createTaskForm').reset();
    const editIdEl = document.getElementById('task-editing-id');
    if (editIdEl) editIdEl.value = "";
}

function closeTaskDetailsModal() { 
    document.getElementById('taskDetailsModal').classList.remove('active'); 
    currentActiveTaskId = null;
}

// Open Edit Task Modal (PUT /api/admin/tasks/{id})
window.openEditTaskModal = async function(taskId) {
    try {
        const res = await ApiClient.request(`/admin/tasks/${taskId}`, 'GET');
        const task = res.data;
        if (!task) return Dialog.alert("Task not found.");

        const titleEl = document.getElementById('taskModalTitle');
        if (titleEl) titleEl.innerText = "Edit Task Details";
        
        const editIdEl = document.getElementById('task-editing-id');
        if (editIdEl) editIdEl.value = taskId;

        document.getElementById('task-title').value = task.title || '';
        document.getElementById('task-desc').value = task.description || '';
        selectOption(document.getElementById('task-assignee'), task.assigned_to, `${task.assignee_first || 'User'} ${task.assignee_last || ''} (inactive)`);
        selectOption(document.getElementById('task-event'), task.event_id, task.event_title || 'Linked event');
        document.getElementById('task-est-hours').value = Number(task.hours_awarded) || '';
        const deadline = document.getElementById('task-deadline');
        deadline.min = '';
        deadline.value = Utils.toDateTimeInput(task.deadline);

        document.getElementById('task-public-toggle').checked = task.is_public !== false;

        const btn = document.getElementById('submit-task-btn');
        if (btn) btn.innerText = "Save Task Changes";

        document.getElementById('createTaskModal').classList.add('active');
    } catch (err) {
        Dialog.alert("Failed to load task for editing: " + err.message);
    }
};

window.openEditTaskFromModal = function() {
    if (!currentActiveTaskId) return;
    const tId = currentActiveTaskId;
    closeTaskDetailsModal();
    window.openEditTaskModal(tId);
};

window.confirmDeleteTaskFromModal = async function() {
    if (!currentActiveTaskId) return;
    if (!await Dialog.confirm("Are you sure you want to delete this task? This cannot be undone.", { okLabel: 'Delete Task', danger: true })) return;
    try {
        await ApiClient.request(`/admin/tasks/${currentActiveTaskId}`, 'DELETE');
        Dialog.toast("Task deleted successfully.");
        closeTaskDetailsModal();
        await fetchTasks();
    } catch (err) {
        Dialog.alert("Failed to delete task: " + err.message);
    }
};

function renderTaskDetailData(task) {
    // Base Info
    const colDef = COLUMNS.find(c => c.id === task.status) || { title: (task.status || 'Active').toUpperCase(), color: '#64748B', bg: '#F1F5F9' };
    const statusEl = document.getElementById('detail-task-status');
    if (statusEl) statusEl.innerHTML = `<span class="status-badge" style="background: ${colDef.bg}; color: ${colDef.color};">${colDef.title}</span>`;
    
    const titleEl = document.getElementById('detail-task-title');
    if (titleEl) titleEl.innerText = task.title || 'Untitled Task';
    
    const eventEl = document.getElementById('detail-task-event');
    if (eventEl) eventEl.innerText = task.event_title ? `Linked to: ${task.event_title}` : '';
    
    const assigneeEl = document.getElementById('detail-task-assignee');
    const aName = `${task.assignee_first || ''} ${task.assignee_last || ''}`.trim() || 'Unassigned';
    if (assigneeEl) assigneeEl.innerText = aName;
    
    const deadlineEl = document.getElementById('detail-task-deadline');
    if (deadlineEl) deadlineEl.innerHTML = formatDeadline(task.deadline, task.status);
    
    const descEl = document.getElementById('detail-task-desc');
    if (descEl) descEl.innerHTML = linkify(task.description);

    // Map the reward hours to the 3rd column if it exists in HTML
    const rewardEl = document.getElementById('modal-task-reward');
    if (rewardEl) rewardEl.innerText = task.hours_awarded ? parseFloat(task.hours_awarded) : 0;

    // Remarks display
    let remarksHtml = '';
    if (task.volunteer_remarks) remarksHtml += `<div style="background:var(--bg-color); padding:12px; border-radius:8px; margin-bottom:8px; border-left: 3px solid #3B82F6;"><span style="font-size:11px; font-weight:600; color:var(--text-muted); text-transform:uppercase;">Assignee Notes:</span><p style="font-size:13px; margin-top:4px;">${linkify(task.volunteer_remarks)}</p></div>`;
    if (task.admin_remarks) remarksHtml += `<div style="background:rgba(245,158,11,0.05); padding:12px; border-radius:8px; border-left: 3px solid #F59E0B;"><span style="font-size:11px; font-weight:600; color:var(--text-muted); text-transform:uppercase;">Admin Review Remarks:</span><p style="font-size:13px; margin-top:4px;">${escapeHTML(task.admin_remarks)}</p></div>`;
    const remEl = document.getElementById('remarks-container');
    if (remEl) remEl.innerHTML = remarksHtml;

    // Dynamic Role-Based UI Generation
    const actionArea = document.getElementById('task-action-area');
    const currentUserId = ApiClient.getUser()?.userId;
    // The creator manages a task; any admin does once the creator's account is inactive.
    const isManager = task.can_manage ?? (task.created_by === currentUserId || task.creator_is_active === false);
    const isAssignee = task.assigned_to === currentUserId;
    const isFrozen = ['completed', 'cancelled'].includes(task.status);
    
    const editBtn = document.getElementById('btn-edit-task');
    const deleteBtn = document.getElementById('btn-delete-task');
    if (editBtn) editBtn.style.display = (isManager && !isFrozen) ? 'inline-flex' : 'none';
    if (deleteBtn) deleteBtn.style.display = isManager ? 'inline-flex' : 'none';

    let actionHtml = '';

    if (!isFrozen) {
        if (isAssignee) {
            actionHtml += `
                <h3 style="font-size: 14px; font-weight: 600; margin-bottom: 12px;">My Progress</h3>
                <textarea id="my-volunteer-remarks" class="form-input" rows="2" placeholder="Add notes about your progress (Optional)..." style="width: 100%;"></textarea>
                <div class="action-row">
                    ${task.status === 'assigned' ? `<button class="btn-warning" data-click="handleTaskAction" data-args="${Utils.args(task.task_id, 'progress', 'in_progress')}">Start Work</button>` : ''}
                    ${task.status === 'in_progress' ? `<button class="btn-success" data-click="handleTaskAction" data-args="${Utils.args(task.task_id, 'progress', 'pending_verification')}">Submit for Review</button>` : ''}
                </div>
            `;
        }

        if (isManager) {
            if (isAssignee) actionHtml += `<hr style="margin: 20px 0; border: none; border-top: 1px dashed rgba(59,130,246,0.3);">`;
            
            actionHtml += `
                <h3 style="font-size: 14px; font-weight: 600; margin-bottom: 12px; color: #F59E0B;">Manage Task</h3>
                <textarea id="my-admin-remarks" class="form-input" rows="2" placeholder="Add official review remarks..." style="width: 100%;"></textarea>
            `;

            if (task.status !== 'completed' && task.status !== 'cancelled') {
                actionHtml += `
                    <div style="margin-top: 12px; margin-bottom: 12px;">
                        <label style="font-size: 12px; font-weight: 600; color: var(--text-main); display: block; margin-bottom: 4px;">Hours to Award (Confirm)</label>
                        <input type="number" id="task-award-hours" class="form-input" value="${parseFloat(task.hours_awarded || 0)}" step="0.5" min="0" style="width: 100%;">
                    </div>
                `;
            }

            actionHtml += `
                <div class="action-row">
                    ${task.status === 'pending_verification' ? `<button class="btn-success" data-click="handleTaskAction" data-args="${Utils.args(task.task_id, 'status', 'completed')}"><i data-lucide="check-circle" style="width:14px; height:14px; display:inline; margin-bottom:-2px;"></i> Approve & Complete</button>` : ''}
                    ${task.status !== 'pending_verification' ? `<button class="primary-btn" data-click="handleTaskAction" data-args="${Utils.args(task.task_id, 'status', 'completed')}">Force Complete</button>` : ''}
                    ${task.status === 'pending_verification' ? `<button class="btn-warning" data-click="handleTaskAction" data-args="${Utils.args(task.task_id, 'status', 'in_progress')}">Send Back for Rework</button>` : ''}
                    <button class="btn-danger-outline" data-click="handleTaskAction" data-args="${Utils.args(task.task_id, 'status', 'cancelled')}">Cancel Task</button>
                </div>
            `;
        }

        if (actionArea) {
            actionArea.innerHTML = actionHtml;
            actionArea.style.display = actionHtml !== '' ? 'block' : 'none';
        }
        // Another admin's task: nothing to do here
        if (!actionHtml && actionArea) {
            actionArea.innerHTML = `<p style="font-size:13px; color:var(--text-muted);">Managed by ${escapeHTML(task.creator_first || 'its creator')} ${escapeHTML(task.creator_last)}.</p>`;
            actionArea.style.display = 'block';
        }
    } else {
        if (actionArea) {
            actionArea.innerHTML = `<div class="interaction-box" style="text-align:center; padding:16px; background:var(--bg-color); border-radius:8px;"><p style="font-size:13px; color:var(--text-muted);">This task has concluded and is closed to modifications.</p></div>`;
            actionArea.style.display = 'block';
        }
    }

    if (window.lucide) lucide.createIcons();
}

async function openTaskDetailsModal(taskId) {
    currentActiveTaskId = taskId;
    const modal = document.getElementById('taskDetailsModal');
    if (modal) modal.classList.add('active');
    
    // 1. Instantly populate from local cache if available (zero lag)
    const cachedTask = allTasks.find(t => String(t.task_id || t.id) === String(taskId));
    if (cachedTask) {
        renderTaskDetailData(cachedTask);
    } else {
        const titleEl = document.getElementById('detail-task-title');
        if (titleEl) titleEl.innerText = "Loading...";
        const actionArea = document.getElementById('task-action-area');
        if (actionArea) actionArea.style.display = 'none';
    }

    // 2. Fetch fresh details from server in background
    try {
        const res = await ApiClient.request(`/admin/tasks/${taskId}`, 'GET');
        const freshTask = res.data;
        if (currentActiveTaskId !== taskId) return; // another task was opened, or the dialog closed
        if (freshTask) {
            const idx = allTasks.findIndex(t => String(t.task_id || t.id) === String(taskId));
            if (idx !== -1) allTasks[idx] = freshTask;
            renderTaskDetailData(freshTask);
        }
    } catch (e) {
        if (!cachedTask) {
            const titleEl = document.getElementById('detail-task-title');
            if (titleEl) titleEl.innerText = "Error loading task";
            console.error(e);
        }
    }
}

// ==========================================
// API MUTATIONS
// ==========================================

// Create & Edit Task Submit
document.getElementById('createTaskForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submit-task-btn');
    const editingId = document.getElementById('task-editing-id').value;
    btn.innerText = "Processing...";
    btn.disabled = true;

    try {
        const payload = {
            title: document.getElementById('task-title').value.trim(),
            description: document.getElementById('task-desc').value.trim() || null,
            assigned_to: document.getElementById('task-assignee').value,
            event_id: document.getElementById('task-event').value || null,
            deadline: Utils.fromDateTimeInput(document.getElementById('task-deadline').value),
            hours_awarded: Number(document.getElementById('task-est-hours').value) || 0,
            is_public: document.getElementById('task-public-toggle').checked,
        };
        if (editingId) await ApiClient.request(`/admin/tasks/${editingId}`, 'PUT', payload);
        else await ApiClient.request('/admin/tasks', 'POST', payload);
        closeCreateTaskModal();
        await fetchTasks();
    } catch (err) {
        Dialog.alert("Operation failed: " + err.message);
    } finally {
        if (document.getElementById('task-editing-id').value) {
            btn.innerText = "Save Task Changes";
        } else {
            btn.innerText = "Assign Task";
        }
        btn.disabled = false;
    }
});

// Handle Dynamic Actions (Progress or Status)
window.handleTaskAction = async function(taskId, actionType, newStatus) {
    const isRework = actionType === 'status' && newStatus === 'in_progress';
    const remarksField = document.getElementById('my-admin-remarks');
    if (isRework && !remarksField.value.trim()) {
        await Dialog.alert('Please write in the remarks what needs to be changed.');
        return remarksField.focus();
    }
    if (!await Dialog.confirm(isRework ? 'Send this task back for rework?' : `Mark this task as ${newStatus.replaceAll('_', ' ')}?`)) return;

    try {
        if (actionType === 'progress') {
            const remarks = document.getElementById('my-volunteer-remarks')?.value;
            await ApiClient.request(`/admin/tasks/${taskId}/progress`, 'PATCH', { status: newStatus, volunteer_remarks: remarks });
        } 
        else if (actionType === 'status') {
            const payload = { 
                status: newStatus,
                admin_remarks: document.getElementById('my-admin-remarks')?.value || null
            };

            // FIX 3: Parse and enforce the hours input if completing
            if (newStatus === 'completed') {
                const hoursInput = document.getElementById('task-award-hours')?.value;
                if (!hoursInput || isNaN(parseFloat(hoursInput)) || parseFloat(hoursInput) < 0) {
                    Dialog.alert("Please enter a valid number of hours to award before completing this task.");
                    return; // Stop execution
                }
                payload.hours_awarded = parseFloat(hoursInput);
            }

            await ApiClient.request(`/admin/tasks/${taskId}/status`, 'PATCH', payload);
        }
        
        // Refresh UI smoothly
        await openTaskDetailsModal(taskId); 
        fetchTasks(); 
    } catch (e) {
        Dialog.alert("Action failed: " + e.message);
    }
}

// Called from the HTML (see js/ui.js)
Actions.allow(
    'closeCreateTaskModal', 'closeTaskDetailsModal', 'confirmDeleteTaskFromModal', 'fetchTasks', 'handleTaskAction',
    'openCreateTaskModal', 'openEditTaskFromModal',
);
