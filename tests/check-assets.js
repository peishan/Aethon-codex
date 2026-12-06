// Verifies index.html script/style/image references and the manifest/service worker lists point at real files.
// Image paths used by the game data that are missing are reported as warnings (the game falls back to text/emoji);
// missing code or shell files fail the check.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const exists = p => fs.existsSync(path.join(root, p));
let errors = 0, warnings = 0;
const fail = m => { errors++; console.error('ERROR   ' + m); };
const warn = m => { warnings++; console.warn('warning ' + m); };

const html = read('index.html');
for (const m of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
  if (/^(https?:|data:)/.test(m[1])) continue;
  if (!exists(m[1])) fail('index.html references missing file ' + m[1]);
}
// every script in scripts/ must be loaded by index.html and listed in the service worker precache
const sw = read('sw.js');
for (const f of fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.js'))) {
  if (!html.includes('scripts/' + f)) fail('scripts/' + f + ' is not loaded by index.html');
  if (!sw.includes("'scripts/" + f + "'")) fail('scripts/' + f + ' is missing from the sw.js precache list');
}
for (const m of sw.matchAll(/'((?:scripts|assets)\/[^']+|index\.html|styles\.css|manifest\.json)'/g)) {
  if (!exists(m[1])) fail('sw.js precache lists missing file ' + m[1]);
}
for (const icon of JSON.parse(read('manifest.json')).icons) if (!exists(icon.src)) fail('manifest icon missing: ' + icon.src);

// art referenced from the game scripts
for (const f of fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.js'))) {
  for (const m of read('scripts/' + f).matchAll(/['"](assets\/[^'"]+\.(?:png|webp|jpg|jpeg))['"]/g)) {
    if (!exists(m[1])) warn(f + ' references missing art ' + m[1]);
  }
}
console.log('asset check: ' + errors + ' errors, ' + warnings + ' warnings');
process.exit(errors ? 1 : 0);
