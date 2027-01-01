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

test('certificate texts keep the emphasis and lose everything else', () => {
    const html = Utils.certificateText('<p class="cert-text">for <strong style="x">Tree <img src=x onerror=alert(1)>Day</strong><script>alert(1)</script></p>');
    assert.equal(html, '<p class="cert-text">for <strong style="color: #0F172A;">Tree Day</strong></p>');
    assert.equal(Utils.certificateText(null, 'for <x>'), '<p class="cert-text">for &lt;x&gt;</p>');
});

test('dates do not slip by a day west of Greenwich', () => {
    assert.equal(Utils.parseDate('2026-12-25').getDate(), 25);
    assert.match(Utils.formatDate('2026-12-25'), /25/);
    assert.equal(Utils.formatDate(null), '--');
});
