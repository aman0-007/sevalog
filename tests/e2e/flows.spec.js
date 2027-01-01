const { test, expect } = require('@playwright/test');
const { mockApi, ID } = require('./mock-api');

const attacked = (page) => page.evaluate(() => window.attacked);

test.describe('links in emails', () => {
    test('a new password can be chosen', async ({ page }) => {
        const api = await mockApi(page);
        await page.goto(`/reset-password/${ID(9)}/abc.def.ghi`);
        expect(page.url()).not.toContain('abc');
        const save = page.getByRole('button', { name: 'Save the new password' });
        await page.getByLabel('New password').fill('short');
        await save.click();
        await expect(page.getByRole('alert')).toHaveText('Please use at least 8 characters.');
        await page.getByLabel('New password').fill(' long enough ');
        await page.getByLabel('The same again').fill('long enough');
        await save.click();
        await expect(page.getByRole('alert')).toHaveText('The two passwords are different.');
        await page.getByLabel('The same again').fill(' long enough ');
        expect(api.requests).toHaveLength(0);
        await save.click();
        await expect(page.getByRole('heading')).toHaveText('Done!');
        expect(api.requests).toEqual([{ path: `POST /auth/reset-password/${ID(9)}/abc.def.ghi`, body: { newPassword: ' long enough ' } }]);
    });

    test('an old or incomplete link is explained', async ({ page }) => {
        const api = await mockApi(page);
        api.overrides['POST /auth/reset-password/'] = { status: 400, message: 'This link has expired.' };
        await page.goto(`/frontend/reset-password.html?userId=${ID(9)}&token=old`);
        await page.getByLabel('New password').fill('long enough');
        await page.getByLabel('The same again').fill('long enough');
        await page.keyboard.press('Enter');
        await expect(page.getByRole('alert')).toContainText('This link has expired.');
        await page.goto('/frontend/reset-password.html');
        await expect(page.getByRole('heading')).toHaveText('This link is not complete');
        await expect(page.getByLabel('New password')).toBeHidden();
    });

    test('an email address is confirmed', async ({ page }) => {
        await mockApi(page);
        await page.goto('/verify-email#good');
        await expect(page.locator('#verify-title')).toHaveText('Your email address is confirmed');
        expect(page.url()).not.toContain('good');
        await page.goto('/frontend/verify-email.html#old');
        await expect(page.locator('#verify-title')).toHaveText('This did not work');
    });
});

test('injected markup cannot run code', async ({ page }) => {
    await mockApi(page);
    await page.goto('/frontend/about.html');
    await page.evaluate(() => {
        const box = document.createElement('div');
        box.innerHTML = '<img src="/missing.png" onerror="window.attacked = 1">';
        document.body.prepend(box);
    });
    await page.waitForTimeout(300);
    expect(await attacked(page)).toBeUndefined();
});

test.describe('public pages', () => {
    test('a certificate is verified without running its text', async ({ page }) => {
        const api = await mockApi(page);
        await page.goto(`/verify?id=${ID(4)}`);
        await expect(page.locator('#verify-success')).toBeVisible();
        await expect(page.locator('#res-hours-credited')).toHaveText('3 Hours');
        expect(await attacked(page)).toBeUndefined();
        expect(api.errors).toEqual([]);
    });

    test('a revoked certificate says so', async ({ page }) => {
        await mockApi(page);
        await page.goto('/frontend/verify.html?id=revoked');
        await expect(page.locator('.error-title')).toHaveText('Certificate Revoked');
    });

    test('the impact page never shows invented numbers', async ({ page }) => {
        const api = await mockApi(page);
        api.overrides['GET /public/impact-stats'] = { status: 503, message: 'down' };
        await page.goto('/frontend/impact.html');
        await expect(page.getByText('Statistics are not available right now.').first()).toBeAttached();
        await expect(page.locator('#total-volunteers')).toHaveText('--');
    });

    test('event details open from the Seva Hub', async ({ page }) => {
        const api = await mockApi(page);
        await page.goto('/frontend/opportunities.html');
        await expect(page.locator('#upcoming-grid').getByText('Waitlist in the App')).toBeVisible();
        await page.locator('#upcoming-grid .btn-view-details').first().click();
        await expect(page.locator('#publicEventModal')).toBeVisible();
        expect(await attacked(page)).toBeUndefined();
        expect(api.errors).toEqual([]);
    });
});
