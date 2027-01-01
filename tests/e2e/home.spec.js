// The home page: the sentence changes but keeps its last words, and friends clean the beach.
const { test, expect } = require('@playwright/test');

const sentence = (page) => page.evaluate(() => ['who', 'what', 'why'].map((id) => document.querySelector(`#${id} span:not(.leaving)`).textContent));

test('the sentence changes by itself, can be paused, and always ends the same', async ({ page }) => {
    await page.goto('/');
    expect(await sentence(page)).toEqual(['someone new', 'clean a beach', 'somebody should.']);
    await expect.poll(async () => (await sentence(page))[1], { timeout: 8000 }).toBe('teach a child');
    await page.getByRole('button', { name: 'Pause' }).click();
    const paused = await sentence(page);
    await page.waitForTimeout(4500);
    expect(await sentence(page)).toEqual(paused);
});

for (const width of [320, 390, 768, 1440]) {
    test(`every idea fits at ${width} px and shows its own picture`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/');
        await expect(page.getByRole('button', { name: 'Play' })).toBeVisible(); // no motion unless asked for
        const seen = new Set();
        for (let i = 0; i < 6; i++) {
            await page.getByRole('button', { name: 'Another idea' }).click();
            await page.waitForTimeout(50);
            const words = await sentence(page);
            expect(words[2]).toBe('somebody should.');
            await expect(page.locator('#spoken')).toHaveText(`This Sunday, ${words[0]} and I will ${words[1]} because somebody should.`);
            const view = await page.evaluate(() => {
                const column = document.querySelector('.promise .stack').getBoundingClientRect().right;
                return {
                    tooWide: [...document.querySelectorAll('.sentence .row')].filter((row) => { const r = document.createRange(); r.selectNodeContents(row); return r.getBoundingClientRect().right > column + 1; }).map((e) => e.textContent),
                    pictures: [...document.querySelectorAll('#stage img.on')].filter((e) => e.naturalWidth).map((e) => e.dataset.scene),
                };
            });
            expect(view.tooWide).toEqual([]);
            expect(view.pictures).toHaveLength(1);
            seen.add(view.pictures[0]);
        }
        expect(seen.size).toBe(6);
    });
}

test('bringing friends clears the beach, then it starts again', async ({ page }) => {
    await page.goto('/');
    const button = page.locator('#bring');
    for (let i = 0; i < 4; i++) await button.click();
    await expect(page.locator('#count')).toHaveText('Six friends, one clean beach.');
    await expect(page.locator('.litter:not(.gone)')).toHaveCount(0);
    await expect(page.locator('.friend.here')).toHaveCount(5);
    await button.click();
    await expect(page.locator('.friend.here')).toHaveCount(0);
});

test('the phone menu opens, closes with Escape and after a choice', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Our values' });
    await expect(link).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(link).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await link.click();
    await expect(link).toBeHidden();
    await expect(page.locator('#values')).toBeInViewport();
});

test('the home page leads to login and signed-in volunteers go to their dashboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#menu a[href="/frontend/login.html"]')).toHaveCount(1);
    await expect(page.locator('.foot a[href$="SevaLog.apk"]')).toBeVisible();
    await page.evaluate(() => localStorage.setItem('samithi_user', JSON.stringify({ role: 'volunteer' })));
    await page.route('**/frontend/volunteer/dashboard.html', (route) => route.fulfill({ body: 'dashboard', contentType: 'text/html' }));
    await page.goto('/');
    await expect(page).toHaveURL(/volunteer\/dashboard\.html$/);
});
