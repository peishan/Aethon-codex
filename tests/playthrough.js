// Headless-browser playthrough of the quest system: new game -> chapter 1 -> level-gated chapter 2 ->
// hunting with auto-battle to level up -> chapter 2 -> bounties -> party -> reload and continue.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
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
const st = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__aethon.state)));
const noOverflow = async (where) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no horizontal overflow on ${where} at 420px`);

// story popups: choose a wrong option first when one exists (the Codex must reject it), then the right one
async function answerPopups() {
  // play the chapter beat by beat; at each system popup choose a wrong option first when one exists
  for (let n = 0; n < 400; n++) {
    if (await page.locator('.sys-popup').count()) {
      const wrong = page.locator('.sys-popup .btn', { hasText: /^(LATER|DECLINE|WITHDRAW)$/ });
      if (await wrong.count()) {
        await wrong.first().click();
        await page.locator('.sys-popup.error').waitFor();
        await page.getByRole('button', { name: 'Try again' }).click();
      }
      await page.locator('.sys-popup .btn').first().click();
      if (await page.locator('.sys-overlay .btn', { hasText: 'Continue' }).count()) await page.locator('.sys-overlay .btn').click();
      continue;
    }
    const next = page.getByRole('button', { name: 'Next ▸' });
    if (await next.count() && await next.isEnabled()) { await next.click(); continue; }
    break;
  }
}

try {
  await page.goto(base);
  await page.getByRole('button', { name: /Enter the Codex|New Game/ }).click();
  await page.getByRole('heading', { name: 'Status' }).waitFor();
  expect(await page.getByText('The Summoning').count() > 0, 'objective shows chapter 1');
  await noOverflow('status');

  // chapter 1: read, complete, Soel joins
  await page.getByRole('button', { name: 'Begin quest' }).click();
  await page.getByRole('heading', { name: 'The Summoning' }).waitFor();
  const fontPx = await page.locator('.vn-text').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(fontPx >= 16, `prose font size ${fontPx}px, want >= 16`);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  expect(await page.locator('.vn-box').count() === 1, 'one story beat is shown at a time');
  await noOverflow('reader');
  await answerPopups();
  await page.getByRole('button', { name: 'Complete quest' }).click();
  await page.getByRole('heading', { name: 'Quest complete' }).waitFor();
  expect(await page.getByText('Soel has joined your party').count() === 1, 'Soel joins');
  await page.getByRole('button', { name: 'Continue' }).click();

  // chapter 2 is level gated
  await page.getByText('Requires level 2').first().waitFor();
  expect(await page.getByRole('button', { name: 'Begin quest' }).count() === 0, 'chapter 2 cannot be started below level 2');
  await page.getByRole('button', { name: 'Go hunting' }).click();
  await noOverflow('hunt');

  // hunt with auto-battle until level 2
  for (let i = 0; i < 40 && (await st()).xp < 60; i++) {
    await page.locator('.zone-card button:not(:disabled)').last().click();
    await page.getByRole('button', { name: 'Auto', exact: true }).click();
    await page.getByRole('button', { name: /Continue|Back to camp/ }).waitFor({ timeout: 30000 });
    if (i === 0) await noOverflow('battle');
    await page.getByRole('button', { name: /Continue|Back to camp/ }).click();
    if (await page.getByRole('button', { name: /^Rest/ }).count()) await page.getByRole('button', { name: /^Rest/ }).click();
  }
  let s = await st();
  expect(s.xp >= 60, `reached level 2 by hunting (xp ${s.xp})`);
  expect(s.stats.battles > 0 && s.stats.kills > 0, 'battle stats recorded');

  // bounties tracked something
  await page.getByRole('button', { name: 'Quests', exact: true }).click();
  await page.getByRole('button', { name: /Bounties/ }).click();
  expect(await page.locator('.bounty').count() === 3, 'three bounties');
  expect((await st()).bounties.list.some((b) => b.have > 0), 'bounty progress from hunting');
  await noOverflow('quests');

  // chapter 2 is now available
  await page.getByRole('button', { name: 'Main', exact: true }).click();
  await page.getByRole('button', { name: /Begin quest/ }).first().click();
  await page.getByRole('heading', { name: 'The Arrival' }).waitFor();
  await answerPopups();
  await page.getByRole('button', { name: 'Complete quest' }).click();
  await page.getByRole('heading', { name: 'Quest complete' }).waitFor();
  await page.getByRole('button', { name: 'Continue' }).click();
  s = await st();
  expect(s.completed.length === 2, `two chapters complete (got ${s.completed.length})`);

  // party and replay
  await page.getByRole('button', { name: 'Party', exact: true }).click();
  await page.getByRole('heading', { name: 'Party' }).waitFor();
  expect(await page.locator('.hero').count() >= 2, 'party cards');
  await noOverflow('party');
  await page.getByRole('button', { name: 'Quests', exact: true }).click();
  await page.getByRole('button', { name: /^Done/ }).click();
  await page.getByRole('button', { name: /Chapter 1: The Summoning/ }).click();
  await page.getByRole('heading', { name: 'The Summoning' }).waitFor();
  const before = (await st()).xp;
  await answerPopups();
  await page.getByRole('button', { name: 'Back to quests' }).click();
  expect((await st()).xp === before, 'replaying a chapter gives no rewards');

  // reload keeps everything
  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('heading', { name: 'Status' }).waitFor();
  expect((await st()).completed.length === 2, 'progress survived a reload');
} catch (e) { problems.push(String(e)); await page.screenshot({ path: 'tests/playthrough-failure.png' }).catch(() => {}); }
await browser.close(); server.close();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('playthrough passed');
