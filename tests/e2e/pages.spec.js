// Every page: loads, shows data without executing it, fits the screen, and has labelled fields.
const { test, expect } = require('@playwright/test');
const { mockApi } = require('./mock-api');

const PAGES = {
    guest: ['index', 'offline', ...['about', 'opportunities', 'impact', 'join-us', 'login', 'forgot-password', 'reset-password', 'verify', '404', 'admin/login'].map((p) => `frontend/${p}`)],
    volunteer: ['dashboard', 'my-events', 'volunteer-tasks', 'community', 'documents'].map((p) => `frontend/volunteer/${p}`),
    admin: ['admin', 'events', 'volunteers', 'admin-tasks', 'gallery'].map((p) => `frontend/admin/${p}`),
};

for (const [role, pages] of Object.entries(PAGES)) {
    for (const name of pages) {
        test(`${role}: ${name}`, async ({ page }) => {
            const api = await mockApi(page, { role: role === 'guest' ? undefined : role });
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
                    missingHandlers: [...document.querySelectorAll('*')].flatMap((e) => [...e.attributes])
                        .filter((a) => a.name.startsWith('on')).map((a) => /^\s*(\w+)\(/.exec(a.value)?.[1])
                        .filter((name) => name && !['if'].includes(name) && typeof window[name] !== 'function'),
                    namelessButtons: [...document.querySelectorAll('button')]
                        .filter((e) => !e.textContent.trim() && !e.getAttribute('aria-label') && !e.title).map((e) => e.outerHTML.slice(0, 120)),
                };
            });
            expect(result).toEqual({ path: `/${name}.html`, attacked: undefined, overflow: 0, unlabelled: [], missingHandlers: [], namelessButtons: [] });
            expect(api.errors).toEqual([]);
        });
    }
}
