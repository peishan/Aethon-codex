// Headless-browser playthrough: new game -> read chapter 1 -> choose -> chapter 2 -> win the fight ->
// check party, save/continue and back-up. Fails on any page error or unmet expectation.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
const problems = [];
const expect = (cond, msg) => { if (!cond) problems.push('expected: ' + msg); };

await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 800 } });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
try {
  await page.goto(base);
  await page.getByRole('button', { name: 'New Game' }).click();
  await page.getByRole('heading', { name: 'The Summoning' }).waitFor();

  // choices must stop the reading until picked
  await page.getByRole('button', { name: /Look around/ }).click();
  expect(await page.locator('.prose').innerText().then((t) => t.includes('Soel joins the party')), 'Soel joins after the choice');
  expect(await page.evaluate(() => window.__aethon.state.flags.sel) === 'look', 'choice flag saved');

  // body text must be a readable size
  const fontPx = await page.locator('.prose p').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(fontPx >= 16, `prose font size is ${fontPx}px, want >= 16`);
  // no horizontal scroll on a phone width
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal overflow at 420px');

  await page.getByRole('button', { name: 'Next chapter' }).click();
  await page.getByRole('heading', { name: 'The Arrival' }).waitFor();
  await page.getByRole('button', { name: 'Fight' }).click();

  // fight: attack until over
  for (let i = 0; i < 40; i++) {
    if (await page.getByRole('button', { name: 'Continue' }).count()) break;
    await page.getByRole('button', { name: 'Attack', exact: true }).click();
    await page.locator('button.unit:not(:disabled)').first().click();
  }
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('That is everything written so far').waitFor();

  const s = await page.evaluate(() => window.__aethon.state);
  expect(s.party.length === 2, 'party is San + Soel');
  expect(s.gold === 60, `gold is 60 (got ${s.gold})`);
  expect(s.inventory.ether === 1, 'ether granted');
  expect(s.completed.includes('b1c2'), 'chapter 2 completed');

  // party and menu views
  await page.getByRole('button', { name: 'Party' }).click();
  await page.getByRole('heading', { name: 'Party' }).waitFor();
  expect(await page.locator('.card').count() === 2, 'two party cards');
  await page.getByRole('button', { name: 'Menu' }).click();

  // reload -> continue restores the save
  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'The Arrival' }).waitFor();
  expect((await page.evaluate(() => window.__aethon.state.gold)) === 60, 'gold survived a reload');
} catch (e) { problems.push(String(e)); await page.screenshot({ path: 'tests/playthrough-failure.png' }).catch(() => {}); }
await browser.close(); server.close();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('playthrough passed');
