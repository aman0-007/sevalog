const { esc } = Utils;

// ==========================================
// DASHBOARD.JS (Clean Custom API Integration)
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
    let globalEventsData = [];
    
    // ==========================================
    // 1. Initial Authentication Check
    // ==========================================
    if (!ApiClient.isSignedIn()) return; // auth.js redirects

    loadDashboardStats();
    loadUpcomingEvents();
    loadCommunityFeed();
    loadLeaderboard();

    // ==========================================
    // 2. Load Dashboard Stats (Hours & Activities)
    // ==========================================
    async function loadDashboardStats() {
        try {
            const response = await ApiClient.request('/volunteer/dashboard', 'GET');
            
            // Your API groups this inside "impact"
            const stats = response.data.impact; 

            const totalHours = parseFloat(stats.total_hours_logged || 0);
            document.getElementById('stat-hours').innerText = Math.round(totalHours * 100) / 100;
            document.getElementById('stat-count').innerText = stats.total_activities_attended || 0;
            document.getElementById('stat-rank').innerText = stats.current_rank;

            const hasNextRank = stats.next_rank_hours !== null && stats.next_rank_hours !== undefined;
            const nextTarget = hasNextRank ? parseFloat(stats.next_rank_hours) : totalHours;
            updateMilestoneRing(totalHours, nextTarget, !hasNextRank);
        } catch (error) {
            console.error("Failed to load dashboard stats:", error);
        }
    }

    // ==========================================
    // 3. Load Upcoming Events
    // ==========================================
    async function loadUpcomingEvents() {
        const container = document.getElementById('upcoming-events-list');
        if (!container) return;

        container.innerHTML = '<div class="loading-state"><i data-lucide="loader-2" class="spin"></i> Loading events...</div>';

        try {
            const response = await ApiClient.request('/volunteer/events', 'GET');
            const data = response.data || [];
            globalEventsData = data;

            const upcomingEvents = data.filter((ev) => !VolunteerUI.hasEnded(ev));

            if (upcomingEvents.length === 0) {
                container.innerHTML = '<p class="empty-msg">There are no upcoming events yet.</p>';
                return;
            }

            const eventCards = upcomingEvents.map((ev) => {
                const userStatus = ev.user_registration_status;
                let action;
                if (['registered', 'present', 'waitlisted'].includes(userStatus)) {
                    action = `<span class="registered-pill">${esc(userStatus.charAt(0).toUpperCase() + userStatus.slice(1))}</span>`;
                } else if (!ev.registration_open) {
                    action = VolunteerUI.closedLabel('Closed');
                } else {
                    action = VolunteerUI.registerButton(ev);
                }
                return VolunteerUI.eventCard(ev, `${action}
                    <span style="font-size: 13px; font-weight: 700; color: var(--accent-primary);">${esc(ev.category || 'Seva Activity')}</span>`);
            });

            container.innerHTML = `<div class="ticket-grid">${eventCards.join('')}</div>`;
            if (typeof lucide !== 'undefined') lucide.createIcons();

        } catch (err) {
            console.error('Error loading upcoming events:', err);
            container.innerHTML = '<p class="empty-msg">Unable to load events.</p>';
        }
    }

    // ==========================================
    // 4. Handle Event Registration
    // ==========================================
    const eventsList = document.getElementById('upcoming-events-list');
    if (eventsList) {
        VolunteerUI.onCardOpen(eventsList, (id) => window.openEventDetails(id));
        eventsList.addEventListener('click', async (e) => {
            const btn = e.target.closest('.action-btn');
            if (!btn) return;
            const label = btn.innerText;
            btn.disabled = true;
            btn.innerText = 'Registering...';
            try {
                // The answer says whether there was a place or the volunteer is on the waitlist
                const response = await ApiClient.request(`/volunteer/events/${btn.dataset.eventId}/register`, 'POST');
                VolunteerUI.showToast(response.message);
                await loadUpcomingEvents();
            } catch (err) {
                VolunteerUI.showToast(err.message, false);
                if (String(err.code).startsWith('ALREADY_')) return loadUpcomingEvents();
                btn.disabled = false;
                btn.innerText = label;
            }
        });
    }

    // ==========================================
    // 5. Progress Ring
    // ==========================================
    function updateMilestoneRing(currentHours, nextMilestone, isMaxRank) {
        let hoursLeft = nextMilestone - currentHours;
        if (hoursLeft < 0) hoursLeft = 0; 
        
        document.getElementById('hours-left').innerText = isMaxRank ? 'MAX' : Math.round(hoursLeft * 100) / 100;

        const circle = document.getElementById('milestone-ring');
        if (!circle) return;

        const radius = circle.r.baseVal.value;
        const circumference = radius * 2 * Math.PI;
        
        circle.style.strokeDasharray = `${circumference} ${circumference}`;
        circle.style.strokeDashoffset = circumference;

        // Prevent division by zero
        const percentFill = isMaxRank ? 1 : (currentHours / nextMilestone);
        const safePercent = Math.min(Math.max(percentFill, 0), 1); 
        const offset = circumference - (safePercent * circumference);

        setTimeout(() => {
            circle.style.strokeDashoffset = offset;
        }, 300);
    }

    window.openEventDetails = function(eventId) {
        const ev = globalEventsData.find(e => e.event_id === eventId);
        if (!ev) return;

        document.getElementById('detail-title').innerText = ev.title;
        document.getElementById('detail-category').innerText = ev.category || 'Seva Activity';

        const badge = document.getElementById('detail-status-badge');
        const badges = {
            present: '<i data-lucide="award" style="width: 14px;"></i> Verified Attendance',
            registered: '<i data-lucide="check-circle" style="width: 14px;"></i> Registered',
            waitlisted: '<i data-lucide="clock" style="width: 14px;"></i> Waitlisted',
        };
        badge.innerHTML = badges[ev.user_registration_status] || '';
        badge.style.display = badge.innerHTML ? 'inline-flex' : 'none';

        const evDate = Utils.formatDate(ev.event_date);
        const time = VolunteerUI.timeRange(ev);
        document.getElementById('detail-datetime').innerText = `${evDate}\n${time}`;

        const contactName = ev.contact_person_name || 'Not provided';
        const contactPhone = ev.contact_person_phone ? `\n${ev.contact_person_phone}` : '';
        document.getElementById('detail-contact').innerText = `${contactName}${contactPhone}`;

        document.getElementById('detail-location-name').innerText = ev.location_name || 'Location TBD';

        const addrElement = document.getElementById('detail-address');
        if (ev.location_address && ev.location_address !== ev.location_name) {
            addrElement.innerText = ev.location_address;
            addrElement.style.display = 'block';
        } else {
            addrElement.style.display = 'none';
        }

        VolunteerUI.showMap(ev);

        document.getElementById('detail-desc').innerText = ev.description || 'No description provided.';
        document.getElementById('eventDetailsModal').classList.add('active');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    };

    window.closeDetailsModal = function() {
        document.getElementById('eventDetailsModal').classList.remove('active');
    };

    async function loadLeaderboard() {
        const container = document.getElementById('global-mini-leaderboard');
        if (!container) return;
        try {
            const { data } = await ApiClient.request('/volunteer/leaderboard?type=global', 'GET');
            container.innerHTML = data.length === 0
                ? '<p class="empty-msg">Rankings appear once service hours are recorded.</p>'
                : data.slice(0, 5).map((row, i) => `
                    <div class="feed-item" style="display: flex; justify-content: space-between; gap: 12px; padding: 12px 24px;">
                        <span><strong>#${i + 1}</strong> ${esc(VolunteerUI.personName(row))}${row.is_me ? ' (you)' : ''}</span>
                        <strong>${esc(Number(row.total_hours) || 0)} hrs</strong>
                    </div>`).join('');
        } catch (err) {
            console.error('Error loading leaderboard:', err);
            container.innerHTML = '<p class="empty-msg">Unable to load the leaderboard right now.</p>';
        }
    }

    async function loadCommunityFeed() {
        const feedContainer = document.getElementById('community-feed');
        if (!feedContainer) return;

        try {
            const response = await ApiClient.request('/volunteer/feed?limit=5', 'GET');
            const activities = response.data || [];
            
            if (activities.length === 0) {
                feedContainer.innerHTML = '<p class="empty-msg">No recent community activity.</p>';
                return;
            }

            feedContainer.innerHTML = activities.map((act, index) => {
                // Parse date for UI
                const date = new Date(act.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                
                return `
                    <div class="feed-item">
                        <div class="feed-dot" ${index === 0 ? 'style="animation: livePulse 2s infinite; background: #10B981; box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.1);"' : ''}></div>
                        <div class="feed-content">
                            <strong>${esc(VolunteerUI.personName(act))}</strong> ${esc(act.action)}
                            ${act.event_title ? `<br><span style="color: var(--accent-primary); font-size: 13px;">${esc(act.event_title)}</span>` : ''}
                            <div class="feed-time">${date}</div>
                        </div>
                    </div>
                `;
            }).join('');
        } catch (err) {
            console.error('Error loading community feed:', err);
            feedContainer.innerHTML = '<p class="empty-msg">Unable to load feed right now.</p>';
        }
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
});

// Called from the HTML (see js/ui.js)
Actions.allow(
    'closeDetailsModal',
);
