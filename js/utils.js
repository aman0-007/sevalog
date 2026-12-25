// Helpers shared by every page. Load after config.js and before api.js.
const Utils = (() => {
    const HTML_CHARS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

    // Escape a value for HTML text or a quoted attribute.
    // Anything that came from a person or the API goes through here before innerHTML.
    const esc = (value) => (value === null || value === undefined ? '' : String(value).replace(/[&<>"']/g, (c) => HTML_CHARS[c]));

    // A string argument for an inline handler: onclick="open(${jsArg(title)})"
    const jsArg = (value) => esc(JSON.stringify(value === null || value === undefined ? '' : String(value)));

    // Plain text to HTML with clickable http(s) links and line breaks.
    const linkify = (text, emptyText = '--') => {
        if (!text) return esc(emptyText);
        return String(text)
            .split(/(https?:\/\/[^\s<>"']+)/g)
            .map((part, i) => (i % 2 ? `<a href="${esc(part)}" target="_blank" class="auto-link" rel="noopener noreferrer">${esc(part)}</a>` : esc(part)))
            .join('')
            .replace(/\n/g, '<br>');
    };

    // Certificate texts are stored as small pieces of HTML. Keep the wording and
    // the emphasis, drop every other tag and every attribute.
    const certificateText = (html, fallback) => {
        const source = new DOMParser().parseFromString(html || '', 'text/html').body;
        const render = (node) => {
            if (node.nodeType === Node.TEXT_NODE) return esc(node.textContent);
            if (node.nodeType !== Node.ELEMENT_NODE || ['SCRIPT', 'STYLE'].includes(node.tagName)) return '';
            const inner = Array.from(node.childNodes, render).join('');
            return ['STRONG', 'B'].includes(node.tagName) ? `<strong style="color: #0F172A;">${inner}</strong>` : inner;
        };
        const text = Array.from(source.childNodes, render).join('').trim();
        return `<p class="cert-text">${text || esc(fallback)}</p>`;
    };

    const pad = (n) => String(n).padStart(2, '0');

    // "2026-12-25" as local midnight. new Date("2026-12-25") is midnight UTC,
    // which is the day before in half of the world.
    const parseDate = (value) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
        return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(NaN);
    };
    const formatDate = (value, options = { day: 'numeric', month: 'short', year: 'numeric' }, fallback = '--') => {
        const d = parseDate(value);
        return Number.isNaN(d.getTime()) ? fallback : d.toLocaleDateString('en-IN', options);
    };
    const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    // Value for <input type="datetime-local">, and back to an unambiguous time.
    const toDateTimeInput = (value) => {
        const d = value ? new Date(value) : new Date(NaN);
        return Number.isNaN(d.getTime()) ? '' : `${toDateInput(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    const fromDateTimeInput = (value) => (value ? new Date(value).toISOString() : null);

    // Events are entered and held in Indian time, wherever the browser is.
    const eventMoment = (event, field) => {
        const date = String(event.event_date || '').slice(0, 10);
        const time = event[field] || (field === 'end_time' ? '23:59:00' : '00:00:00');
        return new Date(`${date}T${time}+05:30`);
    };

    // Deadlines belong to the event form, so they are Indian time as well.
    const INDIA_OFFSET_MS = 5.5 * 3600000;
    const toIndianInput = (value) => (value ? new Date(new Date(value).getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 16) : '');
    const fromIndianInput = (value) => (value ? new Date(`${value}:00+05:30`).toISOString() : null);

    // Only http(s) links may become an href or iframe source.
    const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : '');
    const mapEmbedUrl = (event) => {
        const link = safeUrl(event.google_maps_link);
        if (/^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/i.test(link)) return link;
        const place = [event.location_name, event.location_address].filter(Boolean).join(' ');
        return place ? `https://maps.google.com/maps?q=${encodeURIComponent(place)}&output=embed` : '';
    };

    const debounce = (fn, ms) => {
        let timer;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), ms);
        };
    };

    // "Page 2 of 5" with buttons. Renders nothing when everything fits on one page.
    const renderPager = (container, pagination, onPage) => {
        if (!container) return;
        container.innerHTML = '';
        const { currentPage = 1, totalPages = 1 } = pagination || {};
        if (totalPages <= 1) return;
        const button = (label, page, disabled) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'pager-btn';
            b.textContent = label;
            b.disabled = disabled;
            b.addEventListener('click', () => onPage(page));
            return b;
        };
        const status = document.createElement('span');
        status.textContent = `Page ${currentPage} of ${totalPages}`;
        container.append(button('Previous', currentPage - 1, currentPage <= 1), status, button('Next', currentPage + 1, currentPage >= totalPages));
    };

    return {
        esc, jsArg, linkify, certificateText, parseDate, formatDate, toDateInput, toDateTimeInput,
        fromDateTimeInput, eventMoment, toIndianInput, fromIndianInput, safeUrl, mapEmbedUrl, debounce, renderPager,
    };
})();

if (typeof module !== 'undefined') module.exports = Utils;
