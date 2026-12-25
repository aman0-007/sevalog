// Serves the website. Only the folders and files listed here are public.
const path = require('path');
const fs = require('fs');
const compression = require('compression');
const express = require('express');

const ROOT = path.join(__dirname, '..');
const PUBLIC_FILES = new Set(['index.html', 'offline.html', 'manifest.json', 'sw.js']);
const PUBLIC_FOLDERS = ['assets', 'frontend', 'js'];
// Short URLs such as /login or /volunteers.html are looked up in these folders.
const SHORT_URL_FOLDERS = ['frontend', 'frontend/admin', 'frontend/volunteer'];
const ASSET = /\.(css|js|png|jpe?g|svg|ico|json|woff2?|map)$/i;
// Pages that carry an id or token in the path, e.g. /reset-password/:userId/:token
const PAGE_WITH_PATH = /^\/(?:frontend\/)?(reset-password|forgot-password|verify)(?:\.html)?(?:\/.*)?$/;

function publicFile(relative) {
    const clean = path.posix.normalize(relative).replace(/^\/+/, '');
    const parts = clean.split('/');
    if (parts.some((p) => p === '..' || p.startsWith('.')) || clean.includes('\\') || clean.includes('\0')) return null;
    if (!PUBLIC_FILES.has(clean) && !PUBLIC_FOLDERS.includes(parts[0])) return null;
    try {
        return fs.statSync(path.join(ROOT, clean)).isFile() ? clean : null;
    } catch {
        return null; // missing, or a name too long to be a file
    }
}

// Path of the file that answers a URL, relative to ROOT, or null.
function resolve(urlPath) {
    let p;
    try {
        p = decodeURIComponent(urlPath);
    } catch {
        return null;
    }
    if (p === '/') return 'index.html';
    for (const folder of ['', ...SHORT_URL_FOLDERS]) {
        const found = publicFile(`${folder}${p}`) || publicFile(`${folder}${p}.html`);
        if (found) return found;
    }
    if (ASSET.test(p)) {
        // Relative links on a page with a path resolve to e.g. /reset-password/<id>/js/api.js
        const [, folder, name] = /\/(?:(js|frontend|admin|volunteer)\/)?([^/]+)$/.exec(p) || [];
        return (folder && (publicFile(`${folder}/${name}`) || publicFile(`frontend/${folder}/${name}`))) || publicFile(`frontend/${name}`) || publicFile(`js/${name}`);
    }
    const page = PAGE_WITH_PATH.exec(p);
    return page ? `frontend/${page[1]}.html` : null;
}

// The API address that the pages will use: API_BASE_URL, or the one written in js/config.js.
function apiOrigin(apiBaseUrl) {
    const url = apiBaseUrl || /apiBaseUrl: '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'))?.[1] || '';
    return URL.canParse(url) ? new URL(url).origin : ''; // a relative address is this site itself
}

// Scripts only from this site and never inline, so text that slips into a page cannot run.
// Styles stay open: the pages use many style attributes.
const contentSecurityPolicy = (api) => [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' ${api} https://fonts.googleapis.com https://fonts.gstatic.com`,
    `img-src 'self' data: blob: ${api} https://images.unsplash.com`,
    "media-src 'self' blob:",
    'frame-src https://maps.google.com https://www.google.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
].join('; ').replace(/ {2,}/g, ' ');

function createApp({ apiBaseUrl = '' } = {}) {
    const app = express();
    const csp = contentSecurityPolicy(apiOrigin(apiBaseUrl));
    app.use(compression());
    app.disable('x-powered-by');

    app.use((req, res, next) => {
        res.set({
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'SAMEORIGIN',
            'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
            // Reset links hold a secret token: never pass the address on to other sites.
            'Referrer-Policy': 'same-origin',
            'Content-Security-Policy': csp,
        });
        next();
    });

    app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

    app.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).set('Allow', 'GET, HEAD').send('Method Not Allowed');
        const file = resolve(req.path);
        if (!file) return next();
        // Signed-in pages check their folder in the address, so always show them there.
        if (/^frontend\/(admin|volunteer)\/.*\.html$/.test(file) && !req.path.startsWith('/frontend/')) {
            return res.redirect(302, `/${file}${req.url.slice(req.path.length)}`);
        }
        // "no-cache" still allows storing, but checks for a new version every time.
        res.set('Cache-Control', file === 'sw.js' ? 'no-store' : 'no-cache');
        if (file === 'js/config.js' && apiBaseUrl) {
            return res.type('js').send(`window.SEVALOG_CONFIG = ${JSON.stringify({ apiBaseUrl })};\n`);
        }
        return res.sendFile(file, { root: ROOT, cacheControl: false });
    });

    app.use((req, res) => res.status(404).sendFile('frontend/404.html', { root: ROOT }));
    return app;
}

module.exports = { createApp, resolve };
