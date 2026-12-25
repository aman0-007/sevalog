// ==========================================
// VOLUNTEERS.JS (Admin Volunteer Directory)
// ==========================================

const { esc } = Utils;
const PAGE_SIZE = 50;

let currentViewingUser = null;
let volunteersPage = 1;
let volunteersRequest = 0; // only the newest answer is shown

// 1. Load one page of volunteers. Search and status filter run in the database,
// so they cover everyone and not only the rows on screen.
async function loadVolunteers(page = volunteersPage) {
    volunteersPage = page;
    const request = ++volunteersRequest;
    const params = new URLSearchParams({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
    const search = document.getElementById('directory-search-input').value.trim();
    const status = document.getElementById('directory-status-filter').value;
    if (search) params.set('search', search);
    if (status) params.set('status', status);

    try {
        const { data, pagination } = await ApiClient.request(`/admin/volunteers?${params}`);
        if (request !== volunteersRequest) return;
        if (data.length === 0 && page > 1) return loadVolunteers(page - 1);
        renderTable(data);
        document.getElementById('directory-search-count').innerText = `${pagination.totalRecords} ${pagination.totalRecords === 1 ? 'Volunteer' : 'Volunteers'}`;
        Utils.renderPager(document.getElementById('volunteers-pager'), pagination, loadVolunteers);
    } catch (error) {
        if (request !== volunteersRequest) return;
        document.getElementById('volunteers-table-body').innerHTML = `<tr><td colspan="4" style="color: #EF4444; text-align:center;">Could not load volunteers: ${esc(error.message)}</td></tr>`;
    }
}

// 2. Render Table Function
function renderTable(dataToRender) {
    const tbody = document.getElementById('volunteers-table-body');
    if (!dataToRender || dataToRender.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 32px;">No volunteers found.</td></tr>`;
        return;
    }

    tbody.innerHTML = dataToRender.map(vol => {
        const fullName = `${vol.first_name || ''} ${vol.last_name || ''}`.trim();
        const joinedDate = vol.created_at ? new Date(vol.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '--';

        return `
        <tr data-click="viewProfile" data-args="${Utils.args(vol.user_id)}" data-enter tabindex="0" style="cursor: pointer;">
            <td class="col-volunteer">
                <div class="volunteer-name-cell">
                    <span class="volunteer-name-text" style="font-weight: 600; color: var(--text-main); ${!vol.is_active ? 'text-decoration: line-through; color: var(--text-muted);' : ''}">${esc(fullName || 'Anonymous')}</span>
                </div>
            </td>
            <td class="col-contact">
                <div style="font-size: 13px; font-weight: 500; color: var(--text-main); word-break: break-word; overflow-wrap: anywhere;">${esc(vol.email || '--')}</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">${esc(vol.phone_number || '--')}</div>
            </td>
            <td class="col-location">
                <div style="font-size: 13px; font-weight: 500; color: var(--text-main);">${esc(vol.city || '--')}</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">Joined ${joinedDate}</div>
            </td>
            <td class="col-hours" style="text-align: right; font-weight: 600; color: ${vol.is_active ? 'var(--accent)' : 'var(--text-muted)'}; white-space: nowrap;">
                ${vol.total_hours_served || 0} hrs
            </td>
        </tr>
    `}).join('');
}

// 3. Search and filter
const dirSearchInput = document.getElementById('directory-search-input');
const dirSearchClear = document.getElementById('directory-search-clear');
const searchSoon = Utils.debounce(() => loadVolunteers(1), 300);

dirSearchInput.addEventListener('input', () => {
    dirSearchClear.style.display = dirSearchInput.value ? 'inline-flex' : 'none';
    searchSoon();
});
dirSearchClear.addEventListener('click', () => {
    dirSearchInput.value = '';
    dirSearchClear.style.display = 'none';
    dirSearchInput.focus();
    loadVolunteers(1);
});
document.getElementById('directory-status-filter').addEventListener('change', () => loadVolunteers(1));

// 4. Fetch & View Single Profile Modal Logic
window.viewProfile = async function(userId) {
    // Show Modal Loading State
    document.getElementById('profileModal').classList.add('active');
    document.getElementById('modal-body-content').style.display = 'none';
    document.getElementById('modal-name').innerText = "Loading profile...";
    document.getElementById('modal-role-city').innerText = "Fetching data...";

    try {
        const response = await ApiClient.request(`/admin/volunteers/${userId}`, 'GET');
        const user = response.data;
        currentViewingUser = user;

        // Header
        const fullName = `${user.first_name} ${user.last_name}`.trim();
        document.getElementById('modal-avatar').innerText = user.first_name ? user.first_name.charAt(0).toUpperCase() : 'V';
        document.getElementById('modal-name').innerText = fullName || 'Anonymous User';
        document.getElementById('modal-role-city').innerText = user.city ? `${user.city}` : 'Volunteer';

        // Stats Banner
        document.getElementById('modal-hours').innerText = user.total_hours_served || 0;
        document.getElementById('modal-events').innerText = user.total_activities_count || 0;
        document.getElementById('modal-status').innerText = user.is_active ? 'Active' : 'Deactivated';
        document.getElementById('modal-status').style.color = user.is_active ? '#10B981' : '#EF4444';

        // Card 1: Contact & Demographics
        document.getElementById('modal-email').innerText = user.email;
        document.getElementById('modal-phone').innerText = user.phone_number || '--';
        
        const dob = Utils.formatDate(user.date_of_birth);
        document.getElementById('modal-demographics').innerText = `${dob} / ${user.gender || '--'}`;
        document.getElementById('modal-blood').innerText = user.blood_group || 'Unknown';

        // Card 2: Background (FIX 2: Merging profession and college safely)
        document.getElementById('modal-edu').innerText = user.education_level || '--';
        const profStr = [user.profession, user.college_name].filter(Boolean).join(' / ');
        document.getElementById('modal-profession').innerText = profStr || '--';
        
        const addressStr = [user.residential_address, user.city, user.state, user.pincode].filter(Boolean).join(', ');
        document.getElementById('modal-address').innerText = addressStr || '--';

        // Card 3: Emergency & Medical
        const emergName = user.emergency_contact_name || '--';
        const emergRel = user.emergency_contact_relation ? `(${user.emergency_contact_relation})` : '';
        const emergPhone = user.emergency_contact_number || '--';
        document.getElementById('modal-emergency-contact').innerHTML = `${esc(emergName)} ${esc(emergRel)}<br><span style="font-size:12px; font-weight:400;">${esc(emergPhone)}</span>`;
        
        const medicalElement = document.getElementById('modal-medical');
        if(user.medical_conditions) {
            medicalElement.innerText = user.medical_conditions;
            medicalElement.classList.add('font-red', 'font-bold');
        } else {
            medicalElement.innerText = 'None reported';
            medicalElement.classList.remove('font-red', 'font-bold');
        }

        if (user.is_restricted) document.getElementById('modal-blood').textContent = 'Hidden';
        document.getElementById('modal-restricted-note').hidden = !user.is_restricted;
        document.getElementById('modal-emergency-card').hidden = Boolean(user.is_restricted);

        // Card 4: Tags helper
        const renderTags = (arr, elementId) => {
            const container = document.getElementById(elementId);
            container.innerHTML = (arr && arr.length > 0) 
                ? arr.map(item => `<span class="skill-tag">${esc(item)}</span>`).join('') 
                : `<span style="font-size: 13px; color: var(--text-muted); font-style: italic;">None provided</span>`;
        };

        renderTags(user.skills, 'modal-skills');
        renderTags(user.languages_spoken, 'modal-languages');
        renderTags(user.interested_activities, 'modal-interests');

        // ==========================================
        // FIX 3: Inject Event History into the UI
        // ==========================================
        let historyContainer = document.getElementById('modal-history-container');
        if (!historyContainer) {
            historyContainer = document.createElement('div');
            historyContainer.id = 'modal-history-container';
            historyContainer.className = 'profile-card full-width';
            historyContainer.style.marginTop = '16px';
            document.querySelector('.profile-grid').appendChild(historyContainer);
        }

        if (user.attendance_history && user.attendance_history.length > 0) {
            let historyHtml = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid var(--border); padding-bottom: 8px;">
                    <h4 style="margin: 0; font-size: 13px; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.05em; border: none; padding: 0;">Recent Event History</h4>
                    <span style="font-size: 11.5px; color: var(--text-muted); font-weight: 500;">${user.attendance_history.length} Event Record(s)</span>
                </div>
                <div style="max-height: 200px; overflow-y: auto; border: 1px solid var(--border); border-radius: 8px;">
                    <table style="width: 100%; font-size: 13px; border-collapse: collapse; text-align: left;">
                        <thead style="position: sticky; top: 0; background: var(--bg-color); border-bottom: 1px solid var(--border); z-index: 1;">
                            <tr>
                                <th style="padding: 10px; font-weight: 600;">Event</th>
                                <th style="padding: 10px; font-weight: 600;">Date</th>
                                <th style="padding: 10px; font-weight: 600;">Status</th>
                                <th style="padding: 10px; font-weight: 600;">Hours</th>
                                <th style="padding: 10px; font-weight: 600; text-align: right;">Action</th>
                            </tr>
                        </thead>
                        <tbody>`;
            
            historyHtml += user.attendance_history.map((record, index) => {
                const dateStr = Utils.formatDate(record.event_date);
                const status = (record.status || 'registered').toLowerCase();
                const statusColor = status === 'present' ? '#10B981' : (['withdrawn', 'absent'].includes(status) ? '#EF4444' : 'var(--text-muted)');
                const hours = parseFloat(record.hours_logged || 0).toFixed(2);
                return `<tr style="border-bottom: 1px solid var(--border);">
                    <td style="padding: 10px; font-weight: 500;">${esc(record.title || 'Untitled Event')}</td>
                    <td style="padding: 10px; color: var(--text-muted);">${dateStr}</td>
                    <td style="padding: 10px; color: ${statusColor}; font-weight: 600;">${esc(status.toUpperCase())}</td>
                    <td style="padding: 10px; font-weight: 600;">${hours} hrs</td>
                    <td style="padding: 10px; text-align: right;">
                        <button type="button" class="btn-secondary" style="padding: 3px 8px; font-size: 11.5px; display: inline-flex; align-items: center; gap: 4px; border-radius: 6px; cursor: pointer;" data-click="openPatchAttendanceModal" data-args="${Utils.args('$event', index)}" title="Adjust hours or status (PATCH)">
                            <i data-lucide="edit-3" style="width: 12px; height: 12px;"></i> Adjust
                        </button>
                    </td>
                </tr>`;
            }).join('');
            
            historyHtml += `</tbody></table></div>`;
            historyContainer.innerHTML = historyHtml;
        } else {
            historyContainer.innerHTML = `<h4>Recent Event History</h4><p style="font-size: 13px; color: var(--text-muted); font-style: italic;">No event history found.</p>`;
        }

        // ==========================================
        // FIX 4: Inject Deactivate Account Button
        // ==========================================
        let actionContainer = document.getElementById('modal-action-container');
        if (!actionContainer) {
            actionContainer = document.createElement('div');
            actionContainer.id = 'modal-action-container';
            actionContainer.style.marginTop = '24px';
            actionContainer.style.paddingTop = '16px';
            actionContainer.style.borderTop = '1px solid var(--border)';
            actionContainer.style.textAlign = 'right';
            document.getElementById('modal-body-content').appendChild(actionContainer);
        }

        const actionButton = (action, args, icon, label, color) => `
            <button type="button" class="btn-secondary" style="color: ${color};" data-click="${action}" data-args="${args}">
                <i data-lucide="${icon}" style="width: 14px; height: 14px; display: inline; margin-bottom: -2px;"></i> ${label}
            </button>`;
        // Coordinators cannot change accounts
        if (user.role === 'admin' || ApiClient.getUser()?.adminLevel === 'coordinator') {
            actionContainer.innerHTML = '';
        } else if (user.is_active) {
            actionContainer.innerHTML = actionButton('openEditContactModal', Utils.args(), 'user-pen', 'Edit Name & Contact', 'var(--text-main)')
                + ' ' + actionButton('deactivateVolunteer', Utils.args(user.user_id, fullName), 'user-x', 'Deactivate Volunteer', '#EF4444');
        } else {
            actionContainer.innerHTML = actionButton('reactivateVolunteer', Utils.args(user.user_id, fullName), 'user-check', 'Reactivate Volunteer', '#10B981');
        }

        // Reveal content
        document.getElementById('modal-body-content').style.display = 'block';
        if (window.lucide) lucide.createIcons();

    } catch (error) {
        document.getElementById('modal-name').innerText = "Error Loading Profile";
        document.getElementById('modal-role-city').innerText = error.message;
    }
}

// 5. Handle Deactivation API Call
window.deactivateVolunteer = async function(userId, name) {
    if(!await Dialog.confirm(`Are you sure you want to deactivate ${name}?\n\nThey can no longer sign in and are withdrawn from all upcoming events. You can reactivate the account later, but not the withdrawn registrations.`, { okLabel: 'Deactivate', danger: true })) return;
    
    try {
        await ApiClient.request(`/admin/volunteers/${userId}`, 'DELETE');
        Dialog.toast(`${name}'s account has been successfully deactivated.`);
        window.closeModal();
        loadVolunteers(); // Refresh table so they show up grayed out
    } catch (error) {
        Dialog.alert(`Failed to deactivate: ${error.message}`);
    }
}

window.reactivateVolunteer = async function(userId, name) {
    if (!await Dialog.confirm(`Reactivate ${name}? They can sign in again with their old password.`)) return;
    try {
        await ApiClient.request(`/admin/volunteers/${userId}/reactivate`, 'POST');
        await window.viewProfile(userId);
        loadVolunteers();
    } catch (error) {
        Dialog.alert(`Failed to reactivate: ${error.message}`);
    }
};

// Name, email and phone. Volunteers cannot change their own email or phone.
window.openEditContactModal = function() {
    if (!currentViewingUser) return;
    for (const [id, field] of [['contact-first-name', 'first_name'], ['contact-last-name', 'last_name'], ['contact-email', 'email'], ['contact-phone', 'phone_number']]) {
        document.getElementById(id).value = currentViewingUser[field] || '';
    }
    document.getElementById('editContactModal').classList.add('active');
};

window.closeEditContactModal = function() {
    document.getElementById('editContactModal').classList.remove('active');
};

window.saveContact = async function(e) {
    e.preventDefault();
    const button = document.getElementById('contact-submit-btn');
    const value = (id) => document.getElementById(id).value.trim();
    const { user_id: userId } = currentViewingUser;
    button.disabled = true;
    try {
        await ApiClient.request(`/admin/volunteers/${userId}`, 'PATCH', {
            firstName: value('contact-first-name'),
            lastName: value('contact-last-name'),
            email: value('contact-email'),
            phoneNumber: value('contact-phone'),
        });
        window.closeEditContactModal();
        await window.viewProfile(userId);
        loadVolunteers();
    } catch (error) {
        Dialog.alert(`Failed to save: ${error.message}`);
    } finally {
        button.disabled = false;
    }
};

window.closeModal = function() { 
    document.getElementById('profileModal').classList.remove('active'); 
}

// ==========================================
// 6. ATTENDANCE PATCH MODAL (PATCH /api/admin/events/{id}/attendance/{regId})
// ==========================================

const toLocalDatetimeString = Utils.toDateTimeInput;
let patchRecord = null;

window.openPatchAttendanceModal = function(e, index) {
    if (e) e.stopPropagation();
    if (!currentViewingUser || !currentViewingUser.attendance_history) return;

    const record = currentViewingUser.attendance_history[index];
    if (!record) return;

    patchRecord = record;
    const userId = currentViewingUser.user_id;
    document.getElementById('patch-reg-id').value = record.attendance_id;
    document.getElementById('patch-event-id').value = record.event_id;
    document.getElementById('patch-user-id').value = userId || '';

    // Context Card
    document.getElementById('patch-event-title').innerText = record.title || 'Event Record';
    const dateStr = Utils.formatDate(record.event_date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, 'Date N/A');
    document.getElementById('patch-event-date').innerText = dateStr;
    const volName = `${currentViewingUser.first_name || ''} ${currentViewingUser.last_name || ''}`.trim() || 'Volunteer';
    document.getElementById('patch-volunteer-name').innerText = volName;

    // Form inputs
    const statusSelect = document.getElementById('patch-status');
    if (statusSelect) statusSelect.value = (record.status || 'registered').toLowerCase();

    const hoursInput = document.getElementById('patch-hours');
    if (hoursInput) hoursInput.value = parseFloat(record.hours_logged || 0);

    const checkInInput = document.getElementById('patch-checkin-time');
    if (checkInInput) checkInInput.value = toLocalDatetimeString(record.check_in_time);

    const checkOutInput = document.getElementById('patch-checkout-time');
    if (checkOutInput) checkOutInput.value = toLocalDatetimeString(record.check_out_time);

    const remarksInput = document.getElementById('patch-remarks');
    if (remarksInput) remarksInput.value = record.admin_remarks || '';

    const modal = document.getElementById('patchAttendanceModal');
    if (modal) modal.classList.add('active');
    if (window.lucide) lucide.createIcons();
};

window.closePatchAttendanceModal = function() {
    const modal = document.getElementById('patchAttendanceModal');
    if (modal) modal.classList.remove('active');
};

window.setPatchHoursPreset = function(hrs) {
    const input = document.getElementById('patch-hours');
    if (input) input.value = hrs;
};

// New times decide the hours, until somebody types other hours.
window.updatePatchHours = function() {
    const start = document.getElementById('patch-checkin-time').value;
    const end = document.getElementById('patch-checkout-time').value;
    const hours = start && end ? (new Date(end) - new Date(start)) / 3600000 : 0;
    document.getElementById('patch-hours').value = Math.max(0, Math.round(hours * 100) / 100);
};

function setPatchTime(id, value) {
    document.getElementById(id).value = value;
    window.updatePatchHours();
}
window.setPatchCheckInNow = () => setPatchTime('patch-checkin-time', toLocalDatetimeString(new Date()));
window.clearPatchCheckIn = () => setPatchTime('patch-checkin-time', '');
window.setPatchCheckOutNow = () => setPatchTime('patch-checkout-time', toLocalDatetimeString(new Date()));
window.clearPatchCheckOut = () => setPatchTime('patch-checkout-time', '');

window.savePatchAttendance = async function(e) {
    if (e) e.preventDefault();

    const eventId = document.getElementById('patch-event-id')?.value;
    const regId = document.getElementById('patch-reg-id')?.value;
    const userId = document.getElementById('patch-user-id')?.value;
    const statusVal = document.getElementById('patch-status')?.value;
    const hoursVal = document.getElementById('patch-hours')?.value;
    const checkInVal = document.getElementById('patch-checkin-time')?.value;
    const checkOutVal = document.getElementById('patch-checkout-time')?.value;
    const remarksVal = document.getElementById('patch-remarks')?.value?.trim();

    if (!eventId || !regId) {
        Dialog.alert("Missing event or registration identifier for this record.");
        return;
    }

    const submitBtn = document.getElementById('patch-submit-btn');
    const origText = submitBtn ? submitBtn.innerText : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = 'Saving...';
    }

    try {
        // Send only what changed
        const payload = {};
        if (statusVal !== patchRecord.status) payload.status = statusVal;
        if (checkInVal !== toLocalDatetimeString(patchRecord.check_in_time)) payload.check_in_time = Utils.fromDateTimeInput(checkInVal);
        if (checkOutVal !== toLocalDatetimeString(patchRecord.check_out_time)) payload.check_out_time = Utils.fromDateTimeInput(checkOutVal);
        if (Number(hoursVal) !== Number(patchRecord.hours_logged || 0)) payload.hours_logged = Number(hoursVal);
        if (remarksVal !== (patchRecord.admin_remarks || '')) payload.admin_remarks = remarksVal || null;
        if (Object.keys(payload).length === 0) return window.closePatchAttendanceModal();

        // Execute PATCH /api/admin/events/{id}/attendance/{regId}
        await ApiClient.request(`/admin/events/${eventId}/attendance/${regId}`, 'PATCH', payload);

        window.closePatchAttendanceModal();

        // Refresh the profile data and background table so updated hours & status display instantly
        if (userId) {
            await window.viewProfile(userId);
        }
        loadVolunteers();
    } catch (err) {
        Dialog.alert(`Failed to update attendance record: ${err.message}`);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = origText;
        }
    }
};

// 7. Initialize Data on Load
document.addEventListener('DOMContentLoaded', () => ApiClient.isSignedIn() && loadVolunteers(1));

// Called from the HTML (see js/ui.js)
Actions.allow(
    'clearPatchCheckIn', 'clearPatchCheckOut', 'closeEditContactModal', 'closeModal', 'closePatchAttendanceModal',
    'deactivateVolunteer', 'openEditContactModal', 'openPatchAttendanceModal', 'reactivateVolunteer', 'saveContact',
    'savePatchAttendance', 'setPatchCheckInNow', 'setPatchCheckOutNow', 'setPatchHoursPreset', 'updatePatchHours',
    'viewProfile',
);
