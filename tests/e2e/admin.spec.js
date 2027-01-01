// The numbers for organisers: login, charts, and what happens when something fails.
const { test, expect } = require('@playwright/test');
const { mockApi } = require('./mock-api');

const LOGGED_OUT = { status: 401, code: 'TOKEN_MISSING', message: 'Access denied.' };
const tile = (page, label) => page.locator('#main-numbers > div').filter({ has: page.getByText(label, { exact: true }) }).locator('.value');

test('an organiser logs in, sees the numbers and logs out', async ({ page }) => {
    const api = await mockApi(page);
    api.overrides['GET /admin/statistics'] = LOGGED_OUT;
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'For organisers' })).toBeVisible();

    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.locator('#login-error')).toHaveText('Please enter your email and your password.');
    await page.getByLabel('Email').fill(' meera@example.org ');
    await page.getByLabel('Password', { exact: true }).fill('a long sentence');
    api.overrides['POST /auth/login'] = { status: 401, message: 'Wrong email or password.' };
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.locator('#login-error')).toHaveText('Wrong email or password.');

    api.overrides = {};
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Our numbers' })).toBeVisible();
    expect(api.requests.findLast((r) => r.path === 'POST /auth/login').body).toEqual({ email: 'meera@example.org', password: 'a long sentence' });
    await expect(tile(page, 'hours of seva')).toHaveText('1,234.5');
    await expect(tile(page, 'Women')).toHaveText('22');
    await expect(tile(page, 'Men')).toHaveText('15');
    await expect(tile(page, 'Average hours')).toHaveText('30.9');

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'For organisers' })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
    expect(api.errors).toEqual([]);
});

test('the charts can be changed, and every month says its number', async ({ page }) => {
    await mockApi(page);
    await page.goto('/admin');
    const december = page.getByRole('img', { name: /December 2026/ });
    await expect(december).toHaveAccessibleName('December 2026: 200 hours');
    await december.focus();
    await expect(page.locator('#tip')).toHaveText('200 hoursDecember 2026');

    await page.getByRole('button', { name: 'New volunteers' }).click();
    await expect(page.locator('#tip')).toBeHidden();
    await expect(december).toHaveAccessibleName('December 2026: 10 new volunteers');
    await page.getByText('See it as a table').click();
    await expect(page.getByRole('row', { name: /Dec 2026/ })).toContainText('200');

    const women = page.locator('#groups li').filter({ hasText: 'Female' });
    await expect(women).toContainText('22 · 55%');
    await page.getByRole('button', { name: 'Average hours' }).click();
    await expect(women).toContainText('36.4 · 22 people');
});

test('volunteers, and a server that is down, get a clear message', async ({ page }) => {
    const api = await mockApi(page);
    api.overrides['GET /admin/statistics'] = { status: 403, message: 'Forbidden' };
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Only for organisers' })).toBeVisible();
    await page.getByRole('button', { name: 'Use another account' }).click();
    await expect(page.getByLabel('Email')).toBeVisible();

    api.overrides['GET /admin/statistics'] = { status: 503, message: 'Please try again later.' };
    await page.reload();
    await expect(page.getByText('Please try again later.')).toBeVisible();
    api.overrides = {};
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Our numbers' })).toBeVisible();

    api.overrides['GET /admin/statistics'] = { status: 503, message: 'Please try again later.' };
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.locator('#updated')).toHaveText('Please try again later. These are the numbers from before.');
});
