// Headless-browser check of every control, plus screenshots for the article.
// Run:  node test-playwright.mjs        (needs `npm i playwright && npx playwright install chromium`)
// If playwright is installed somewhere else, set PW_DIR to that folder.
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import assert from 'assert';
import fs from 'fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(process.env.PW_DIR || here, '/'))('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
page.on('request', r => { if (!r.url().startsWith('file:')) errors.push('network request: ' + r.url()); });
await page.goto(pathToFileURL(path.join(here, 'index.html')).href);

const txt = sel => page.locator(sel).innerText();
const set = async (id, v) => { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'change'); };
const pick = async (id, v) => { await page.selectOption('#' + id, v); };
const cyc = async () => +(/Cycle\s*(\d+)/.exec(await txt('#metrics'))[1]);
const out = []; const ok = n => out.push('PASS ' + n);
const shot = async (file) => { await (await page.$('body > .wrap')).screenshot({ path: path.join(here, 'images', file) }); };
fs.mkdirSync(path.join(here, 'images'), { recursive: true });

// defaults
assert.equal(await page.locator('#tables .rq').count(), 8); assert.match(await txt('#mode-title'), /Paged/);
assert.match(await txt('#metrics'), /GPU blocks used\s*0 \/ 40/); ok('defaults: paged, 8 requests, 0.5 GiB = 40 blocks of 16');
assert.equal(await page.locator('#bs').isDisabled(), false); assert.equal(await page.locator('#max').isDisabled(), true); ok('max length disabled in paged mode');

// request count + variance
await set('n', 4); assert.equal(await page.locator('#tables .rq').count(), 4); ok('request count 4');
await set('n', 12); assert.equal(await page.locator('#tables .rq').count(), 8); assert.equal(await page.inputValue('#n'), '8'); ok('request count clamped to 8');
const before = await txt('#tables'); await page.click('#seed'); assert.notStrictEqual(before, await txt('#tables')); ok('new random requests change sizes');
await page.click('#reset'); await set('v', 0);
assert.equal((await txt('#tables')).split('prompt 100, to generate 50').length, 9); ok('variance 0%: every request is 100 + 50');
await set('v', 30);

// prompt / generated sizes
await set('p', 200); await set('g', 20);
const ps = [...(await txt('#tables')).matchAll(/prompt (\d+)/g)].map(m => +m[1]);
assert.ok(ps.length === 8 && ps.every(x => x >= 139 && x <= 261)); ok('prompt mean 200 +/-30% -> all prompts in 140..260');
await set('p', 100); await set('g', 50);

// block size changes the pool
const blocks = {};
for (const b of ['4', '16', '64']) { await pick('bs', b); blocks[b] = /GPU blocks used\s*0 \/ (\d+)/.exec(await txt('#metrics'))[1]; }
assert.deepStrictEqual(blocks, { 4: '163', 16: '40', 64: '10' }); ok('block size 4/16/64 at 0.5 GiB -> 163/40/10 blocks');
await pick('bs', '16');

// step / FCFS / block table
await page.click('#step'); assert.equal(await cyc(), 1);
assert.match(await txt('#log'), /Admit R1: prefill/); ok('step = 1 cycle; R1 admitted first (FCFS)');
assert.match(await txt('#tables'), /L0.P\d+ 16\/16/); ok('block table lists logical -> physical blocks with fill');

// paged runs: tight memory swaps
await page.click('button[data-mem="0.3"]'); await page.click('#end');
let m = await txt('#metrics');
assert.match(m, /Finished\s*8\/8/); assert.match(m, /Swap-outs\s*[1-9]/); assert.match(await txt('#rings'), /\d+\.\d%/);
ok('paged 0.3 GiB: all 8 finish with swap-outs; waste % shown');
await page.click('button[data-mem="2"]'); await page.click('#end');
m = await txt('#metrics'); assert.match(m, /Swap-outs\s*0/);
const avg = async () => +(/([\d.]+)%\s*Waste, run average/.exec(await txt('#rings'))[1]);
const pagedAvg = await avg(); assert.ok(pagedAvg < 10); ok(`paged 2 GiB: no swapping, average waste ${pagedAvg}%`);

// mode selector
await pick('mode', 'contig');
assert.match(await txt('#mode-title'), /Contiguous/); assert.equal(await page.locator('#max').isDisabled(), false); assert.equal(await page.locator('#bs').isDisabled(), true);
assert.match(await txt('#metrics'), /Slabs in use\s*0 \/ 1/); ok('mode selector: contiguous view, 1 slab fits in 2 GiB');
await page.click('#end'); m = await txt('#metrics');
assert.match(m, /Finished\s*8\/8/);
const contigAvg = await avg(); assert.ok(contigAvg > 90); ok(`contiguous 2 GiB: one request at a time, average waste ${contigAvg}%`);
await set('mem', 0.5); await page.click('#end');
assert.match(await txt('#insight'), /no request fits/); assert.match(await txt('#metrics'), /Finished\s*0\/8/); ok('contiguous 0.5 GiB: nothing fits (one slab is 1.56 GiB)');
await set('mem', 4); assert.match(await txt('#metrics'), /Slabs in use\s*0 \/ 2/); ok('reserved memory input: 4 GiB fits 2 slabs');
await set('max', 1024); assert.match(await txt('#metrics'), /Slabs in use\s*0 \/ 5/); ok('max length input: 1024-slot slabs -> 5 fit in 4 GiB');
await set('max', 2048); await set('mem', 2);

// speed control
const speedRun = async (v, ms) => {
  await page.click('#reset'); await page.$eval('#speed', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await page.click('#start'); await page.waitForTimeout(ms); await page.click('#start'); return cyc();
};
const slow = await speedRun(2, 1500), fast = await speedRun(60, 1500);
assert.ok(fast > slow + 10, `fast ${fast} vs slow ${slow}`); ok(`speed control: ${slow} cycles at 2/s vs ${fast} at 60/s in 1.5 s`);

// screenshots: reload so the request sizes come from the fixed default seed and the numbers in the article match
await page.goto(pathToFileURL(path.join(here, 'index.html')).href);
const stepUntil = async (re) => { for (let i = 0; i < 400 && !re.test(await txt('#log')); i++) await page.click('#step'); assert.match(await txt('#log'), re); };
await pick('mode', 'paged'); await page.click('button[data-mem="0.3"]');
await stepUntil(/Swap out/); for (let i = 0; i < 6; i++) await page.click('#step');
await shot('01-paged-swap.png'); ok('screenshot: paged mid-run with a swap');
await pick('mode', 'contig'); await page.click('button[data-mem="2"]');
for (let i = 0; i < 70; i++) await page.click('#step');
await shot('02-contiguous.png'); ok('screenshot: contiguous, one slab at a time');
await pick('mode', 'paged'); await page.click('button[data-mem="2"]'); await page.click('#end');
await shot('03-paged-roomy-finished.png'); ok('screenshot: paged, roomy memory, finished run');

assert.deepStrictEqual(errors, []); ok('no console errors, no network requests');
console.log(out.join('\n'));
await browser.close();
