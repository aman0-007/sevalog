// Every page: loads, shows data without executing it, fits the screen, and has labelled fields.
const { test, expect } = require('@playwright/test');
const { mockApi } = require('./mock-api');

const PAGES = ['index', 'offline', ...['about', 'opportunities', 'impact', 'reset-password', 'verify', 'verify-email', 'privacy', 'admin', '404'].map((p) => `frontend/${p}`)];

for (const name of PAGES) {
    test(name, async ({ page }) => {
        const api = await mockApi(page);
        await page.goto(`/${name}.html`);
        await page.waitForTimeout(600);

        const result = await page.evaluate(() => {
            const width = document.documentElement.clientWidth;
            return {
                path: window.location.pathname,
                attacked: window.attacked,
                overflow: document.documentElement.scrollWidth - width,
                unlabelled: [...document.querySelectorAll('input:not([type=hidden]), select, textarea')]
                    .filter((e) => !e.labels?.length && !e.getAttribute('aria-label')).map((e) => e.id || e.name),
                namelessButtons: [...document.querySelectorAll('button')]
                    .filter((e) => !e.textContent.trim() && !e.getAttribute('aria-label') && !e.title).map((e) => e.outerHTML.slice(0, 120)),
            };
        });
        expect(result).toEqual({ path: `/${name}.html`, attacked: undefined, overflow: 0, unlabelled: [], namelessButtons: [] });
        expect(api.errors).toEqual([]);
    });
}
