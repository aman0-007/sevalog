const { test, expect } = require('@playwright/test');
const { mockApi, ID, day } = require('./mock-api');

const sent = (api, path) => api.requests.filter((r) => r.path.startsWith(path));
const attacked = (page) => page.evaluate(() => window.attacked);

test.describe('signing in', () => {
    test('a protected page asks to sign in and is shown afterwards', async ({ page }) => {
        const api = await mockApi(page);
        await page.goto('/frontend/volunteer/my-events.html');
        await expect(page).toHaveURL(/login\.html\?redirect=/);

        await page.fill('#login-email', 'a@example.org');
        await page.fill('#login-password', 'wrong');
        await page.click('#login-form button[type=submit]');
        await expect(page.getByText('Invalid email or password.')).toBeVisible();

        api.overrides['GET /auth/me'] = { data: {} };
        await page.fill('#login-password', 'right-password');
        await page.click('#login-form button[type=submit]');
        await expect(page).toHaveURL(/volunteer\/my-events\.html$/);
    });

    test('the redirect cannot leave the site', async ({ page }) => {
        const api = await mockApi(page);
        api.overrides['GET /auth/me'] = { data: {} };
        await page.goto('/frontend/login.html?redirect=https://evil.example/frontend/volunteer/x.html');
        await page.fill('#login-email', 'a@example.org');
        await page.fill('#login-password', 'right-password');
        await page.click('#login-form button[type=submit]');
        await expect(page).toHaveURL(/localhost:\d+\/frontend\/volunteer\/dashboard\.html$/);
    });

    test('an expired session returns to the login page', async ({ page }) => {
        const api = await mockApi(page, { role: 'volunteer' });
        const expired = { status: 401, code: 'TOKEN_EXPIRED', message: 'Session expired.' };
        api.overrides['GET /'] = expired;
        await page.goto('/frontend/volunteer/documents.html');
        await expect(page).toHaveURL(/login\.html\?redirect=.*documents/);
        expect(await page.evaluate(() => localStorage.getItem('samithi_user'))).toBeNull();
    });

    test('volunteers cannot open admin pages', async ({ page }) => {
        await mockApi(page, { role: 'volunteer' });
        await page.goto('/frontend/admin/events.html');
        await expect(page).toHaveURL(/volunteer\/dashboard\.html$/);
    });

    test('the admin login works without the drag game', async ({ page }) => {
        await mockApi(page);
        await page.goto('/admin/login');
        await page.click('#skip-game-btn');
        await expect(page.locator('#email')).toBeFocused();
    });
});

test('registration sends one request with the whole profile', async ({ page }) => {
    const api = await mockApi(page);
    api.overrides['GET /auth/me'] = { data: {} };
    await page.goto('/frontend/join-us.html');
    const values = { first_name: 'A', last_name: 'B', email: 'a@example.org', phone_number: '9000000000', date_of_birth: '2000-01-31', college_name: 'College', password_hash: ' secret 1 ', confirm_password: ' secret 1 ' };
    for (const [id, value] of Object.entries(values)) await page.fill(`#${id}`, value);
    await page.selectOption('#gender', 'Female');
    await page.selectOption('#blood_group', 'O+');
    await page.click('#registration-form button[type=submit]');
    await expect(page).toHaveURL(/volunteer\/dashboard\.html$/);
    const requests = sent(api, 'POST /auth/register');
    expect(requests).toHaveLength(1);
    expect(requests[0].body).toMatchObject({ password: ' secret 1 ', dateOfBirth: '2000-01-31', bloodGroup: 'O+' });
});

test('a changed password keeps the session', async ({ page }) => {
    const api = await mockApi(page, { role: 'volunteer' });
    await page.goto('/frontend/volunteer/dashboard.html?settings=open');
    await page.waitForTimeout(500);
    await page.evaluate(() => {
        document.getElementById('modal-curr-pwd').value = 'old-password';
        document.getElementById('modal-new-pwd').value = 'new-password';
        document.getElementById('modal-confirm-pwd').value = 'new-password';
        document.getElementById('modal-password-form').requestSubmit();
    });
    await expect(page.locator('#modal-pwd-msg')).toContainText('Password changed');
    expect(await page.evaluate(() => Object.values(localStorage).join())).not.toContain('token');
    expect(sent(api, 'PUT /auth/change-password')[0].body).toEqual({ currentPassword: 'old-password', newPassword: 'new-password' });
});

test.describe('volunteer', () => {
    test('a full event offers the waitlist and says so afterwards', async ({ page }) => {
        const api = await mockApi(page, { role: 'volunteer' });
        await page.goto('/frontend/volunteer/dashboard.html');
        await page.click(`[data-card-id="${ID(2)}"] >> text=Join Waitlist`);
        await expect(page.getByText('You are on the waitlist.')).toBeVisible();
        expect(sent(api, `POST /volunteer/events/${ID(2)}/register`)).toHaveLength(1);
    });

    test('events show the right day, and details open safely', async ({ page }) => {
        const api = await mockApi(page, { role: 'volunteer' });
        await page.goto('/frontend/volunteer/my-events.html');
        const card = page.locator(`#upcoming-grid [data-card-id="${ID(1)}"], #my-regs-grid [data-card-id="${ID(3)}"]`).locator('visible=true').first();
        await expect(card.locator('.day')).toHaveText(String(Number(day(10).slice(8))).padStart(2, '0'));
        await card.locator('h4').click();
        await expect(page.locator('#eventDetailsModal')).toHaveClass(/active/);
        expect(await page.locator('#detail-map-iframe').getAttribute('src')).toMatch(/^https:\/\/maps\.google\.com/);
        expect(await attacked(page)).toBeUndefined();
        expect(api.errors).toEqual([]);
    });

    test('a task that came back shows the feedback', async ({ page }) => {
        await mockApi(page, { role: 'volunteer' });
        await page.goto('/frontend/volunteer/volunteer-tasks.html');
        await page.locator('.task-card').first().click();
        await expect(page.getByText('Admin Feedback')).toBeVisible();
        await expect(page.locator('#volunteer-remarks-input')).toBeVisible();
        expect(await attacked(page)).toBeUndefined();
    });

    test('the community stream is visible', async ({ page }) => {
        await mockApi(page, { role: 'volunteer' });
        await page.goto('/frontend/volunteer/community.html');
        await expect(page.locator('.feed-post')).toBeVisible();
        await expect(page.locator('.feed-post')).toHaveCSS('opacity', '1');
    });

    test('a certificate opens', async ({ page }) => {
        await mockApi(page, { role: 'volunteer' });
        await page.goto('/frontend/volunteer/documents.html');
        await page.click('.cert-card');
        await expect(page.locator('.certificate-frame .cert-text strong')).toContainText(`It's "x"`);
        expect(await attacked(page)).toBeUndefined();
    });
});

test.describe('admin', () => {
    test('a quick status change sends only the status', async ({ page }) => {
        const api = await mockApi(page, { role: 'admin' });
        await page.goto('/frontend/admin/events.html');
        await page.locator('#events-table-body tr').first().click();
        await page.locator('select[aria-label^="Attendance status"]').first().selectOption('absent');
        await expect.poll(() => sent(api, 'PUT /admin/events/').length).toBe(1);
        expect(sent(api, 'PUT /admin/events/')[0].body).toEqual({ volunteer_id: ID(9), status: 'absent' });
        expect(await attacked(page)).toBeUndefined();
        expect(api.errors).toEqual([]);
    });

    test('the attendance form sends only what changed', async ({ page }) => {
        const api = await mockApi(page, { role: 'admin' });
        await page.goto('/frontend/admin/events.html');
        await page.locator('#events-table-body tr').first().click();
        await page.locator('[data-click="openEditAttendanceModal"]').first().click();
        await page.fill('#att-remarks', 'on time');
        await page.click('#att-submit-btn');
        await expect.poll(() => sent(api, 'PUT /admin/events/').length).toBe(1);
        expect(sent(api, 'PUT /admin/events/')[0].body).toEqual({ volunteer_id: ID(9), admin_remarks: 'on time' });
    });

    test('volunteers are searched on the server, and their profile opens', async ({ page }) => {
        const api = await mockApi(page, { role: 'admin' });
        await page.goto('/frontend/admin/volunteers.html');
        await page.fill('#directory-search-input', 'asha');
        await expect.poll(() => sent(api, 'GET /admin/volunteers?').some((r) => r.path.includes('search=asha'))).toBe(true);
        await page.locator('#volunteers-table-body tr').first().click();
        await expect(page.getByText('Edit Name & Contact').first()).toBeVisible();
        expect(await attacked(page)).toBeUndefined();
        expect(api.errors).toEqual([]);
    });

    test('a task goes back for rework only with remarks', async ({ page }) => {
        const api = await mockApi(page, { role: 'admin' });
        await page.goto('/frontend/admin/admin-tasks.html');
        await page.locator(`.task-card[data-id="${ID(2)}"]`).evaluate((card) => card.click()); // off screen on phones
        const button = page.getByRole('button', { name: 'Send Back for Rework' });
        await button.click();
        await expect(page.getByRole('alertdialog')).toContainText('what needs to be changed');
        await page.keyboard.press('Enter');
        await expect(page.locator('#my-admin-remarks')).toBeFocused();
        expect(sent(api, 'PATCH /admin/tasks/')).toHaveLength(0);
        await page.fill('#my-admin-remarks', 'Please add photos');
        await button.click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Go Back' }).click();
        expect(sent(api, 'PATCH /admin/tasks/')).toHaveLength(0);
        await button.click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Continue' }).click();
        await expect.poll(() => sent(api, 'PATCH /admin/tasks/').length).toBe(1);
        expect(sent(api, 'PATCH /admin/tasks/')[0].body).toMatchObject({ status: 'in_progress', admin_remarks: 'Please add photos' });
    });
});

test.describe('accounts', () => {
    test('signing out needs the server', async ({ page }) => {
        const api = await mockApi(page, { role: 'volunteer' });
        api.overrides['POST /auth/logout'] = { status: 503, message: 'Try later.' };
        await page.goto('/frontend/volunteer/dashboard.html');
        await page.click('#volunteer-profile-btn');
        await page.click('#logout-btn');
        await expect(page.getByRole('alertdialog')).toContainText('You are still signed in');
        delete api.overrides['POST /auth/logout'];
        await page.keyboard.press('Enter');
        await page.click('#volunteer-profile-btn');
        await page.click('#logout-btn');
        await expect(page).toHaveURL(/index\.html$/);
        expect(await page.evaluate(() => localStorage.getItem('samithi_user'))).toBeNull();
    });

    test('an unconfirmed email address is pointed out, and the link confirms it', async ({ page }) => {
        const api = await mockApi(page, { role: 'volunteer' });
        api.overrides['GET /auth/me'] = { data: { emailVerified: false } };
        await page.goto('/frontend/volunteer/dashboard.html');
        await page.locator('#verify-email-banner').getByRole('button').click();
        await expect(page.getByText('We sent you a new confirmation link.')).toBeVisible();
        expect(sent(api, 'POST /auth/resend-verification')).toHaveLength(1);

        await page.goto('/verify-email#good');
        await expect(page.locator('#verify-title')).toHaveText('Your email address is confirmed');
        expect(page.url()).not.toContain('good');
        await page.goto('/frontend/verify-email.html#old');
        await expect(page.locator('#verify-title')).toHaveText('This did not work');
    });

    test('coordinators see that private details are hidden', async ({ page }) => {
        const api = await mockApi(page, { role: 'admin' });
        api.overrides['GET /auth/me'] = { data: { adminLevel: 'coordinator' } };
        api.overrides[`GET /admin/volunteers/${ID(9)}`] = { data: { user_id: ID(9), role: 'volunteer', first_name: 'A', last_name: 'B', email: 'a@b.c', is_active: true, is_restricted: true, attendance_history: [] } };
        await page.goto('/frontend/admin/volunteers.html');
        await page.locator('#volunteers-table-body tr').first().click();
        await expect(page.locator('#modal-restricted-note')).toBeVisible();
        await expect(page.locator('#modal-emergency-card')).toBeHidden();
        await expect(page.locator('#modal-blood')).toHaveText('Hidden');
        await expect(page.locator('#modal-action-container')).toBeEmpty();
    });
});

test('injected markup cannot run code', async ({ page }) => {
    await mockApi(page);
    await page.goto('/frontend/about.html');
    await page.evaluate(() => {
        const box = document.createElement('div');
        box.innerHTML = '<img src="/missing.png" onerror="window.attacked = 1"><button id="x" data-click="eval" data-args="[&quot;window.attacked = 2&quot;]">x</button>';
        document.body.prepend(box);
        document.getElementById('x').click();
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
        await expect(page.locator('#upcoming-grid').getByText('Join Waitlist')).toBeVisible();
        await page.locator('#upcoming-grid .btn-view-details').first().click();
        await expect(page.locator('#publicEventModal')).toBeVisible();
        expect(await attacked(page)).toBeUndefined();
        expect(api.errors).toEqual([]);
    });
});
