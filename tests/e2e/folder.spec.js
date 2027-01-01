// GitHub Pages: plain files below /humbloo/, without the server of this repository.
const http = require('http');
const path = require('path');
const express = require('express');
const { test, expect } = require('@playwright/test');

const ROOT = path.join(__dirname, '../..');
let server;
let base;

test.beforeAll(async () => {
    server = http.createServer(express().use('/humbloo', express.static(ROOT)));
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    base = `http://127.0.0.1:${server.address().port}/humbloo/`;
});
test.afterAll(() => server.close());

test('the public pages have their styles, pictures and scripts in a folder', async ({ page }) => {
    const missing = [];
    page.on('response', (r) => r.status() >= 400 && missing.push(r.url()));
    await page.route(/sai9\.tech/, (route) => route.abort());
    for (const file of ['', 'frontend/about.html', 'frontend/impact.html', 'frontend/opportunities.html', 'frontend/verify.html?id=550e8400-e29b-41d4-a716-446655440000', 'frontend/privacy.html']) {
        await page.goto(base + file);
        expect(await page.evaluate(() => [...document.styleSheets].length), file).toBeGreaterThan(0);
        expect(page.url(), file).toContain('/humbloo/');
    }
    expect(missing).toEqual([]);
    await page.goto(base);
    await page.getByRole('link', { name: 'Coming up' }).last().click();
    await expect(page).toHaveURL(/\/humbloo\/frontend\/opportunities\.html$/);
});
