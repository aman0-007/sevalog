// ==========================================
// OPPORTUNITIES.JS (Seva Hub Logic using ApiClient)
// Uses /api/public/events and /api/public/events/{id}
// ==========================================

const { esc: escapeHTML } = Utils;
const REGISTER_URL = 'login.html?redirect=volunteer/my-events.html';

document.addEventListener('DOMContentLoaded', () => {
    const upcomingGrid = document.getElementById('upcoming-grid');
    const pastGrid = document.getElementById('past-grid');
    const modal = document.getElementById('publicEventModal');
    const modalCloseBtn = document.getElementById('modal-close-btn');

    // Close modal handlers
    if (modalCloseBtn) {
        modalCloseBtn.addEventListener('click', closeEventModal);
    }
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeEventModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.style.display !== 'none') {
            closeEventModal();
        }
    });

    function closeEventModal() {
        if (modal) modal.style.display = 'none';
    }

    // Load one list with a "Show more" button. render(events, append) draws the cards.
    const PAGE_SIZE = 12;
    async function loadList(period, grid, render, offset = 0) {
        if (!grid) return;
        try {
            const { data, pagination } = await ApiClient.request(`/public/events?period=${period}&limit=${PAGE_SIZE}&offset=${offset}`);
            render(data, offset > 0);
            const shown = offset + data.length;
            if (data.length > 0 && shown < pagination.totalRecords) {
                const more = document.createElement('button');
                more.type = 'button';
                more.className = 'btn btn-outline';
                more.style.alignSelf = 'center';
                more.textContent = 'Show more';
                more.addEventListener('click', () => {
                    more.remove();
                    loadList(period, grid, render, shown);
                });
                grid.appendChild(more);
            }
        } catch (err) {
            console.error(`Error loading ${period} events:`, err);
            const message = `<div class="empty-state">${period === 'past' ? 'Event history is not available right now.' : 'Unable to load events at this moment. Please try again later.'}</div>`;
            if (offset > 0) grid.insertAdjacentHTML('beforeend', message);
            else grid.innerHTML = message;
        }
    }

    const registerLink = (ev, style) => (ev.registration_open
        ? `<a href="${REGISTER_URL}" class="btn btn-primary" style="${style}">${ev.is_full ? 'Join Waitlist' : 'Register'}</a>`
        : '');

    // Cards open the details; links in them keep working
    if (upcomingGrid) {
        const open = (e) => {
            const card = e.target.closest('.event-card');
            if (card && !e.target.closest('a')) openPublicEventDetails(card.dataset.eventId);
        };
        upcomingGrid.addEventListener('click', open);
        upcomingGrid.addEventListener('keydown', (e) => e.key === 'Enter' && e.target.matches('.event-card') && open(e));
    }

    // Render Upcoming Events Grid
    function renderUpcoming(events, append) {
        if (events.length === 0 && !append) {
            upcomingGrid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 48px 24px; background: white; border-radius: 16px; border: 1px solid var(--border-light);">
                    <div style="width: 56px; height: 56px; background: var(--bg-surface); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; color: var(--accent-primary);">
                        <i data-lucide="calendar" style="width: 28px; height: 28px;"></i>
                    </div>
                    <h3 style="font-size: 18px; font-weight: 700; margin-bottom: 8px; color: var(--text-main);">No Upcoming Events Scheduled</h3>
                    <p style="color: var(--text-muted); max-width: 440px; margin: 0 auto; font-size: 14px;">We are currently planning our next community seva drives. Please check back soon or join our community to receive updates!</p>
                </div>
            `;
            if (window.lucide) lucide.createIcons();
            return;
        }

        if (!append) upcomingGrid.innerHTML = '';
        upcomingGrid.insertAdjacentHTML('beforeend', events.map((ev, i) => {
            const evId = escapeHTML(ev.event_id);
            const monthStr = Utils.formatDate(ev.event_date, { month: 'short' });
            const dayStr = Utils.formatDate(ev.event_date, { day: 'numeric' });
            const timeStr = ev.start_time ? ev.start_time.substring(0, 5) : 'TBD';
            const locationStr = ev.location_name || ev.location_address || 'Community Center';
            const places = ev.max_volunteers ? `${ev.current_registered} / ${ev.max_volunteers} places taken` : `${ev.current_registered || 0} registered`;

            return `
                <div class="event-card reveal active" tabindex="0" data-event-id="${evId}" style="transition-delay: ${i * 0.05}s">
                    <div class="event-card-header">
                        <span class="category-badge">${escapeHTML(ev.category || 'General')}</span>
                        <div class="date-box">
                            <div class="month">${monthStr}</div>
                            <div class="day">${dayStr}</div>
                        </div>
                    </div>
                    <div class="event-card-body">
                        <h3>${escapeHTML(ev.title)}</h3>
                        <div class="event-detail"><i data-lucide="clock"></i> ${timeStr}${ev.end_time ? ' - ' + ev.end_time.substring(0, 5) : ''}</div>
                        <div class="event-detail"><i data-lucide="map-pin"></i> ${escapeHTML(locationStr)}</div>
                    </div>
                    <div class="event-card-footer">
                        <div class="capacity-info">
                            <span>${escapeHTML(places)}</span>
                            <span style="font-weight: 700; color: var(--accent-primary);">${escapeHTML(ev.registration_status_message)}</span>
                        </div>
                        <div style="display: flex; gap: 8px; margin-top: 12px;">
                            <button type="button" class="btn btn-outline btn-view-details" data-event-id="${evId}" style="flex: 1; justify-content: center; font-size: 13px; padding: 10px;">
                                View Details
                            </button>
                            ${registerLink(ev, 'flex: 1; justify-content: center; font-size: 13px; padding: 10px;')}
                        </div>
                    </div>
                </div>
            `;
        }).join(''));

        if (window.lucide) lucide.createIcons();

    }

    // Render Past Events (Horizontal Scroll / Grid)
    function renderPast(events, append) {
        if (events.length === 0 && !append) {
            pastGrid.innerHTML = `<div class="empty-state" style="text-align: left; color: var(--text-muted); font-size: 14px;">Recent past activities and community milestones will appear here.</div>`;
            return;
        }

        if (!append) pastGrid.innerHTML = '';
        pastGrid.insertAdjacentHTML('beforeend', events.map((ev, i) => {
            const dateFormatted = Utils.formatDate(ev.event_date);
            const locationStr = ev.location_name || ev.location_address || '';

            return `
                <div class="past-card reveal active" style="transition-delay: ${i * 0.05}s">
                    <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 8px; font-weight: 600;">
                        ${dateFormatted}
                    </div>
                    <h4>${escapeHTML(ev.title)}</h4>
                    <p style="font-size: 13px; color: var(--text-muted); margin: 6px 0 14px;">${escapeHTML(locationStr)}</p>
                    <div class="past-stats">
                        <div><i data-lucide="check-circle" style="color: #10B981;"></i> ${ev.status === 'completed' ? 'Completed' : 'Ended'}</div>
                    </div>
                </div>
            `;
        }).join(''));

        if (window.lucide) lucide.createIcons();
    }

    // Open Event Details Modal using GET /api/public/events/{id}
    async function openPublicEventDetails(eventId) {
        if (!modal) return;
        modal.style.display = 'flex';

        const categoryEl = document.getElementById('modal-ev-category');
        const titleEl = document.getElementById('modal-ev-title');
        const datetimeEl = document.getElementById('modal-ev-datetime');
        const bodyEl = document.getElementById('modal-ev-body');

        if (titleEl) titleEl.innerText = "Loading Event Details...";
        if (categoryEl) categoryEl.innerText = "Loading";
        if (datetimeEl) datetimeEl.innerHTML = "";
        if (bodyEl) bodyEl.innerHTML = `<div style="text-align:center; padding: 40px; color: var(--text-muted);"><i data-lucide="loader-2" class="spin"></i> Fetching details...</div>`;
        if (window.lucide) lucide.createIcons();

        try {
            const res = await ApiClient.request(`/public/events/${eventId}`, 'GET');
            const ev = res.data;

            if (categoryEl) categoryEl.innerText = ev.category || 'Community Service';
            if (titleEl) titleEl.innerText = ev.title;

            const dateStr = Utils.formatDate(ev.event_date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }, '');
            const startTimeStr = ev.start_time ? ev.start_time.substring(0, 5) : '';
            const endTimeStr = ev.end_time ? ev.end_time.substring(0, 5) : '';

            if (datetimeEl) {
                datetimeEl.innerHTML = `
                    <i data-lucide="calendar" style="width: 15px; height: 15px;"></i> ${dateStr}
                    ${startTimeStr ? `&nbsp;•&nbsp;<i data-lucide="clock" style="width: 15px; height: 15px;"></i> ${startTimeStr}${endTimeStr ? ` - ${endTimeStr}` : ''}` : ''}
                `;
            }

            if (bodyEl) {
                bodyEl.innerHTML = `
                    <div style="display: flex; flex-direction: column; gap: 16px;">
                        <div style="background: var(--bg-surface); padding: 14px 16px; border-radius: 10px; display: flex; align-items: flex-start; gap: 12px;">
                            <i data-lucide="map-pin" style="color: var(--accent-primary); flex-shrink: 0; margin-top: 2px;"></i>
                            <div>
                                <div style="font-weight: 600; font-size: 14px; color: var(--text-main);">${escapeHTML(ev.location_name || 'Location')}</div>
                                <div style="font-size: 13px; color: var(--text-muted); margin-top: 2px;">${escapeHTML(ev.location_address || 'Address provided upon registration')}</div>
                            </div>
                        </div>

                        <div>
                            <h4 style="font-size: 13px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; margin-bottom: 6px;">About this Event</h4>
                            <p style="font-size: 14px; line-height: 1.6; color: var(--text-main); white-space: pre-line;">${escapeHTML(ev.description || 'Join fellow volunteers in making a tangible difference in the community.')}</p>
                        </div>

                        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border-light); display: flex; gap: 12px; align-items: center;">
                            <div style="font-size: 13px; color: var(--text-muted);">
                                <strong>${escapeHTML(ev.registration_status_message)}</strong>
                            </div>
                            <div style="margin-left: auto; display: flex; gap: 8px;">
                                ${registerLink(ev, 'padding: 10px 20px; font-size: 14px;')}
                                <a href="join-us.html" class="btn btn-outline" style="padding: 10px 16px; font-size: 14px;">
                                    Join SevaLog
                                </a>
                            </div>
                        </div>
                    </div>
                `;
            }

            if (window.lucide) lucide.createIcons();

        } catch (err) {
            console.error("Failed to load public event details:", err);
            if (bodyEl) {
                bodyEl.innerHTML = `<div style="color: #EF4444; padding: 20px; text-align: center;">Unable to load event details (${escapeHTML(err.message || 'Error')}).</div>`;
            }
        }
    }

    // Real photos replace the sample pictures as soon as an admin has posted some
    async function loadGallery() {
        const gallery = document.querySelector('.masonry-gallery');
        if (!gallery) return;
        try {
            const { data } = await ApiClient.request('/public/gallery?limit=12');
            if (data.length === 0) return;
            gallery.innerHTML = data.map((post, i) => `
                <figure class="gallery-item${i === 0 ? ' large' : ''}" style="margin: 0;">
                    <img src="${escapeHTML(ApiClient.baseUrl + post.image_path)}" alt="${escapeHTML(post.title)}" title="${escapeHTML(post.description || post.title)}" loading="lazy">
                </figure>`).join('');
        } catch (err) {
            console.warn('Gallery not loaded:', err.message);
        }
    }

    // Initialize Hub
    loadList('upcoming', upcomingGrid, renderUpcoming);
    loadList('past', pastGrid, renderPast);
    loadGallery();
});
