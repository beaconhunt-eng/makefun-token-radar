// Capture the three 1440x900 JPEG screenshots listed in shots.json.
// Run from this folder after main.ts has written out/ once:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
//   node shots.mjs
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
// (The first main.ts run fails on the missing screenshots but still writes out/data.js,
// which is what the dashboard renders; the second run, after the shots exist, succeeds.)
// Playwright lives in the shared tools folder, not in this entry.
import { chromium } from '/home/hatch/workspace/makefun/tools/playwright/node_modules/playwright/index.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'out');
const page_url = `file://${join(out, 'dashboard', 'index.html')}`;
const board = JSON.parse(readFileSync(join(out, 'board.json'), 'utf8'));
const top = board.rows[0].slug;

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const errors = [];
async function shot(url, file) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(file + ': ' + m.text()); });
  page.on('pageerror', (e) => { errors.push(file + ' PAGEERROR: ' + e.message); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(here, 'screenshots', file), type: 'jpeg', quality: 97 });
  await page.close();
}

await shot(page_url, '1-board.jpg');
await shot(page_url + '#detail=' + encodeURIComponent(top), '2-detail.jpg');
await shot(page_url + '#watchlist=1', '3-filtered.jpg');
await browser.close();
console.log(JSON.stringify({ shots: ['1-board.jpg', '2-detail.jpg', '3-filtered.jpg'], top, errors }));
if (errors.length > 0) process.exit(1);
