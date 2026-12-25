// Copies the browser libraries from node_modules to assets/vendor, so the site
// needs no CDN. To update one: change its version in package.json, npm install, npm run vendor.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = {
    'lucide.min.js': 'lucide/dist/umd/lucide.min.js',
    'html2canvas.min.js': 'html2canvas/dist/html2canvas.min.js',
    'html5-qrcode.min.js': 'html5-qrcode/html5-qrcode.min.js',
    'qrcode.min.js': 'qrcodejs/qrcode.min.js',
};
const LICENSES = { lucide: 'ISC', html2canvas: 'MIT', 'html5-qrcode': 'Apache-2.0', qrcodejs: 'MIT' };
const source = (name) => path.join(ROOT, 'node_modules', FILES[name]);
const target = (name) => path.join(ROOT, 'assets/vendor', name);

if (require.main === module) {
    // Without the source map reference: the maps are not published
    for (const name of Object.keys(FILES)) fs.writeFileSync(target(name), read(name));
    const versions = Object.entries(LICENSES).map(([name, license]) => `${name} ${require(`${ROOT}/node_modules/${name}/package.json`).version}: ${license}, https://www.npmjs.com/package/${name}`);
    const texts = Object.keys(LICENSES).map((name) => `\n\n===== ${name} =====\n\n${fs.readFileSync(path.join(ROOT, 'node_modules', name, 'LICENSE'), 'utf8')}`);
    fs.writeFileSync(target('LICENSES.txt'), `Copies of these libraries, without the source map comment (see scripts/vendor.js):\n\n${versions.join('\n')}\n${texts.join('')}`);
}

function read(name) {
    return fs.readFileSync(source(name), 'utf8').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '\n');
}

module.exports = { FILES, read, target };
