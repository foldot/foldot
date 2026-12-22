import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { action } from './actions.mjs';

const app = process.env.APP || 'http://127.0.0.1:4100/';
const click = (p, name) => action(p, name).click();
const link = (p, name) => p.locator('.pr-play').getByRole('button', { name }).click();
const text = (p, name) => p.locator('.pr-stage').getByText(name, { exact: true });
const shot = async (p, name) => {
  if (process.env.SHOTS)
    await p.screenshot({ path: join(process.env.SHOTS, name + '.png'), animations: 'disabled' });
};
async function setup(t, engine = chromium) {
  const b = await engine.launch();
  const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
  const errors = [];
  t.after(async () => {
    await b.close();
    rmSync(dir, { recursive: true });
    assert.deepEqual(errors, []);
  });
  async function page(file, mobile = false) {
    const p = await b.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 840 },
      hasTouch: mobile,
    });
    p.setDefaultTimeout(11500);
    p.on('pageerror', (e) => errors.push(e.message));
    if (file) {
      await p.route(/^https?:/, (r) => {
        errors.push('Unexpected request');
        return r.abort();
      });
      p.on('websocket', () => errors.push('Unexpected socket'));
    }
    await p.goto(file ? pathToFileURL(file).href : app);
    await p.locator('.pr-root').waitFor();
    return p;
  }
  async function save(p, filename, kind) {
    const target = join(dir, filename + '.html');
    const pending = p.waitForEvent('download');
    if (kind) {
      await click(p, 'Export');
      if (filename === 'demo' && engine === chromium) await shot(p, 'handoff-options');
      await click(p, kind + ' HTML');
      await p.keyboard.press('Escape');
    } else await p.keyboard.press('Control+s');
    const f = await pending;
    assert.equal(
      f.suggestedFilename(),
      kind === 'Presentation' ? 'Foldot-presentation.html' : 'Foldot-editable.html',
    );
    await f.saveAs(target);
    return target;
  }
  return { page, save, dir };
}

for (const engine of [chromium, firefox, webkit]) {
  test(
    engine.name() + ' hands off a prototype offline, edits, saves a copy and plays it without an editor',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const origin = await page();
      await text(origin, 'Lake Solana').waitFor();
      const editable = await save(origin, 'source', 'Editable');
      const recipient = await page(editable);
      const revised = '北湖 </script> $& <b> → Day 2';
      await text(recipient, 'Lake Solana').locator('..').dblclick();
      const field = recipient.getByLabel('Edit content');
      await field.fill(revised);
      const copy = await save(recipient, 'copy');
      const reopened = await page(copy);
      await text(reopened, revised).waitFor();
      await text(origin, 'Lake Solana').waitFor();
      const show = await save(reopened, 'demo', 'Presentation');
      const raw = readFileSync(show, 'utf8');
      assert.doesNotMatch(raw, /id="board"|Foldot board menu|<script[^>]+src=|#room=|__SLIDES__/);
      const p = await page(show, true);
      assert.equal(await p.title(), 'Foldot · Presentation');
      await p.locator('.pr-play').getByText(revised, { exact: true }).waitFor();
      if (engine === chromium) await shot(p, 'handoff-phone');
      assert.equal(await p.locator('.pr-stage,.pr-tools,.pr-top').count(), 0);
      await link(p, /Plan a visit/);
      await link(p, /Reserve a place/);
      await p.locator('.pr-play').getByText('You’re all set!').waitFor();
      await click(p, 'Exit presentation');
      await click(p, 'Play again');
      await p.locator('.pr-play').getByText(revised, { exact: true }).waitFor();
      await click(p, 'Restart prototype');
      await p.keyboard.press('ArrowRight');
      await p.locator('.pr-play').getByText('A day in the Alps').waitFor();
      await p.keyboard.press('Escape');
      await action(p, 'Play again').waitFor();
      assert.equal(await action(p, 'Board menu').count(), 0);
    },
  );
}

test('presentation HTML includes visible frames and excludes other pages, hidden layers, comments and unframed notes', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  const shape = (kind, id, options = {}) => ({
    id,
    kind,
    x: 0,
    y: 0,
    width: 300,
    height: 375,
    angle: 0,
    z: 1,
    fill: '#fffafa',
    ink: '#000000',
    text: 'private ' + id,
    size: 20,
    ...options,
  });
  const data = {
    version: 1,
    title: 'private title',
    pages: [
      { id: 'first', name: 'private first' },
      { id: 'draft', name: 'private draft' },
    ],
    shapes: [
      shape('frame', 'private-frame', { text: 'Preview' }),
      shape('text', 'visible', {
        parent: 'private-frame',
        name: 'private name',
        width: 200,
        height: 45,
        text: 'Public headline',
      }),
      shape('frame', 'later', { page: 'draft' }),
      shape('note', 'extra'),
      shape('frame', 'secret', { hidden: true }),
      shape('note', 'child', { parent: 'secret' }),
      shape('comment', 'check'),
      shape('note', 'hidden', { parent: 'private-frame', hidden: true }),
      shape('embed', 'widget', {
        parent: 'private-frame',
        y: 60,
        height: 45,
        text: 'Public total',
        component: 'private-widget',
        props: { description: 'private details' },
      }),
    ],
  };
  await p.locator('input[accept*=".pinraft"]').setInputFiles({
    name: 'privacy.pinraft',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.waitForURL(/#local=/);
  await text(p, 'Public headline').waitFor();
  const show = await save(p, 'public', 'Presentation');
  const raw = readFileSync(show, 'utf8');
  assert.ok(Buffer.byteLength(raw) < 650000, 'The player should not include the collaboration engine');
  const payload = JSON.parse(raw.match(/id="slides">([^<]+)<\/script>/)[1]);
  assert.doesNotMatch(JSON.stringify(payload), /private|comment|widget|draft|extra|hidden/);
  assert.equal(payload.graph.contract, 'pinraft.board/1');
  const q = await page(show);
  await q.getByText('Public headline').waitFor();
  await q.getByText('Public total').waitFor();
  const full = await save(p, 'complete', 'Editable');
  const source = readFileSync(full, 'utf8').match(/id="board">([^<]+)<\/script>/)[1];
  assert.match(Buffer.from(source, 'base64').toString(), /private details/);
  const r = await page(full);
  await text(r, 'private extra').waitFor();
});

test('presentation export requires a frame and plays nested overlays from a real template', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await click(p, 'Board menu');
  await click(p, 'New board');
  await p.waitForURL(/#local=/);
  await click(p, 'Export');
  assert.ok(await action(p, 'Presentation HTML').isDisabled());
  assert.ok(await action(p, 'Editable HTML').isEnabled());
  await p.keyboard.press('Escape');
  await p.locator('input[accept*=".pinraft"]').setInputFiles('examples/print-shop.pinraft');
  await p.locator('.pr-stage').getByText('Choose a size', { exact: false }).first().waitFor();
  const demo = await save(p, 'jetty', 'Presentation');
  const q = await page(demo);
  await link(q, /Choose a size/);
  await link(q, /About the paper/);
  await q.locator('.pr-overlay').nth(1).waitFor();
  await shot(q, 'handoff-jetty');
  await q.keyboard.press('Escape');
  await link(q, /A3/);
  await link(q, /Preview confirmation/);
  await link(q, /Return to the shop/);
  await q.getByRole('button', { name: /Choose a size/ }).waitFor();
});

async function startFromNotes(p) {
  await click(p, 'Board menu');
  await click(p, 'New board');
  await p.waitForURL(/#local=/);
  await p.waitForFunction(
    () => document.querySelector('input[aria-label="Board name"]')?.value === 'Untitled',
  );
  await p.mouse.click(120, 120);
  await p.locator('.pr-root').evaluate((el) => {
    const e = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    e.clipboardData.setData('text/plain', 'Explore trails\nChoose a guide\nGet a ticket');
    el.dispatchEvent(e);
  });
  await p.locator('.pr-note.pr-picked').nth(2).waitFor();
  const notes = await p
    .locator('.pr-note.pr-picked')
    .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
  assert.ok(
    notes.every((a, i) =>
      notes
        .slice(i + 1)
        .every((b) => a.bottom < b.top || b.bottom < a.top || a.right < b.left || b.right < a.left),
    ),
  );
}
test('from notes to a playable flow, undo and an offline handoff with a visible Save a copy action', async (t) => {
  const { page, save, dir } = await setup(t);
  const p = await page();
  await startFromNotes(p);
  await click(p, 'Properties');
  await action(p, 'Create prototype').waitFor();
  await shot(p, 'notes-start');
  await click(p, 'Create prototype');
  const stage = p.locator('.pr-stage');
  await stage.locator('.pr-frame').nth(2).waitFor();
  assert.equal(await stage.locator('.pr-note').count(), 3);
  await click(p, 'Undo');
  await stage.locator('.pr-frame').first().waitFor({ state: 'detached' });
  assert.equal(await stage.locator('.pr-note').count(), 3);
  await click(p, 'Redo');
  await stage.locator('.pr-frame').nth(2).waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await shot(p, 'notes-flow');
  await click(p, 'Present');
  await link(p, /Choose a guide/);
  await link(p, /Get a ticket/);
  await link(p, /Restart$/);
  await link(p, /Choose a guide/);
  await click(p, 'Exit presentation');
  const doc = await save(p, 'draft', 'Editable');
  const q = await page(doc);
  await q.locator('.pr-stage .pr-text').getByText('Choose a guide', { exact: true }).locator('..').dblclick();
  await q.getByLabel('Edit content').fill('Meet your guide');
  await q.getByLabel('Edit content').press('Enter');
  await q.getByText('Unsaved edits', { exact: true }).waitFor();
  const copy = q.waitForEvent('download');
  await click(q, 'Save a copy');
  await q.getByText('Copy requested', { exact: true }).waitFor();
  const saved = await copy;
  const revised = join(dir, 'saved.html');
  await saved.saveAs(revised);
  const r = await page(revised);
  await text(r, 'Meet your guide').waitFor();
  await click(r, 'Export');
  await shot(r, 'notes-options');
  await r.keyboard.press('Escape');
  const show = await save(r, 'revised', 'Presentation');
  const replay = await page(show, true);
  await link(replay, /Choose a guide/);
  await replay.getByText('Meet your guide', { exact: true }).waitFor();
  await shot(replay, 'notes-phone');
});

test('shared prototypes appear and undo together across editors', { skip: !process.env.SYNC }, async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await startFromNotes(p);
  await click(p, 'Share');
  const url = await p.getByLabel('Edit link').inputValue();
  const a = await page(),
    b = await page();
  for (const tab of [a, b]) {
    await tab.goto(url);
    await tab.getByText('Live', { exact: true }).waitFor();
    await tab.locator('.pr-note').nth(2).waitFor();
  }
  await a.mouse.click(110, 110);
  await a.keyboard.press('Control+a');
  await a.locator('.pr-note.pr-picked').nth(2).waitFor();
  await click(a, 'Properties');
  await click(a, 'Create prototype');
  await b.locator('.pr-frame').nth(2).waitFor();
  await click(b, 'Present');
  await link(b, /Choose a guide/);
  await link(b, /Get a ticket/);
  await click(b, 'Exit presentation');
  await click(a, 'Undo');
  await b.locator('.pr-frame').first().waitFor({ state: 'detached' });
  assert.equal(await b.locator('.pr-note').count(), 3);
});

async function openFerry(p) {
  await p.locator('input[accept*=".pinraft"]').setInputFiles('examples/night-ferry.pinraft');
  await p.waitForURL(/#local=/);
  await text(p, 'Departure checks').waitFor();
}
const slideText = (p, label) => p.locator('.pr-play').getByText(label, { exact: true });
const scope = (p) => p.getByLabel('Presentation scope', { exact: true });
const flow = (p) => p.getByLabel('Prototype flow', { exact: true });
async function openStart(p, id) {
  await p.locator('[data-shape="' + id + '"]').click({ position: { x: 6, y: 12 } });
  await click(p, 'Properties');
  return p.getByLabel('Flow name', { exact: true });
}
async function presentation(p, dir, name) {
  const download = p.waitForEvent('download');
  await click(p, 'Presentation HTML');
  const file = join(dir, name + '.html');
  await (await download).saveAs(file);
  const html = readFileSync(file, 'utf8');
  const payload = JSON.parse(html.match(/id="slides">([^<]+)<\/script>/)[1]);
  if (process.env.SHOTS) await (await download).saveAs(join(process.env.SHOTS, name + '.html'));
  return { file, payload };
}

test('named prototype flows preview and export only linked screens, with overlays outside the slide sequence', async (t) => {
  const { page, dir, save } = await setup(t);
  const p = await page();
  await openFerry(p);
  await shot(p, 'ferry');
  await click(p, 'Present');
  assert.equal(await flow(p).inputValue(), 'crossing');
  await slideText(p, 'The last crossing').waitFor();
  await shot(p, 'passenger');
  await link(p, /Show boarding pass/);
  await link(p, /Find the gate/);
  await slideText(p, 'Gate 03').waitFor();
  await shot(p, 'gate');
  await flow(p).selectOption('crew');
  assert.equal(await p.locator('.pr-overlay').count(), 0);
  await slideText(p, 'Departure checks').waitFor();
  await link(p, /Review manifest/);
  await slideText(p, 'Ready to sail').waitFor();
  await shot(p, 'crew');
  await click(p, 'Next');
  await slideText(p, 'Departure checks').waitFor();
  await flow(p).selectOption('');
  await p
    .locator('.pr-play [aria-live]')
    .getByText(/1 \/ 5/)
    .waitFor();
  await click(p, 'Exit presentation');
  await click(p, 'Export');
  assert.equal(await scope(p).inputValue(), 'crossing');
  const summary = p.getByText('3 of 5 frames included', { exact: true });
  await summary.click();
  const names = p.locator('.pr-presentation-export li');
  assert.equal(await names.count(), 3);
  assert.match((await names.allTextContents()).join(' '), /Gate details/);
  await shot(p, 'scope');
  await click(p, 'Preview presentation');
  await slideText(p, 'The last crossing').waitFor();
  assert.equal(await flow(p).count(), 0);
  await click(p, 'Exit presentation');
  await summary.waitFor();
  const passenger = await presentation(p, dir, 'passenger-only');
  assert.equal(passenger.payload.flowOnly, true);
  assert.doesNotMatch(
    JSON.stringify(passenger.payload),
    /flowName|Crew|crew|MANIFEST|Ready to sail|Fuel and radio|Departure checks/,
  );
  assert.equal(passenger.payload.graph.entities.filter((e) => e.type === 'frame').length, 3);
  await scope(p).selectOption('crew');
  await p.getByText('2 of 5 frames included', { exact: true }).waitFor();
  const staff = await presentation(p, dir, 'crew-only');
  assert.doesNotMatch(JSON.stringify(staff.payload), /flowName|Gull Island|boarding pass|Gate 03/);
  const q = await page(passenger.file, true);
  assert.equal(await flow(q).count(), 0);
  await slideText(q, 'The last crossing').waitFor();
  await q.locator('.pr-play').getByRole('button', { name: 'Show boarding pass' }).tap();
  await link(q, /Find the gate/);
  await slideText(q, 'Gate 03').waitFor();
  await shot(q, 'flow-phone');
  await q.keyboard.press('Escape');
  await click(q, 'Next');
  await slideText(q, 'The last crossing').waitFor();
  await q.keyboard.press('End');
  await slideText(q, 'West Pier → Gull Island').waitFor();
  await q.keyboard.press('Home');
  await slideText(q, 'The last crossing').waitFor();
  const r = await page(staff.file);
  await slideText(r, 'Departure checks').waitFor();
  await link(r, /Review manifest/);
  await click(r, 'Restart prototype');
  await slideText(r, 'Departure checks').waitFor();
  await scope(p).selectOption('');
  const full = await presentation(p, dir, 'all-frames');
  assert.equal(full.payload.graph.entities.filter((e) => e.type === 'frame').length, 5);
  assert.equal(full.payload.flowOnly, undefined);
  await p.keyboard.press('Escape');
  const editable = await save(p, 'routes', 'Editable');
  const source = await page(editable);
  await click(source, 'Present');
  await flow(source).selectOption('crew');
  await slideText(source, 'Departure checks').waitFor();
});
test('flow starts can be authored, renamed, removed and restored across offline copies', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await text(p, 'Lake Solana').waitFor();
  const frame = p.locator('.pr-stage .pr-frame').nth(1);
  const id = await frame.getAttribute('data-shape');
  const input = await openStart(p, id);
  await input.fill('Alpine route');
  await input.press('Enter');
  await input.fill('Discard me');
  await input.press('Escape');
  assert.equal(await input.inputValue(), 'Alpine route');
  await input.fill('  徒步路线  ');
  await input.press('Enter');
  assert.equal(await input.inputValue(), '徒步路线');
  await shot(p, 'flow-name');
  await click(p, 'Remove flow start');
  assert.equal(await input.inputValue(), '');
  await click(p, 'Undo');
  assert.equal(await input.inputValue(), '徒步路线');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await text(p, 'Lake Solana').waitFor();
  await click(p, 'Present');
  await slideText(p, 'A day in the Alps').waitFor();
  assert.equal(await flow(p).inputValue(), id);
  await click(p, 'Exit presentation');
  const offline = await page(await save(p, 'route', 'Editable'));
  await click(offline, 'Present');
  await slideText(offline, 'A day in the Alps').waitFor();
  assert.match(await flow(offline).locator('option:checked').innerText(), /徒步路线/);
});
test(
  'a live review follows named flows and a deleted start never expands an open export to the whole page',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await openFerry(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    const edit = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const view = await p.getByLabel('View link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      r = await page();
    for (const client of [a, b]) {
      await client.goto(edit);
      await client.getByText('Live', { exact: true }).waitFor();
    }
    await r.goto(view);
    await r.locator('.pr-viewer').waitFor();
    await click(r, 'Present');
    await flow(r).selectOption('crew');
    await slideText(r, 'Departure checks').waitFor();
    const input = await openStart(a, 'crew');
    const other = await openStart(b, 'crew');
    await other.fill('Local draft');
    await input.fill('Harbor team');
    await input.press('Enter');
    await r.waitForFunction(() =>
      document.querySelector('[aria-label="Prototype flow"]')?.textContent.includes('Harbor team'),
    );
    await other.press('Enter');
    await b.getByText(/The flow changed/).waitFor();
    assert.equal(await other.inputValue(), 'Harbor team');
    await click(b, 'Close properties');
    await click(b, 'Export');
    await scope(b).selectOption('crew');
    await click(b, 'Preview presentation');
    await slideText(b, 'Departure checks').waitFor();
    await input.fill('Final route');
    await input.press('Enter');
    await r.waitForFunction(() =>
      document.querySelector('[aria-label="Prototype flow"]')?.textContent.includes('Final route'),
    );
    await click(b, 'Exit presentation');
    await b.getByText(/Board updated since preview/).waitFor();
    await click(a, 'Close properties');
    await a.keyboard.press('Backspace');
    await b.getByText(/Starting frame unavailable/).waitFor();
    assert.ok(await action(b, 'Presentation HTML').isDisabled());
    assert.ok(await action(b, 'Preview presentation').isDisabled());
    await r.locator('.pr-play').waitFor({ state: 'detached' });
    await click(a, 'Undo');
    await b.getByText('2 of 5 frames included', { exact: true }).waitFor();
    assert.equal(await scope(b).inputValue(), 'crew');
    await click(r, 'Present');
    await flow(r).selectOption('crew');
    await slideText(r, 'Departure checks').waitFor();
  },
);
test(
  'a live flow link opens the requested prototype, keeps full review access and follows revocation',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await openFerry(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    const field = p.getByLabel('View link', { exact: true });
    const base = await field.inputValue();
    const choice = p.getByLabel('Open view at', { exact: true });
    await choice.selectOption('crew');
    assert.equal(await field.inputValue(), base + '&flow=crew');
    await p.getByText(/Viewers can exit the flow/).waitFor();
    if (process.env.SHOTS)
      await p.screenshot({
        path: join(process.env.SHOTS, 'flow-link.png'),
        mask: [p.locator('.dialog input')],
      });
    const viewer = await page();
    await viewer.goto(await field.inputValue());
    await slideText(viewer, 'Departure checks').waitFor();
    assert.equal(await flow(viewer).inputValue(), 'crew');
    await link(viewer, /Review manifest/);
    await slideText(viewer, 'Ready to sail').waitFor();
    await click(viewer, 'Exit presentation');
    await viewer.locator('.pr-viewer img').waitFor();
    assert.equal(await viewer.locator('.pr-stage').count(), 0);
    await viewer.goto(base + '&flow=unknown');
    await viewer.getByText('Flow unavailable').waitFor();
    assert.equal(await viewer.locator('.pr-play').count(), 0);
    await choice.selectOption('crossing');
    await viewer.goto(await field.inputValue());
    await slideText(viewer, 'The last crossing').waitFor();
    await click(p, 'Revoke view link');
    await viewer.getByText('View link unavailable').waitFor();
    assert.equal(await viewer.locator('.pr-play').count(), 0);
    await viewer.reload();
    await viewer.getByText('View link unavailable').waitFor();
  },
);

for (const engine of [firefox, webkit]) {
  test(
    engine.name() + ' exports an isolated flow from a mobile gallery and plays it offline',
    { skip: !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, dir } = await setup(t, engine);
      const p = await page(undefined, true);
      await click(p, 'Board menu');
      await click(p, 'Templates');
      await click(p, 'Preview Night ferry');
      await click(p.locator('.version-canvas'), 'Present');
      await flow(p).selectOption('crew');
      await slideText(p, 'Departure checks').waitFor();
      await click(p, 'Exit presentation');
      await click(p, 'Create board');
      await p.waitForURL(/#local=/);
      await text(p, 'Departure checks').waitFor();
      await click(p, 'Export');
      await scope(p).selectOption('crew');
      await p.getByText('2 of 5 frames included', { exact: true }).waitFor();
      assert.ok(
        await p
          .locator('.pr-export')
          .evaluate(
            (el) => el.scrollWidth === el.clientWidth && el.getBoundingClientRect().right <= innerWidth,
          ),
      );
      await shot(p, engine.name() + '-scope');
      const { file, payload } = await presentation(p, dir, engine.name() + '-crew');
      assert.doesNotMatch(JSON.stringify(payload), /West Pier|Gate 03|Show boarding pass|flowName/);
      assert.deepEqual(
        payload.graph.entities.filter((e) => e.type === 'frame').map((e) => e.properties.text),
        ['01   /   Crew desk', '02   /   Manifest'],
      );
      const q = await page(file, true);
      await q.locator('.pr-play').getByRole('button', { name: 'Review manifest' }).tap();
      await slideText(q, 'Ready to sail').waitFor();
      await click(q, 'Next');
      await slideText(q, 'Departure checks').waitFor();
      await click(q, 'Exit presentation');
      await click(q, 'Play again');
      await slideText(q, 'Departure checks').waitFor();
    },
  );
}

test('an unnamed screen can be exported on its own and full-page playback can still start there', async (t) => {
  const { page, dir } = await setup(t);
  const p = await page();
  await openFerry(p);
  await p.locator('[data-shape="gate"]').click({ position: { x: 6, y: 12 } });
  await click(p, 'Export');
  assert.equal(await scope(p).inputValue(), '');
  const full = await presentation(p, dir, 'gate-first');
  const screen = full.payload.graph.entities.find((e) => e.id === 'shape:' + full.payload.initial);
  assert.equal(screen.properties.text, 'Gate details');
  assert.equal(full.payload.graph.entities.filter((e) => e.type === 'frame').length, 5);
  await scope(p).selectOption('gate');
  await p.getByText('1 of 5 frames included', { exact: true }).waitFor();
  const part = await presentation(p, dir, 'gate-only');
  assert.equal(part.payload.graph.entities.filter((e) => e.type === 'frame').length, 1);
  const q = await page(part.file);
  await slideText(q, 'Gate 03').waitFor();
  await click(q, 'Next');
  await slideText(q, 'Gate 03').waitFor();
  assert.equal(await q.getByRole('button', { name: 'Return to pass' }).count(), 0);
});

async function freezePlayback(p) {
  // Pause only the real player animations, including both sides of a slide.
  await p.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.matches('.pr-screen')) {
        animation.pause();
        animation.currentTime = animation.effect.getTiming().duration / 2;
      }
      return animation;
    };
  });
}
const effects = (p) =>
  p.locator('.pr-play .pr-screen').evaluateAll((nodes) =>
    nodes.flatMap((node) =>
      node.getAnimations().map((anim) => ({
        duration: anim.effect.getTiming().duration,
        easing: anim.effect.getTiming().easing,
        first: anim.effect.getKeyframes()[0].transform,
        active: node.hasAttribute('data-active-screen'),
        leaving: node.hasAttribute('data-leaving'),
        opacity: getComputedStyle(node).opacity,
      })),
    ),
  );
async function finishMotion(p) {
  await p
    .locator('.pr-play .pr-screen')
    .evaluateAll((nodes) => nodes.forEach((node) => node.getAnimations().forEach((a) => a.finish())));
  await p.locator('.pr-play [data-leaving]').waitFor({ state: 'detached' });
}
for (const engine of [chromium, firefox, webkit]) {
  test(
    engine.name() +
      ' transitions animate only pointer navigation and cancel cleanly on back, overlay dismissal and reduced motion',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openFerry(p);
      const demo = await save(p, 'animated', 'Presentation');
      const q = await page(demo);
      await freezePlayback(q);
      await q.emulateMedia({ reducedMotion: 'no-preference' });
      await link(q, /Show boarding pass/);
      const first = await effects(q);
      assert.equal(first.length, 2);
      assert.equal(first.find((e) => e.active).duration, 250);
      assert.ok(first.some((e) => e.leaving));
      assert.equal(await q.locator('[data-leaving]').getAttribute('aria-hidden'), 'true');
      assert.equal(await q.locator('[data-leaving]').evaluate((s) => s.inert), true);
      assert.equal(await q.locator('[data-leaving] [data-hotspot]').count(), 0);
      if (engine === chromium && process.env.SHOTS) {
        for (const [name, point] of [
          ['start', 0.05],
          ['moving', 0.19],
          ['end', 0.9],
        ]) {
          await q
            .locator('.pr-screen')
            .evaluateAll(
              (nodes, point) =>
                nodes.forEach((n) => n.getAnimations().forEach((a) => (a.currentTime = 250 * point))),
              point,
            );
          await q.screenshot({ path: join(process.env.SHOTS, 'motion-' + name + '.png') });
        }
      }
      await click(q, 'Back');
      await slideText(q, 'The last crossing').waitFor();
      assert.equal((await effects(q)).length, 0);
      await q.locator('.pr-play').getByRole('button', { name: 'Show boarding pass' }).press('Enter');
      await slideText(q, 'West Pier → Gull Island').waitFor();
      assert.equal((await effects(q)).length, 0);
      await link(q, /Find the gate/);
      const overlay = await effects(q);
      assert.equal(overlay.length, 1);
      assert.equal(overlay[0].duration, 220);
      assert.ok(Number(overlay[0].opacity) < 1);
      await q.keyboard.press('Escape');
      assert.equal((await effects(q)).length, 0);
      await link(q, /Back to sailings/);
      assert.equal((await effects(q)).length, 2);
      await q.emulateMedia({ reducedMotion: 'reduce' });
      await q.locator('[data-leaving]').waitFor({ state: 'detached' });
      await link(q, /Show boarding pass/);
      await slideText(q, 'West Pier → Gull Island').waitFor();
      assert.equal((await effects(q)).length, 0);
      await link(q, /Find the gate/);
      assert.equal((await effects(q)).length, 0);
      await link(q, /Return to pass/);
      await q.keyboard.press('Home');
      await q.emulateMedia({ reducedMotion: 'no-preference' });
      await link(q, /Show boarding pass/);
      await finishMotion(q);
      await slideText(q, 'West Pier → Gull Island').waitFor();
      assert.equal(await q.locator('.pr-screen').count(), 1);
    },
  );
}

test('transition inspector persists duration and easing, supports undo and includes settings in the editable handoff', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await openFerry(p);
  const open = async () => {
    await text(p, 'Show boarding pass').locator('..').click();
    await click(p, 'Properties');
  };
  await open();
  const select = p.getByLabel('Transition', { exact: true }),
    ms = p.getByLabel('Duration (ms)'),
    easing = p.getByLabel('Easing');
  assert.equal(await select.inputValue(), 'move-left');
  await select.selectOption('fade');
  await easing.selectOption('linear');
  await ms.fill('350');
  await ms.press('Enter');
  await ms.fill('3000');
  await ms.press('Enter');
  assert.equal(await ms.inputValue(), '350');
  await select.selectOption('instant');
  assert.equal(await ms.count(), 0);
  await click(p, 'Undo');
  assert.equal(await select.inputValue(), 'fade');
  assert.equal(await easing.inputValue(), 'linear');
  assert.equal(await ms.inputValue(), '350');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await open();
  assert.equal(await ms.inputValue(), '350');
  await ms.scrollIntoViewIfNeeded();
  await shot(p, 'motion-settings');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const q = await page(await save(p, 'animated-source', 'Editable'));
  await freezePlayback(q);
  await click(q, 'Present');
  await link(q, /Show boarding pass/);
  const [cut] = await effects(q);
  assert.equal(cut.duration, 350);
  assert.equal(cut.easing, 'linear');
  assert.ok(Math.abs(Number(cut.opacity) - 0.5) < 0.02);
  await finishMotion(q);
  await click(q, 'Exit presentation');
});

test(
  'motion settings sync to the live review without making playback a board edit',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await openFerry(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    const a = await page(),
      v = await page();
    await a.goto(await p.getByLabel('Edit link', { exact: true }).inputValue());
    await a.getByText('Live', { exact: true }).waitFor();
    await text(a, 'Show boarding pass').locator('..').click();
    await click(a, 'Properties');
    const ms = a.getByLabel('Duration (ms)');
    await ms.fill('465');
    await ms.press('Enter');
    await a.getByText('Live', { exact: true }).waitFor();
    await v.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    await v.getByText('Live', { exact: true }).waitFor();
    await freezePlayback(v);
    await click(v, 'Present');
    await link(v, /Show boarding pass/);
    assert.equal((await effects(v)).find((e) => e.active).duration, 465);
    await finishMotion(v);
    await click(a, 'Undo');
    assert.equal(await ms.inputValue(), '250');
    await slideText(v, 'West Pier → Gull Island').waitFor();
    await click(v, 'Restart prototype');
    await link(v, /Show boarding pass/);
    assert.equal((await effects(v)).find((e) => e.active).duration, 250);
  },
);

test('animated overlay swaps preserve one layer and clearing an effect restores instant playback', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await p.locator('input[accept*=".pinraft"]').setInputFiles('examples/print-shop.pinraft');
  await p.waitForURL(/#local=/);
  await p
    .locator('.pr-stage .pr-button')
    .filter({ hasText: /A3.*42/ })
    .click();
  await click(p, 'Properties');
  const select = p.getByLabel('Transition', { exact: true });
  await select.selectOption('move-up');
  await select.selectOption('instant');
  assert.equal(await p.getByLabel('Duration (ms)').count(), 0);
  assert.equal(await p.getByLabel('On click', { exact: true }).inputValue(), 'swap');
  await click(p, 'Undo');
  assert.equal(await select.inputValue(), 'move-up');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const q = await page(await save(p, 'swap-motion', 'Presentation'));
  await freezePlayback(q);
  await link(q, /Choose a size/);
  assert.deepEqual(await effects(q), []);
  await link(q, /A3/);
  const active = q.locator('.pr-overlay');
  assert.equal(await active.count(), 1);
  assert.equal((await effects(q)).length, 1);
  await finishMotion(q);
  await link(q, /Change size/);
  await q.locator('.pr-play').getByText('Select a size', { exact: true }).waitFor();
  assert.equal(await active.count(), 1);
  assert.equal((await effects(q)).length, 0);
  await q.keyboard.press('Escape');
  await active.waitFor({ state: 'detached' });
});
