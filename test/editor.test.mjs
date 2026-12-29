import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const app = process.env.APP || 'http://127.0.0.1:4100/';
import { action as button } from './actions.mjs';
const content = (p, str) => p.locator('.pr-stage').getByText(str, { exact: true });
const edit = async (p, from, to) => {
  await content(p, from).locator('..').dblclick();
  const field = p.getByLabel('Edit content');
  await field.fill(to);
  await field.press('Enter');
  await content(p, to).waitFor();
};
async function fixture(t) {
  const b = await chromium.launch();
  const errors = [];
  const page = async (url = app, options = {}, setup) => {
    const p = await b.newPage({ viewport: { width: 1360, height: 840 }, ...options });
    p.setDefaultTimeout(4500);
    p.on('pageerror', (e) => errors.push(e.message));
    if (setup) await setup(p);
    await p.goto(url);
    await p.locator('.pr-root').waitFor();
    return p;
  };
  t.after(async () => {
    await b.close();
    assert.deepEqual(errors, []);
  });
  return page;
}
async function download(p, name, target) {
  await button(p, 'Export').click();
  const item = button(p, name);
  await item.waitFor();
  // Give the browser its own download window after the menu is ready.
  // Keep failures tied to the format even when the click itself fails.
  const [file] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), item.click()]).catch(
    (cause) => {
      throw new Error('Could not start ' + name + ' download', { cause });
    },
  );
  await file.saveAs(target);
  await p.keyboard.press('Escape');
}
test('comments and layers share a full-height sidebar outside the canvas', async (t) => {
  const page = await fixture(t);
  const p = await page(app, { viewport: { width: 1053, height: 890 } });
  const root = await p.locator('.pr-root').boundingBox();
  const stage = p.locator('.pr-stage');
  const panel = p.locator('.pr-sidebar');
  await button(p, 'Comments').click();
  await panel.locator('.pr-discussion').waitFor();
  const comments = await panel.boundingBox();
  const canvas = await stage.boundingBox();
  assert.equal(comments.y, root.y);
  assert.equal(comments.height, root.height);
  assert.equal(comments.x + comments.width, root.x + root.width);
  assert.equal(canvas.x + canvas.width, comments.x);
  await button(p, 'Layers').click();
  await panel.locator('.pr-layers').waitFor();
  assert.deepEqual(await panel.boundingBox(), comments);
  assert.deepEqual(await stage.boundingBox(), canvas);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator('.pr-root[data-single-pane]').waitFor();
  assert.deepEqual(await panel.boundingBox(), await p.locator('.pr-root').boundingBox());
  assert.equal(await stage.isVisible(), false);
  await p.keyboard.press('Escape');
  await stage.waitFor();
  assert.equal(await panel.isVisible(), false);
  assert.deepEqual(await stage.boundingBox(), await p.locator('.pr-root').boundingBox());
});
test('icon controls expose their names on hover', async (t) => {
  const page = await fixture(t);
  const p = await page(app, { viewport: { width: 1360, height: 840 } });
  const missing = await p.locator('.pr-root button[aria-label]').evaluateAll((buttons) =>
    buttons
      .filter((button) => !button.getAttribute('title')?.trim())
      .map((button) => button.getAttribute('aria-label')),
  );
  assert.deepEqual(missing, []);
  await button(p, 'Comments').click();
  assert.equal(await button(p, 'Close comments').getAttribute('title'), 'Close comments');
  await button(p, 'Layers').click();
  assert.equal(await p.locator('.pr-layers header button').first().getAttribute('title'), 'Select layers');
  await button(p, 'Layers').click();
  await p.locator('.pr-stage .pr-item').first().click({ force: true });
  assert.deepEqual(
    await p.locator('.pr-root [data-resize], .pr-root [data-turn]').evaluateAll((handles) =>
      handles.filter((handle) => !handle.getAttribute('title')).map((handle) => handle.outerHTML),
    ),
    [],
  );
});
test('edit, replay, persist, export, re-open offline twice', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'desktop.png') });
  await button(p, 'Present').click();
  const view = p.locator('.pr-play');
  await view.getByText('Plan a visit', { exact: false }).click();
  await view.getByText('Reserve a place', { exact: false }).click();
  await view.getByText('You’re all set!').waitFor();
  await button(p, 'Exit presentation').click();
  await edit(p, 'Lake Solana', '周末 </script> & Alps');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await content(p, '周末 </script> & Alps').waitFor();
  await download(p, 'Save .foldot', join(dir, 'trip.foldot'));
  const data = JSON.parse(readFileSync(join(dir, 'trip.foldot')));
  assert.equal(data.contract, 'foldot.board/1');
  assert.equal(data.entities.filter((e) => e.id.startsWith('shape:')).length, 21);
  assert.equal(data.relations.filter((r) => r.kind === 'to').length, 3);
  await download(p, 'Export SVG', join(dir, 'trip.svg'));
  assert.ok(readFileSync(join(dir, 'trip.svg'), 'utf8').includes('&lt;/script&gt;'));
  await download(p, 'Export PNG', join(dir, 'trip.png'));
  assert.equal(readFileSync(join(dir, 'trip.png')).toString('ascii', 1, 4), 'PNG');
  await download(p, 'Editable HTML', join(dir, 'trip.html'));
  const q = await page(pathToFileURL(join(dir, 'trip.html')).href, { offline: true });
  assert.equal(await q.title(), 'Foldot Canvas');
  assert.equal(
    await button(q, 'Board menu')
      .locator('img')
      .evaluate((img) => img.naturalWidth > 0),
    true,
  );
  await edit(q, '周末 </script> & Alps', 'Offline');
  await download(q, 'Editable HTML', join(dir, 'again.html'));
  const r = await page(pathToFileURL(join(dir, 'again.html')).href, { offline: true });
  await content(r, 'Offline').waitFor();
  assert.equal(await button(r, 'Share').count(), 0);
});
test('new board, sticky note, drag, undo, redo, duplicate, delete', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Board menu').click();
  await p.getByText('New board').click();
  await p.waitForURL(/#local=/);
  await p.waitForFunction(
    () => document.querySelector('input[aria-label="Board name"]')?.value === 'Untitled',
  );
  await button(p, 'Sticky note (N)').click();
  await p.mouse.click(410, 320);
  await p.getByLabel('Edit content').fill('Review');
  await p.getByLabel('Edit content').press('Enter');
  const note = p.locator('.pr-note');
  const box = await note.boundingBox();
  await p.mouse.move(box.x + 22, box.y + 22);
  await p.mouse.down();
  await p.mouse.move(box.x + 122, box.y + 42, { steps: 5 });
  await p.mouse.up();
  assert.ok((await note.boundingBox()).x > box.x + 90);
  await button(p, 'Undo').click();
  assert.equal((await note.boundingBox()).x, box.x);
  await button(p, 'Redo').click();
  const bar = p.getByRole('toolbar', { name: 'Selection' });
  assert.ok((await bar.boundingBox()).width <= 260);
  await button(p, 'More selection tools').click();
  await button(p, 'Duplicate').click();
  assert.equal(await note.count(), 2);
  await button(p, 'More selection tools').click();
  await button(p, 'Delete').click();
  assert.equal(await note.count(), 1);
});
test(
  'share a copy, sync, reconnect and keep private edits separate',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    let socket;
    const a = await page(url),
      b = await page(url, {}, (p) =>
        p.routeWebSocket('**/sync', (ws) => {
          socket = ws;
          ws.connectToServer();
        }),
      );
    for (const q of [a, b]) await q.getByText('Live', { exact: true }).waitFor();
    await edit(a, 'Lake Solana', 'Shared trip');
    await content(b, 'Shared trip').waitFor();
    await edit(b, 'A day in the Alps', 'Another day');
    await content(a, 'Another day').waitFor();
    await button(a, 'Undo').click();
    await content(b, 'Lake Solana').waitFor();
    await content(b, 'Another day').waitFor();
    await content(p, 'A day in the Alps').waitFor();
    await socket.close({ code: 1012, reason: 'restart' });
    await b.getByText('Offline', { exact: true }).waitFor();
    await b.getByText('Saved on this device', { exact: true }).waitFor();
    await edit(b, 'Another day', 'New day');
    await content(a, 'Another day').waitFor();
    await edit(a, 'Lake Solana', 'Edited while away');
    await content(b, 'Edited while away').waitFor({ timeout: 9500 });
    await content(a, 'New day').waitFor({ timeout: 9500 });
    await a.reload();
    await content(a, 'New day').waitFor();
  },
);
test('mobile viewport, shared styles, flow links and round-trip JSON', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await p.locator('.pr-stage .pr-button').first().click();
  await button(p, 'Color').click();
  await button(p, 'Color #5346df').click();
  const buttons = p.locator('.pr-stage .pr-button');
  assert.equal(await buttons.count(), 3);
  assert.deepEqual(
    await buttons.evaluateAll((items) => items.map((el) => el.style.backgroundColor)),
    Array(3).fill('rgb(83, 70, 223)'),
  );
  await button(p, 'Link to object').click();
  await content(p, 'You’re all set!').locator('..').click();
  await button(p, 'Present').click();
  await p.locator('.pr-play .pr-button').click();
  await p.locator('.pr-play').getByText('You’re all set!').waitFor();
  await button(p, 'Exit presentation').click();
  await download(p, 'Save .foldot', join(dir, 'trip.foldot'));
  await p.locator('input[accept*=".foldot"]').setInputFiles(join(dir, 'trip.foldot'));
  await p.waitForURL(/#local=/);
  await p.getByText('Saved', { exact: true }).waitFor();
  await content(p, 'Lake Solana').waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  const frame = await p.locator('.pr-frame').first().boundingBox();
  assert.ok(frame.x > 0 && frame.width > 300 && frame.x + frame.width < 390);
  await button(p, 'Present').click();
  await p.locator('.pr-play .pr-button').click();
  await p.locator('.pr-play').getByText('You’re all set!').waitFor();
});
test('properties, instance overrides, hidden layer and normalized export', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Board menu').click();
  await p.getByText('New board').click();
  await p.waitForURL(/#local=/);
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  await p.keyboard.press('b');
  await p.mouse.click(450, 350);
  await p.getByLabel('Edit content').fill('Primary');
  await p.keyboard.press('Enter');
  await button(p, 'Properties').click();
  const input = p.getByLabel('Width', { exact: true });
  await input.fill('220');
  await input.press('Enter');
  assert.equal((await p.locator('.pr-button').boundingBox()).width, 220);
  await button(p, 'Create instance').click();
  assert.equal(await p.locator('.pr-button').count(), 2);
  await button(p, 'Properties').click();
  await button(p, 'Reset overrides').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'properties.png') });
  await button(p, 'Close properties').click();
  await p.locator('.pr-button').first().dblclick();
  await p.getByLabel('Edit content').fill('New title');
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('.pr-stage').getByText('New title').count(), 2);
  await button(p, 'Layers').click();
  await button(p, 'Hide New title').first().click();
  assert.equal(await p.locator('.pr-button').count(), 1);
  await button(p, 'Show New title').click();
  assert.equal(await p.locator('.pr-button').count(), 2);
  const dir = mkdtempSync(join(tmpdir(), 'graph-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await download(p, 'Save .foldot', join(dir, 'board.foldot'));
  const graph = JSON.parse(readFileSync(join(dir, 'board.foldot')));
  assert.equal(graph.relations.filter((r) => r.kind === 'instanceOf').length, 1);
});
test('crop a photo, cancel, undo, render and reopen offline', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await button(p, 'Board menu').click();
  await p.getByText('New board', { exact: true }).click();
  await p.waitForURL(/#local=/);
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  const src = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 240;
    const g = c.getContext('2d');
    g.fillStyle = 'red';
    g.fillRect(0, 0, 200, 240);
    g.fillStyle = 'blue';
    g.fillRect(200, 0, 200, 240);
    return c.toDataURL();
  });
  await p.locator('input[accept^="image/"]').setInputFiles({
    name: 'colors.png',
    mimeType: 'image/png',
    buffer: Buffer.from(src.split(',')[1], 'base64'),
  });
  const photo = p.locator('.pr-image');
  await photo.click();
  await button(p, 'Crop image').click();
  await p.getByLabel('Crop zoom').fill('2');
  const box = await p.locator('.pr-crop-window').boundingBox();
  await p.mouse.move(box.x + box.width * 0.8, box.y + 80);
  await p.mouse.down();
  await p.mouse.move(box.x + 10, box.y + 80, { steps: 8 });
  await p.mouse.up();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'crop.png') });
  await button(p, 'Apply').click();
  const zoom = (q) => q.locator('.pr-image img').evaluate((el) => el.style.width);
  assert.equal(await zoom(p), '200%');
  await button(p, 'Undo').click();
  assert.equal(await zoom(p), '100%');
  await button(p, 'Redo').click();
  await photo.dblclick();
  await button(p, 'Reset').click();
  await p.keyboard.press('Escape');
  assert.equal(await zoom(p), '200%');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await zoom(p), '200%');
  await download(p, 'Export PNG', join(dir, 'out.png'));
  const pixel = await p.evaluate(
    async (data) => {
      const i = new Image();
      i.src = data;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = i.width;
      c.height = i.height;
      const g = c.getContext('2d');
      g.drawImage(i, 0, 0);
      return [...g.getImageData(i.width * 0.35, i.height * 0.5, 1, 1).data];
    },
    'data:image/png;base64,' + readFileSync(join(dir, 'out.png')).toString('base64'),
  );
  assert.deepEqual(pixel, [0, 0, 255, 255]);
  await download(p, 'Editable HTML', join(dir, 'offline.html'));
  const q = await page(pathToFileURL(join(dir, 'offline.html')).href, { offline: true });
  assert.equal(await zoom(q), '200%');
  assert.equal(await q.locator('.pr-image img').getAttribute('src'), src);
  if (process.env.SYNC) {
    await button(p, 'Share').click();
    const a = await page(await p.getByLabel('Edit link').inputValue());
    const b = await page(a.url());
    for (const peer of [a, b]) await peer.getByText('Live', { exact: true }).waitFor();
    await a.locator('.pr-image').dblclick();
    await button(a, 'Reset').click();
    await button(a, 'Apply').click();
    await b.waitForFunction(() => document.querySelector('.pr-image img')?.style.width === '100%');
  }
});
test(
  'live cursors respect page boundaries and clear on disconnect',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    await a.mouse.move(560, 380, { steps: 5 });
    const cursor = b.locator('.pr-cursor');
    await cursor.waitFor();
    assert.match(await cursor.innerText(), /Guest [0-9a-f]{4}/);
    const guest = await cursor.innerText();
    for (const name of ['Kai', '']) {
      await button(a, 'Follow a view').click();
      await a.getByLabel('Display name').fill(name);
      await button(a, 'Apply').click();
      await a.mouse.move(580, 390, { steps: 5 });
      await b.waitForFunction(
        (expected) => document.querySelector('.pr-cursor span')?.textContent === expected,
        guest.replace('Guest', name || 'Guest'),
      );
    }
    assert.equal(await a.locator('.pr-cursor').count(), 0);
    assert.equal(await button(b, 'Undo').isDisabled(), true);
    if (process.env.SHOTS) await b.screenshot({ path: join(process.env.SHOTS, 'cursor.png') });
    for (const [peer, label] of [
      [b, 'Show others’ cursors'],
      [a, 'Share my cursor'],
    ]) {
      await button(peer, 'Follow a view').click();
      await peer.getByLabel(label).uncheck();
      await a.mouse.move(580, 410, { steps: 5 });
      await cursor.waitFor({ state: 'hidden' });
      await peer.getByLabel(label).check();
      await button(peer, 'Close follow menu').click();
      await a.mouse.move(510, 340, { steps: 5 });
      await cursor.waitFor();
    }
    await button(b, 'Pages').click();
    await button(b, 'Add page').click();
    await cursor.waitFor({ state: 'hidden' });
    await a.mouse.move(580, 400);
    await button(b, 'Pages').click();
    await button(b, 'Page 1').click();
    await cursor.waitFor();
    await a.close();
    await cursor.waitFor({ state: 'hidden' });
  },
);
test('named versions reopen as new local boards and leave the original intact', async (t) => {
  const page = await fixture(t),
    p = await page();
  const history = async () => {
    await button(p, 'Board menu').click();
    await button(p, 'Version history').click();
  };
  await history();
  await p.getByLabel('Version name').fill('Initial draft');
  await button(p, 'Save version').click();
  await p.getByText('Initial draft').waitFor();
  await button(p, 'Close history').click();
  await edit(p, 'Lake Solana', 'Edited lake');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await history();
  await button(p, 'Open copy').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'versions.png') });
  await button(p, 'Preview').click();
  const viewer = p.locator('.version-canvas');
  await viewer.getByText('View only').waitFor();
  await p.getByText('Since this version · 0 added · 1 changed · 0 removed').waitFor();
  const picture = () => viewer.locator('img').evaluate((el) => decodeURIComponent(el.src));
  assert.match(await picture(), /Lake Solana/);
  await button(p, 'Current snapshot').click();
  assert.match(await picture(), /Edited lake/);
  await button(p, 'Saved version').click();
  await viewer.locator('img').evaluate((img) => img.decode());
  await p.waitForFunction(
    () => document.querySelector('.version-canvas img')?.getBoundingClientRect().width > 800,
  );
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'version-preview.png') });
  await viewer.getByRole('button', { name: 'Present', exact: true }).click();
  await viewer.locator('.pr-play').getByText('Lake Solana').waitFor();
  await viewer.getByRole('button', { name: 'Exit presentation' }).click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => {
    const image = document.querySelector('.version-canvas img');
    return image.clientWidth > 300 && image.clientWidth <= 390;
  });
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'version-phone.png') });
  await p.setViewportSize({ width: 1360, height: 840 });
  await button(p, 'Back to versions').click();
  await p.getByText('Initial draft').waitFor();
  await content(p, 'Edited lake').waitFor();
  await button(p, 'Open copy').click();
  await p.waitForURL(/#local=/);
  await content(p, 'Lake Solana').waitFor();
  await history();
  assert.equal(await button(p, 'Open copy').count(), 0);
  await p.goto(app);
  await content(p, 'Edited lake').waitFor();
});
test('opening a v3 device database preserves existing board and metadata', async (t) => {
  const page = await fixture(t),
    p = await page();
  await edit(p, 'Lake Solana', 'Stored before upgrade');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.goto('about:blank');
  await p.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: '<main></main>' }));
  await p.goto(app);
  await p.evaluate(async () => {
    const result = (req) =>
      new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    const db = await result(indexedDB.open('foldot'));
    const stores = ['boards', 'titles', 'graphs'];
    const entries = await Promise.all(
      stores.map((s) => result(db.transaction(s).objectStore(s).get('welcome'))),
    );
    db.close();
    await result(indexedDB.deleteDatabase('foldot'));
    const req = indexedDB.open('foldot', 3);
    req.onupgradeneeded = () =>
      stores.forEach((s, i) => req.result.createObjectStore(s).put(entries[i], 'welcome'));
    const old = await result(req);
    old.close();
  });
  await p.unroute('**/*');
  await p.reload();
  await content(p, 'Stored before upgrade').waitFor();
  await button(p, 'Board menu').click();
  await button(p, 'Version history').click();
  await p.getByLabel('Version name').fill('Migrated');
  await button(p, 'Save version').click();
  await p.getByText('Migrated').waitFor();
});
test('pin a question, sync a reply, resolve, reopen and export', { skip: !process.env.SYNC }, async (t) => {
  const page = await fixture(t),
    local = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await button(local, 'Share').click();
  const url = await local.getByLabel('Edit link').inputValue();
  const a = await page(url),
    b = await page(url);
  for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
  await a.keyboard.press('c');
  await a.mouse.click(440, 250);
  await a.getByLabel('Comment', { exact: true }).fill('Move the lake?');
  await button(a, 'Post').click();
  await button(b, 'Open comment 1').click();
  await b.getByLabel('Reply').fill('Keep it here.');
  await b.getByLabel('Reply').press('Enter');
  await a.getByText('Keep it here.').waitFor();
  if (process.env.SHOTS) await a.screenshot({ path: join(process.env.SHOTS, 'thread.png') });
  await button(a, 'Resolve').click();
  await button(b, 'Open comment 1').waitFor({ state: 'hidden' });
  await b.reload();
  await b.getByText('Live', { exact: true }).waitFor();
  await button(b, 'Comments').click();
  await button(b, 'Show resolved').click();
  await b.getByText('Move the lake?').click();
  await button(b, 'Reopen').click();
  await button(a, 'Open comment 1').waitFor();
  await button(a, 'Close comments').click();
  await download(a, 'Export SVG', join(dir, 'board.svg'));
  assert.ok(!readFileSync(join(dir, 'board.svg'), 'utf8').includes('Move the lake?'));
  await download(a, 'Editable HTML', join(dir, 'board.html'));
  const q = await page(pathToFileURL(join(dir, 'board.html')).href, { offline: true });
  await button(q, 'Open comment 1').click();
  await q.getByText('Keep it here.').waitFor();
});
test('mobile comment placement preserves the viewport', async (t) => {
  const page = await fixture(t),
    p = await page(app, { viewport: { width: 390, height: 844 }, hasTouch: true });
  const view = () => p.locator('.pr-world').evaluate((el) => el.style.transform);
  const before = await view();
  await button(p, 'Comments').tap();
  await button(p, 'Add comment').tap();
  await p.touchscreen.tap(140, 350);
  await p.getByLabel('Comment', { exact: true }).fill('Mobile feedback');
  await button(p, 'Post').tap();
  await p.getByText('Mobile feedback').waitFor();
  assert.equal(await view(), before);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'mobile-thread.png') });
  await button(p, 'Edit comment').tap();
  await p.getByRole('textbox', { name: 'Edit comment' }).fill('Updated on mobile');
  await button(p, 'Save changes').tap();
  await p.getByText('Updated on mobile').waitFor();
  await button(p, 'Delete thread').tap();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'mobile-confirm.png') });
  await button(p, 'Cancel').tap();
  await p.getByText('Updated on mobile').waitFor();
});
test('selection export includes only the chosen frame and its visible children', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const frame = p.locator('.pr-frame').first();
  await frame.click({ position: { x: 6, y: 12 } });
  await download(p, 'Selection SVG', join(dir, 'frame.svg'));
  const svg = readFileSync(join(dir, 'frame.svg'), 'utf8');
  assert.ok(svg.includes('Lake Solana'));
  assert.ok(!svg.includes('A day in the Alps'));
  assert.match(svg, /clipPath/);
  await download(p, 'Selection PNG', join(dir, 'frame.png'));
  assert.equal(readFileSync(join(dir, 'frame.png')).toString('ascii', 1, 4), 'PNG');
  if (process.env.SHOTS) {
    const view = p;
    await view.goto(pathToFileURL(join(dir, 'frame.svg')).href);
    await view
      .locator('svg')
      .first()
      .screenshot({ path: join(process.env.SHOTS, 'frame.png') });
    await view.close();
  }
});
test('PDF exports a page per frame, including from offline HTML', async (t) => {
  const { PDFDocument } = await import('pdf-lib');
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await download(p, 'Editable HTML', join(dir, 'trip.html'));
  const q = await page(pathToFileURL(join(dir, 'trip.html')).href, { offline: true });
  const path = join(process.env.SHOTS || dir, 'trip.pdf');
  await download(q, 'Export PDF', path);
  const pdf = await PDFDocument.load(readFileSync(path));
  assert.equal(pdf.getPageCount(), 3);
  for (const sheet of pdf.getPages()) {
    assert.ok(sheet.getHeight() > sheet.getWidth());
    assert.ok(sheet.getWidth() > 150);
  }
});
test('frameless PDF, table grid and wrapping survive export', async (t) => {
  const { PDFDocument } = await import('pdf-lib');
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await button(p, 'Board menu').click();
  await p.getByText('New board', { exact: true }).click();
  await p.waitForURL(/#local=/);
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  await p.locator('.pr-root').evaluate((el) => {
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    event.clipboardData.setData('text/plain', 'A very long column value that should wrap\tB\n三\t四');
    el.dispatchEvent(event);
  });
  await p.locator('.pr-table').waitFor();
  await download(p, 'Export SVG', join(dir, 'table.svg'));
  const svg = readFileSync(join(dir, 'table.svg'), 'utf8');
  assert.match(svg, /stroke="#d6d6e0"/);
  assert.ok(svg.split('<text ').length >= 6);
  await download(p, 'Export PDF', join(dir, 'table.pdf'));
  const pdf = await PDFDocument.load(readFileSync(join(dir, 'table.pdf')));
  assert.equal(pdf.getPageCount(), 1);
});
test(
  'partial formatting syncs, exports and survives an offline reopen',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
    t.after(() => rmSync(dir, { recursive: true }));
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    await content(a, 'Lake Solana').locator('..').dblclick();
    const field = a.getByLabel('Edit content');
    await field.press('ArrowLeft');
    for (let i = 0; i < 4; i++) await field.press('Shift+ArrowRight');
    await field.press('Control+i');
    await button(a, 'Underline').click();
    await field.press('Enter');
    const rich = (p) => p.locator('.pr-stage span').getByText('Lake', { exact: true });
    await rich(b).waitFor();
    await b.locator('.pr-stage span[style*="text-decoration: underline"]').waitFor();
    const styles = (el) => [el.style.fontStyle, el.style.textDecoration];
    assert.deepEqual(await rich(b).evaluate(styles), ['italic', 'underline']);
    await button(a, 'Undo').click();
    await b.waitForFunction(() => !document.querySelector('.pr-stage [style*="text-decoration: underline"]'));
    await button(a, 'Redo').click();
    await b.locator('.pr-stage span[style*="text-decoration: underline"]').waitFor();
    assert.deepEqual(await rich(b).evaluate(styles), ['italic', 'underline']);
    await a.keyboard.press('Escape');
    if (process.env.SHOTS) await a.screenshot({ path: join(process.env.SHOTS, 'formatted.png') });
    await download(a, 'Export SVG', join(dir, 'rich.svg'));
    assert.match(
      readFileSync(join(dir, 'rich.svg'), 'utf8'),
      /<tspan font-style="italic" text-decoration="underline">Lake<\/tspan>/,
    );
    await download(a, 'Editable HTML', join(dir, 'rich.html'));
    const q = await page(pathToFileURL(join(dir, 'rich.html')).href, { offline: true });
    assert.deepEqual(await rich(q).evaluate(styles), ['italic', 'underline']);
  },
);
test(
  'stale text drafts merge disjoint edits and preserve overlapping drafts',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    const draft = b.getByLabel('Edit content');
    await content(b, 'Lake Solana').locator('..').dblclick();
    await draft.fill('Lake Solaris');
    await edit(a, 'Lake Solana', 'Park Solana');
    await b.waitForFunction(
      () => document.querySelector('[aria-label="Edit content"]')?.defaultValue === 'Park Solana',
    );
    await draft.press('Enter');
    await content(a, 'Park Solaris').waitFor();
    await content(b, 'Park Solaris').locator('..').dblclick();
    await draft.fill('My local draft');
    await edit(a, 'Park Solaris', 'Remote rewrite');
    await b.waitForFunction(
      () => document.querySelector('[aria-label="Edit content"]')?.defaultValue === 'Remote rewrite',
    );
    await draft.press('Enter');
    assert.equal(await b.getByLabel('Your draft').inputValue(), 'My local draft');
    await button(b, 'Close draft').click();
    await content(b, 'Remote rewrite').waitFor();
  },
);
test('editable template previews, independent boards and offline file mode', async (t) => {
  const page = await fixture(t),
    p = await page();
  const gallery = async (q) => {
    await button(q, 'Board menu').click();
    await button(q, 'Templates').click();
    await q.locator('.templates img').evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  };
  await gallery(p);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'gallery.png') });
  await button(p, 'Decision flow').click();
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire]').first().waitFor({ state: 'attached' });
  const visibleEdges = p.locator('.pr-wires path[marker-end]');
  assert.equal(await visibleEdges.count(), 4);
  assert.ok(
    await visibleEdges.evaluateAll((paths) =>
      paths.every(
        (el) =>
          el.getTotalLength() > 0 &&
          getComputedStyle(el).stroke !== 'none' &&
          getComputedStyle(el).visibility === 'visible',
      ),
    ),
  );
  assert.equal(await p.locator('[data-wire]').count(), 4);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'flow.png') });
  await gallery(p);
  await button(p, 'Team retrospective').click();
  await content(p, 'Small pull requests').waitFor();
  await edit(p, 'Small pull requests', 'Short feedback loops');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await content(p, 'Short feedback loops').waitFor();
  const q = await page(pathToFileURL(join(process.cwd(), 'dist/index.html')).href, { offline: true });
  await gallery(q);
  q.once('dialog', (d) => d.accept());
  await button(q, 'Project board').click();
  await content(q, 'Map the first visit').waitFor();
});
test('duplicate, reorder and delete pages without affecting original frame links', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Pages').click();
  await button(p, 'Duplicate Page 1').click();
  await edit(p, 'Lake Solana', 'New version');
  await button(p, 'Pages').click();
  await button(p, 'Move Page 1 copy up').click();
  await button(p, 'Page 1').click();
  await content(p, 'Lake Solana').waitFor();
  await button(p, 'Pages').click();
  await button(p, 'Delete Page 1 copy').click();
  await button(p, 'Delete page').click();
  assert.equal(await button(p, 'Page 1 copy').count(), 0);
  await button(p, 'Undo').click();
  if (!(await button(p, 'Page 1 copy').count())) await button(p, 'Pages').click();
  await button(p, 'Page 1 copy').click();
  await content(p, 'New version').waitFor();
  await button(p, 'Present').click();
  await p.locator('.pr-play .pr-button').click();
  await p.locator('.pr-play').getByText('A day in the Alps').waitFor();
});
test('mobile page manager remains reachable and fits portrait widths', async (t) => {
  const page = await fixture(t),
    p = await page(app, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await button(p, 'More tools').tap();
  await button(p, 'Manage pages').tap();
  await button(p, 'Duplicate Page 1').tap();
  await button(p, 'More tools').tap();
  await button(p, 'Manage pages').tap();
  await button(p, 'Move Page 1 copy up').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'pages.png') });
  const box = await p.locator('.pr-pages').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390);
  await button(p, 'Delete Page 1 copy').tap();
  await button(p, 'Cancel').tap();
  await button(p, 'Page 1 copy').waitFor();
});
test(
  'view-only review links update, revoke and remain separate from editor state',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Share').click();
    await button(p, 'Get view link').click();
    const link = await p.getByLabel('View link', { exact: true }).inputValue();
    const editLink = await p.getByLabel('Edit link', { exact: true }).inputValue();
    assert.notEqual(new URL(link).hash.slice(6), new URL(editLink).hash.slice(6));
    const viewer = await p.context().browser().newPage();
    t.after(() => viewer.close().catch(() => {}));
    viewer.setDefaultTimeout(6000);
    await viewer.goto(link);
    const image = viewer.locator('.pr-viewer img');
    await image.waitFor();
    await image.evaluate((el) => el.decode());
    assert.equal(await viewer.locator('.pr-stage').count(), 0);
    assert.equal(await viewer.evaluate(async () => (await indexedDB.databases()).length), 0);
    if (process.env.SHOTS) await viewer.screenshot({ path: join(process.env.SHOTS, 'view.png') });
    const editor = await page(editLink);
    await editor.getByText('Live', { exact: true }).waitFor();
    await edit(editor, 'Lake Solana', 'New destination');
    await viewer.waitForFunction(() =>
      decodeURIComponent(document.querySelector('.pr-viewer img')?.src || '').includes('New destination'),
    );
    await button(viewer, 'Zoom in').click();
    await button(viewer, 'Fit').click();
    await button(editor, 'Pages').click();
    await button(editor, 'Add page').click();
    await viewer.getByLabel('View page').selectOption({ label: 'Page 2' });
    await button(p, 'Revoke view link').click();
    await viewer.getByText('View link unavailable').waitFor();
    await viewer.reload();
    await viewer.getByText('View link unavailable').waitFor();
    await editor.getByText('Live', { exact: true }).waitFor();
  },
);
test('same-device tabs merge concurrent local saves and preserve independent undo', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  const a = await context.newPage(),
    b = await context.newPage();
  for (const page of [a, b]) page.setDefaultTimeout(5000);
  await Promise.all([a.goto(app), b.goto(app)]);
  await Promise.all([content(a, 'Lake Solana').waitFor(), content(b, 'Lake Solana').waitFor()]);
  await Promise.all([edit(a, 'Lake Solana', 'Blue lake'), edit(b, 'A day in the Alps', 'Hiking')]);
  await content(a, 'Hiking').waitFor();
  await content(b, 'Blue lake').waitFor();
  await button(a, 'Undo').click();
  await content(b, 'Lake Solana').waitFor();
  await b.reload();
  await content(b, 'Hiking').waitFor();
  await content(b, 'Lake Solana').waitFor();
  assert.equal(await b.locator('.pr-frame').count(), 3);
});
test('an older local tab merges the latest checkpoint even without broadcast support', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  await context.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }));
  const a = await context.newPage(),
    b = await context.newPage();
  for (const page of [a, b]) {
    page.setDefaultTimeout(5000);
    await page.goto(app);
    await content(page, 'Lake Solana').waitFor();
  }
  await edit(a, 'Lake Solana', 'Saved in A');
  await a.getByText('Saved', { exact: true }).waitFor();
  await edit(b, 'A day in the Alps', 'Saved in B');
  await b.getByText('Saved', { exact: true }).waitFor();
  await a.reload();
  await content(a, 'Saved in A').waitFor();
  await content(a, 'Saved in B').waitFor();
});
test('failed local transaction offers a recoverable download and retry', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await p.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'graphs') {
        IDBObjectStore.prototype.put = original;
        throw new DOMException('Simulated full disk', 'QuotaExceededError');
      }
      return original.apply(this, args);
    };
  });
  await edit(p, 'Lake Solana', 'Recovery test');
  await button(p, 'Retry save').waitFor();
  const pending = p.waitForEvent('download');
  await button(p, 'Download a copy').click();
  const path = join(dir, 'backup.html');
  await (await pending).saveAs(path);
  const q = await page(pathToFileURL(path).href, { offline: true });
  await content(q, 'Recovery test').waitFor();
  await button(p, 'Retry save').click();
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await content(p, 'Recovery test').waitFor();
});
test('object edit links open the selected object on its own page', { skip: !process.env.SYNC }, async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Share').click();
  const url = await p.getByLabel('Edit link').inputValue();
  const a = await page(url);
  await a.getByText('Live', { exact: true }).waitFor();
  await button(a, 'Pages').click();
  await button(a, 'Duplicate Page 1').click();
  await edit(a, 'Lake Solana', 'Target title');
  await a.getByText('Live', { exact: true }).waitFor();
  await content(a, 'Target title').locator('..').click({ button: 'right' });
  await button(a, 'Link to selection').click();
  const link = await a.getByLabel('Edit link').inputValue();
  assert.ok(link.startsWith(url + '&object='));
  const b = await page(link);
  await b.locator('.pr-picked').getByText('Target title', { exact: true }).waitFor();
  const bounds = await b.locator('.pr-item.pr-picked').boundingBox();
  assert.ok(Math.abs(bounds.x + bounds.width / 2 - 680) < 5);
  await button(b, 'Share').click();
  assert.equal(await b.getByLabel('Edit link').inputValue(), url);
  await button(a, 'Get view link').click();
  assert.ok(!(await a.getByLabel('View link', { exact: true }).inputValue()).includes('&object='));
});
test('layout inspector distributes and fits children with reversible bounds', async (t) => {
  const page = await fixture(t),
    p = await page();
  const frame = p.locator('.pr-frame').first();
  await frame.click({ position: { x: 6, y: 12 } });
  await button(p, 'Properties').click();
  await p.getByLabel('Layout direction').selectOption('vertical');
  await p.getByLabel('Distribution').selectOption('between');
  await p.getByLabel('Cross axis').selectOption('stretch');
  const el = p.locator('.pr-stage .pr-button').first();
  assert.equal(await el.evaluate((el) => el.style.width), '288px');
  const width = await frame.evaluate((el) => el.style.width);
  await button(p, 'Fit content').click();
  assert.notEqual(await frame.evaluate((el) => el.style.width), width);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'layout.png') });
  await button(p, 'Undo').click();
  assert.equal(await frame.evaluate((el) => el.style.width), width);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await el.evaluate((el) => el.style.width), '288px');
});
test('drag between vertical layout slots changes order and supports undo', async (t) => {
  const page = await fixture(t),
    p = await page();
  const frame = p.locator('.pr-frame').first();
  await frame.click({ position: { x: 6, y: 12 } });
  await p.getByLabel('Frame layout').selectOption('vertical');
  await p.keyboard.press('Escape');
  const title = content(p, 'Lake Solana').locator('..');
  const photo = p.locator('.pr-image').first();
  const before = await title.boundingBox(),
    first = await photo.boundingBox();
  await p.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await p.mouse.down();
  await p.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 10 });
  await p.mouse.up();
  assert.ok((await title.boundingBox()).y < (await photo.boundingBox()).y);
  await button(p, 'Undo').click();
  assert.equal((await title.boundingBox()).y, before.y);
});
test('layers rename independently, collapse, search, lock and restore', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Layers').click();
  await button(p, 'Rename layer Lake Solana').click();
  await p.getByLabel('Layer name').fill('Hero heading');
  await p.getByLabel('Layer name').press('Enter');
  await content(p, 'Lake Solana').waitFor();
  await button(p, 'Collapse 01   Discover').click();
  assert.equal(await button(p, 'Hero heading').count(), 0);
  await p.getByLabel('Search layers').fill('hero');
  await button(p, 'Lock Hero heading').click();
  await button(p, 'Unlock Hero heading').waitFor();
  await button(p, 'Hide Hero heading').click();
  await content(p, 'Lake Solana').waitFor({ state: 'hidden' });
  await button(p, 'Show Hero heading').click();
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await button(p, 'Layers').click();
  await p.getByLabel('Search layers').fill('hero');
  await button(p, 'Hero heading').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'layers.png') });
  await button(p, 'Hero heading').click();
  await content(p, 'Lake Solana').waitFor();
});
test('layer ordering remains local to a frame and can be undone', async (t) => {
  const page = await fixture(t),
    p = await page();
  const order = () => p.locator('.pr-stage .pr-text').allTextContents();
  const before = await order();
  await button(p, 'Layers').click();
  await button(p, 'Raise Lake Solana').click();
  const after = await order();
  assert.notDeepEqual(after, before);
  assert.deepEqual(after.slice(5), before.slice(5));
  await button(p, 'Undo').click();
  assert.deepEqual(await order(), before);
});
test(
  'reconnect preserves offline page additions after another editor deletes that page',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url);
    await a.getByText('Live', { exact: true }).waitFor();
    await button(a, 'Pages').click();
    await button(a, 'Add page').click();
    await a.getByText('Live', { exact: true }).waitFor();
    let socket,
      hold = false;
    const b = await page(url, {}, (p) =>
      p.routeWebSocket('**/sync', (ws) => {
        if (hold) {
          ws.close({ code: 1012 });
          return;
        }
        socket = ws;
        ws.connectToServer();
      }),
    );
    await b.getByText('Live', { exact: true }).waitFor();
    await button(b, 'Pages').click();
    await button(b, 'Page 2').click();
    hold = true;
    await socket.close({ code: 1012, reason: 'Temporary disconnect' });
    await b.getByText('Offline', { exact: true }).waitFor();
    await b.keyboard.press('t');
    await b.mouse.click(390, 310);
    await b.getByLabel('Edit content').fill('Keep offline notes');
    await b.keyboard.press('Enter');
    await button(a, 'Pages').click();
    await button(a, 'Delete Page 2').click();
    await button(a, 'Delete page').click();
    await a.getByText('Live', { exact: true }).waitFor();
    hold = false;
    await b.getByText('Live', { exact: true }).waitFor({ timeout: 10000 });
    await button(a, 'Pages').click();
    await button(a, 'Recovered page').click();
    await content(a, 'Keep offline notes').waitFor();
    await a.reload();
    await a.getByText('Live', { exact: true }).waitFor();
    await button(a, 'Pages').click();
    await button(a, 'Recovered page').click();
    await content(a, 'Keep offline notes').waitFor();
  },
);
test(
  'prototype navigation works by keyboard and on a live view link without edits',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Share').click();
    await button(p, 'Get view link').click();
    const url = await p.getByLabel('View link', { exact: true }).inputValue();
    await button(p, 'Close').click();
    const viewer = await p
      .context()
      .browser()
      .newPage({ viewport: { width: 390, height: 844 } });
    viewer.setDefaultTimeout(5500);
    await viewer.goto(url);
    for (const q of [p, viewer]) {
      await button(q, 'Present').click();
      const player = q.getByRole('dialog', { name: 'Prototype' });
      await player.getByText('Lake Solana', { exact: true }).waitFor();
      await q.keyboard.press('Tab');
      await q.keyboard.press('Enter');
      await player.getByText('A day in the Alps').waitFor();
      await button(q, 'Back').click();
      await player.getByText('Lake Solana', { exact: true }).waitFor();
      await q.keyboard.press('End');
      await player.getByText('You’re all set!').waitFor();
      await button(q, 'Restart prototype').click();
      await button(q, 'Show hotspots').click();
      if (process.env.SHOTS)
        await q.screenshot({
          animations: 'disabled',
          path: join(process.env.SHOTS, q === p ? 'player.png' : 'review-player.png'),
        });
      await q.keyboard.press('Escape');
      await player.waitFor({ state: 'hidden' });
    }
    assert.equal(await button(p, 'Undo').isDisabled(), true);
    assert.equal(await viewer.locator('.pr-stage').count(), 0);
    await viewer.close();
  },
);
test('copy a nested linked object to another page as an independent object', async (t) => {
  const page = await fixture(t),
    p = await page();
  await p.locator('.pr-stage .pr-button').first().click();
  const clip = await p.locator('.pr-root').evaluate((el) => {
    const event = new ClipboardEvent('copy', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    el.dispatchEvent(event);
    return event.clipboardData.getData('application/x-foldot');
  });
  assert.ok(clip);
  await button(p, 'Pages').click();
  await button(p, 'Add page').click();
  await p.locator('.pr-root').evaluate((el, clip) => {
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    event.clipboardData.setData('application/x-foldot', clip);
    el.dispatchEvent(event);
  }, clip);
  await p.locator('.pr-stage .pr-button').waitFor();
  assert.equal(await p.locator('.pr-item').count(), 1);
  assert.equal(await p.locator('.pr-wires path[marker-end]').count(), 0);
  await button(p, 'Undo').click();
  assert.equal(await p.locator('.pr-item').count(), 0);
});
test('find, replace and undo across pages and focus a specific result', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Pages').click();
  await button(p, 'Duplicate Page 1').click();
  await p.keyboard.press('Control+f');
  const query = p.getByLabel('Find text');
  await query.fill('a day in the alps');
  await p.getByText('1 match', { exact: true }).waitFor();
  await button(p, 'All pages').click();
  await p.getByText('2 matches', { exact: true }).waitFor();
  await button(p, 'Match case').click();
  await p.getByText('0 matches', { exact: true }).waitFor();
  await query.fill('A day in the Alps');
  assert.ok(
    await p
      .locator('.pr-find-flags button')
      .evaluateAll(
        (buttons) => buttons.length === 2 && buttons.every((el) => el.scrollWidth <= el.clientWidth),
      ),
  );
  await p.getByLabel('Replacement').fill('A day together');
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'find.png') });
  await button(p, 'Replace all').click();
  await content(p, 'A day together').waitFor();
  await button(p, 'Undo').click();
  await content(p, 'A day in the Alps').waitFor();
  await p.locator('.pr-result').filter({ hasText: 'Page 1 ·' }).first().click();
  await p.locator('.pr-picked').getByText('A day in the Alps', { exact: true }).waitFor();
  assert.equal(await button(p, 'Pages').innerText(), 'Page 1');
});
test('library inserts instances on other pages, follows the source and retains overrides', async (t) => {
  const page = await fixture(t),
    p = await page();
  await p.locator('.pr-stage .pr-button').first().click();
  await button(p, 'Properties').click();
  await button(p, 'Add to library').click();
  await button(p, 'Close properties').click();
  await button(p, 'Pages').click();
  await button(p, 'Add page').click();
  await button(p, 'Formats').click();
  await button(p, 'Components').click();
  const card = p.locator('.pr-library-card');
  await card.locator('img').evaluate((el) => el.decode());
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'library.png') });
  await card.click();
  const label = await p.locator('.pr-stage .pr-button').innerText();
  await button(p, 'Properties').click();
  await button(p, 'Go to main component').click();
  await p.locator('.pr-stage .pr-button.pr-picked').dblclick();
  await p.getByLabel('Edit content').fill('Start now');
  await p.keyboard.press('Enter');
  await button(p, 'Pages').click();
  await button(p, 'Page 2').click();
  await edit(p, 'Start now', 'Variant');
  await button(p, 'Properties').click();
  await button(p, 'Reset overrides').click();
  await content(p, 'Start now').waitFor();
  assert.notEqual(label, 'Start now');
  await button(p, 'Detach instance').click();
  await button(p, 'Add to library').waitFor();
});
test(
  'a library override stays independent while a peer edits the master',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const peer of [a, b]) await peer.getByText('Live', { exact: true }).waitFor();
    await content(a, 'Lake Solana').locator('..').click();
    await button(a, 'Properties').click();
    await button(a, 'Add to library').click();
    await button(a, 'Close properties').click();
    await button(b, 'Pages').click();
    await button(b, 'Add page').click();
    await button(b, 'Formats').click();
    await button(b, 'Components').click();
    await button(b, 'Insert Lake Solana').click();
    await edit(b, 'Lake Solana', 'Local variant');
    await edit(a, 'Lake Solana', 'New master');
    await b.getByText('Live', { exact: true }).waitFor();
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await content(b, 'New master').waitFor();
    await button(b, 'Pages').click();
    await button(b, 'Page 2').click();
    await content(b, 'Local variant').waitFor();
    await content(b, 'Local variant').locator('..').click();
    await button(b, 'Properties').click();
    await button(b, 'Reset overrides').click();
    await content(b, 'New master').waitFor();
  },
);
test(
  'nested frames travel together, present as one slide and stay hidden in review',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
    t.after(() => rmSync(dir, { recursive: true }));
    const first = p.locator('.pr-frame').first();
    await first.click({ position: { x: 5, y: 6 }, button: 'right' });
    await button(p, 'Create frame').click();
    assert.equal(await p.locator('.pr-frame').count(), 4);
    const outer = p.locator('.pr-frame.pr-picked');
    await outer.waitFor();
    await button(p, 'Present').click();
    await p.locator('.pr-play').getByText('Lake Solana').waitFor();
    await p.locator('.pr-play .pr-button').click();
    await p.locator('.pr-play').getByText('A day in the Alps').waitFor();
    await button(p, 'Exit presentation').click();
    await download(p, 'Export PDF', join(dir, 'nested.pdf'));
    const { PDFDocument } = await import('pdf-lib');
    assert.equal((await PDFDocument.load(readFileSync(join(dir, 'nested.pdf')))).getPageCount(), 3);
    await p.keyboard.press('Escape');
    await button(p, 'Layers').click();
    await button(p, 'Lock Frame').click();
    await content(p, 'Lake Solana').locator('..').dblclick();
    assert.equal(await p.getByLabel('Edit content').count(), 0);
    await button(p, 'Unlock Frame').click();
    if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'nested.png') });
    await button(p, 'Hide Frame').click();
    await content(p, 'Lake Solana').waitFor({ state: 'hidden' });
    await button(p, 'Share').click();
    await button(p, 'Get view link').click();
    const q = await p.context().browser().newPage();
    q.setDefaultTimeout(6500);
    await q.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    const svg = await q.locator('.pr-viewer img').getAttribute('src');
    assert.ok(!decodeURIComponent(svg).includes('A guided walk'));
    assert.ok(decodeURIComponent(svg).includes('A day in the Alps'));
    await q.close();
  },
);
test('toolbars fit narrow hosts and resizing preserves manually positioned viewports', async (t) => {
  const page = await fixture(t),
    p = await page();
  const stable = () =>
    p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  for (const width of [
    320, 360, 375, 390, 430, 520, 620, 680, 681, 720, 780, 781, 840, 950, 951, 1024, 1280,
  ]) {
    const height = width === 680 ? 320 : 760;
    await p.setViewportSize({ width, height });
    await stable();
    const issues = await p.evaluate(() => {
      const bars = Array.from(document.querySelectorAll('.pr-bar'));
      return bars
        .filter((bar, i) => {
          const r = bar.getBoundingClientRect();
          return (
            r.x < 0 ||
            r.y < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight ||
            (bar.scrollWidth > bar.clientWidth + 1 && getComputedStyle(bar).overflowX === 'visible') ||
            bars.slice(i + 1).some((other) => {
              const b = other.getBoundingClientRect();
              return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
            })
          );
        })
        .map((el) => el.className);
    });
    assert.deepEqual(issues, [], String(width));
    if (width < 680) {
      const b = await p.locator('.pr-frame').first().boundingBox();
      assert.ok(b.x > 0 && b.x + b.width < width);
    }
  }
  await p.mouse.move(700, 360);
  await p.mouse.down();
  await p.mouse.move(810, 440, { steps: 8 });
  await p.mouse.up();
  const center = () =>
    p
      .locator('.pr-world')
      .first()
      .evaluate((el) => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        const c = new DOMPoint(innerWidth / 2, innerHeight / 2).matrixTransform(m.inverse());
        return [c.x, c.y];
      });
  const before = await center();
  await p.setViewportSize({ width: 900, height: 680 });
  await stable();
  const after = await center();
  assert.ok(Math.max(...after.map((n, i) => Math.abs(n - before[i]))) < 0.02);
});
test(
  'view following requires opt-in and stops on local navigation',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const host = await page(url);
    await host.getByText('Live', { exact: true }).waitFor();
    await button(host, 'Follow a view').click();
    await host.getByLabel('Display name').fill('小舟');
    await button(host, 'Apply').click();
    await button(host, 'Follow a view').click();
    assert.equal(await host.getByLabel('Display name').inputValue(), '小舟');
    if (process.env.SHOTS) await host.screenshot({ path: join(process.env.SHOTS, 'identity.png') });
    await button(host, 'Share my view').click();
    const guest = await page(url);
    await guest.getByText('Live', { exact: true }).waitFor();
    const world = (q) => q.locator('.pr-stage .pr-world').evaluate((el) => el.style.transform);
    const initial = await world(guest);
    await host.mouse.move(670, 330);
    await host.mouse.down();
    await host.mouse.move(765, 430, { steps: 6 });
    await host.mouse.up();
    await button(guest, 'Follow a view').click();
    const followButton = guest.getByRole('button', { name: /Follow 小舟 [0-9a-f]{4}/ });
    await followButton.waitFor();
    assert.equal(await world(guest), initial);
    await followButton.click();
    await button(guest, 'Stop following').waitFor();
    const sameView = async () =>
      guest.waitForFunction(
        (expected) => document.querySelector('.pr-stage .pr-world').style.transform === expected,
        await world(host),
      );
    await sameView();
    if (process.env.SHOTS) await guest.screenshot({ path: join(process.env.SHOTS, 'follow.png') });
    await button(host, 'Pages').click();
    await button(host, 'Add page').click();
    await guest
      .locator('.pr-page-name')
      .getByText('Page 2')
      .or(guest.locator('.pr-page-name').filter({ hasText: 'Page 2' }))
      .first()
      .waitFor();
    await guest.mouse.move(550, 330);
    await guest.mouse.down();
    await guest.mouse.move(590, 410, { steps: 6 });
    await guest.mouse.up();
    await button(guest, 'Stop following').waitFor({ state: 'hidden' });
    assert.notEqual(await world(guest), await world(host));
    await button(host, 'Stop sharing view').click();
  },
);
test(
  'following fits a smaller viewport and releases when the presenter stops',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const host = await page(url),
      guest = await page(url, { viewport: { width: 390, height: 844 }, hasTouch: true });
    for (const q of [host, guest]) await q.getByText('Live', { exact: true }).waitFor();
    await button(host, 'Follow a view').click();
    await button(host, 'Share my view').click();
    await button(guest, 'Follow a view').tap();
    await guest.getByRole('button', { name: /Follow Guest/ }).tap();
    await button(guest, 'Stop following').waitFor();
    const center = await host.locator('.pr-stage .pr-world').evaluate((el) => {
      const c = new DOMPoint(innerWidth / 2, innerHeight / 2).matrixTransform(
        new DOMMatrix(getComputedStyle(el).transform).inverse(),
      );
      return [c.x, c.y];
    });
    // The status button renders before the following effect applies the remote camera.
    await guest.waitForFunction(([x, y]) => {
      const el = document.querySelector('.pr-stage .pr-world');
      const c = new DOMPoint(innerWidth / 2, innerHeight / 2).matrixTransform(
        new DOMMatrix(getComputedStyle(el).transform).inverse(),
      );
      return Math.abs(c.x - x) < 0.1 && Math.abs(c.y - y) < 0.1;
    }, center);
    await button(host, 'Stop sharing view').click();
    await button(guest, 'Stop following').waitFor({ state: 'hidden' });
    assert.equal(await button(guest, 'Undo').isDisabled(), true);
  },
);
test(
  'save a room version and restore an independent local copy on another device',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    const versions = async (q) => {
      await q.getByText('Live', { exact: true }).waitFor();
      await button(q, 'Board menu').click();
      await button(q, 'Version history').click();
      await button(q, 'Shared room').click();
    };
    await versions(a);
    await a.getByLabel('Version name').fill('设计稿');
    await button(a, 'Save version').click();
    await a.getByText('设计稿', { exact: true }).waitFor();
    await button(a, 'Close history').click();
    await edit(a, 'Lake Solana', 'Current revision');
    await content(b, 'Current revision').waitFor();
    await versions(b);
    await button(b, 'Open copy').waitFor();
    if (process.env.SHOTS) await b.screenshot({ path: join(process.env.SHOTS, 'shared-version.png') });
    await button(b, 'Preview').click();
    await b.getByText('Since this version · 0 added · 1 changed · 0 removed').waitFor();
    assert.match(
      await b.locator('.version-canvas img').evaluate((el) => decodeURIComponent(el.src)),
      /Lake Solana/,
    );
    await b.getByLabel('Saved object').selectOption({ index: 1 });
    await b.getByText(/Everyone in the room will see/).waitFor();
    await button(b, 'Insert copy into room').click();
    await content(a, 'Lake Solana').waitFor();
    await content(a, 'Current revision').waitFor();
    await button(b, 'Undo').click();
    await content(a, 'Lake Solana').waitFor({ state: 'hidden' });
    await versions(b);
    await button(b, 'Preview').click();
    await button(b, 'Open copy').click();
    await b.waitForURL(/#local=/);
    await content(b, 'Lake Solana').waitFor();
    await edit(b, 'Lake Solana', 'Private fork');
    await content(a, 'Current revision').waitFor();
    await a.reload();
    await a.getByText('Live', { exact: true }).waitFor();
    await content(a, 'Current revision').waitFor();
  },
);
test('local gallery previews, stars, searches and restores archived boards', async (t) => {
  const page = await fixture(t),
    p = await page();
  const menu = async (name) => {
    await button(p, 'Board menu').click();
    await button(p, name).click();
  };
  for (const name of ['Project board', 'Decision flow']) {
    await menu('Templates');
    await button(p, name).click();
    await p.waitForFunction(
      (name) => document.querySelector('[aria-label="Board name"]')?.value === name,
      name,
    );
  }
  await menu('My boards');
  const gallery = p.getByRole('dialog', { name: 'My boards' });
  await gallery.locator('img').nth(2).waitFor();
  await gallery.locator('img').evaluateAll((items) => Promise.all(items.map((img) => img.decode())));
  await button(p, 'Star Decision flow').click();
  await button(p, 'Unstar Decision flow').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'boards.png') });
  await button(p, 'Starred').click();
  assert.equal(await gallery.locator('article').count(), 1);
  await button(p, 'Archive').click();
  await gallery.getByText('No boards here').waitFor();
  await button(p, 'Close boards').click();
  await edit(p, 'New request', 'Incoming request');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await menu('My boards');
  await button(p, 'Archived').click();
  await button(p, 'Restore').click();
  await button(p, 'Starred').click();
  await button(p, 'Open Decision flow').waitFor();
  await button(p, 'Recent').click();
  await p.getByLabel('Search boards').fill('project');
  assert.equal(await gallery.locator('article').count(), 1);
  await button(p, 'Open Project board').click();
  await content(p, 'Map the first visit').waitFor();
});
test('device backup restores named versions to new boards and rolls back invalid batches', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const menu = async (q, name) => {
    await button(q, 'Board menu').click();
    await button(q, name).click();
  };
  await menu(p, 'Version history');
  await p.getByLabel('Version name').fill('Before edit');
  await button(p, 'Save version').click();
  await p.getByText('Before edit').waitFor();
  await button(p, 'Close history').click();
  await edit(p, 'Lake Solana', 'Lake Two');
  await p.getByText('Saved', { exact: true }).waitFor();
  await menu(p, 'My boards');
  const download = p.waitForEvent('download');
  await button(p, 'Back up all').click();
  const file = join(dir, 'local.foldot-backup');
  await (await download).saveAs(file);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(data.boards.length, 1);
  assert.equal(data.boards[0].versions.length, 1);
  const q = await page();
  await menu(q, 'My boards');
  const input = q.locator('input[accept=".foldot-backup"]');
  await input.setInputFiles({
    name: 'bad.foldot-backup',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...data, boards: [...data.boards, {}] })),
  });
  await q.getByText(/Restore failed/).waitFor();
  await input.setInputFiles(file);
  await q.getByText('Restored copies: 1').waitFor();
  assert.equal(await q.locator('.boards article').count(), 2);
  await q.locator('.open-board').filter({ hasText: 'Restored' }).click();
  await content(q, 'Lake Two').waitFor();
  await menu(q, 'Version history');
  await q.getByText('Before edit').waitFor();
  await button(q, 'Open copy').click();
  await content(q, 'Lake Solana').waitFor();
});
test('local backup excludes shared room data and edit links', { skip: !process.env.SYNC }, async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Share').click();
  const link = await p.getByLabel('Edit link').inputValue();
  await p.goto(link);
  await p.getByText('Live', { exact: true }).waitFor();
  await edit(p, 'Lake Solana', 'Shared room only');
  await p.getByText('Live', { exact: true }).waitFor();
  await button(p, 'Board menu').click();
  await button(p, 'My boards').click();
  const download = p.waitForEvent('download');
  await button(p, 'Back up all').click();
  const text = readFileSync(await (await download).path(), 'utf8');
  assert.ok(!text.includes(new URL(link).hash.slice(6)));
  assert.ok(!text.includes('Shared room only'));
  assert.equal(JSON.parse(text).boards.length, 1);
});
test('aspect crop preserves center and original proportions across reset', async (t) => {
  const page = await fixture(t),
    p = await page();
  const photo = p.locator('.pr-stage .pr-image').first();
  const original = await photo.boundingBox();
  await photo.dblclick();
  await button(p, '1:1').click();
  const preview = p.locator('.pr-crop-window');
  const bounds = await preview.boundingBox();
  assert.ok(Math.abs(bounds.width - bounds.height) < 1);
  await p.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + 50);
  await p.mouse.down();
  await p.mouse.move(bounds.x + 4, bounds.y + 50, { steps: 5 });
  await p.mouse.up();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'aspect.png') });
  await button(p, 'Apply').click();
  const square = await photo.boundingBox();
  assert.ok(Math.abs(square.width - square.height) < 1);
  assert.ok(Math.abs(original.x + original.width / 2 - square.x - square.width / 2) < 1);
  await photo.dblclick();
  await button(p, 'Custom').click();
  await p.getByLabel('Custom aspect ratio').fill('2.4');
  await button(p, 'Apply').click();
  const custom = await photo.boundingBox();
  assert.ok(Math.abs(custom.width / custom.height - 2.4) < 0.01);
  await photo.dblclick();
  await button(p, 'Reset').click();
  await button(p, 'Apply').click();
  const restored = await photo.boundingBox();
  assert.ok(Math.abs(restored.width / restored.height - 1.6) < 0.01);
  assert.ok(Math.abs(original.width * original.height - restored.width * restored.height) < 100);
});
test(
  'room timer pauses, extends, resumes and stops without adding history',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    await button(a, 'More tools').click();
    await button(a, 'Timer').click();
    await a.getByLabel('Timer seconds').fill('120');
    await button(a, 'Start timer').click();
    await button(b, 'Open timer').click();
    await button(b, 'Pause').click();
    await button(a, 'Resume').waitFor();
    const left = await a.getByLabel('Remaining time').innerText();
    await button(a, '+1 min').click();
    const [min, sec] = left.split(':');
    const expected = String(Number(min) + 1) + ':' + sec;
    for (const peer of [a, b])
      await peer.getByLabel('Remaining time').filter({ hasText: expected }).waitFor();
    if (process.env.SHOTS) await b.screenshot({ path: join(process.env.SHOTS, 'timer.png') });
    await button(b, 'Resume').click();
    await button(a, 'Pause').waitFor();
    await button(a, 'Stop').click();
    await button(b, 'Start timer').waitFor();
    assert.equal(await button(a, 'Undo').isDisabled(), true);
    assert.equal(await button(b, 'Undo').isDisabled(), true);
  },
);
test('local timer expires and is absent from the exported document', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await download(p, 'Save .foldot', join(dir, 'before.foldot'));
  await p.keyboard.press('Escape');
  await button(p, 'More tools').click();
  await button(p, 'Timer').click();
  await p.getByLabel('Timer seconds').fill('1');
  await button(p, 'Start timer').click();
  await p.getByLabel('Remaining time').filter({ hasText: '0:01' }).waitFor();
  await p.getByLabel('Remaining time').filter({ hasText: 'Time’s up' }).waitFor();
  await button(p, 'Close timer').click();
  await download(p, 'Save .foldot', join(dir, 'after.foldot'));
  assert.deepEqual(readFileSync(join(dir, 'before.foldot')), readFileSync(join(dir, 'after.foldot')));
  await p.reload();
  await p.getByText('Saved', { exact: true }).waitFor();
  assert.equal(await button(p, 'Open timer').count(), 0);
});
test(
  'vote on sticky notes privately, reconnect, reveal totals and insert a results table',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Board menu').click();
    await button(p, 'Templates').click();
    await button(p, 'Team retrospective').click();
    await content(p, 'Small pull requests').waitFor();
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const q of [a, b]) await q.getByText('Live', { exact: true }).waitFor();
    await button(a, 'More tools').click();
    await button(a, 'Voting').click();
    await a.getByLabel('Votes per participant').fill('1');
    await button(a, 'Start voting').click();
    await button(a, 'Small pull requests').click();
    await a.getByText('0 votes remaining').waitFor();
    assert.ok(await button(a, 'Weekly user calls').isDisabled());
    await button(a, 'Small pull requests').click();
    await button(a, 'Weekly user calls').click();
    await button(b, 'Vote on notes').click();
    assert.equal(await button(b, 'Weekly user calls').getAttribute('aria-pressed'), 'false');
    assert.equal(await b.locator('.pr-vote-row').count(), 0);
    await button(b, 'Weekly user calls').click();
    await b.getByText('0 votes remaining').waitFor();
    await b.reload();
    await button(b, 'Vote on notes').click();
    assert.equal(await button(b, 'Weekly user calls').getAttribute('aria-pressed'), 'true');
    await button(a, 'End voting').click();
    const first = b.locator('.pr-vote-row').first();
    await first.getByText('Weekly user calls').waitFor();
    assert.equal(await first.locator('b').innerText(), '2');
    if (process.env.SHOTS) await b.screenshot({ path: join(process.env.SHOTS, 'votes.png') });
    await button(b, 'Insert results table').click();
    await a.locator('.pr-table').waitFor();
    assert.equal(await a.locator('.pr-cells span').nth(3).innerText(), '2');
    await button(a, 'Clear results for everyone').click();
    await button(b, 'Voting results').waitFor({ state: 'hidden' });
    await button(b, 'Undo').click();
    await a.locator('.pr-table').waitFor({ state: 'hidden' });
  },
);
test('free-frame constraints preserve the bottom and right inset after resizing and undo', async (t) => {
  const page = await fixture(t),
    p = await page();
  const target = p.locator('.pr-stage .pr-button').first(),
    frame = p.locator('.pr-stage .pr-frame').first();
  const insets = async () => {
    const a = await frame.boundingBox(),
      b = await target.boundingBox();
    // The fit zoom changes with available canvas width. Compare in board units.
    const zoom = await p.locator('.pr-world').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    return [(a.x + a.width - b.x - b.width) / zoom, (a.y + a.height - b.y - b.height) / zoom];
  };
  const before = await insets();
  await target.click();
  await button(p, 'Properties').click();
  await p.getByLabel('Horizontal constraint').selectOption('end');
  await p.getByLabel('Vertical constraint').selectOption('end');
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'constraints.png') });
  await button(p, 'Close properties').click();
  await frame.click({ position: { x: 7, y: 8 } });
  await button(p, 'Properties').click();
  for (const [name, n] of [
    ['Width', 370],
    ['Height', 565],
  ]) {
    const field = p.getByLabel(name, { exact: true });
    await field.fill(String(n));
    await field.press('Enter');
  }
  const after = await insets();
  assert.ok(after.every((n, i) => Math.abs(n - before[i]) < 0.1));
  await button(p, 'Undo').click();
  await button(p, 'Undo').click();
  const restored = await insets();
  assert.ok(restored.every((n, i) => Math.abs(n - before[i]) < 0.1));
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await target.click();
  await button(p, 'Properties').click();
  assert.equal(await p.getByLabel('Vertical constraint').inputValue(), 'end');
});
test('PNG scale and canvas color export control actual dimensions and alpha', async (t) => {
  const page = await fixture(t),
    p = await page();
  const capture = async () => {
    const pending = p.waitForEvent('download');
    await button(p, 'Export PNG').click();
    const png = readFileSync(await (await pending).path());
    return p.evaluate(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas'),
          ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        return [img.width, img.height, ...ctx.getImageData(0, 0, 1, 1).data];
      },
      'data:image/png;base64,' + png.toString('base64'),
    );
  };
  await button(p, 'Export').click();
  await p.getByLabel('PNG scale').selectOption('1');
  const [w, h, ...clear] = await capture();
  assert.equal(clear[3], 0);
  await p.getByLabel('Include canvas color').check();
  await p.getByLabel('PNG scale').selectOption('2');
  const [w2, h2, ...opaque] = await capture();
  assert.equal(w2, 2 * w);
  assert.equal(h2, 2 * h);
  assert.equal(opaque[3], 255);
});

test('insert a template on the active page, keep existing work and undo as one edit', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Pages').click();
  await button(p, 'Add page').click();
  const url = p.url();
  const insert = async (label) => {
    await button(p, 'Board menu').click();
    await button(p, 'Templates').click();
    await button(p, 'Insert on this page').click();
    await button(p, label).click();
    assert.equal(p.url(), url);
  };
  await insert('Team retrospective');
  await content(p, 'Small pull requests').waitFor();
  await insert('Decision flow');
  await content(p, 'Ready?').waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 4);
  await button(p, 'Undo').click();
  await content(p, 'Ready?').waitFor({ state: 'detached' });
  await p.keyboard.press('1');
  await content(p, 'Small pull requests').waitFor({ state: 'attached' });
  await button(p, 'Redo').click();
  await p.keyboard.press('1');
  await content(p, 'Ready?').waitFor();
  const last = await content(p, 'Plan a demo day').boundingBox(),
    first = await content(p, 'New request').boundingBox();
  assert.ok(first.x > last.x + last.width);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'insert.png') });
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await button(p, 'Pages').click();
  await button(p, 'Page 2').click();
  await content(p, 'Ready?').waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 4);
});
test('Tide Cinema keeps ellipse geometry and interactive links in offline playback', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await p.locator('input[accept^=".foldot"]').setInputFiles(join(process.cwd(), 'examples/tide.foldot'));
  await p.waitForURL(/#local=/);
  await content(p, '海边见！').waitFor();
  const radius = async (q, scope) =>
    assert.equal(
      await q
        .locator(scope + ' .pr-ellipse')
        .first()
        .evaluate((el) => getComputedStyle(el).borderRadius),
      '50%',
    );
  await radius(p, '.pr-stage');
  const html = join(dir, 'tide.html');
  await download(p, 'Editable HTML', html);
  const q = await page(pathToFileURL(html).href, { offline: true });
  await button(q, 'Present').click();
  await radius(q, '.pr-screen');
  for (const label of ['查看场次', '确认预约', '返回首页'])
    await q.locator('.pr-screen').getByText(label, { exact: true }).click();
  await q.locator('.pr-screen').getByText('查看场次', { exact: true }).waitFor();
  await button(q, 'Exit presentation').click();
  await edit(q, '海边见！', '明天见！');
});
test(
  'edit comments, preserve conflicting drafts and undo thread deletion across two editors',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    await a.keyboard.press('c');
    await a.mouse.click(420, 310);
    await a.getByLabel('Comment', { exact: true }).fill('Lake?');
    await button(a, 'Post').click();
    await button(b, 'Open comment 1').click();
    await b.getByLabel('Reply', { exact: true }).fill('Correct');
    await button(b, 'Post').click();
    await a.getByText('Correct', { exact: true }).waitFor();
    for (const p of [a, b]) await button(p, 'Edit comment').click();
    const field = (p) => p.getByRole('textbox', { name: 'Edit comment', exact: true });
    await field(a).fill('My draft');
    await field(b).fill('Lake Solana?');
    await field(b).press('Enter');
    await a.getByText(/Changed by another editor/).waitFor();
    assert.equal(await field(a).inputValue(), 'My draft');
    assert.ok(await button(a, 'Save changes').isDisabled());
    await button(a, 'Cancel').click();
    await button(a, 'Edit reply').click();
    await a.getByRole('textbox', { name: 'Edit reply' }).fill('Yes, on Saturday');
    await button(a, 'Save changes').click();
    await b.getByText('Yes, on Saturday').waitFor();
    await button(b, 'Delete reply').click();
    await button(b, 'Cancel').click();
    await button(b, 'Delete reply').click();
    await button(b, 'Confirm deletion').click();
    await a.getByText('Yes, on Saturday').waitFor({ state: 'hidden' });
    await button(b, 'Undo').click();
    await a.getByText('Yes, on Saturday').waitFor();
    await button(a, 'Delete thread').click();
    await b.getByLabel('Reply', { exact: true }).fill('Late reply');
    await button(b, 'Post').click();
    await a.getByText('Late reply').waitFor();
    assert.equal(await button(a, 'Confirm deletion').count(), 0);
    await button(a, 'Delete thread').click();
    if (process.env.SHOTS) await a.screenshot({ path: join(process.env.SHOTS, 'thread-delete.png') });
    await button(a, 'Confirm deletion').click();
    await b.getByText('This thread no longer exists.').waitFor();
    await button(a, 'Undo').click();
    await b.getByText('Yes, on Saturday').waitFor();
    await b.reload();
    await button(b, 'Open comment 1').click();
    await b.getByText('Lake Solana?', { exact: true }).waitFor();
    await b.getByText('Yes, on Saturday').waitFor();
  },
);
test(
  'a remote cell change in table focus preserves an unsaved draft',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Board menu').click();
    await button(p, 'New board').click();
    await p.waitForURL(/#local=/);
    await p.getByText('Saved', { exact: true }).waitFor();
    await p.locator('.pr-root').evaluate((el) => {
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });
      event.clipboardData.setData('text/plain', 'Trip\tMonday\nRest\tSunday');
      el.dispatchEvent(event);
    });
    await p.locator('.pr-table').waitFor();
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const q of [a, b]) {
      await q.getByText('Live', { exact: true }).waitFor();
      await q.locator('.pr-table').click();
      await button(q, 'Focus table').click();
    }
    const cell = (q) => q.getByLabel('Row 1 column 2', { exact: true });
    await cell(a).fill('Tuesday');
    await cell(b).fill('Wednesday');
    await cell(b).press('Enter');
    const draft = a.getByLabel('Unsaved cell edit');
    await draft.waitFor();
    assert.equal(await draft.inputValue(), 'Tuesday');
    assert.equal(await cell(a).inputValue(), 'Wednesday');
    if (process.env.SHOTS) await a.screenshot({ path: join(process.env.SHOTS, 'cell-draft.png') });
    await button(a, 'Dismiss').click();
    await draft.waitFor({ state: 'detached' });
    await cell(a).fill('Friday');
    await button(b, 'Delete row 1').click();
    await draft.waitFor();
    assert.equal(await draft.inputValue(), 'Friday');
    assert.equal(await cell(a).inputValue(), 'Sunday');
    await button(a, 'Dismiss').click();
    await button(b, 'Undo board edit').click();
    await a.waitForFunction(
      () => document.querySelector('[aria-label="Row 1 column 2"]')?.value === 'Wednesday',
    );
    await a.getByLabel('Search table').fill('Wednesday');
    await cell(a).fill('Saturday');
    await cell(b).fill('Thursday');
    await cell(b).press('Enter');
    await draft.waitFor();
    assert.equal(await draft.inputValue(), 'Saturday');
    await a.getByText('No matching rows').waitFor();
    assert.equal(await cell(b).inputValue(), 'Thursday');
  },
);
test('insert an editable selection into an existing board and undo the whole import', async (t) => {
  const page = await fixture(t),
    source = await page(),
    target = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await button(source, 'Board menu').click();
  await button(source, 'Templates').click();
  await button(source, 'Decision flow').click();
  await content(source, 'Ready?').waitFor();
  await source.keyboard.press('Control+a');
  const path = join(dir, 'diagram.foldot');
  await download(source, 'Selection .foldot', path);
  const graph = JSON.parse(readFileSync(path, 'utf8'));
  assert.equal(graph.contract, 'foldot.board/1');
  assert.equal(graph.entities.filter((e) => e.type === 'wire').length, 4);
  const url = target.url();
  const pending = target.waitForEvent('filechooser');
  await button(target, 'Board menu').click();
  await button(target, 'Insert .foldot').click();
  await (await pending).setFiles(path);
  await content(target, 'Ready?').waitFor();
  assert.equal(target.url(), url);
  assert.equal(await target.locator('[data-wire]').count(), 4);
  await target.keyboard.press('Escape');
  await target.keyboard.press('1');
  await content(target, 'Lake Solana').waitFor();
  if (process.env.SHOTS) await target.screenshot({ path: join(process.env.SHOTS, 'transfer.png') });
  await button(target, 'Undo').click();
  await content(target, 'Ready?').waitFor({ state: 'detached' });
  await content(target, 'Lake Solana').waitFor();
  await button(target, 'Redo').click();
  await content(target, 'Ready?').waitFor();
  await target.getByText('Saved', { exact: true }).waitFor();
  await target.reload();
  await content(target, 'Ready?').waitFor();
  assert.equal(await target.locator('[data-wire]').count(), 4);
});
test('drop a multi-page board, cancel or choose a page, and reject invalid files atomically', async (t) => {
  const page = await fixture(t),
    p = await page();
  const pages = [
    { id: 'first', name: 'Private' },
    { id: 'two', name: 'Plan' },
  ];
  const shapes = pages.map((page, i) => ({
    id: 'item' + i,
    page: page.id,
    text: page.name,
    kind: 'note',
    x: 20,
    y: 20,
    width: 120,
    height: 120,
    angle: 0,
    z: i,
    size: 20,
    ink: '#112233',
    fill: '#fff1a8',
  }));
  const data = JSON.stringify({ version: 1, title: 'Workshop', pages, shapes });
  const drop = (text) =>
    p.locator('.pr-stage').evaluate((el, text) => {
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'group.foldot', { type: 'application/json' }));
      el.dispatchEvent(
        new DragEvent('drop', {
          dataTransfer: dt,
          clientX: 815,
          clientY: 410,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, text);
  await drop(data);
  const dialog = p.getByRole('dialog', { name: 'Insert a page' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  assert.equal(await p.locator('.pr-note').count(), 0);
  await drop(data);
  await dialog.getByLabel('Source page').selectOption('two');
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'page-import.png') });
  await dialog.getByRole('button', { name: 'Insert page' }).click();
  const note = p.locator('.pr-note');
  await note.waitFor();
  assert.equal(await note.innerText(), 'Plan');
  const box = await note.boundingBox();
  assert.ok(Math.abs(box.x + box.width / 2 - 815) < 1 && Math.abs(box.y + box.height / 2 - 410) < 1);
  await drop('invalid');
  await p.getByText(/valid .foldot file/).waitFor();
  assert.equal(await p.locator('.pr-note').count(), 1);
  await button(p, 'Undo').click();
  await note.waitFor({ state: 'detached' });
});
test(
  'inserted board reaches the other editor and undo removes only its imported objects',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    const before = await b.locator('.pr-frame').count();
    const chooser = a.waitForEvent('filechooser');
    await button(a, 'Board menu').click();
    await button(a, 'Insert .foldot').click();
    await (await chooser).setFiles(join(process.cwd(), 'examples/tide.foldot'));
    await content(a, '海边见！').waitFor();
    await button(b, 'Frames').click();
    await b
      .locator('.pr-layers')
      .getByText(/发现活动/)
      .waitFor();
    await button(b, 'Close panel').click();
    await b.keyboard.press('1');
    await b.waitForFunction(() => document.querySelectorAll('.pr-frame').length === 6);
    await content(b, 'Lake Solana').waitFor();
    await button(a, 'Undo').click();
    await b.waitForFunction((count) => document.querySelectorAll('.pr-frame').length === count, before);
    await content(b, '海边见！').waitFor({ state: 'detached' });
    await content(b, 'Lake Solana').waitFor();
  },
);
test('preview another local board, insert its diagram, and duplicate it without changing the source', async (t) => {
  const page = await fixture(t),
    p = await page();
  const menu = async (name) => {
    await button(p, 'Board menu').click();
    await button(p, name).click();
  };
  await menu('Templates');
  await button(p, 'Decision flow').click();
  await content(p, 'Ready?').waitFor();
  const source = p.url();
  await menu('New board');
  await p.waitForURL((url) => url.href !== source);
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  const target = p.url();
  await menu('My boards');
  await p.getByLabel('Search boards').fill('Decision');
  await button(p, 'Preview Decision flow').click();
  const view = p.locator('.version-canvas img');
  await view.evaluate((img) => img.decode());
  assert.match(await view.getAttribute('src').then(decodeURIComponent), /Ready/);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'board-preview.png') });
  await button(p, 'Back to boards').click();
  assert.equal(await p.getByLabel('Search boards').inputValue(), 'Decision');
  await button(p, 'Preview Decision flow').click();
  await button(p, 'Insert into current board').click();
  await content(p, 'Ready?').waitFor();
  assert.equal(p.url(), target);
  assert.equal(await p.locator('[data-wire]').count(), 4);
  await button(p, 'Undo').click();
  await content(p, 'Ready?').waitFor({ state: 'detached' });
  await menu('My boards');
  await button(p, 'Preview Decision flow').click();
  await p.setViewportSize({ width: 390, height: 844 });
  await view.evaluate((img) => img.decode());
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'board-preview-phone.png') });
  await button(p, 'Duplicate').click();
  await content(p, 'Ready?').waitFor();
  assert.notEqual(p.url(), source);
  assert.notEqual(p.url(), target);
  assert.equal(await p.getByLabel('Board name').inputValue(), 'Decision flow · Copy');
  await p.goto('about:blank');
  await p.goto(source);
  await content(p, 'Ready?').waitFor();
  assert.equal(await p.getByLabel('Board name').inputValue(), 'Decision flow');
});
test(
  'gallery waits for an explicit choice before inserting local artwork into a room',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    const menu = async (name) => {
      await button(p, 'Board menu').click();
      await button(p, name).click();
    };
    await menu('Templates');
    await button(p, 'Decision flow').click();
    await content(p, 'Ready?').waitFor();
    await menu('New board');
    await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    await p.goto(url);
    const peer = await page(url);
    for (const q of [p, peer]) await q.getByText('Live', { exact: true }).waitFor();
    await menu('My boards');
    await button(p, 'Preview Decision flow').click();
    await button(p, 'Insert into current board').click();
    await p.getByText(/Room editors will receive/).waitFor();
    await button(p, 'Cancel').click();
    assert.equal(await peer.locator('[data-wire]').count(), 0);
    assert.equal(await p.locator('[data-wire]').count(), 0);
    await button(p, 'Insert into current board').click();
    await button(p, 'Confirm insertion').click();
    await content(peer, 'Ready?').waitFor();
    assert.equal(await peer.locator('[data-wire]').count(), 4);
    await button(p, 'Undo').click();
    await content(peer, 'Ready?').waitFor({ state: 'detached' });
  },
);
test('named versions can recover one edited object without replacing the current board', async (t) => {
  const page = await fixture(t),
    p = await page();
  const open = async () => {
    await button(p, 'Board menu').click();
    await button(p, 'Version history').click();
  };
  await open();
  await p.getByLabel('Version name').fill('Draft');
  await button(p, 'Save version').click();
  await button(p, 'Preview').waitFor();
  await button(p, 'Close history').click();
  await edit(p, 'Lake Solana', 'Revised lake');
  const url = p.url();
  await open();
  await button(p, 'Preview').click();
  const picker = p.getByLabel('Saved object');
  assert.match(await picker.locator('option').nth(1).textContent(), /Changed.*Lake Solana/);
  assert.ok(await button(p, 'Insert copy').isDisabled());
  const picture = () => p.locator('.version-canvas img').evaluate((el) => decodeURIComponent(el.src));
  const full = await picture();
  await picker.selectOption({ index: 1 });
  assert.match(await picture(), /Lake Solana/);
  assert.ok((await picture()).length < full.length);
  await button(p, 'Current snapshot').click();
  assert.match(await picture(), /Revised lake/);
  await button(p, 'Saved version').click();
  await p.getByText('Previewing 1 visible object.').waitFor();
  await picker.selectOption('');
  assert.equal(await picture(), full);
  await picker.selectOption({ index: 1 });
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'recover.png') });
  await button(p, 'Insert copy').click();
  await content(p, 'Lake Solana').waitFor();
  assert.equal(p.url(), url);
  await button(p, 'Undo').click();
  await content(p, 'Lake Solana').waitFor({ state: 'hidden' });
  await p.keyboard.press('Shift+1');
  await content(p, 'Revised lake').waitFor();

  await content(p, 'Revised lake').locator('..').click();
  await p.keyboard.press('Delete');
  await content(p, 'Revised lake').waitFor({ state: 'hidden' });
  await open();
  await button(p, 'Preview').click();
  assert.match(await picker.locator('option').nth(1).textContent(), /Removed.*Lake Solana/);
  await picker.selectOption({ index: 1 });
  await button(p, 'Insert copy').click();
  await content(p, 'Lake Solana').waitFor();
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await p.locator('.pr-stage').waitFor();
  await p.keyboard.press('Shift+1');
  await content(p, 'Lake Solana').waitFor();
});
test(
  'typography controls persist to another editor and support undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue(),
      a = await page(url),
      b = await page(url);
    await b.getByText('Live', { exact: true }).waitFor();
    await content(a, 'Lake Solana').locator('..').click();
    await button(a, 'Properties').click();
    for (const [label, value] of [
      ['Line height (%)', '160'],
      ['Letter spacing (%)', '5'],
    ]) {
      const input = a.getByLabel(label, { exact: true });
      await input.fill(value);
      await input.press('Enter');
    }
    const item = content(b, 'Lake Solana').locator('..');
    await b.waitForFunction(() =>
      [...document.querySelectorAll('.pr-text')].some((el) => el.style.letterSpacing === '0.05em'),
    );
    assert.equal(await item.evaluate((el) => el.style.lineHeight), '1.6');
    await button(a, 'Undo').click();
    await b.waitForFunction(
      () => ![...document.querySelectorAll('.pr-text')].some((el) => el.style.letterSpacing === '0.05em'),
    );
    assert.equal(await item.evaluate((el) => el.style.lineHeight), '1.6');
  },
);
test('select same type across frames and transfer line height without replacing content', async (t) => {
  const page = await fixture(t),
    p = await page();
  const lake = content(p, 'Lake Solana').locator('..'),
    day = content(p, 'A day in the Alps').locator('..');
  await lake.click();
  await p.keyboard.press('Control+k');
  await p.keyboard.type('Select same type');
  await p.keyboard.press('Enter');
  await p.locator('.pr-picked').getByText('A day in the Alps', { exact: true }).waitFor();
  assert.equal(await p.locator('.pr-picked:not(.pr-text)').count(), 0);
  await p.keyboard.press('Escape');
  await lake.click();
  await button(p, 'Properties').click();
  const field = p.getByLabel('Line height (%)', { exact: true });
  await field.fill('180');
  await field.press('Enter');
  await p.keyboard.press('Escape');
  await lake.click();
  await p.keyboard.press('Control+Alt+c');
  await day.click();
  await p.keyboard.press('Control+Alt+v');
  assert.equal(await day.evaluate((el) => el.style.lineHeight), '1.8');
  await button(p, 'Undo').click();
  assert.equal(await day.evaluate((el) => el.style.lineHeight), '');
});

async function setAction(p, index, action, position, dismiss = true) {
  await p.locator('.pr-stage .pr-button').nth(index).click();
  await button(p, 'Properties').click();
  await p.getByLabel('On click', { exact: true }).selectOption(action);
  if (position) {
    await p.getByLabel('Overlay position', { exact: true }).selectOption(position);
    await p.getByLabel('Close on outside click').setChecked(dismiss);
    if (!dismiss && process.env.SHOTS)
      await p.screenshot({ path: join(process.env.SHOTS, 'prototype-settings.png') });
  }
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
}
test('nested overlays support Escape, focus restoration, explicit dismissal and offline playback', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await setAction(p, 0, 'overlay', 'bottom', false);
  await setAction(p, 1, 'overlay', 'right');
  await setAction(p, 2, 'close');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await content(p, 'Lake Solana').waitFor();
  await download(p, 'Editable HTML', join(dir, 'overlay.html'));
  const offline = await page(pathToFileURL(join(dir, 'overlay.html')).href, {
    offline: true,
    viewport: { width: 390, height: 844 },
  });
  for (const q of [p, offline]) {
    await button(q, 'Present').click();
    const stage = q.locator('.pr-prototype-stage'),
      layers = stage.locator('.pr-overlay');
    const top = stage.locator('.pr-screen:not([aria-hidden])');
    const open = top.getByRole('button', { name: /Plan a visit/ });
    await open.focus();
    await q.keyboard.press('Enter');
    await top.getByText('A day in the Alps').waitFor();
    await q.mouse.click(6, 10);
    assert.equal(await layers.count(), 1);
    assert.equal(await stage.getByRole('button', { name: /Plan a visit/ }).count(), 0);
    await layers.first().focus();
    await q.keyboard.press('Tab');
    await q.keyboard.press('Enter');
    await top.getByText('You’re all set!').waitFor();
    assert.equal(await layers.count(), 2);
    await q.keyboard.press('Escape');
    assert.equal(await layers.count(), 1);
    assert.match(await q.evaluate(() => document.activeElement.textContent), /Reserve a place/);
    await top.getByText(/Reserve a place/).click();
    await top.getByText(/Back to trips/).click();
    assert.equal(await layers.count(), 1);
    await top.getByText(/Reserve a place/).click();
    await q.mouse.click(6, 10);
    assert.equal(await layers.count(), 1);
    await button(q, 'Back').click();
    await open.waitFor();
    assert.equal(await open.evaluate((el) => document.activeElement === el), true);
    await button(q, 'Exit presentation').click();
  }
});
test(
  'swap overlay on a view link replaces the active layer and keeps the original frame',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await setAction(p, 0, 'overlay', 'left');
    await setAction(p, 1, 'swap', 'top');
    await setAction(p, 2, 'back');
    await button(p, 'Share').click();
    await button(p, 'Get view link').click();
    const view = await p.context().browser().newPage();
    view.setDefaultTimeout(5500);
    await view.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    await button(view, 'Present').click();
    const stage = view.locator('.pr-prototype-stage');
    await stage.getByText(/Plan a visit/).click();
    await stage
      .locator('.pr-overlay-left')
      .getByText(/Reserve a place/)
      .click();
    await stage.locator('.pr-overlay-top').getByText('You’re all set!').waitFor();
    assert.equal(await stage.locator('.pr-overlay').count(), 1);
    await stage.getByText(/Back to trips/).click();
    assert.equal(await stage.locator('.pr-overlay').count(), 0);
    await stage.getByRole('button', { name: /Plan a visit/ }).waitFor();
    assert.equal(await button(view, 'Back').isDisabled(), true);
  },
);
test('print shop overlay sample opens, swaps and navigates through both sizes', async (t) => {
  const page = await fixture(t),
    p = await page();
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/print-shop.foldot');
  await p.waitForURL(/#local=/);
  await p.getByText('Saved', { exact: true }).waitFor();
  const shot = async (name) => {
    if (process.env.SHOTS)
      await p.screenshot({ animations: 'disabled', path: join(process.env.SHOTS, 'shop-' + name + '.png') });
  };
  await shot('board');
  await button(p, 'Present').click();
  const play = p.locator('.pr-play');
  const click = (name) => play.getByRole('button', { name }).click();
  await play.getByText('Last Light', { exact: true }).waitFor();
  const area = await play.locator('.pr-prototype-stage').boundingBox();
  assert.ok(area.width > 350 && area.height > 600);
  await shot('start');
  await click(/Choose a size/);
  await shot('sizes');
  await click('About the paper');
  await shot('paper');
  await click('Close details');
  await click(/A4/);
  await play.getByText('Last Light · A4').waitFor();
  assert.equal(await play.locator('.pr-overlay').count(), 1);
  await click('Change size');
  await click(/A3/);
  await play.getByText('Last Light · A3').waitFor();
  await click('Preview confirmation');
  await play.getByText('Thank you').waitFor();
  assert.equal(await play.locator('.pr-overlay').count(), 0);
  await button(p, 'Back').click();
  await play.getByRole('button', { name: /Choose a size/ }).waitFor();
  await button(p, 'Exit presentation').click();
});
test(
  'object pins follow another editor, detach, move and survive deleting their target',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    const lake = (p) => content(p, 'Lake Solana').locator('..');
    const pin = (p) => button(p, 'Open comment 1');
    const left = (p) => pin(p).evaluate((el) => parseFloat(el.style.left));
    await a.keyboard.press('c');
    await lake(a).click({ position: { x: 20, y: 18 } });
    await a.getByText('Pinned to Lake Solana').waitFor();
    await a.getByLabel('Comment', { exact: true }).fill('Check title contrast');
    await button(a, 'Post').click();
    await pin(b).waitFor();
    const original = await left(a);
    await lake(b).click({ position: { x: 130, y: 15 } });
    await b.keyboard.press('Shift+ArrowRight');
    const at = async (x) =>
      a.waitForFunction(
        (x) => Math.abs(parseFloat(document.querySelector('.pr-pin').style.left) - x) < 0.01,
        x,
      );
    await at(original + 10);
    if (process.env.SHOTS) await a.screenshot({ path: join(process.env.SHOTS, 'object-comment.png') });
    await button(a, 'Detach').click();
    await a.locator('.pr-anchor').waitFor({ state: 'hidden' });
    await b.keyboard.press('Shift+ArrowRight');
    await a.waitForFunction(() =>
      [...document.querySelectorAll('.pr-text')].some(
        (el) => el.textContent === 'Lake Solana' && parseFloat(el.style.left) === 40,
      ),
    );
    assert.ok(Math.abs((await left(a)) - original - 10) < 0.01);
    await button(a, 'Move pin').click();
    await content(a, 'A day in the Alps').locator('..').click();
    await a.getByText('Pinned to A day in the Alps').waitFor();
    await pin(b).click();
    await b.getByText('Pinned to A day in the Alps').waitFor();
    await b.getByLabel('Reply').fill('Will revise');
    await button(b, 'Post').click();
    await a.getByText('Will revise').waitFor();
    const moved = await left(a);
    await button(b, 'Close comments').click();
    await content(b, 'A day in the Alps')
      .locator('..')
      .click({ position: { x: 40, y: 15 } });
    await b.keyboard.press('Delete');
    await content(a, 'A day in the Alps').waitFor({ state: 'hidden' });
    await a.locator('.pr-anchor').waitFor({ state: 'hidden' });
    assert.equal(await left(a), moved);
    await a.getByText('Will revise').waitFor();
    await button(b, 'Undo').click();
    await a.getByText('Pinned to A day in the Alps').waitFor();
    await a.reload();
    await a.getByText('Live', { exact: true }).waitFor();
    await pin(a).click();
    await a.getByText('Pinned to A day in the Alps').waitFor();
    await a.getByText('Will revise').waitFor();
  },
);
test('drag comment pins between objects and paper without opening a thread or leaving a partial move on cancel', async (t) => {
  const page = await fixture(t),
    p = await page();
  await p.keyboard.press('c');
  await content(p, 'Lake Solana').locator('..').click();
  await p.getByLabel('Comment', { exact: true }).fill('Drag me');
  await button(p, 'Post').click();
  await button(p, 'Close comments').click();
  const pin = button(p, 'Open comment 1');
  const move = async (x, y, cancel = false) => {
    // The viewport recenters after the full-height discussion closes.
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const b = await pin.boundingBox();
    await p.mouse.move(b.x + 10, b.y + 10);
    await p.mouse.down();
    await p.mouse.move(x + 10, y + 10, { steps: 6 });
    if (cancel) await p.keyboard.press('Escape');
    await p.mouse.up();
    await p.locator('.pr-discussion').waitFor({ state: 'hidden' });
  };
  const original = await pin.evaluate((el) => ({ left: el.style.left, top: el.style.top }));
  await move(110, 95, true);
  assert.deepEqual(await pin.evaluate((el) => ({ left: el.style.left, top: el.style.top })), original);
  const dest = await content(p, 'A day in the Alps').boundingBox();
  await move(dest.x + 12, dest.y + 10);
  await pin.click();
  await p.getByText('Pinned to A day in the Alps').waitFor();
  await button(p, 'Close comments').click();
  await move(60, 95);
  await pin.click();
  assert.equal(await p.locator('.pr-anchor').count(), 0);
  await button(p, 'Close comments').click();
  await button(p, 'Undo').click();
  await pin.click();
  await p.getByText('Pinned to A day in the Alps').waitFor();
});
test('Shift+A hugs a selection and per-side padding, fill and manual sizing persist', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Board menu').click();
  await p.getByText('New board', { exact: true }).click();
  await p.waitForURL(/#local=/);
  await p.waitForFunction(
    () => document.querySelector('input[aria-label="Board name"]')?.value === 'Untitled',
  );
  await p.mouse.click(120, 120);
  await p.locator('.pr-root').evaluate((el) => {
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    event.clipboardData.setData('text/plain', 'Research\nBuild\nTest');
    el.dispatchEvent(event);
  });
  await p.locator('.pr-note.pr-picked').nth(2).waitFor();
  await p.keyboard.press('Shift+a');
  const frame = p.locator('.pr-stage .pr-frame');
  const field = (label) => p.getByLabel(label, { exact: true });
  const number = async (label, n) => {
    const el = field(label);
    await el.fill(String(n));
    await el.press('Enter');
  };
  const dim = (el, axis) => el.evaluate((node, key) => parseFloat(node.style[key]), axis);
  await frame.waitFor();
  await field('Layout direction').selectOption('horizontal');
  assert.equal(await field('Width sizing').inputValue(), 'hug');
  assert.equal(await field('Height sizing').inputValue(), 'hug');
  const item = content(p, 'Research').locator('..');
  const base = await dim(item, 'width');
  const initial = await dim(frame, 'width');
  assert.equal(initial, base * 3 + 24 + 32);
  await button(p, 'Separate padding').click();
  await number('left padding', 44);
  assert.equal(await dim(frame, 'width'), initial + 28);
  const row = await frame.boundingBox();
  const panel = await p.locator('.pr-inspector').boundingBox();
  assert.ok(row.x + row.width < panel.x);
  const order = await p
    .locator('.pr-note')
    .evaluateAll((els) =>
      els.sort((a, b) => parseFloat(a.style.left) - parseFloat(b.style.left)).map((el) => el.textContent),
    );
  assert.deepEqual(order, ['Research', 'Build', 'Test']);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'auto-layout.png') });
  await number('Width', initial + 100);
  assert.equal(await field('Width sizing').inputValue(), 'fixed');
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await item.click();
  await button(p, 'Properties').click();
  await field('Width sizing').selectOption('fill');
  assert.equal(await dim(item, 'width'), base + 72);
  await button(p, 'Undo').click();
  assert.equal(await dim(item, 'width'), base);
  await button(p, 'Redo').click();
  assert.equal(await dim(item, 'width'), base + 72);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await item.waitFor();
  assert.equal(await dim(item, 'width'), base + 72);
  assert.equal(await dim(frame, 'width'), initial + 100);
});
test(
  'live layout reflows a linked button across editors, export and undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const q of [a, b]) await q.getByText('Live', { exact: true }).waitFor();
    const panel = async (q) => {
      await q
        .locator('.pr-frame')
        .first()
        .click({ position: { x: 6, y: 12 } });
      await button(q, 'Properties').click();
    };
    await panel(a);
    await a.getByLabel('Layout direction').selectOption('vertical');
    await a.getByLabel('Height sizing', { exact: true }).selectOption('hug');
    await button(a, 'Close properties').click();
    await a.keyboard.press('Escape');
    await a.locator('.pr-stage .pr-button').first().click();
    await button(a, 'Properties').click();
    await a.getByLabel('Width sizing', { exact: true }).selectOption('fill');
    const width = async (q, n) =>
      q.waitForFunction((n) => document.querySelector('.pr-stage .pr-button')?.style.width === n + 'px', n);
    await width(b, 288);
    await panel(b);
    const input = b.getByLabel('Width', { exact: true });
    await input.fill('390');
    await input.press('Enter');
    await width(a, 358);
    await button(a, 'Close properties').click();
    await a.keyboard.press('Escape');
    const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
    t.after(() => rmSync(dir, { recursive: true }));
    await download(a, 'Editable HTML', join(dir, 'layout.html'));
    const q = await page(pathToFileURL(join(dir, 'layout.html')).href, { offline: true });
    await width(q, 358);
    await button(q, 'Present').click();
    await q.locator('.pr-play .pr-button').click();
    await q.locator('.pr-play').getByText('A day in the Alps').waitFor();
    await button(b, 'Undo').click();
    await width(a, 288);
  },
);
test('template gallery filters, plays overlays, returns to search and inserts a responsive frame', async (t) => {
  const page = await fixture(t),
    p = await page();
  const show = async () => {
    await button(p, 'Board menu').click();
    await button(p, 'Templates').click();
    await p.locator('.template-grid img').first().waitFor();
    await p
      .locator('.template-grid img')
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
  };
  const search = p.getByLabel('Search templates');
  await show();
  assert.equal(await p.locator('.template-grid article').count(), 23);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'gallery-eight.png') });
  await search.fill('none found');
  await button(p, 'Clear search').click();
  await search.fill('overlay');
  await button(p, 'Preview Jetty print shop').click();
  const viewer = p.locator('.version-canvas');
  await button(viewer, 'Present').click();
  await viewer.getByRole('button', { name: /Choose a size/ }).click();
  await viewer.getByRole('button', { name: 'About the paper' }).click();
  assert.equal(await viewer.locator('.pr-overlay').count(), 2);
  for (const n of [1, 0]) {
    await p.keyboard.press('Escape');
    assert.equal(await viewer.locator('.pr-overlay').count(), n);
  }
  await p.keyboard.press('Escape');
  await button(viewer, 'Present').waitFor();
  await button(p, 'Back to templates').click();
  assert.equal(await search.inputValue(), 'overlay');
  assert.ok(await button(p, 'Preview Jetty print shop').evaluate((el) => document.activeElement === el));
  await search.fill('auto layout');
  await button(p, 'Insert on this page').click();
  await button(p, 'Preview Studio schedule').click();
  await viewer.locator('img').evaluate((img) => img.decode());
  await button(p, 'Insert on this page').click();
  const title = content(p, 'Open studio');
  await title.waitFor();
  const child = p.locator('.pr-stage .pr-text').filter({ hasText: 'Bookbinding' });
  const original = await child.evaluate((el) => parseFloat(el.style.width));
  await button(p, 'Properties').click();
  const width = p.getByLabel('Width', { exact: true });
  await width.fill('740');
  await width.press('Enter');
  assert.equal(await child.evaluate((el) => parseFloat(el.style.width)), original + 100);
  const bounds = await p.locator('.pr-frame.pr-picked').boundingBox();
  assert.ok(bounds.x + bounds.width < (await p.locator('.pr-inspector').boundingBox()).x);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'studio-schedule.png') });
  await button(p, 'Undo').click();
  await button(p, 'Undo').click();
  await title.waitFor({ state: 'hidden' });
  await p.keyboard.press('Shift+1');
  await content(p, 'Lake Solana').waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await show();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'gallery-phone.png') });
  await search.fill('潮汐');
  assert.equal(await p.locator('.template-grid article').count(), 1);
  await button(p, 'Preview Tide Cinema').click();
  await button(viewer, 'Present').click();
  await viewer.locator('.pr-play').getByText('查看场次', { exact: false }).waitFor();
});
test(
  'named text styles sync, retain content and survive file export, detachment and removal',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      original = await page();
    await button(original, 'Share').click();
    const url = await original.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const p of [a, b]) await p.getByText('Live', { exact: true }).waitFor();
    const field = (p, name) => p.getByLabel(name, { exact: true });
    const inspect = async (p, name) => {
      await content(p, name).locator('..').click();
      await button(p, 'Properties').click();
    };
    const close = async (p) => {
      await button(p, 'Close properties').click();
      await p.keyboard.press('Escape');
    };
    const size = async (p, n) => {
      const box = p.getByRole('spinbutton', { name: 'Font size' });
      await box.fill(String(n));
      await box.press('Enter');
    };
    const matches = async (p, text, px) =>
      p.waitForFunction(
        ({ text, px }) =>
          [...document.querySelectorAll('.pr-stage .pr-text')].some(
            (el) =>
              el.textContent === text && el.style.fontSize === px + 'px' && el.style.fontFamily === 'Georgia',
          ),
        { text, px },
      );
    await inspect(a, 'Lake Solana');
    await field(a, 'Typeface').selectOption('Georgia');
    await field(a, 'Text style name').fill('Heading');
    await button(a, 'Save text style').click();
    const id = await field(a, 'Text style').inputValue();
    assert.ok(id);
    await inspect(b, 'A day in the Alps');
    await field(b, 'Text style').selectOption(id);
    await a.getByText('Typography changes update 2 linked objects across pages.').waitFor();
    await size(a, 25);
    await matches(b, 'A day in the Alps', 25);
    for (const p of [a, b]) {
      assert.equal(await field(p, 'Color style name').count(), 1);
      assert.equal(await field(p, 'Text style name').count(), 1);
    }
    if (process.env.SHOTS) {
      await field(a, 'Text style').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await a.screenshot({ path: join(process.env.SHOTS, 'text-styles.png') });
    }
    await close(a);
    const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
    t.after(() => rmSync(dir, { recursive: true }));
    await download(a, 'Editable HTML', join(dir, 'styles.html'));
    const q = await page(pathToFileURL(join(dir, 'styles.html')).href, { offline: true });
    await matches(q, 'A day in the Alps', 25);
    await inspect(q, 'Lake Solana');
    await size(q, 29);
    await matches(q, 'A day in the Alps', 29);
    await button(b, 'Detach text style').click();
    await inspect(a, 'Lake Solana');
    await a.getByText('Typography changes update 1 linked object across pages.').waitFor();
    await size(a, 32);
    await matches(b, 'Lake Solana', 32);
    await matches(b, 'A day in the Alps', 25);
    await button(a, 'Remove text style').click();
    await button(a, 'Remove style').click();
    await field(a, 'Text style').waitFor({ state: 'hidden' });
    await matches(a, 'Lake Solana', 32);
    await button(a, 'Undo').click();
    await field(a, 'Text style').waitFor();
    assert.equal(await field(a, 'Text style').inputValue(), id);
  },
);
test('mixed text styles can be named and assigned in one multi-selection operation', async (t) => {
  const page = await fixture(t),
    p = await page();
  const title = content(p, 'Lake Solana').locator('..');
  const other = content(p, 'A day in the Alps').locator('..');
  const style = p.getByLabel('Text style', { exact: true });
  await title.click();
  await button(p, 'Properties').click();
  await p.getByLabel('Typeface').selectOption('Georgia');
  await p.getByLabel('Text style name').fill('Test style');
  await button(p, 'Save text style').click();
  const id = await style.inputValue();
  await button(p, 'Rename text style').click();
  await p.getByLabel('New style name').fill('Headline');
  await button(p, 'Rename').click();
  await button(p, 'Close properties').click();
  assert.equal(await button(p, 'Linked text style').textContent(), 'Headline');
  await p.keyboard.down('Shift');
  await other.click();
  await p.keyboard.up('Shift');
  await button(p, 'Properties').click();
  assert.equal(await style.inputValue(), '/mixed');
  await style.selectOption(id);
  assert.equal(await other.evaluate((el) => el.style.fontFamily), 'Georgia');
  await button(p, 'Undo').click();
  assert.equal(await other.evaluate((el) => el.style.fontFamily), '');
  assert.equal(await title.evaluate((el) => el.style.fontFamily), 'Georgia');
});
async function scrollingFrame(p, direction = 'vertical') {
  const select = p.locator('.pr-stage .pr-frame').first();
  await select.click({ position: { x: 8, y: 8 } });
  await button(p, 'Properties').click();
  await p.getByLabel('Scrolling', { exact: true }).selectOption(direction);
  if (direction !== 'horizontal') {
    const height = p.getByLabel('View H', { exact: true });
    await height.fill('288');
    await height.press('Enter');
  }
  await p.locator('.pr-viewport-outline').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'scroll-settings.png') });
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
}
test('scrolling prototype links to a layer, pins the header and restores page history in an offline export', async (t) => {
  const page = await fixture(t),
    p = await page();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await scrollingFrame(p);
  await p.locator('.pr-stage .pr-image').first().click();
  await button(p, 'Properties').click();
  await p.getByLabel('Fix position when scrolling').check();
  await p.getByLabel('On click', { exact: true }).selectOption('navigate');
  const dest = p.getByLabel('Destination', { exact: true });
  const jump = await dest
    .locator('optgroup option')
    .filter({ hasText: 'Plan a visit' })
    .getAttribute('value');
  await dest.selectOption(jump);
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
  await download(p, 'Editable HTML', join(dir, 'scroll.html'));
  const offline = await page(pathToFileURL(join(dir, 'scroll.html')).href, {
    offline: true,
    viewport: { width: 390, height: 844 },
  });
  for (const q of [p, offline]) {
    await button(q, 'Present').click();
    const view = q.locator('.pr-scroll-screen');
    const photo = view.locator('.pr-image');
    const original = await view.evaluate(
      (v) => v.querySelector('.pr-image').getBoundingClientRect().top - v.getBoundingClientRect().top,
    );
    const atEnd = async () =>
      q.waitForFunction(() => {
        const v = document.querySelector('.pr-scroll-screen');
        return v && v.scrollTop > 50 && Math.abs(v.scrollTop + v.clientHeight - v.scrollHeight) < 2;
      });
    await photo.click();
    await atEnd();
    await q.waitForFunction((y) => {
      const v = document.querySelector('.pr-scroll-screen');
      return (
        Math.abs(
          v.querySelector('.pr-image').getBoundingClientRect().top - v.getBoundingClientRect().top - y,
        ) < 1
      );
    }, original);
    if (process.env.SHOTS)
      await q.screenshot({
        path: join(process.env.SHOTS, q === p ? 'scroll-desktop.png' : 'scroll-phone.png'),
      });
    await view.getByRole('button', { name: /Plan a visit/ }).click();
    await q.locator('.pr-play').getByText('A day in the Alps').waitFor();
    await button(q, 'Back').click();
    await atEnd();
    await button(q, 'Restart prototype').click();
    await q.waitForFunction(() => document.querySelector('.pr-scroll-screen')?.scrollTop === 0);
    await q.keyboard.press('PageDown');
    await atEnd();
    await button(q, 'Exit presentation').click();
  }
});
test('scrolling prototype keeps the viewport stationary behind an overlay and returns on Escape', async (t) => {
  const page = await fixture(t),
    p = await page();
  await scrollingFrame(p);
  await setAction(p, 0, 'overlay', 'center');
  await button(p, 'Present').click();
  const scroll = p.locator('.pr-scroll-screen');
  await scroll.hover();
  await p.mouse.wheel(0, 900);
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop > 300);
  await scroll.getByRole('button', { name: /Plan a visit/ }).click();
  await p.locator('.pr-overlay').getByText('A day in the Alps').waitFor();
  const offset = await scroll.evaluate((e) => e.scrollTop);
  await p.keyboard.press('Escape');
  await p.locator('.pr-overlay').waitFor({ state: 'hidden' });
  assert.equal(await scroll.evaluate((e) => e.scrollTop), offset);
  await p.keyboard.press('PageUp');
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop === 0);
});
test(
  'scrolling prototype view links use both axes, adapt to resize and restart at the origin',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await scrollingFrame(local, 'both');
    await button(local, 'Share').click();
    await button(local, 'Get view link').click();
    const viewer = await local
      .context()
      .browser()
      .newPage({ viewport: { width: 390, height: 844 } });
    viewer.setDefaultTimeout(6000);
    await viewer.goto(await local.getByLabel('View link', { exact: true }).inputValue());
    await button(viewer, 'Present').click();
    const scroller = viewer.locator('.pr-scroll-screen');
    await scroller.waitFor();
    await viewer.keyboard.press('Shift+PageDown');
    await viewer.keyboard.press('PageDown');
    const end = () =>
      viewer.waitForFunction(() => {
        const v = document.querySelector('.pr-scroll-screen');
        return (
          v.scrollLeft > 40 &&
          v.scrollTop > 40 &&
          Math.abs(v.scrollLeft + v.clientWidth - v.scrollWidth) < 2 &&
          Math.abs(v.scrollTop + v.clientHeight - v.scrollHeight) < 2
        );
      });
    await end();
    await viewer.setViewportSize({ width: 1280, height: 750 });
    await end();
    await button(viewer, 'Restart prototype').click();
    await viewer.waitForFunction(() => {
      const v = document.querySelector('.pr-scroll-screen');
      return !v.scrollLeft && !v.scrollTop;
    });
    await button(viewer, 'Exit presentation').click();
    await viewer.getByText('View only').waitFor();
  },
);
test('scrolling prototype keeps both connector endpoints attached when only one item is fixed', async (t) => {
  const page = await fixture(t),
    p = await page();
  const item = (id, kind, x, y, z, props) => ({
    id,
    kind,
    x,
    y,
    z,
    width: 100,
    height: 40,
    angle: 0,
    fill: '#ffcc99',
    ink: '#223344',
    text: id,
    size: 16,
    ...props,
  });
  const data = {
    version: 1,
    title: 'Fixed vs scrolling',
    shapes: [
      item('root', 'frame', 0, 0, 0, { width: 200, height: 600, fill: '#ffffff', viewportHeight: 300 }),
      item('fixed', 'rect', 50, 20, 1, { parent: 'root', fixedOnScroll: true }),
      item('body', 'rect', 50, 460, 2, { parent: 'root' }),
      item('line', 'wire', 0, 0, 3, { from: 'fixed', to: 'body', width: 1, height: 1, routing: 'straight' }),
    ],
  };
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'connector.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.waitForURL(/#local=/);
  await button(p, 'Present').click();
  await p.locator('.pr-screen path[marker-end]').waitFor({ state: 'attached' });
  const attached = () =>
    p.waitForFunction(() => {
      const [a, b] = [...document.querySelectorAll('.pr-screen .pr-rect')].map((el) =>
        el.getBoundingClientRect(),
      );
      const path = document.querySelector('.pr-screen path[marker-end]');
      const start = path.getPointAtLength(0).matrixTransform(path.getScreenCTM()),
        end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM());
      return Math.abs(a.bottom - start.y) < 1 && Math.abs(b.top - end.y) < 1;
    });
  await attached();
  await p.keyboard.press('PageDown');
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop > 100);
  await attached();
});
test('scrolling prototype guide has a fixed navigation group and three working overlay destinations', async (t) => {
  const page = await fixture(t),
    p = await page();
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/weekend-guide.foldot');
  await p.waitForURL(/#local=/);
  await content(p, 'The ridge path').waitFor();
  await button(p, 'Present').click();
  const screen = p.locator('.pr-scroll-screen');
  const nav = screen.getByRole('button', { name: 'NORTHLINE' });
  const view = async (name) => {
    if (process.env.SHOTS)
      await p
        .locator('.pr-prototype-stage')
        .screenshot({ animations: 'disabled', path: join(process.env.SHOTS, 'guide-' + name + '.png') });
  };
  await view('start');
  const offset = () =>
    nav.evaluate(
      (el) => el.getBoundingClientRect().top - el.closest('.pr-scroll-screen').getBoundingClientRect().top,
    );
  const top = await offset();
  await screen.getByRole('button', { name: /See all stops/ }).click();
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop > 300);
  await view('route');
  assert.ok(Math.abs((await offset()) - top) < 2);
  for (const title of ['The old jetty', 'Juniper ridge', 'South lookout']) {
    await screen.getByRole('button', { name: new RegExp(title) }).click();
    await p.locator('.pr-overlay').getByText(title, { exact: true }).waitFor();
    if (title === 'Juniper ridge') await view('detail');
    await p.locator('.pr-overlay').getByRole('button', { name: 'Back to the route' }).click();
    assert.ok((await screen.evaluate((el) => el.scrollTop)) > 300);
  }
  await nav.click();
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop === 0);
  await screen.getByRole('button', { name: /Stops/ }).click();
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop > 300);
  await screen.getByRole('button', { name: /Back to the top/ }).click();
  await p.waitForFunction(() => document.querySelector('.pr-scroll-screen').scrollTop === 0);
});
test('compact toolbars are a device preference that syncs between local tabs without touching history or exports', async (t) => {
  const page = await fixture(t);
  const independent = await page();
  const context = await independent
    .context()
    .browser()
    .newContext({ viewport: { width: 1360, height: 840 } });
  const p = await context.newPage(),
    peer = await context.newPage();
  p.setDefaultTimeout(7500);
  peer.setDefaultTimeout(7500);
  await p.goto(app);
  await peer.goto(app);
  const camera = () =>
    p
      .locator('.pr-world')
      .first()
      .evaluate((el) => el.style.transform);
  const height = async (q, n) =>
    q.waitForFunction((n) => document.querySelector('.pr-tools button')?.offsetHeight === n, n);
  const toggle = async (q) => {
    await button(q, 'Board menu').click();
    await button(q, 'Compact toolbars').click();
  };
  await height(p, 40);
  await height(peer, 40);
  await content(p, 'Lake Solana').locator('..').click();
  const before = await camera();
  await toggle(p);
  await height(p, 32);
  await height(peer, 32);
  assert.equal(await camera(), before);
  await p.locator('.pr-picked').getByText('Lake Solana').waitFor();
  assert.equal(await button(p, 'Undo').isDisabled(), true);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'compact.png') });
  await p.reload();
  await height(p, 32);
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await download(p, 'Editable HTML', join(dir, 'local.html'));
  const offline = await page(pathToFileURL(join(dir, 'local.html')).href, { offline: true });
  await height(offline, 40);
  await toggle(offline);
  await height(offline, 32);
  await offline.reload();
  await height(offline, 40);
  await height(independent, 40);
  await toggle(peer);
  await height(p, 40);
  await p.setViewportSize({ width: 390, height: 844 });
  await height(p, 44);
  await toggle(p);
  await height(p, 44);
  await p.setViewportSize({ width: 1000, height: 780 });
  await height(p, 32);
});

async function createVariants(p) {
  const cards = p.locator('.pr-stage .pr-button');
  await cards.first().click();
  await p.keyboard.down('Shift');
  await cards.nth(1).click();
  await cards.nth(2).click();
  await p.keyboard.up('Shift');
  await button(p, 'Properties').click();
  await button(p, 'Combine as variants').click();
  await p.getByLabel('Set name', { exact: true }).fill('Trail button');
  await button(p, 'Add property').click();
  await p.getByLabel('Property 2', { exact: true }).fill('Tone');
  const property = (name, index) => p.getByLabel(name + ' for variant ' + index, { exact: true });
  for (const [i, state, tone] of [
    [1, 'Idle', 'Forest'],
    [2, 'Active', 'Forest'],
    [3, 'Active', 'Gold'],
  ]) {
    await property('State', i).fill(state);
    await property('Tone', i).fill(tone);
  }
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'variant-form.png') });
  await property('Tone', 3).fill('Forest');
  await button(p, 'Create set').click();
  await p.getByText('Each variant needs a different combination of values.').waitFor();
  await property('Tone', 3).fill('Gold');
  await button(p, 'Create set').click();
  await p.getByText('3 variants · State / Tone').waitFor();
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
}
async function insertVariant(p) {
  await button(p, 'Pages').click();
  await button(p, 'Add page').click();
  await button(p, 'Formats').click();
  await button(p, 'Components').click();
  await p.getByLabel('Search components').fill('Trail');
  await button(p, 'Insert Trail button · Idle / Forest').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'variant-library.png') });
  await button(p, 'Insert Trail button · Idle / Forest').click();
  await p.locator('.pr-stage .pr-button.pr-picked').waitFor();
}
test('component variants validate combinations, keep overrides and restore named properties from standalone HTML', async (t) => {
  const page = await fixture(t),
    p = await page();
  await createVariants(p);
  await insertVariant(p);
  const card = p.locator('.pr-stage .pr-button.pr-picked');
  await card.dblclick();
  await p.getByLabel('Edit content').fill('Book a walk');
  await p.keyboard.press('Enter');
  await button(p, 'Properties').click();
  const state = p.getByLabel('Variant State', { exact: true }),
    tone = p.getByLabel('Variant Tone', { exact: true });
  assert.equal(await state.inputValue(), 'Idle');
  assert.equal(await tone.locator('option[value="Gold"]').evaluate((el) => el.disabled), true);
  await state.selectOption('Active');
  await tone.selectOption('Gold');
  await card.getByText('Book a walk').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'variant-choice.png') });
  await button(p, 'Undo').click();
  assert.equal(await tone.inputValue(), 'Forest');
  await button(p, 'Redo').click();
  assert.equal(await tone.inputValue(), 'Gold');
  await button(p, 'Reset overrides').click();
  await card.getByText(/Back to trips/).waitFor();
  await button(p, 'Close properties').click();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await download(p, 'Editable HTML', join(dir, 'variants.html'));
  const offline = await page(pathToFileURL(join(dir, 'variants.html')).href, { offline: true });
  await button(offline, 'Pages').click();
  await button(offline, 'Page 2').click();
  await offline.locator('.pr-stage .pr-button').click();
  await button(offline, 'Properties').click();
  assert.equal(await offline.getByLabel('Variant Tone').inputValue(), 'Gold');
  await offline.getByLabel('Variant Tone').selectOption('Forest');
  await offline.getByLabel('Variant State').selectOption('Idle');
  await offline
    .locator('.pr-picked')
    .getByText(/Plan a visit/)
    .waitFor();
});
test(
  'shared component variants follow master changes, reload and undo dissolution across editors',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await createVariants(p);
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const peer of [a, b]) await peer.getByText('Live', { exact: true }).waitFor();
    await insertVariant(b);
    await button(b, 'Properties').click();
    const state = b.getByLabel('Variant State', { exact: true });
    await state.selectOption('Active');
    await b
      .locator('.pr-picked')
      .getByText(/Reserve a place/)
      .waitFor();
    const source = a.locator('.pr-stage .pr-button').filter({ hasText: 'Reserve a place' });
    await source.dblclick();
    const field = a.getByLabel('Edit content');
    await field.fill('Confirm booking');
    await field.press('Enter');
    await content(a, 'Confirm booking').waitFor();
    // Observe the active instance on the other page after the local commit.
    await b.locator('.pr-picked').getByText('Confirm booking', { exact: true }).waitFor({ timeout: 11500 });
    await button(a, 'Properties').click();
    await button(a, 'Dissolve set').click();
    await button(a, 'Dissolve').click();
    await state.waitFor({ state: 'hidden' });
    await content(b, 'Confirm booking').waitFor();
    await button(a, 'Undo').click();
    await state.waitFor();
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await button(b, 'Pages').click();
    await button(b, 'Page 2').click();
    await content(b, 'Confirm booking').locator('..').click();
    await button(b, 'Properties').click();
    assert.equal(await state.inputValue(), 'Active');
  },
);
test(
  'component variants add a new original, rename the axes and preserve a remote edit during a local draft',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await createVariants(p);
    await button(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const a = await page(url),
      b = await page(url);
    for (const q of [a, b]) {
      await q.getByText('Live', { exact: true }).waitFor();
      await q.locator('.pr-stage .pr-button').first().click();
      await button(q, 'Properties').click();
      await button(q, 'Edit variant values').click();
    }
    const field = (q) => q.getByLabel('State for variant 1', { exact: true });
    await field(a).fill('Local draft');
    await field(b).fill('Remote');
    await button(b, 'Save values').click();
    await a.getByText(/Variant settings changed/).waitFor();
    assert.equal(await field(a).inputValue(), 'Local draft');
    assert.equal(await button(a, 'Save values').isDisabled(), true);
    await a.locator('.pr-variants').getByText('Cancel', { exact: true }).click();
    await a.getByText('Remote / Forest').waitFor();
    await button(a, 'Rename set or properties').click();
    await a.getByLabel('Property 1', { exact: true }).fill('Mode');
    await button(a, 'Rename').click();
    await b.getByText('3 variants · Mode / Tone').waitFor();
    await button(a, 'Add variant').click();
    await b.getByText('4 variants · Mode / Tone').waitFor();
    await a.getByText('Variant 2 / Forest').waitFor();
    await button(a, 'Edit variant values').click();
    await a.getByLabel('Mode for variant 1').fill('Disabled');
    await button(a, 'Save values').click();
    await a.getByText('Disabled / Forest').waitFor();
    await button(a, 'Remove from set').click();
    await b.getByText('3 variants · Mode / Tone').waitFor();
    await button(a, 'Undo').click();
    await b.getByText('4 variants · Mode / Tone').waitFor();
  },
);
test('component variants in the Little Kiln template stay independent when inserted again and undone', async (t) => {
  const page = await fixture(t),
    p = await page();
  const gallery = async () => {
    await button(p, 'Board menu').click();
    await button(p, 'Templates').click();
    await p
      .getByRole('navigation', { name: 'Template categories' })
      .getByRole('button', { name: 'Design' })
      .click();
    assert.equal(await p.locator('.template-grid article').count(), 4);
  };
  await gallery();
  await button(p, 'Preview Little Kiln').click();
  await button(p, 'Create board').click();
  await p.waitForURL(/#local=/);
  await content(p, 'Glaze workshop').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'ceramics.png') });
  const card = content(p, '10:00').locator('..');
  await card.click();
  await button(p, 'Properties').click();
  await p.getByLabel('Variant Glaze').selectOption('Cobalt');
  await p.getByLabel('Variant State').selectOption('Chosen');
  assert.equal(await card.evaluate((el) => el.style.backgroundColor), 'rgb(33, 76, 156)');
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
  await gallery();
  await button(p, 'Insert on this page').click();
  await p.getByRole('button', { name: /^Little Kiln / }).click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await content(p, '10:00').nth(1).waitFor();
  await content(p, '10:00').nth(1).locator('..').click();
  await button(p, 'Properties').click();
  assert.equal(await p.getByLabel('Variant Glaze').inputValue(), 'Pine');
  await p.getByLabel('Variant Glaze').selectOption('Ochre');
  await p.getByLabel('Variant State').selectOption('Chosen');
  assert.deepEqual(await card.evaluateAll((els) => els.map((el) => el.style.backgroundColor)), [
    'rgb(33, 76, 156)',
    'rgb(136, 67, 19)',
  ]);
  await button(p, 'Close properties').click();
  for (let i = 0; i < 3; i++) await button(p, 'Undo').click();
  await p.keyboard.press('Shift+1');
  await content(p, '10:00').nth(1).waitFor({ state: 'hidden' });
  assert.equal(await content(p, '10:00').count(), 1);
  await card.click();
  await button(p, 'Properties').click();
  assert.equal(await p.getByLabel('Variant Glaze').inputValue(), 'Cobalt');
});
test(
  'offline variant switches combine independent properties, survive reconnect and undo one editor at a time',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      local = await page();
    await local.locator('input[accept*=".foldot"]').setInputFiles('examples/ceramics.foldot');
    await local.waitForURL(/#local=/);
    await content(local, 'Glaze workshop').waitFor();
    await button(local, 'Share').click();
    const url = await local.getByLabel('Edit link').inputValue();
    const a = await page(url);
    let socket,
      hold = false;
    const b = await page(url, {}, (p) =>
      p.routeWebSocket('**/sync', (ws) => {
        if (hold) {
          ws.close({ code: 1012 });
          return;
        }
        socket = ws;
        ws.connectToServer();
      }),
    );
    for (const q of [a, b]) {
      await q.getByText('Live', { exact: true }).waitFor();
      await content(q, '10:00').locator('..').click();
      await button(q, 'Properties').click();
    }
    hold = true;
    await socket.close({ code: 1012, reason: 'Temporary disconnect' });
    await b.getByText('Offline', { exact: true }).waitFor();
    await a.getByLabel('Variant State').selectOption('Chosen');
    await b.getByLabel('Variant Glaze').selectOption('Cobalt');
    assert.equal(await a.getByLabel('Variant Glaze').inputValue(), 'Pine');
    assert.equal(await b.getByLabel('Variant State').inputValue(), 'Available');
    hold = false;
    await b.getByText('Live', { exact: true }).waitFor({ timeout: 12000 });
    const verify = async (state, glaze) => {
      for (const q of [a, b])
        await q.waitForFunction(
          ([s, g]) =>
            document.querySelector('[aria-label="Variant State"]')?.value === s &&
            document.querySelector('[aria-label="Variant Glaze"]')?.value === g,
          [state, glaze],
        );
    };
    await verify('Chosen', 'Cobalt');
    if (process.env.SHOTS) await b.screenshot({ path: join(process.env.SHOTS, 'variant-merged.png') });
    await button(a, 'Undo').click();
    await verify('Available', 'Cobalt');
    await button(a, 'Redo').click();
    await verify('Chosen', 'Cobalt');
    await button(b, 'Undo').click();
    await verify('Chosen', 'Pine');
    await a.reload();
    await a.getByText('Live', { exact: true }).waitFor();
    assert.equal(
      await content(a, '10:00')
        .locator('..')
        .evaluate((el) => el.style.backgroundColor),
      'rgb(7, 95, 83)',
    );
  },
);
async function openModes(p) {
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/observatory.foldot');
  await p.waitForURL(/#local=/);
  await content(p, 'A sky full of stars').nth(1).waitFor();
}
test('color modes keep the base palette intact after editing, resetting, duplicating, undo and offline export', async (t) => {
  const page = await fixture(t),
    p = await page();
  await openModes(p);
  const titles = (q) => content(q, 'A sky full of stars').locator('..');
  const colors = (q) => titles(q).evaluateAll((els) => els.map((el) => el.style.color));
  const expected = ['rgb(23, 45, 72)', 'rgb(255, 242, 200)'];
  assert.deepEqual(await colors(p), expected);
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'day-night.png') });
  const frame = p.locator('[data-shape="screen-1"]');
  await frame.click({ position: { x: 10, y: 14 } });
  await button(p, 'Properties').click();
  const mode = p.getByLabel('Color mode', { exact: true });
  const title = p.getByLabel('Mode color Heading', { exact: true });
  assert.equal(await mode.inputValue(), 'night');
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'palette.png') });
  await title.fill('#fa9bc2');
  assert.deepEqual(await colors(p), [expected[0], 'rgb(250, 155, 194)']);
  await button(p, 'Reset Heading').click();
  assert.deepEqual(await colors(p), [expected[0], expected[0]]);
  await button(p, 'Undo').click();
  assert.deepEqual(await colors(p), [expected[0], 'rgb(250, 155, 194)']);
  await p.getByLabel('Mode name').fill('Evening');
  await p.locator('.pr-modes').getByRole('button', { name: 'Duplicate' }).click();
  const evening = await mode.inputValue();
  assert.ok(evening && evening !== 'night');
  await title.fill('#88ccaa');
  await mode.selectOption('night');
  assert.deepEqual(await colors(p), [expected[0], 'rgb(250, 155, 194)']);
  await mode.selectOption(evening);
  await button(p, 'Delete mode').click();
  await p.locator('.pr-modes').getByRole('button', { name: 'Remove', exact: true }).click();
  assert.deepEqual(await colors(p), [expected[0], expected[0]]);
  await button(p, 'Undo').click();
  assert.deepEqual(await colors(p), [expected[0], 'rgb(136, 204, 170)']);
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  await download(p, 'Editable HTML', join(dir, 'modes.html'));
  const offline = await page(pathToFileURL(join(dir, 'modes.html')).href, { offline: true });
  assert.deepEqual(await colors(offline), await colors(p));
  await button(offline, 'Present').click();
  await offline
    .locator('.pr-play')
    .getByText(/View midnight/)
    .click();
  assert.equal(
    await offline
      .locator('.pr-play')
      .getByText('A sky full of stars')
      .locator('..')
      .evaluate((el) => el.style.color),
    'rgb(136, 204, 170)',
  );
});
test(
  'color modes can be created on an existing board and are resolved for a live reviewer',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page();
    await p.locator('.pr-stage .pr-button').first().click();
    await button(p, 'Properties').click();
    await p.getByLabel('Color style name').fill('Action green');
    await button(p, 'Save color').click();
    await button(p, 'Close properties').click();
    await p.keyboard.press('Escape');
    await p
      .locator('.pr-frame')
      .first()
      .click({ position: { x: 6, y: 12 } });
    await button(p, 'Properties').click();
    await p.getByLabel('Mode name').fill('Demo');
    await button(p, 'New mode').click();
    await p.getByLabel('Mode color Action green').fill('#812567');
    await button(p, 'Close properties').click();
    await button(p, 'Share').click();
    await button(p, 'Get view link').click();
    const url = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(url);
    await a.getByText('Live', { exact: true }).waitFor();
    const v = await p.context().browser().newPage();
    v.setDefaultTimeout(7500);
    await v.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    const image = v.locator('.pr-viewer img');
    await image.waitFor();
    const matches = (hex) =>
      v.waitForFunction(
        (value) => decodeURIComponent(document.querySelector('.pr-viewer img').src).includes(value),
        hex,
      );
    await matches('#812567');
    await a
      .locator('.pr-frame')
      .first()
      .click({ position: { x: 6, y: 12 } });
    await button(a, 'Properties').click();
    await a.getByLabel('Mode color Action green').fill('#be4400');
    await matches('#be4400');
    await a.reload();
    await a.getByText('Live', { exact: true }).waitFor();
    assert.equal(
      await a
        .locator('.pr-stage .pr-button')
        .first()
        .evaluate((el) => el.style.backgroundColor),
      'rgb(190, 68, 0)',
    );
  },
);
test('color modes in a template keep mode edits scoped when applying paint or switching frames', async (t) => {
  const page = await fixture(t),
    p = await page();
  await button(p, 'Board menu').click();
  await button(p, 'Templates').click();
  await p.getByRole('button', { name: /^Solstice / }).click();
  await p.waitForURL(/#local=/);
  const titles = content(p, 'A sky full of stars').locator('..');
  await titles.nth(1).click();
  await button(p, 'Color').click();
  await button(p, 'Color #5346df').click();
  assert.deepEqual(await titles.evaluateAll((els) => els.map((el) => el.style.color)), [
    'rgb(23, 45, 72)',
    'rgb(83, 70, 223)',
  ]);
  await button(p, 'Undo').click();
  await p.keyboard.press('Escape');
  await p.locator('[data-shape="screen-0"]').click({ position: { x: 12, y: 12 } });
  await button(p, 'Properties').click();
  await p.getByLabel('Color mode', { exact: true }).selectOption('night');
  assert.deepEqual(await titles.evaluateAll((els) => els.map((el) => el.style.color)), [
    'rgb(255, 242, 200)',
    'rgb(255, 242, 200)',
  ]);
  await button(p, 'Rename mode').click();
  await p.getByLabel('Mode name').fill('Evening sky');
  await p.locator('.pr-modes').getByRole('button', { name: 'Rename', exact: true }).click();
  await p.getByLabel('Filter mode colors').fill('Heading');
  assert.equal(await p.locator('.pr-mode-row').count(), 1);
  await p.getByLabel('Mode color Heading').fill('#f5f4aa');
  const final = ['rgb(245, 244, 170)', 'rgb(245, 244, 170)'];
  assert.deepEqual(await titles.evaluateAll((els) => els.map((el) => el.style.color)), final);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await titles.nth(1).waitFor();
  assert.deepEqual(await titles.evaluateAll((els) => els.map((el) => el.style.color)), final);
});
test('inserting a template with color modes preserves its palette and undoes the entire import', async (t) => {
  const page = await fixture(t),
    p = await page();
  await openModes(p);
  await button(p, 'Board menu').click();
  await button(p, 'Templates').click();
  await button(p, 'Insert on this page').click();
  await p.getByRole('button', { name: /^Solstice / }).click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  const frames = p.locator('.pr-stage .pr-frame');
  const titles = content(p, 'A sky full of stars').locator('..');
  await titles.nth(3).waitFor();
  await frames.nth(3).click({ position: { x: 12, y: 12 } });
  await button(p, 'Properties').click();
  assert.notEqual(await p.getByLabel('Color mode', { exact: true }).inputValue(), 'night');
  assert.equal(
    await p.getByLabel('Color mode', { exact: true }).evaluate((el) => el.selectedOptions[0].textContent),
    'Midnight (2)',
  );
  await p.getByLabel('Mode color Heading (2)', { exact: true }).fill('#cc33cc');
  await button(p, 'Close properties').click();
  await p.keyboard.press('Shift+1');
  const inks = () => titles.evaluateAll((els) => els.map((el) => el.style.color));
  assert.deepEqual(await inks(), [
    'rgb(23, 45, 72)',
    'rgb(255, 242, 200)',
    'rgb(23, 45, 72)',
    'rgb(204, 51, 204)',
  ]);
  await button(p, 'Undo').click();
  await button(p, 'Undo').click();
  await p.keyboard.press('Shift+1');
  assert.deepEqual(await inks(), ['rgb(23, 45, 72)', 'rgb(255, 242, 200)']);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await titles.nth(1).waitFor();
  assert.equal(await frames.count(), 2);
});
test('a base frame keeps its local component colors on palette removal, reload, undo and HTML playback', async (t) => {
  const page = await fixture(t),
    p = await page();
  const base = {
    x: 0,
    y: 0,
    width: 300,
    height: 375,
    angle: 0,
    z: 1,
    fill: '#fffafa',
    ink: '#000000',
    text: 'Original',
    size: 20,
  };
  const item = {
    ...base,
    kind: 'button',
    parent: 'dark',
    width: 200,
    height: 45,
    x: 50,
    y: 105,
    z: 3,
    text: 'Open',
    style: 'accent',
    id: 'master',
    library: true,
    to: 'base',
  };
  const data = {
    version: 1,
    title: 'Color inheritance',
    styles: [{ id: 'accent', name: 'Primary', fill: '#134646' }],
    colorModes: [{ id: 'night', name: 'Night', values: { accent: '#df5517' } }],
    shapes: [
      { ...base, kind: 'frame', id: 'dark', fill: '#102c3b', colorMode: 'night' },
      { ...base, kind: 'frame', text: 'Base', id: 'base', x: 382, z: 2 },
      item,
      {
        ...item,
        id: 'copy',
        parent: 'base',
        library: undefined,
        style: undefined,
        overrides: [],
        instanceOf: 'master',
        to: 'dark',
        z: 4,
      },
    ],
  };
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'colors.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.waitForURL(/#local=/);
  const buttons = p.locator('.pr-stage .pr-button');
  const expected = ['rgb(223, 85, 23)', 'rgb(19, 70, 70)'];
  async function check() {
    await buttons.nth(1).waitFor();
    assert.deepEqual(await buttons.evaluateAll((els) => els.map((el) => el.style.backgroundColor)), expected);
  }
  await check();
  await buttons.first().click();
  await button(p, 'Properties').click();
  await button(p, 'Remove style from board').click();
  await check();
  await button(p, 'Undo').click();
  await button(p, 'Remove style from board').waitFor();
  await check();
  await button(p, 'Close properties').click();
  await p.keyboard.press('Escape');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await check();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'instance-colors.png') });
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'play.html');
  await download(p, 'Presentation HTML', file);
  const q = await page(pathToFileURL(file).href, { offline: true });
  await q.locator('.pr-play .pr-button').click();
  assert.equal(
    await q.locator('.pr-play .pr-button').evaluate((el) => el.style.backgroundColor),
    expected[1],
  );
});

test('upgrading a v1 workspace copies titles, snapshots, version data and preferences only once', async (t) => {
  const page = await fixture(t),
    p = await page();
  const menu = async (name) => {
    await button(p, 'Board menu').click();
    await button(p, name).click();
  };
  await menu('Version history');
  await p.getByLabel('Version name').fill('Before import');
  await button(p, 'Save version').click();
  await p.getByText('Before import').waitFor();
  await button(p, 'Close history').click();
  await edit(p, 'Lake Solana', 'Earlier board');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.goto('about:blank');
  await p.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<main></main>' }));
  await p.goto(app);
  await p.evaluate(async () => {
    const result = (req) =>
      new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    const db = await result(indexedDB.open('foldot'));
    const stores = [...db.objectStoreNames];
    const read = db.transaction(stores);
    const copies = await Promise.all(
      stores.map(async (name) => {
        const store = read.objectStore(name);
        const [keys, values] = await Promise.all([result(store.getAllKeys()), result(store.getAll())]);
        if (name === 'graphs') for (const v of values) v.contract = 'studio.board/1';
        if (name === 'versions') for (const v of values) v.data.contract = 'studio.board/1';
        return { name, keys, values };
      }),
    );
    db.close();
    const old = indexedDB.open('studio', 4);
    old.onupgradeneeded = () => {
      for (const { name, keys, values } of copies) {
        const store = old.result.createObjectStore(name);
        keys.forEach((key, i) => store.add(values[i], key));
      }
    };
    (await result(old)).close();
    await result(indexedDB.deleteDatabase('foldot'));
    localStorage.setItem('studio:toolbar-density', 'compact');
  });
  await p.unroute('**/*');
  await p.reload();
  await content(p, 'Earlier board').waitFor();
  assert.equal(await p.locator('.pr-root').getAttribute('data-density'), 'compact');
  await menu('Version history');
  await p.getByText('Before import').waitFor();
  await button(p, 'Close history').click();
  await edit(p, 'Earlier board', 'Current board');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await content(p, 'Current board').waitFor();
  const tags = await p.evaluate(async () => {
    const result = (req) =>
      new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    return Promise.all(
      ['studio', 'foldot'].map(async (name) => {
        const db = await result(indexedDB.open(name));
        const data = await result(db.transaction('graphs').objectStore('graphs').get('welcome'));
        db.close();
        return data.contract;
      }),
    );
  });
  assert.deepEqual(tags, ['studio.board/1', 'foldot.board/1']);
});
test('interface theme follows this device and leaves artwork, undo, exports and offline copies alone', async (t) => {
  const page = await fixture(t),
    independent = await page(),
    context = await independent
      .context()
      .browser()
      .newContext({ colorScheme: 'light', viewport: { width: 1360, height: 840 } }),
    p = await context.newPage(),
    peer = await context.newPage();
  context.setDefaultTimeout(6000);
  await Promise.all([p.goto(app), peer.goto(app)]);
  const dir = mkdtempSync(join(tmpdir(), 'foldot-theme-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const mode = (q, m) =>
    q
      .locator('.pr-root[data-foldot-theme="' + m + '"]')
      .first()
      .waitFor();
  const menu = button(p, 'Board menu');
  const pick = async (name) => {
    await menu.focus();
    await p.keyboard.press('Enter');
    await button(p, name).focus();
    await p.keyboard.press('Enter');
    await p.keyboard.press('Escape');
    assert.ok(await menu.evaluate((b) => b === document.activeElement));
  };
  const snapshot = async (label) => {
    const hashes = [];
    for (const name of ['Save .foldot', 'Export SVG', 'Export PNG', 'Editable HTML']) {
      const file = join(dir, label + name + (name === 'Editable HTML' ? '.html' : ''));
      await download(p, name, file);
      const bytes = readFileSync(file);
      assert.ok(bytes.length > 100);
      hashes.push([name, createHash('sha256').update(bytes).digest('hex')]);
    }
    return hashes;
  };
  await mode(p, 'light');
  await p.emulateMedia({ colorScheme: 'dark' });
  await mode(p, 'dark');
  await pick('Light');
  await mode(p, 'light');
  await p.keyboard.press('v');
  // Compare at actual size. At fractional fit zoom the browser can round
  // a clipped image's bottom row differently even on a same-theme repaint.
  await p.keyboard.press('Control+0');
  const artwork = p.locator('.pr-stage .pr-image img').first();
  await artwork.evaluate((img) => img.decode());
  const bounds = await artwork.boundingBox();
  assert.ok(Math.abs(bounds.width - 280) < 0.01);
  const pixels = await artwork.screenshot();
  const before = await snapshot('day');
  await pick('Dark');
  await mode(peer, 'dark');
  assert.deepEqual(await artwork.boundingBox(), bounds);
  assert.ok((await artwork.screenshot()).equals(pixels));
  assert.deepEqual(await snapshot('night'), before);
  assert.ok(await button(p, 'Undo').isDisabled());
  await p.reload();
  await mode(p, 'dark');
  await button(p, 'Present').click();
  await p.locator('.pr-player[data-foldot-theme=dark]').waitFor();
  await button(p, 'Exit presentation').click();
  const offline = await page(pathToFileURL(join(dir, 'nightEditable HTML.html')).href, {
    offline: true,
    colorScheme: 'light',
  });
  await mode(offline, 'light');
  await pick('System');
  await mode(peer, 'light');
  await p.emulateMedia({ colorScheme: 'light' });
  await mode(p, 'light');
});
test('selection follows white, dark and image backing at 100% and 200% in both editor themes', async (t) => {
  const page = await fixture(t),
    p = await page(app, { colorScheme: 'light' });
  const source = await p
    .locator('.pr-image img')
    .first()
    .evaluate(async (img) => {
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 300;
      c.height = 210;
      c.getContext('2d').drawImage(img, 0, 0, 300, 210);
      return c.toDataURL('image/jpeg');
    });
  const shapes = ['light', 'dark', 'image'].flatMap((tone, i) => {
    const base = {
      id: 'bg' + i,
      kind: 'rect',
      x: 320 * i,
      y: 0,
      width: 300,
      height: 210,
      angle: 0,
      ink: '#182337',
      text: '',
      size: 18,
      z: 2 * i,
      fill: i ? '#102339' : '#ffffff',
    };
    return [
      { ...base, ...(i === 2 ? { kind: 'image', source } : {}) },
      {
        ...base,
        id: tone,
        x: base.x + 80,
        y: 70,
        width: 140,
        height: 70,
        fill: '#fff6b8',
        text: tone,
        z: 2 * i + 1,
      },
    ];
  });
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'contrast.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ version: 1, title: 'Contrast', paper: '#eceae7', grid: 'plain', shapes }),
    ),
  });
  await p.locator('[data-shape=image]').waitFor();
  await p.keyboard.press('v');
  await button(p, 'Actual size').click();
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.locator('.pr-root[data-foldot-theme=' + scheme + ']').waitFor();
    assert.equal(
      await p.locator('.pr-stage').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(236, 234, 231)',
    );
    for (const tone of ['light', 'image', 'dark']) {
      const el = p.locator('[data-shape=' + tone + ']');
      await el.click();
      assert.equal(await el.getAttribute('data-underlay'), tone);
      const ring = el.locator('.pr-selection-ring');
      const color = await ring.evaluate((el) => getComputedStyle(el).stroke);
      if (tone === 'image') assert.ok(await ring.locator('.pr-ring-halo').isVisible());
      else assert.equal(color, tone === 'light' ? 'rgb(0, 118, 104)' : 'rgb(118, 224, 204)');
      assert.equal(await ring.evaluate((el) => getComputedStyle(el).strokeWidth), '1.5px');
      assert.equal((await ring.boundingBox()).width, 148);
      assert.equal((await el.locator('[data-resize=nw]').boundingBox()).width, 8);
      if (process.env.SHOTS && tone === 'image')
        await p.screenshot({ path: join(process.env.SHOTS, 'selection-' + scheme + '.png') });
      await p.keyboard.press('Escape');
    }
  }
  await p.locator('[data-shape=dark]').click();
  await button(p, 'Zoom and navigation').click();
  const zoom = p.getByLabel('Zoom percentage');
  await zoom.fill('200');
  await zoom.press('Enter');
  await p.getByText('200%', { exact: true }).waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'selection-200.png') });
  const el = p.locator('[data-shape=dark]');
  const box = await el.boundingBox(),
    outline = await el.locator('.pr-selection-ring').boundingBox();
  assert.equal(box.width, 280);
  assert.ok(Math.abs(outline.width - box.width - 8) < 0.1);
  assert.ok(Math.abs((await el.locator('[data-resize=nw]').boundingBox()).width - 8) < 0.1);
});
test('touch controls stay separate across breakpoints and a tool palette has one pressed button', async (t) => {
  const page = await fixture(t),
    p = await page(app, { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' });
  const rail = p.locator('.pr-tools');
  for (const width of [320, 328, 375, 376, 390, 481, 560, 577, 680, 681, 780, 781, 950, 951, 1031, 1360]) {
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
        ),
    );
    const positions = await p.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const zoom = document.querySelector('.pr-zoom');
      return [
        rect('.pr-actions').left - rect('.pr-top').right,
        zoom.scrollWidth - zoom.clientWidth,
        rect('.pr-tools').height,
      ];
    });
    assert.ok(positions[0] >= 4 && positions[1] <= 1, width + 'px ' + positions);
    if (width <= 680) assert.equal(positions[2], 52);
    assert.ok(
      await rail
        .locator('button')
        .evaluateAll((nodes) => nodes.every((el) => el.offsetWidth === 44 && el.offsetHeight === 44)),
    );
  }
  await button(p, 'Board menu').tap();
  await button(p, 'Compact toolbars').tap();
  for (const key of ['t', 'v', 'h', 'n', 'p', 'Escape']) {
    await p.keyboard.press(key);
    assert.equal(await rail.locator('[aria-pressed=true]').count(), 1, key);
  }
  await p.keyboard.press('t');
  await button(p, 'Shapes and lines').tap();
  assert.equal(await rail.locator('[aria-pressed=true]').count(), 1);
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  await content(p, 'Lake Solana').locator('..').tap();
  assert.equal((await p.locator('[data-resize=nw]').boundingBox()).width, 10);
  assert.ok(Math.abs((await p.locator('[data-port=bottom]').boundingBox()).width - 44) < 0.1);
});
test(
  'sharing and file errors keep keyboard focus inside the modal and restore the trigger',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await fixture(t),
      p = await page(app, { colorScheme: 'dark' });
    const share = button(p, 'Share');
    await share.focus();
    await p.keyboard.press('Enter');
    const dialog = p.getByRole('dialog', { name: 'Share a board' });
    await dialog.waitFor();
    assert.equal(
      await dialog.evaluate((el) => el.matches(':modal') && el.contains(document.activeElement)),
      true,
    );
    await p.keyboard.press('Tab');
    assert.ok(await dialog.evaluate((el) => el.contains(document.activeElement)));
    await p.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    assert.ok(await share.evaluate((el) => el === document.activeElement));
    const open = button(p, 'Board menu');
    await open.focus();
    await p
      .locator('input[accept*=".foldot,"]')
      .setInputFiles({ name: 'invalid.foldot', mimeType: 'application/json', buffer: Buffer.from('{}') });
    const alert = p.getByRole('alert');
    await alert.waitFor();
    assert.match(await alert.innerText(), /valid .foldot/);
    await p.keyboard.press('Escape');
    await alert.waitFor({ state: 'detached' });
    assert.ok(await open.evaluate((el) => el === document.activeElement));
  },
);
