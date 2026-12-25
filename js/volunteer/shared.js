// Pieces used by several volunteer pages.
const VolunteerUI = (() => {
    const ICONS = {
        success: '<path d="M20 6L9 17l-5-5"></path>',
        error: '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
    };

    function showToast(message, success = true) {
        let toast = document.querySelector('.notification-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'notification-toast';
            toast.setAttribute('role', 'status');
            toast.innerHTML = '<div class="toast-icon"></div><div class="toast-message"></div>';
            document.body.appendChild(toast);
        }
        const icon = toast.querySelector('.toast-icon');
        icon.style.background = success ? '#10B981' : '#EF4444';
        icon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${success ? ICONS.success : ICONS.error}</svg>`;
        toast.querySelector('.toast-message').innerText = message;
        toast.classList.add('show');
        clearTimeout(toast.dismissTimeout);
        toast.dismissTimeout = setTimeout(() => toast.classList.remove('show'), 4000);
    }

    const hasEnded = (ev) => ev.has_ended || ['completed', 'cancelled'].includes(ev.dynamic_status) || Utils.eventMoment(ev, 'end_time') < new Date();

    const closedLabel = (text, color = 'var(--text-muted)') => `<span style="font-size: 13px; font-weight: 700; color: ${color};">${Utils.esc(text)}</span>`;

    const registerButton = (ev) => (ev.is_full
        ? `<button class="btn-register action-btn" data-action="register" data-event-id="${Utils.esc(ev.event_id)}" style="background: #F59E0B; border-color: #F59E0B; color: #FFFFFF;">Join Waitlist</button>`
        : `<button class="btn-register action-btn" data-action="register" data-event-id="${Utils.esc(ev.event_id)}">Register</button>`);

    const timeRange = (ev) => (ev.start_time ? [ev.start_time, ev.end_time].filter(Boolean).map((t) => t.slice(0, 5)).join(' - ') : 'TBA');

    // One event card. actionHtml comes from the page.
    function eventCard(ev, actionHtml) {
        const { esc } = Utils;
        const muted = hasEnded(ev);
        return `
            <div class="event-ticket" data-card-id="${esc(ev.event_id)}" tabindex="0" style="${muted ? 'opacity: 0.8;' : ''}">
                <div class="ticket-date" style="${muted ? 'background: #F1F5F9; color: #64748B;' : ''}">
                    <span class="month" style="${muted ? 'color: #64748B;' : ''}">${esc(Utils.formatDate(ev.event_date, { month: 'short' }).toUpperCase())}</span>
                    <span class="day">${esc(Utils.formatDate(ev.event_date, { day: '2-digit' }))}</span>
                </div>
                <div class="ticket-details">
                    <h4>${esc(ev.title)}</h4>
                    <div class="t-row"><i data-lucide="clock"></i> ${esc(timeRange(ev))}</div>
                    <div class="t-row"><i data-lucide="map-pin"></i> ${esc(ev.location_name || 'Location TBD')}</div>
                    <div class="ticket-actions">${actionHtml}</div>
                </div>
            </div>`;
    }

    // Open a card with the mouse or the Enter key, but not when a button in it was used.
    function onCardOpen(container, open) {
        const handle = (e) => {
            const card = e.target.closest('.event-ticket');
            if (card && !e.target.closest('.ticket-actions')) open(card.dataset.cardId);
        };
        container.addEventListener('click', handle);
        container.addEventListener('keydown', (e) => e.key === 'Enter' && handle(e));
    }

    // Map preview and link in the event details dialog.
    function showMap(ev) {
        const link = document.getElementById('detail-map-link');
        const embed = document.getElementById('detail-map-embed');
        const url = Utils.mapEmbedUrl(ev);
        if (link) {
            link.href = Utils.safeUrl(ev.google_maps_link) || '#';
            link.rel = 'noopener noreferrer';
            link.style.display = Utils.safeUrl(ev.google_maps_link) ? 'inline-flex' : 'none';
        }
        if (embed) {
            embed.style.display = url ? 'block' : 'none';
            if (url) document.getElementById('detail-map-iframe').src = url;
        }
    }

    const personName = (row) => `${row.first_name || 'Volunteer'}${row.last_name_initial ? ` ${row.last_name_initial}.` : ''}`;

    return { showToast, hasEnded, closedLabel, registerButton, timeRange, eventCard, onCardOpen, showMap, personName };
})();
