// Headless-browser smoke test: loads the site, starts a new game and opens every tab, failing on any page error.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(() => startNewGame());
  for (const tab of ['dashboard', 'journal', 'party', 'equipment', 'inventory', 'loot', 'trader', 'explore']) {
    await page.evaluate(t => switchTab(t), tab);
  }
  const chapters = await page.evaluate(() => GAME_DATA.chapters.length);
  console.log('chapters loaded: ' + chapters);
  if (!chapters) errors.push('no chapters loaded');
  await browser.close(); server.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('smoke test passed');
})().catch(e => { console.error(e); process.exit(1); });
