import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
const count = Number(process.argv[2] ?? 2000);
const shapes = Array.from({ length: count }, (_, i) => ({
  id: 'item' + i,
  kind: 'note',
  x: (i % 50) * 230,
  y: Math.floor(i / 50) * 230,
  z: i,
  width: 190,
  height: 190,
  size: 20,
  angle: 0,
  text: 'Idea ' + i,
  fill: '#fff1a8',
  ink: '#202124',
}));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 840 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.APP || 'http://127.0.0.1:4100/');
  const start = performance.now();
  await page
    .locator('input[accept*=".pinraft"]')
    .setInputFiles({
      name: 'sample.pinraft',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Load test', shapes })),
    });
  await page.waitForURL(/#local=/);
  await page.locator('.pr-note,[data-batch]').first().waitFor();
  const loaded = performance.now() - start;
  const mounted = await page.locator('.pr-note').count();
  const batched = await page
    .locator('[data-batch]')
    .evaluateAll((els) => els.reduce((n, el) => n + Number(el.dataset.batch), 0));
  assert.equal(mounted + batched, count);
  const pan = async () => {
    await page.keyboard.press('h');
    await page.mouse.move(490, 340);
    await page.mouse.down();
    const begin = performance.now();
    await page.mouse.move(770, 490, { steps: 24 });
    await page.mouse.up();
    const elapsed = performance.now() - begin;
    return +(elapsed / 24).toFixed(1);
  };
  const overviewPan = await pan();
  await page.keyboard.press('1');
  await page.keyboard.press('Control+0');
  await page
    .getByRole('button', { name: /^Actual size/ })
    .getByText('100%')
    .or(page.getByText('100%', { exact: true }))
    .first()
    .waitFor();
  const zoomed = await page.locator('.pr-note').count();
  const detailPan = await pan();
  assert.ok(zoomed > 0 && zoomed < mounted + batched);
  assert.deepEqual(errors, []);
  console.log({
    count,
    loadMs: Math.round(loaded),
    mounted,
    batched,
    overviewPanMs: overviewPan,
    zoomed,
    detailPanMs: detailPan,
  });
} finally {
  await browser.close();
}
