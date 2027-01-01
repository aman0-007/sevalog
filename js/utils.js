// Helpers shared by every page. Load after config.js and before api.js.
const Utils = (() => {
    const HTML_CHARS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

    // Escape a value for HTML text or a quoted attribute.
    // Anything that came from a person or the API goes through here before innerHTML.
    const esc = (value) => (value === null || value === undefined ? '' : String(value).replace(/[&<>"']/g, (c) => HTML_CHARS[c]));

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

    return { esc, certificateText, parseDate, formatDate };
})();

if (typeof module !== 'undefined') module.exports = Utils;
