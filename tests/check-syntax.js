// Syntax-checks every script in scripts/ and the service worker.
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const files = fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.js')).map(f => 'scripts/' + f);
files.push('sw.js');
let bad = 0;
for (const f of files) {
  try { execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' }); }
  catch (e) { bad++; console.error('SYNTAX ERROR in ' + f + '\n' + e.stderr); }
}
console.log(files.length + ' files checked, ' + bad + ' with errors');
process.exit(bad ? 1 : 0);
