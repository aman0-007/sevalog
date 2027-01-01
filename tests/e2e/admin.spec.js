// The numbers for organisers: login, charts, and what happens when something fails.
const { test, expect } = require('@playwright/test');
const { mockApi, statistics } = require('./mock-api');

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

test('each kind of number has its own chart, in the colours of Humbloo', async ({ page }) => {
    const api = await mockApi(page);
    await page.goto('/admin');
    await expect(page.locator('#months .area polyline')).toHaveCount(1);
    await page.getByRole('button', { name: 'Outings', exact: true }).click();
    await expect(page.locator('#months .columns:not(.area)')).toHaveCount(1);
    await expect(page.locator('#months polyline')).toHaveCount(0);

    // A ring for parts of a whole, bars for averages
    const genders = page.locator('#groups .card').filter({ hasText: 'Women and men' });
    await expect(genders.locator('.ring')).toContainText('40volunteers');
    await expect(genders.locator('circle')).toHaveCount(4);
    await genders.locator('li').first().hover();
    await expect(genders.locator('.dim')).toHaveCount(6);
    await page.getByRole('button', { name: 'Average hours' }).click();
    await expect(genders.locator('.ring')).toHaveCount(0);
    await expect(genders.locator('.bar')).toHaveCount(4);

    // People without a city are not left out
    await page.getByRole('button', { name: 'People', exact: true }).click();
    await expect(page.locator('#groups li').filter({ hasText: 'Other or not given' })).toContainText('2 · 5%');

    await expect(page.locator('#rates .gauge')).toHaveText([/80%/, /80%/, /40%/, /50%/]);
    await expect(page.locator('#work .blocks')).toContainText('500Wall Painting');
    await expect(page.locator('#work .strip')).toHaveCount(2);
    await expect(page.locator('#more .podium')).toContainText('72 · 19 activities');
    await expect(page.locator('#more .bubbles li')).toHaveCount(1);
    await expect(page.locator('#more .heat li')).toHaveCount(8);
    await expect(page.locator('#more .heat')).toContainText('O+12');
    expect(api.errors).toEqual([]);
});

test('without any numbers there is a sentence instead of an empty chart', async ({ page }) => {
    const api = await mockApi(page);
    const empty = JSON.parse(JSON.stringify(statistics), (key, value) => (typeof value === 'number' ? 0 : value));
    for (const key of ['colleges', 'cities', 'categories', 'badges', 'interests', 'blood_groups', 'top_outings', 'top_volunteers']) empty[key] = [];
    api.overrides['GET /admin/statistics'] = { data: empty };
    await page.goto('/admin');
    await expect(page.getByText('Nothing in these months.')).toBeVisible();
    await expect(page.getByText('Nothing yet.')).toHaveCount(11);
    await expect(page.locator('#page')).not.toContainText(/NaN|Infinity|undefined/);
    expect(api.errors).toEqual([]);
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
