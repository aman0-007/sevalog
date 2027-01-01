// Offline support. Pages and assets come from the network first and fall back to
// the last copy. API answers are personal and are never stored.
const CACHE_NAME = 'sevalog-v22';
const OFFLINE_PAGE = '/offline.html';
const APP_SHELL = [
    '/index.html', OFFLINE_PAGE, '/frontend/login.html', '/frontend/home.css', '/js/home.js', '/js/start.js', '/assets/home/logo.svg', '/frontend/public-layout.css', '/frontend/login.css',
    '/frontend/public-main.js', '/js/config.js', '/js/utils.js', '/js/ui.js', '/js/api.js', '/js/auth.js', '/js/pwa.js', '/assets/icon.svg', '/assets/vendor/lucide.min.js',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        // One missing file must not stop the installation.
        caches.open(CACHE_NAME).then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url)))),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
            .then(() => self.clients.claim()),
    );
});

function isCacheable(url, request) {
    if (request.headers.has('Authorization')) return false;
    if (url.origin === self.location.origin) return !url.pathname.startsWith('/api/');
    return FONT_HOSTS.includes(url.hostname);
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || !isCacheable(url, request)) return;

    // Reset links and page addresses can hold tokens and ids: store pages without them.
    const isPage = request.mode === 'navigate';
    const hasSecretPath = /\/(reset|forgot)[-_]password/.test(url.pathname);
    const key = isPage ? url.origin + url.pathname : request;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
            const response = await fetch(request);
            if (response.ok && !hasSecretPath) event.waitUntil(cache.put(key, response.clone()));
            return response;
        } catch (error) {
            const stored = await cache.match(key) || (isPage && await cache.match(OFFLINE_PAGE));
            if (stored) return stored;
            throw error;
        }
    })());
});
