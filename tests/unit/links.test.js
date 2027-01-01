// Every local script, style, picture and page that the HTML mentions must exist.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { resolve } = require('../../server/app');

const vendor = require('../../scripts/vendor');

const ROOT = path.join(__dirname, '../..');
const pages = fs.readdirSync(ROOT, { recursive: true })
    .filter((f) => f.endsWith('.html') && !/node_modules|playwright-report|test-results/.test(f));

for (const page of pages) {
    test(`links in ${page}`, () => {
        const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
        const broken = [];
        for (const [, link] of html.matchAll(/<[a-z][^>]*?\s(?:href|src)="([^"]+)"/g)) {
            if (/^(https?:|data:|mailto:|tel:|#)/.test(link)) continue;
            const url = new URL(link, `http://x/${page.split(path.sep).join('/')}`);
            if (!resolve(url.pathname)) broken.push(link);
        }
        assert.deepEqual(broken, []);
        assert.match(html, /Content-Security-Policy" content="script-src 'self';/);
        // Each shared script needs the ones before it
        const order = ['config', 'utils', 'ui', 'api', 'auth'].map((name) => html.indexOf(`js/${name}.js"`)).filter((i) => i > 0);
        assert.deepEqual(order, order.toSorted((a, b) => a - b));
        // The security policy blocks inline code and scripts from other sites
        assert.doesNotMatch(html, /<script(?![^>]*\ssrc="(?!https?:|\/\/))/);
        assert.doesNotMatch(html, /<[^>]*\son[a-z]+=/);
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'duplicate ids');
    });
}

// GitHub Pages serves the site from the folder /humbloo/, where an address that starts with "/" leads nowhere.
test('public pages work from a folder', () => {
    for (const page of ['index', 'frontend/about', 'frontend/impact', 'frontend/opportunities', 'frontend/verify', 'frontend/privacy']) {
        assert.doesNotMatch(fs.readFileSync(path.join(ROOT, `${page}.html`), 'utf8'), /\s(?:href|src)="\//, page);
    }
});

// The browser resolves relative links against the long address, so check from there too.
for (const [file, address] of [['verify', '/verify/some-id'], ['verify', '/frontend/verify/some-id'], ['reset-password', '/reset-password/user-id/token']]) {
    test(`scripts and styles of ${address}`, () => {
        const html = fs.readFileSync(path.join(ROOT, 'frontend', `${file}.html`), 'utf8');
        for (const [, link] of html.matchAll(/<(?:script|link)[^>]*?\s(?:href|src)="([^"]+\.(?:css|js))"/g)) {
            if (/^https?:/.test(link)) continue;
            const expected = new URL(link, 'http://x/frontend/').pathname.slice(1);
            assert.equal(resolve(new URL(link, `http://x${address}`).pathname), expected, link);
        }
    });
}

test('assets/vendor has the library versions of package.json (npm run vendor)', () => {
    for (const name of Object.keys(vendor.FILES)) assert.equal(fs.readFileSync(vendor.target(name), 'utf8'), vendor.read(name), name);
});

test('page scripts write no inline handlers', () => {
    const scripts = ['js', 'frontend'].flatMap((d) => fs.readdirSync(path.join(ROOT, d), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(ROOT, d, f)));
    for (const file of scripts) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /<[^>]*\son(click|change|input|submit|key\w+|focus|blur|mouse\w+|error|load)=/, file);
});
