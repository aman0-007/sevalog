const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp, resolve } = require('../../server/app');

test('all kinds of page addresses lead to the right file', () => {
    const expected = {
        '/': 'index.html',
        '/index.html': 'index.html',
        '/about': 'frontend/about.html',
        '/admin': 'frontend/admin.html',
        '/verify': 'frontend/verify.html',
        '/verify/0f8fad5b-d9cb-469f-a165-70867728950e': 'frontend/verify.html',
        '/reset-password/user-1/abc.def.ghi': 'frontend/reset-password.html',
        '/frontend/reset-password/user-1/abc.def.ghi': 'frontend/reset-password.html',
        '/reset-password/user-1/js/api.js': 'js/api.js',
        '/reset-password/user-1/home.css': 'frontend/home.css',
        '/js/api.js': 'js/api.js',
    };
    for (const [url, file] of Object.entries(expected)) assert.equal(resolve(url), file, url);
});

test('private files are never served', () => {
    for (const url of [
        '/server.js', '/server/app.js', '/package.json', '/package-lock.json', '/.env', '/.git/config', '/.env.example',
        '/Dockerfile', '/tests/unit/server.test.js', '/node_modules/express/package.json',
        '/../package.json', '/js/../server.js', '/js/..%2fserver.js', '/%2e%2e/%2e%2e/etc/passwd', '/js/..%5cserver.js',
        '/x/js/../../server.js', '/frontend/%00', '/%E0%A4%A', `/${'a'.repeat(5000)}`,
    ]) assert.equal(resolve(url), null, url);
});

// http.request keeps "/../" in the path, unlike fetch.
const get = (port, path, method = 'GET') => new Promise((done, fail) => {
    http.request({ port, path, method }, (res) => {
        let body = '';
        res.on('data', (d) => { body += d; }).on('end', () => done({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', fail).end();
});

test('the running server', async (t) => {
    const server = createApp({ apiBaseUrl: 'http://localhost:5000/api' }).listen(0);
    t.after(() => server.close());
    const { port } = server.address();

    await t.test('refuses to leave the public folders', async () => {
        for (const path of ['/../../../etc/passwd', '/js/../../package.json', '/.git/config']) {
            const res = await get(port, path);
            assert.equal(res.status, 404, path);
            assert.match(res.body, /<html/i);
        }
    });
    await t.test('sends security headers', async () => {
        const { headers } = await get(port, '/frontend/reset-password/u/t.t.t');
        assert.equal(headers['x-content-type-options'], 'nosniff');
        assert.equal(headers['referrer-policy'], 'same-origin');
        assert.match(headers['content-security-policy'], /frame-ancestors 'self'/);
        assert.equal(headers['x-powered-by'], undefined);
    });
    await t.test('hands the API address to the browser', async () => {
        assert.match((await get(port, '/js/config.js')).body, /"apiBaseUrl":"http:\/\/localhost:5000\/api"/);
    });
    await t.test('sends old addresses of the member pages to the app', async () => {
        for (const path of ['/login', '/frontend/login.html?redirect=x', '/frontend/join-us.html', '/frontend/forgot-password.html', '/frontend/admin/events.html', '/frontend/volunteer/my-events.html']) {
            const res = await get(port, path);
            assert.equal(res.status, 302, path);
            assert.equal(res.headers.location, '/#join');
        }
        assert.equal((await get(port, '/administrators')).status, 404);
        assert.equal((await get(port, '/admin')).status, 200, 'the numbers for organisers');
        assert.equal((await get(port, '/admin/')).headers.location, '/admin');
    });
    await t.test('answers health checks and refuses other methods', async () => {
        assert.equal((await get(port, '/healthz')).status, 200);
        assert.equal((await get(port, '/', 'POST')).status, 405);
        assert.equal((await get(port, '/sw.js')).headers['cache-control'], 'no-store');
    });
});
