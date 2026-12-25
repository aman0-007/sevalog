const { defineConfig, devices } = require('@playwright/test');

const PORT = 3100;

module.exports = defineConfig({
    testDir: 'tests/e2e',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: `http://localhost:${PORT}`,
        serviceWorkers: 'block',
        timezoneId: 'America/New_York', // far from India: shows dates that slip by a day
        trace: 'retain-on-failure',
        launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        { name: 'mobile', use: { ...devices['Pixel 7'] } },
    ],
    webServer: {
        command: 'node server.js',
        url: `http://localhost:${PORT}/healthz`,
        env: { PORT: String(PORT), API_BASE_URL: 'http://api.test/api' },
        reuseExistingServer: false,
    },
});
