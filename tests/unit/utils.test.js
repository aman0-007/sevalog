process.env.TZ = 'America/New_York';
const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

const { window } = new JSDOM('');
Object.assign(globalThis, { DOMParser: window.DOMParser, Node: window.Node });
const Utils = require('../../js/utils');

const ATTACK = `"><img src=x onerror=alert('1')>`;

test('esc makes text harmless and keeps falsy values readable', () => {
    assert.equal(Utils.esc(ATTACK), '&quot;&gt;&lt;img src=x onerror=alert(&#39;1&#39;)&gt;');
    assert.equal(Utils.esc(0), '0');
    assert.equal(Utils.esc(null), '');
});

test('action arguments survive quotes, backslashes and tags', () => {
    for (const title of [`It's "fun"`, `\\'); alert(1); //`, ATTACK, 'a\nb', '']) {
        const dom = new JSDOM(`<button data-args="${Utils.args(title, 2, null)}"></button>`);
        assert.deepEqual(JSON.parse(dom.window.document.querySelector('button').dataset.args), [title, 2, '']);
        assert.equal(dom.window.document.querySelectorAll('*').length, 4, 'no extra elements');
    }
});

test('linkify escapes text and links only http addresses', () => {
    const html = Utils.linkify('<b>see</b> https://example.org/a?b=1&c=2 javascript:alert(1)');
    assert.match(html, /^&lt;b&gt;see/);
    assert.match(html, /href="https:\/\/example\.org\/a\?b=1&amp;c=2"/);
    assert.doesNotMatch(html, /href="javascript/);
});

test('certificate texts keep the emphasis and lose everything else', () => {
    const html = Utils.certificateText('<p class="cert-text">for <strong style="x">Tree <img src=x onerror=alert(1)>Day</strong><script>alert(1)</script></p>');
    assert.equal(html, '<p class="cert-text">for <strong style="color: #0F172A;">Tree Day</strong></p>');
    assert.equal(Utils.certificateText(null, 'for <x>'), '<p class="cert-text">for &lt;x&gt;</p>');
});

test('dates do not slip by a day west of Greenwich', () => {
    assert.equal(Utils.toDateInput(Utils.parseDate('2026-12-25')), '2026-12-25');
    assert.match(Utils.formatDate('2026-12-25'), /25/);
    assert.equal(Utils.formatDate(null), '--');
});

test('event times are Indian time', () => {
    assert.equal(Utils.eventMoment({ event_date: '2026-12-25', start_time: '09:00:00' }, 'start_time').toISOString(), '2026-12-25T03:30:00.000Z');
});

test('deadlines are entered and shown in Indian time', () => {
    assert.equal(Utils.fromIndianInput('2026-12-25T09:00'), '2026-12-25T03:30:00.000Z');
    assert.equal(Utils.toIndianInput('2026-12-25T03:30:00.000Z'), '2026-12-25T09:00');
    assert.equal(Utils.fromIndianInput(''), null);
});

test('datetime fields survive the way there and back', () => {
    const iso = '2026-12-25T03:30:00.000Z';
    assert.equal(Utils.fromDateTimeInput(Utils.toDateTimeInput(iso)), iso);
    assert.equal(Utils.toDateTimeInput(null), '');
    assert.equal(Utils.fromDateTimeInput(''), null);
});

test('only safe links are used, and only Google Maps is embedded', () => {
    assert.equal(Utils.safeUrl('javascript:alert(1)'), '');
    const embed = 'https://www.google.com/maps/embed?pb=1';
    assert.equal(Utils.mapEmbedUrl({ google_maps_link: embed }), embed);
    assert.match(Utils.mapEmbedUrl({ google_maps_link: 'https://evil.example/embed', location_name: 'Chembur' }), /^https:\/\/maps\.google\.com\/maps\?q=Chembur/);
});
