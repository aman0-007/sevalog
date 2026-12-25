const js = require('@eslint/js');
const globals = require('globals');

const rules = {
    // vars: 'local' because functions at the top of a page script are used by its HTML
    'no-unused-vars': ['error', { vars: 'local', argsIgnorePattern: '^_', caughtErrors: 'none' }],
    eqeqeq: ['error', 'always', { null: 'ignore' }],
    'prefer-const': 'error',
    'no-var': 'error',
};
const shared = Object.fromEntries(['Utils', 'Actions', 'Dialog', 'ApiClient', 'Certificate', 'VolunteerUI', 'lucide', 'QRCode', 'html2canvas', 'Html5Qrcode', 'Html5QrcodeSupportedFormats'].map((n) => [n, 'readonly']));

module.exports = [
    { ignores: ['node_modules/', 'test-results/', 'playwright-report/', 'assets/vendor/'] },
    js.configs.recommended,
    {
        files: ['server.js', 'server/**', 'scripts/**', 'tests/**', '*.config.js'],
        languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser, Actions: 'readonly' } },
        rules,
    },
    {
        files: ['js/**', 'frontend/**'],
        languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...shared, module: 'readonly' } },
        rules: { ...rules, 'no-redeclare': ['error', { builtinGlobals: false }] },
    },
    { files: ['sw.js'], languageOptions: { sourceType: 'script', globals: globals.serviceworker }, rules },
];
