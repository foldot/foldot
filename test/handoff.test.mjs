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
async function selectTool(p, name, touch = false) {
  // A note keeps secondary actions in the expandable selection toolbar.
  const tool = action(p, name);
  const more = action(p, 'More selection tools');
  if (!(await tool.isVisible()) && (await more.isVisible())) {
    if (touch) await more.tap();
    else await more.click();
  }
  if (touch) await tool.tap();
  else await tool.click();
}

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
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'privacy.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.waitForURL(/#local=/);
  await text(p, 'Public headline').waitFor();
  const show = await save(p, 'public', 'Presentation');
  const raw = readFileSync(show, 'utf8');
  assert.ok(Buffer.byteLength(raw) < 650000, 'The player should not include the collaboration engine');
  const css = raw.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.match(css, /\.pr-screen-finder/);
  assert.doesNotMatch(css, /\.pr-(frame-step|frame-move|quick-choices|inspector|bulk|layout-grids)\b/);
  const payload = JSON.parse(raw.match(/id="slides">([^<]+)<\/script>/)[1]);
  assert.doesNotMatch(JSON.stringify(payload), /private|comment|widget|draft|extra|hidden/);
  assert.equal(payload.graph.contract, 'foldot.board/1');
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
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/print-shop.foldot');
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
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/night-ferry.foldot');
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
      if (this.matches('.pr-screen, .pr-screen *')) {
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
    .evaluateAll((nodes) =>
      nodes.forEach((node) => node.getAnimations({ subtree: true }).forEach((a) => a.finish())),
    );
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
    const connected = v.waitForEvent('websocket');
    await v.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    const review = await connected;
    await v.getByText('Live', { exact: true }).waitFor();
    await freezePlayback(v);
    await click(v, 'Present');
    await link(v, /Show boarding pass/);
    assert.equal((await effects(v)).find((e) => e.active).duration, 465);
    await finishMotion(v);
    // The local input changes before the review receives the updated graph.
    const updated = review.waitForEvent('framereceived');
    await click(a, 'Undo');
    assert.equal(await ms.inputValue(), '250');
    await updated;
    await slideText(v, 'West Pier → Gull Island').waitFor();
    await click(v, 'Restart prototype');
    await link(v, /Show boarding pass/);
    assert.equal((await effects(v)).find((e) => e.active).duration, 250);
  },
);

test('animated overlay swaps preserve one layer and clearing an effect restores instant playback', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/print-shop.foldot');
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

async function solstice(p) {
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/observatory.foldot');
  await p.waitForURL(/#local=/);
  await text(p, 'A sky full of stars').nth(1).waitFor();
}
const skyControls = (p) => p.locator('[data-active-screen] .pr-ellipse').first();
const smartState = (p) =>
  skyControls(p).evaluate((el) => {
    const rect = el.getBoundingClientRect(),
      style = getComputedStyle(el);
    const scope = el.closest('[data-active-screen]');
    const transform = getComputedStyle(scope.querySelectorAll('.pr-rect')[5]).transform;
    return {
      x: rect.x + rect.width / 2,
      width: rect.width,
      color: style.backgroundColor,
      angle: Math.atan2(new DOMMatrixReadOnly(transform).b, new DOMMatrixReadOnly(transform).a),
      animations: el.getAnimations().map((anim) => anim.effect.getTiming().duration),
      wires: scope.querySelectorAll('[data-hotspot]').length,
    };
  });
async function animateTime(p, t) {
  await p.locator('.pr-play').evaluate((el, time) => {
    for (const animation of el.getAnimations({ subtree: true })) animation.currentTime = time;
  }, t);
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' smart layers interpolate real positions, scale, rotation and colors across an offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await solstice(p);
      const out = await save(p, 'smart', 'Presentation');
      const payload = JSON.parse(readFileSync(out, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(payload), /Telescope|Planet|Lens|screen-0|object-2/);
      assert.ok(Object.keys(payload.layerKeys).length > 20);
      const q = await page(out, engine !== chromium);
      await q.emulateMedia({ reducedMotion: 'no-preference' });
      await freezePlayback(q);
      const start = await smartState(q);
      const capture = async (name) => {
        if (process.env.SHOTS)
          await q.screenshot({ path: join(process.env.SHOTS, engine.name() + '-smart-' + name + '.png') });
      };
      await capture('day');
      const trigger = q.getByRole('button', { name: /View midnight/ });
      if (engine === chromium) await trigger.click();
      else await trigger.tap();
      await animateTime(q, 275);
      const middle = await smartState(q);
      await capture('middle');
      assert.deepEqual(middle.animations, [550]);
      assert.equal(middle.wires, 1);
      assert.equal(await q.locator('[data-leaving] .pr-ellipse').count(), 0);
      await animateTime(q, 0);
      const initial = await smartState(q);
      assert.ok(Math.abs(start.x - initial.x) < 1, JSON.stringify({ start, initial }));
      assert.ok(Math.abs(start.width - initial.width) < 1);
      assert.equal(start.color, initial.color);
      await finishMotion(q);
      const end = await smartState(q);
      await capture('night');
      assert.ok(Math.abs(middle.x - (start.x + end.x) / 2) < 1, JSON.stringify({ start, middle, end }));
      assert.ok(Math.abs(middle.width - (start.width + end.width) / 2) < 1);
      assert.ok(
        start.angle < 0 && end.angle > 0 && Math.abs(middle.angle - (start.angle + end.angle) / 2) < 0.02,
        JSON.stringify({ start, middle, end }),
      );
      assert.notEqual(middle.color, start.color);
      assert.notEqual(middle.color, end.color);
      await link(q, /View daylight/);
      await animateTime(q, 220);
      const partial = await smartState(q);
      await link(q, /View midnight/);
      await animateTime(q, 0);
      const interrupted = await smartState(q);
      assert.ok(Math.abs(partial.x - interrupted.x) < 1, JSON.stringify({ partial, interrupted }));
      await q.emulateMedia({ reducedMotion: 'reduce' });
      await q.locator('[data-leaving]').waitFor({ state: 'detached' });
      assert.deepEqual((await smartState(q)).animations, []);
      await link(q, /View daylight/);
      assert.deepEqual((await smartState(q)).animations, []);
      await q.emulateMedia({ reducedMotion: 'no-preference' });
      await trigger.press('Enter');
      assert.deepEqual((await smartState(q)).animations, []);
      await q.getByRole('button', { name: /View daylight/ }).waitFor();
    },
  );
}

test('smart animate matches can be inspected and checked before downloading', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await solstice(p);
  await p.locator('.pr-stage .pr-button').first().click();
  await click(p, 'Properties');
  const mode = p.getByLabel('Transition', { exact: true });
  assert.equal(await mode.inputValue(), 'smart');
  const list = p.locator('.pr-matches');
  await list.locator('summary').click();
  assert.ok((await list.locator('li').count()) > 20);
  await list.getByText('Planet', { exact: false }).first().waitFor();
  await list.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await shot(p, 'smart-settings');
  await mode.selectOption('fade');
  assert.equal(await list.count(), 0);
  await click(p, 'Undo');
  assert.equal(await mode.inputValue(), 'smart');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  await click(p, 'Export');
  await click(p, 'Preview presentation');
  await freezePlayback(p);
  await link(p, /View midnight/);
  assert.deepEqual((await smartState(p)).animations, [550]);
  await click(p, 'Back');
  assert.deepEqual((await smartState(p)).animations, []);
  await link(p, /View midnight/);
  await p.setViewportSize({ width: 720, height: 620 });
  await p.locator('[data-leaving]').waitFor({ state: 'detached' });
  assert.deepEqual((await smartState(p)).animations, []);
  await p.getByRole('button', { name: /View daylight/ }).waitFor();
});

test('create linked screen builds both directions in one undo step and opens a matched destination for editing', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  const common = {
    x: 0,
    y: 0,
    width: 400,
    height: 320,
    angle: 0,
    z: 1,
    fill: '#fff6e3',
    ink: '#073233',
    size: 18,
    text: '',
  };
  const items = [
    { ...common, id: 'start', kind: 'frame', text: 'Choose a size', flowName: 'Configure' },
    {
      ...common,
      id: 'dot',
      kind: 'ellipse',
      parent: 'start',
      width: 80,
      height: 80,
      x: 42,
      y: 40,
      z: 2,
      fill: '#087865',
    },
    {
      ...common,
      id: 'trigger',
      kind: 'button',
      parent: 'start',
      x: 32,
      y: 225,
      width: 336,
      height: 58,
      z: 3,
      text: 'Change size',
      ink: '#ffffff',
      fill: '#193e5d',
    },
  ];
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'one.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Studio', shapes: items })),
  });
  await p.waitForURL(/#local=/);
  const trigger = p.locator('[data-shape="trigger"]');
  await trigger.click();
  await click(p, 'Properties');
  await action(p, 'Create linked screen').scrollIntoViewIfNeeded();
  await shot(p, 'link-copy');
  await click(p, 'Create linked screen');
  const frames = p.locator('.pr-stage .pr-frame');
  await frames.nth(1).waitFor();
  await click(p, 'Undo');
  assert.equal(await frames.count(), 1);
  await click(p, 'Redo');
  await frames.nth(1).waitFor();
  await p.keyboard.press('Escape');
  await trigger.click();
  await click(p, 'Properties');
  const list = p.locator('.pr-matches');
  await list.getByText('2 matched layers').click();
  await click(list, 'Show destination layer Ellipse 1 ellipse ↗');
  const selected = p.locator('.pr-stage .pr-ellipse.pr-picked');
  assert.notEqual(await selected.getAttribute('data-shape'), 'dot');
  const label = p.getByLabel('Layer name', { exact: true });
  assert.equal(await label.inputValue(), 'Ellipse 1');
  await label.fill('Discard');
  await label.press('Escape');
  assert.equal(await label.inputValue(), 'Ellipse 1');
  const x = p.getByLabel('X', { exact: true });
  await x.fill('240');
  await x.press('Enter');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const doc = await save(p, 'linked-source', 'Editable');
  const q = await page(doc);
  await freezePlayback(q);
  await click(q, 'Present');
  const dot = skyControls(q);
  const initial = await dot.boundingBox();
  await link(q, /Change size/);
  const middle = await dot.boundingBox();
  await finishMotion(q);
  const final = await dot.boundingBox();
  assert.ok(final.x > initial.x + 100);
  assert.ok(Math.abs((initial.x + final.x) / 2 - middle.x) < 1);
  await link(q, /Change size/);
  await finishMotion(q);
  assert.ok(Math.abs((await dot.boundingBox()).x - initial.x) < 1);
});

test(
  'collaborators preserve a remote layer rename, update match counts and animate in a live viewer',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await solstice(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    const edit = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      viewer = await page();
    const layer = (p) => p.getByLabel('Layer name', { exact: true });
    for (const tab of [a, b]) {
      await tab.goto(edit);
      await tab.getByText('Live', { exact: true }).waitFor();
      await tab.locator('[data-shape="object-3"]').click({ position: { x: 28, y: 14 } });
      await click(tab, 'Properties');
      assert.equal(await layer(tab).inputValue(), 'Planet');
    }
    await layer(b).fill('Unsaved');
    await layer(a).fill('Orbit');
    await layer(a).press('Enter');
    await click(a, 'Close properties');
    await a.keyboard.press('Escape');
    await a.locator('.pr-stage .pr-button').first().click();
    await click(a, 'Properties');
    await a.getByText('24 matched layers').waitFor();
    await viewer.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    await viewer.getByText('Live', { exact: true }).waitFor();
    await layer(b).press('Enter');
    await b.getByText(/The layer changed/).waitFor();
    assert.equal(await layer(b).inputValue(), 'Orbit');
    await click(a, 'Undo');
    await a.getByText('25 matched layers').waitFor();
    await b.waitForFunction(() => document.querySelector('[aria-label="Layer name"]').value === 'Planet');
    await freezePlayback(viewer);
    await click(viewer, 'Present');
    await link(viewer, /View midnight/);
    assert.deepEqual((await smartState(viewer)).animations, [550]);
    await finishMotion(viewer);
    await slideText(viewer, 'A sky full of stars').waitFor();
    assert.equal(await viewer.locator('.pr-stage').count(), 0);
  },
);

async function openPulp(p) {
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/pulp.foldot');
  await p.waitForURL(/#local=/);
  await text(p, 'Find my counter').waitFor();
}
async function inspectCounter(p) {
  await p.locator('.pr-stage .pr-button').filter({ hasText: 'Find my counter' }).click();
  await click(p, 'Properties');
  await p.locator('.pr-variables summary').click();
}
const variableField = (p, label) =>
  p.getByLabel(label, { exact: true }).or(p.getByRole('combobox', { name: label, exact: true }));
test('prototype variables can be created, assigned, compared, removed and restored before offline handoff', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Preview Pulp juice bar');
  await click(p.locator('.version-canvas'), 'Present');
  await link(p, /Berry/);
  await link(p, /Find my counter/);
  await slideText(p, 'Counter B').waitFor();
  await click(p, 'Exit presentation');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  await text(p, 'Find my counter').waitFor();
  await shot(p, 'pulp');
  await inspectCounter(p);
  const field = (label) => variableField(p, label);
  const choose = (label, value) => field(label).selectOption(value);
  const edit = async (label, value) => {
    await field(label).fill(value);
    await field(label).press('Enter');
  };
  assert.equal(await field('Branch on').inputValue(), 'flavor');
  assert.equal(await field('Otherwise').inputValue(), 'pink');
  await field('Compare').scrollIntoViewIfNeeded();
  await shot(p, 'pulp-inspector');
  await click(p, 'New variable');
  await field('Variable name').fill('Basket');
  await choose('Variable type', 'number');
  await field('Initial value').fill('3');
  await click(p, 'Create variable');
  await click(p, 'Edit Basket');
  await field('Variable name').fill('Items');
  await field('Initial value').fill('4');
  await click(p, 'Save variable');
  await choose('Set on click', { label: 'Items' });
  await choose('Operation', 'add');
  await edit('Amount', '2');
  await choose('Branch on', { label: 'Items' });
  await choose('Compare', 'gte');
  await edit('Test value', '6');
  await choose('Otherwise', 'menu');
  await choose('Otherwise', 'pink');
  await field('Compare').scrollIntoViewIfNeeded();
  await shot(p, 'pulp-rule');
  await click(p, 'Remove Items');
  await p.locator('.pr-variables').getByRole('button', { name: 'Remove', exact: true }).click();
  assert.equal(await field('Branch on').count(), 0);
  await click(p, 'Close properties');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Escape');
  const copy = await page(await save(p, 'counter', 'Editable'));
  await inspectCounter(copy);
  assert.equal(await variableField(copy, 'Amount').inputValue(), '2');
  assert.equal(await variableField(copy, 'Compare').inputValue(), 'gte');
  assert.equal(await variableField(copy, 'Test value').inputValue(), '6');
  await click(copy, 'Close properties');
  await copy.keyboard.press('Escape');
  await click(copy, 'Present');
  await link(copy, /Berry/);
  await link(copy, /Find my counter/);
  await slideText(copy, 'Counter A').waitFor();
});
for (const engine of [chromium, firefox, webkit]) {
  test(
    engine.name() + ' plays prototype variables offline, branches from shared screens and resets choices',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openPulp(p);
      const copy = await page(await save(p, 'order', 'Editable'));
      await click(copy, 'Present');
      await link(copy, /Berry/);
      await slideText(copy, 'Berry').waitFor();
      await link(copy, /\+ 1/);
      await slideText(copy, '2').waitFor();
      await link(copy, /Reset/);
      await slideText(copy, '1').waitFor();
      await click(copy, 'Exit presentation');
      await click(copy, 'Export');
      await scope(copy).selectOption('menu');
      const { file, payload } = await presentation(copy, dir, 'juice-' + engine.name());
      assert.equal(payload.flowOnly, true);
      assert.equal(payload.graph.entities.filter((e) => e.type === 'variable').length, 3);
      assert.equal(payload.graph.entities.filter((e) => e.type === 'frame').length, 4);
      assert.doesNotMatch(
        JSON.stringify(payload),
        /Serve cold|variable:flavor|variable:quantity|variable:cold|shape:juice-/,
      );
      const q = await page(file, true);
      const capture = async (name) => {
        if (engine === chromium) await shot(q, name);
      };
      await slideText(q, 'Pick a juice').waitFor();
      await capture('pulp-menu');
      await q.locator('.pr-play').getByRole('button', { name: 'Berry' }).tap();
      await link(q, /\+ 1/);
      await link(q, /Toggle/);
      await slideText(q, 'Yes').waitFor();
      await slideText(q, '2').waitFor();
      await capture('pulp-order');
      await link(q, /Find my counter/);
      await slideText(q, 'Counter B').waitFor();
      await slideText(q, 'Yes').waitFor();
      await slideText(q, '2').waitFor();
      await capture('pulp-berry');
      await link(q, /Edit order/);
      await slideText(q, 'Berry').waitFor();
      await slideText(q, '2').waitFor();
      await click(q, 'Restart prototype');
      await link(q, /Citrus/);
      await slideText(q, '1').waitFor();
      await slideText(q, 'No').waitFor();
      await link(q, /Find my counter/);
      await slideText(q, 'Counter A').waitFor();
      await capture('pulp-citrus');
    },
  );
}

test(
  'two reviewers retain independent prototype variables in one live room until revocation',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await openPulp(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    await p.getByLabel('Open view at', { exact: true }).selectOption('menu');
    const address = await p.getByLabel('View link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    await Promise.all([a.goto(address), b.goto(address)]);
    await link(a, /Berry/);
    await link(a, /\+ 1/);
    await link(a, /Toggle/);
    await link(b, /Citrus/);
    await link(b, /Find my counter/);
    await slideText(b, 'Counter A').waitFor();
    await slideText(b, '1').waitFor();
    await slideText(b, 'No').waitFor();
    await link(a, /Find my counter/);
    await slideText(a, 'Counter B').waitFor();
    await slideText(a, '2').waitFor();
    await slideText(a, 'Yes').waitFor();
    await click(p, 'Revoke view link');
    for (const v of [a, b]) await v.getByText('View link unavailable').waitFor();
  },
);

test('hiding either conditional destination disables the hotspot in the editor and exported player', async (t) => {
  const { page, save } = await setup(t);
  for (const hidden of ['pink', 'orange']) {
    const p = await page();
    const graph = JSON.parse(readFileSync('examples/pulp.foldot', 'utf8'));
    graph.entities.find((e) => e.id === 'shape:' + hidden).properties.hidden = true;
    const trigger = graph.entities.find((e) => e.properties.condition);
    trigger.properties.assignment = { op: 'set', value: 'Citrus' };
    graph.relations.push({ kind: 'assignVariable', from: trigger.id, target: 'variable:flavor' });
    await p.locator('input[accept*=".foldot"]').setInputFiles({
      name: 'hidden.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
    await p.waitForURL(/#local=/);
    await text(p, 'Pick a juice').waitFor();
    const file = await save(p, hidden, 'Presentation');
    const raw = readFileSync(file, 'utf8');
    assert.doesNotMatch(raw, hidden === 'pink' ? /Counter B/ : /Counter A/);
    const offline = await page(file);
    await click(p, 'Present');
    for (const viewer of [p, offline]) {
      await link(viewer, /Berry/);
      await slideText(viewer, 'Find my counter').waitFor();
      assert.equal(await viewer.getByRole('button', { name: 'Find my counter' }).count(), 0);
      await slideText(viewer, 'Find my counter').click();
      await slideText(viewer, 'Berry').waitFor();
    }
  }
});

test('drag the dashed branch to a different frame, undo and export both destinations to SVG', async (t) => {
  const { page, dir } = await setup(t);
  const p = await page();
  await openPulp(p);
  await click(p, 'Export');
  const download = p.waitForEvent('download');
  await click(p, 'Export SVG');
  const file = join(dir, 'pulp.svg');
  await (await download).saveAs(file);
  const svg = readFileSync(file, 'utf8');
  assert.equal(svg.match(/marker-end="url\(#arrow\)"/g)?.length, 4);
  assert.equal(svg.match(/stroke-dasharray="7 5"/g)?.length, 1);
  assert.doesNotMatch(svg, /Serve cold|variable:flavor/);
  await p.keyboard.press('Escape');
  await p.locator('.pr-stage .pr-button').filter({ hasText: 'Find my counter' }).click();
  const path = p.locator('[data-otherwise]'),
    handle = p.locator('[data-anchor="otherwise"]');
  const before = await path.getAttribute('d');
  await handle.waitFor();
  await shot(p, 'pulp-anchors');
  const target = await p.locator('[data-shape="menu"]').boundingBox();
  const start = await handle.boundingBox();
  await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await p.mouse.down();
  await p.mouse.move(target.x + 22, target.y + 18, { steps: 10 });
  await p.mouse.up();
  assert.notEqual(await path.getAttribute('d'), before);
  await click(p, 'Properties');
  await p.locator('.pr-variables summary').click();
  assert.equal(await variableField(p, 'Otherwise').inputValue(), 'menu');
  assert.equal(await variableField(p, 'Destination').inputValue(), 'orange');
  await click(p, 'Undo');
  assert.equal(await path.getAttribute('d'), before);
  assert.equal(await variableField(p, 'Otherwise').inputValue(), 'pink');
});

const palette = (p) => p.locator('.pr-selection-colors');
const paintInput = (p, hex) => palette(p).getByLabel('Replace color ' + hex, { exact: true });
const paintFrame = (p, id = 'menu') => p.locator('[data-shape="' + id + '"]');
const background = (layer) => layer.evaluate((el) => el.style.backgroundColor);
async function openPalette(p, id = 'menu') {
  await paintFrame(p, id).click({ position: { x: 8, y: 12 } });
  await click(p, 'Properties');
  await palette(p).locator('summary').click();
  await palette(p).locator('.pr-palette-row').first().waitFor();
}
for (const engine of [chromium, firefox, webkit]) {
  test(
    engine.name() +
      ' selection colors preview, cancel, apply in one step and survive editable and presentation HTML',
    { skip: engine !== chromium && !process.env.COMPAT },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openPulp(p);
      await openPalette(p);
      const original = 'rgb(146, 36, 83)',
        revised = 'rgb(88, 52, 164)';
      const flavor = paintFrame(p, 'juice-24');
      const filter = palette(p).getByLabel('Filter selection colors');
      if (await filter.count()) await filter.fill('922');
      const berry = paintInput(p, '#922453');
      await berry.fill('nothex');
      assert.equal(await action(p, 'Apply colors').isDisabled(), true);
      assert.equal(await background(flavor), original);
      await berry.fill('#5834A4');
      assert.equal(await background(flavor), revised);
      assert.equal(await action(p, 'Undo').isDisabled(), true);
      await click(p, 'Cancel');
      assert.equal(await background(flavor), original);
      await berry.fill('5834a4');
      await berry.press('Escape');
      assert.equal(await background(flavor), original);
      assert.equal(await palette(p).getAttribute('open'), '');
      await berry.fill('5834a4');
      if (await filter.count()) await filter.fill('');
      await palette(p).getByLabel('Pick color #FFB741', { exact: true }).fill('#82dfab');
      await click(p, 'Show original colors');
      assert.equal(await background(flavor), original);
      await palette(p).getByText('Showing original colors').waitFor();
      await click(p, 'Show original colors');
      assert.equal(await background(flavor), revised);
      await action(p, 'Apply colors').scrollIntoViewIfNeeded();
      if (engine === chromium) await shot(p, 'pulp-palette');
      assert.equal(await background(paintFrame(p, 'juice-23')), 'rgb(130, 223, 171)');
      assert.equal(await background(paintFrame(p, 'orange')), 'rgb(255, 183, 65)');
      await click(p, 'Apply colors');
      assert.equal(await background(flavor), revised);
      await click(p, 'Undo');
      assert.equal(await background(flavor), original);
      assert.equal(await background(paintFrame(p, 'juice-23')), 'rgb(255, 183, 65)');
      await click(p, 'Redo');
      assert.equal(await background(flavor), revised);
      await click(p, 'Close properties');
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'colors', 'Editable'));
      assert.equal(await background(paintFrame(copy, 'juice-24')), revised);
      const view = await page(await save(copy, 'colors-review', 'Presentation'), true);
      const button = view.locator('.pr-play').getByRole('button', { name: 'Berry', exact: true });
      assert.equal(await background(button), revised);
      await button.tap();
      await link(view, /Find my counter/);
      await slideText(view, 'Counter B').waitFor();
    },
  );
}

test('selection colors respect the active mode and let the user target matching layers', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/observatory.foldot');
  await p.waitForURL(/#local=/);
  await openPalette(p, 'screen-1');
  const panel = palette(p);
  await panel.getByLabel('Filter selection colors').fill('fff2');
  const field = paintInput(p, '#FFF2C8');
  await field.fill('#f7b3ff');
  await panel.getByText('Changed colors detach from shared styles.').waitFor();
  await shot(p, 'mode-replace');
  await click(p, 'Apply colors');
  const mode = p.getByLabel('Mode color Heading', { exact: true });
  assert.equal(await mode.inputValue(), '#fff2c8');
  const colors = async () =>
    text(p, 'A sky full of stars')
      .locator('..')
      .evaluateAll((nodes) => nodes.map((el) => el.style.color));
  assert.deepEqual(await colors(), ['rgb(23, 45, 72)', 'rgb(247, 179, 255)']);
  await click(p, 'Undo');
  assert.deepEqual(await colors(), ['rgb(23, 45, 72)', 'rgb(255, 242, 200)']);
  await panel.getByLabel('Filter selection colors').fill('B0C9');
  await click(p, 'Select 2 layers using #B0C9DB');
  assert.equal(await p.locator('.pr-picked.pr-text').count(), 2);
});

test(
  'selection colors keep drafts local and reject a conflicting paint while both clients are live',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await openPulp(p);
    await click(p, 'Share');
    const url = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const q of [a, b]) {
      await q.goto(url);
      await q.getByText('Live', { exact: true }).waitFor();
      await openPalette(q);
    }
    const input = (q) => paintInput(q, '#922453');
    await input(a).fill('113355');
    assert.equal(await background(paintFrame(b, 'juice-24')), 'rgb(146, 36, 83)');
    await input(b).fill('6655bb');
    await click(b, 'Apply colors');
    await palette(a)
      .getByText(/Colors changed/)
      .waitFor();
    assert.equal(await action(a, 'Apply colors').isDisabled(), true);
    await click(a, 'Cancel');
    assert.equal(await background(paintFrame(a, 'juice-24')), 'rgb(102, 85, 187)');
    await click(b, 'Undo');
    await input(a).waitFor();
    await input(a).fill('113355');
    await click(a, 'Apply colors');
    await paintInput(b, '#113355').waitFor();
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    assert.equal(await background(paintFrame(b, 'juice-24')), 'rgb(17, 51, 85)');
  },
);

test('selection colors create a named style across matching layers without touching the rest of the board', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await openPulp(p);
  await openPalette(p);
  await click(p, 'Create style from #922453');
  const field = p.getByLabel('New selection color name');
  await field.fill('Blackberries');
  await shot(p, 'color-name');
  await field.press('Enter');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  await paintFrame(p, 'juice-24').click();
  await click(p, 'Properties');
  const color = p.getByLabel('Color style', { exact: true });
  assert.equal(await color.evaluate((e) => e.selectedOptions[0].textContent), 'Blackberries');
  await p.getByLabel('Fill', { exact: true }).fill('#273889');
  assert.equal(await background(paintFrame(p, 'juice-13')), 'rgb(39, 56, 137)');
  assert.equal(await background(paintFrame(p, 'juice-64')), 'rgb(146, 36, 83)');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const q = await page(await save(p, 'color-style', 'Editable'));
  await paintFrame(q, 'juice-24').click();
  await click(q, 'Properties');
  assert.equal(
    await q.getByLabel('Color style', { exact: true }).evaluate((e) => e.selectedOptions[0].textContent),
    'Blackberries',
  );
});

test('selection colors preview stays out of saved files and closing the panel discards it', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await openPulp(p);
  const copy = await page(await save(p, 'color-draft', 'Editable'));
  await openPalette(copy);
  const field = paintInput(copy, '#922453');
  await field.fill('#1155AA');
  assert.equal(await background(paintFrame(copy, 'juice-24')), 'rgb(17, 85, 170)');
  const file = await save(copy, 'color-uncommitted');
  const before = await page(file);
  assert.equal(await background(paintFrame(before, 'juice-24')), 'rgb(146, 36, 83)');
  await click(copy, 'Close properties');
  assert.equal(await background(paintFrame(copy, 'juice-24')), 'rgb(146, 36, 83)');
});

test('selection colors include only the selected siblings even when their frame shares the same swatch', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openPulp(p);
  const item = (id) => paintFrame(p, id);
  await item('juice-23').click();
  await item('juice-24').click({ modifiers: ['Shift'] });
  await click(p, 'Properties');
  await palette(p).locator('summary').click();
  await paintInput(p, '#FFB741').fill('922453');
  await paintInput(p, '#922453').fill('ffb741');
  await click(p, 'Apply colors');
  assert.equal(await background(item('juice-23')), 'rgb(146, 36, 83)');
  assert.equal(await background(item('juice-24')), 'rgb(255, 183, 65)');
  assert.equal(await background(item('juice-13')), 'rgb(146, 36, 83)');
  await click(p, 'Undo');
  assert.equal(await background(item('juice-23')), 'rgb(255, 183, 65)');
  assert.equal(await background(item('juice-24')), 'rgb(146, 36, 83)');
});

async function checkPhoneInspector(p) {
  const root = p.locator('.pr-root[data-single-pane]');
  const panel = root.locator('.pr-sidebar .pr-inspector');
  await panel.waitFor();
  assert.equal(await root.locator('.pr-canvas-pane').evaluate((el) => el.inert), true);
  assert.deepEqual(await root.locator('.pr-sidebar').boundingBox(), await root.boundingBox());
  const box = await panel.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.height > 740);
}

test('selection colors use the full phone inspector and restore the viewport', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openPulp(p);
  const menu = paintFrame(p, 'menu');
  const before = await menu.boundingBox();
  await menu.tap({ position: { x: 7, y: 10 } });
  await action(p, 'Properties').tap();
  await palette(p).locator('summary').tap();
  await checkPhoneInspector(p);
  const input = paintInput(p, '#922453');
  await input.fill('452297');
  await action(p, 'Apply colors').scrollIntoViewIfNeeded();
  assert.equal(await background(paintFrame(p, 'juice-24')), 'rgb(69, 34, 151)');
  await shot(p, 'color-dock');
  await action(p, 'Show original colors').tap();
  assert.equal(await background(paintFrame(p, 'juice-24')), 'rgb(146, 36, 83)');
  await action(p, 'Apply colors').tap();
  await action(p, 'Close properties').tap();
  await p.locator('[data-single-pane]').waitFor({ state: 'detached' });
  assert.equal(await p.locator('.pr-canvas-pane').evaluate((el) => el.inert), false);
  assert.equal(await background(paintFrame(p, 'juice-24')), 'rgb(69, 34, 151)');
  assert.deepEqual(await menu.boundingBox(), before);
});

test(
  'selection colors create a single live style, sync its linked fills, and undo only that writer’s update',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const p = await page();
    await openPulp(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    const edit = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      viewer = await page();
    await a.goto(edit);
    await b.goto(edit);
    for (const q of [a, b]) await q.getByText('Live', { exact: true }).waitFor();
    await viewer.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    await viewer.locator('.pr-viewer img').waitFor();
    await openPalette(a);
    await click(a, 'Create style from #922453');
    await a.getByLabel('New selection color name').fill('Berry group');
    await click(a, 'Create style');
    await paintFrame(b, 'juice-24').click();
    await click(b, 'Properties');
    await b.waitForFunction(
      () =>
        document.querySelector('[aria-label="Color style"]')?.selectedOptions[0]?.textContent ===
        'Berry group',
    );
    await b.getByLabel('Fill', { exact: true }).fill('#443388');
    const wait = async (color) =>
      viewer.waitForFunction(
        (c) =>
          decodeURIComponent(document.querySelector('.pr-viewer img').src).split('fill="' + c + '"')
            .length === 3,
        color,
      );
    await wait('#443388');
    assert.equal(await background(paintFrame(a, 'juice-13')), 'rgb(68, 51, 136)');
    await click(b, 'Undo');
    await viewer.waitForFunction(
      () => !decodeURIComponent(document.querySelector('.pr-viewer img').src).includes('#443388'),
    );
    assert.equal(
      await b.getByLabel('Color style', { exact: true }).evaluate((el) => el.selectedOptions[0].textContent),
      'Berry group',
    );
    await click(a, 'Undo');
    // The second writer has edited the palette entry. Undo the initial link
    // without deleting their style from the board.
    await b.waitForFunction(
      () =>
        document.querySelector('[aria-label="Color style"]')?.selectedOptions[0]?.textContent ===
        'Independent',
    );
    assert.equal(
      await b.locator('[aria-label="Color style"] option').filter({ hasText: 'Berry group' }).count(),
      1,
    );
    assert.equal(await background(paintFrame(b, 'juice-24')), 'rgb(146, 36, 83)');
    await click(p, 'Revoke view link');
    await viewer.getByText('View link unavailable').waitFor();
  },
);

test('selection colors in Seed swap preview both posters and keep the original through undo', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Preview Seed swap');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  await text(p, 'Seed Swap').nth(1).waitFor();
  await shot(p, 'seed-swap');
  await openPalette(p, 'day');
  const group = palette(p);
  assert.equal(await group.locator('.pr-palette-row').count(), 5);
  await paintInput(p, '#EB5732').fill('b11f5b');
  await paintInput(p, '#FFCB36').fill('ffa78b');
  await paintInput(p, '#237752').fill('19726d');
  await group.getByText('Previewing 15 layers').waitFor();
  const right = await paintFrame(p, 'dusk').boundingBox();
  assert.ok(right.x + right.width < (await p.locator('.pr-inspector').boundingBox()).x);
  await shot(p, 'poster-colors');
  await click(p, 'Apply colors');
  const count = async (color) =>
    p
      .locator('.pr-stage .pr-ellipse')
      .evaluateAll((els, c) => els.filter((e) => e.style.backgroundColor === c).length, color);
  assert.equal(await count('rgb(177, 31, 91)'), 10);
  assert.equal(await count('rgb(251, 145, 174)'), 10);
  await click(p, 'Undo');
  assert.equal(await count('rgb(235, 87, 50)'), 10);
  await click(p, 'Redo');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const replay = await page(await save(p, 'posters', 'Presentation'), true);
  await slideText(replay, 'Seed Swap').waitFor();
  for (const label of ['Seed Swap', 'BRING A PACKET    /    TAKE A PACKET', 'June 14']) {
    const box = slideText(replay, label).locator('..');
    assert.ok(await box.evaluate((e) => e.scrollHeight <= e.clientHeight + 1));
  }
  await click(replay, 'Next');
  await slideText(replay, 'Seed Swap').waitFor();
});

async function recordStore(p) {
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/side-a.foldot');
  await p.waitForURL(/#local=/);
  await text(p, 'Check shipping').waitFor();
}
async function inspectRules(p, label) {
  await p.locator('.pr-stage .pr-button').filter({ hasText: label }).click();
  await click(p, 'Properties');
  await p.locator('.pr-variables summary').click();
}
const ruleField = (p, label) => p.locator('.pr-variables').getByLabel(label, { exact: true });
for (const engine of [chromium, firefox, webkit]) {
  test(
    engine.name() + ' ordered actions and all conditions play after offline handoff, reset and restart',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await recordStore(p);
      const q = await page(await save(p, 'records', 'Editable'));
      await click(q, 'Export');
      await scope(q).selectOption('shop');
      const { file, payload } = await presentation(q, dir, 'side-a-' + engine.name());
      assert.equal(payload.flowOnly, true);
      assert.equal(payload.graph.entities.filter((e) => e.type === 'variable').length, 3);
      assert.equal(payload.graph.entities.filter((e) => e.type === 'frame').length, 4);
      assert.ok(payload.graph.relations.some((e) => e.kind === 'assignVariable:2'));
      assert.ok(payload.graph.relations.some((e) => e.kind === 'testVariable:1'));
      assert.doesNotMatch(
        JSON.stringify(payload),
        /Membership|variable:club|variable:records|variable:subtotal|shape:bag/,
      );
      const v = await page(file, true);
      const capture = async (name) => {
        if (engine === chromium) await shot(v, 'record-' + name);
      };
      const check = async (labels) => {
        for (const name of labels) await slideText(v, name).waitFor();
      };
      const tap = async (name) => v.locator('.pr-play').getByRole('button', { name, exact: true }).tap();
      await check(['Fresh press']);
      await capture('store');
      await tap('Shop as member');
      await check(['Member', '1', '24']);
      await tap('Check shipping');
      await check(['Standard rate', '$6']);
      await tap('Edit bag');
      await tap('Add a record');
      await check(['Member', '2', '48']);
      await capture('bag');
      await tap('Check shipping');
      await check(['Free shipping', '$0']);
      await capture('free');
      await tap('Edit bag');
      await tap('Add a record');
      await check(['3', '72']);
      await tap('Reset');
      await check(['1', '24']);
      await tap('Add a record');
      await tap('Change account');
      await tap('Continue as guest');
      await check(['Guest', '1', '24']);
      await tap('Add a record');
      await tap('Check shipping');
      await check(['Standard rate', 'Guest', '$6']);
      await capture('guest');
      await click(v, 'Restart prototype');
      await tap('Shop as member');
      await check(['Member', '1', '24']);
    },
  );
}
test('edit ordered actions, reorder and compare all or any, then change Boolean labels in a saved copy', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Preview Side A records');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  await text(p, 'Fresh press').waitFor();
  await shot(p, 'record-board');
  await inspectRules(p, 'Add a record');
  const field = (label) => ruleField(p, label);
  const choose = (label, value) => field(label).selectOption(value);
  const number = async (label, value) => {
    await field(label).fill(value);
    await field(label).press('Enter');
  };
  assert.equal(await field('Operation 2').inputValue(), 'add');
  await choose('Add action', 'records');
  await number('Set value 3', '8');
  await click(p, 'Move action 3 up');
  await click(p, 'Move action 2 up');
  assert.equal(await field('Set value').inputValue(), '8');
  await click(p, 'Move action 1 down');
  assert.equal(await field('Set value 2').inputValue(), '8');
  await click(p, 'Undo');
  assert.equal(await field('Set value').inputValue(), '8');
  await click(p, 'Remove action 2');
  assert.equal(await field('Set on click 2').inputValue(), 'subtotal');
  await click(p, 'Undo');
  await p
    .locator('.pr-variables .pr-rule-step')
    .nth(1)
    .evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await shot(p, 'record-actions');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  await inspectRules(p, 'Check shipping');
  assert.equal(await field('Match conditions').inputValue(), 'all');
  await choose('Add condition', 'subtotal');
  await choose('Compare 3', 'gte');
  await number('Test value 3', '50');
  await click(p, 'Remove condition 3');
  assert.equal(await field('Compare 3').count(), 0);
  await click(p, 'Undo');
  assert.equal(await field('Test value 3').inputValue(), '50');
  await choose('Match conditions', 'any');
  await field('Compare 2').evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await shot(p, 'record-rules');
  await click(p, 'Edit Membership');
  await field('True label').fill('Subscriber');
  await field('False label').fill('Visitor');
  await click(p, 'Save variable');
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const copy = await page(await save(p, 'edited-store', 'Editable'));
  await click(copy, 'Present');
  await link(copy, /Shop as member/);
  await slideText(copy, 'Subscriber').waitFor();
  await link(copy, /Check shipping/);
  await slideText(copy, 'Free shipping').waitFor();
  await click(copy, 'Restart prototype');
  await link(copy, /Continue as guest/);
  await slideText(copy, 'Visitor').waitFor();
  await link(copy, /Check shipping/);
  await slideText(copy, 'Standard rate').waitFor();
  await link(copy, /Edit bag/);
  await link(copy, /Add a record/);
  await slideText(copy, '9').waitFor();
  await slideText(copy, '48').waitFor();
  await link(copy, /Check shipping/);
  await slideText(copy, 'Free shipping').waitFor();
});

test('ordered actions have a local test panel in editable boards and never send test inputs to exported presentations', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await recordStore(p);
  const source = await page(await save(p, 'test-values', 'Editable'));
  await click(source, 'Present');
  await link(source, /Continue as guest/);
  await click(source, 'Test variables');
  const panel = source.locator('.pr-test-values');
  const input = (key) => panel.getByLabel(key, { exact: true });
  await input('Membership').selectOption({ label: 'Member' });
  await input('Records').fill('2');
  await input('Records').press('Enter');
  await source.locator('.pr-screen').getByText('Member', { exact: true }).waitFor();
  await slideText(source, '2').waitFor();
  await shot(source, 'record-test');
  await link(source, /Check shipping/);
  await slideText(source, 'Free shipping').waitFor();
  await link(source, /Edit bag/);
  await click(source, 'Reset values');
  await source.locator('.pr-screen').getByText('Guest', { exact: true }).waitFor();
  await slideText(source, '1').waitFor();
  await input('Subtotal').fill('99999990');
  await input('Subtotal').press('Enter');
  await slideText(source, '99999990').waitFor();
  assert.equal(await source.locator('.pr-play').getByRole('button', { name: 'Add a record' }).count(), 0);
  await click(source, 'Reset values');
  await link(source, /Add a record/);
  assert.equal(await input('Records').inputValue(), '2');
  assert.equal(await input('Subtotal').inputValue(), '48');
  await source.setViewportSize({ width: 390, height: 844 });
  await source.waitForFunction(
    () =>
      document.querySelector('.pr-test-values').getBoundingClientRect().top >=
      document.querySelector('.pr-screen').getBoundingClientRect().bottom,
  );
  await shot(source, 'record-test-phone');
  await source.keyboard.press('Escape');
  assert.equal(await panel.count(), 0);
  await slideText(source, '2').waitFor();
  await source.setViewportSize({ width: 1360, height: 840 });
  await click(source, 'Exit presentation');
  await source.getByText('File', { exact: true }).waitFor();
  await click(source, 'Export');
  await click(source, 'Preview presentation');
  await slideText(source, 'Fresh press').waitFor();
  assert.equal(await action(source, 'Test variables').count(), 0);
  await click(source, 'Exit presentation');
  await source.keyboard.press('Escape');
  const view = await page(await save(source, 'checked', 'Presentation'));
  assert.equal(await action(view, 'Test variables').count(), 0);
  await link(view, /Continue as guest/);
  await slideText(view, 'Guest').waitFor();
  await slideText(view, '1').waitFor();
  await slideText(view, '24').waitFor();
});

test(
  'ordered actions sync as complete lists, two viewers keep independent values and a changed rule survives reload',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await recordStore(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const edit = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    await owner.getByLabel('Open view at', { exact: true }).selectOption('shop');
    const address = await owner.getByLabel('View link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      x = await page(),
      y = await page();
    await Promise.all([a.goto(edit), b.goto(edit), x.goto(address), y.goto(address)]);
    for (const editor of [a, b]) await editor.getByText('Live', { exact: true }).waitFor();
    for (const viewer of [x, y]) {
      await slideText(viewer, 'Fresh press').waitFor();
      assert.equal(await action(viewer, 'Test variables').count(), 0);
    }
    await link(x, /Continue as guest/);
    await link(y, /Shop as member/);
    await link(x, /Add a record/);
    await slideText(x, '48').waitFor();
    await slideText(y, '24').waitFor();
    await inspectRules(a, 'Check shipping');
    await inspectRules(b, 'Add a record');
    const change = async () => {
      const field = ruleField(b, 'Amount 2');
      await field.fill('12');
      await field.press('Enter');
    };
    await Promise.all([ruleField(a, 'Match conditions').selectOption('any'), change()]);
    await a.getByText('Live', { exact: true }).waitFor();
    await b.getByText('Live', { exact: true }).waitFor();
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await inspectRules(b, 'Check shipping');
    assert.equal(await ruleField(b, 'Match conditions').inputValue(), 'any');
    await link(x, /Check shipping/);
    await slideText(x, 'Free shipping').waitFor();
    await link(x, /Edit bag/);
    await link(x, /Add a record/);
    await slideText(x, '3').waitFor();
    await slideText(x, '60').waitFor();
    await link(y, /Check shipping/);
    await slideText(y, 'Free shipping').waitFor();
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[aria-label="Match conditions"]')?.value === 'all');
    await link(y, /Edit bag/);
    await link(y, /Check shipping/);
    await slideText(y, 'Standard rate').waitFor();
    await click(owner, 'Revoke view link');
    for (const viewer of [x, y]) await viewer.getByText('View link unavailable').waitFor();
  },
);

test('native downloads and backups use Foldot names and v1 data, including inserted selections', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await recordStore(p);
  const file = async (label) => {
    const pending = p.waitForEvent('download');
    await click(p, label);
    const dl = await pending;
    return { name: dl.suggestedFilename(), data: readFileSync(await dl.path()) };
  };
  await click(p, 'Export');
  const full = await file('Save .foldot');
  assert.match(full.name, /\.foldot$/);
  const graph = JSON.parse(full.data);
  assert.equal(graph.contract, 'foldot.board/1');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+a');
  await click(p, 'Export');
  const selected = await file('Selection .foldot');
  assert.match(selected.name, /-selection\.foldot$/);
  assert.equal(JSON.parse(selected.data).contract, graph.contract);
  await p.keyboard.press('Escape');
  const q = await page();
  await click(q, 'Board menu');
  const picker = q.waitForEvent('filechooser');
  await click(q, 'Insert .foldot');
  await (await picker).setFiles({ name: selected.name, mimeType: 'application/json', buffer: selected.data });
  await text(q, 'Fresh press').waitFor();
  await click(q, 'Undo');
  await text(q, 'Fresh press').waitFor({ state: 'detached' });
  await q.keyboard.press('Shift+1');
  await text(q, 'Lake Solana').waitFor();
  const html = await save(p, 'source-data', 'Editable');
  const raw = readFileSync(html, 'utf8').match(/id="board">([^<]+)<\/script>/)[1];
  assert.deepEqual(JSON.parse(Buffer.from(raw, 'base64').toString()), graph);
  await click(p, 'Board menu');
  await click(p, 'My boards');
  const backup = await file('Back up all');
  assert.equal(backup.name, 'Boards.foldot-backup');
  const bundle = JSON.parse(backup.data);
  assert.equal(bundle.format, 'foldot.backup/1');
  assert.ok(bundle.boards.every((b) => b.graph.contract === 'foldot.board/1'));
});

test('Bézier paths and open arrow tips agree across selection, zoom, labels and static export', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Decision flow');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire]').nth(3).waitFor({ state: 'attached' });
  const lines = p.locator('.pr-wires path[marker-end]');
  const inspect = () =>
    lines.evaluateAll((paths) =>
      paths.map((p) => {
        const id = p.getAttribute('marker-end').slice(5, -1);
        const marker = document.getElementById(id);
        const tip = marker.querySelector('path');
        const length = p.getTotalLength(),
          pt = p.getPointAtLength(length),
          near = p.getPointAtLength(length - 0.1);
        return {
          d: p.getAttribute('d'),
          color: getComputedStyle(p).stroke,
          tipColor: getComputedStyle(tip).stroke,
          pivot: [marker.refX.baseVal.value, marker.refY.baseVal.value],
          tip: tip.getAttribute('d'),
          join: getComputedStyle(tip).strokeLinejoin,
          orientation: marker.getAttribute('orient'),
          dy: Math.abs(pt.y - near.y),
        };
      }),
    );
  const paths = await inspect();
  assert.equal(paths.length, 4);
  for (const line of paths) {
    assert.match(line.d, / C /);
    assert.equal(line.color, line.tipColor);
    assert.deepEqual(line.pivot, [10, 6]);
    assert.match(line.tip, / L 10 6 L /);
    assert.equal(line.join, 'round');
    assert.equal(line.orientation, 'auto');
    assert.ok(line.dy < 0.01);
  }
  const point = await lines.nth(2).evaluate((e) => {
    const v = e.getPointAtLength(e.getTotalLength() * 0.25).matrixTransform(e.getScreenCTM());
    return [v.x, v.y];
  });
  await p.mouse.click(...point);
  await p.getByLabel('Connector label').waitFor();
  const active = (await inspect())[2];
  assert.equal(active.color, active.tipColor);
  assert.notEqual(active.color, paths[2].color);
  await click(p, 'Zoom in');
  assert.equal((await inspect())[2].d, active.d);
  await click(p, 'straight');
  assert.match((await inspect())[2].d, / L /);
  await click(p, 'elbow');
  assert.match((await inspect())[2].d, / H .* V /);
  await click(p, 'curve');
  assert.equal((await inspect())[2].d, active.d);
  await p.keyboard.press('Escape');
  const pending = p.waitForEvent('download');
  await click(p, 'Export');
  await click(p, 'Export SVG');
  const svg = readFileSync(await (await pending).path(), 'utf8');
  for (const line of paths) assert.ok(svg.includes('d="' + line.d + '"'));
  assert.ok(svg.includes('d="' + paths[0].tip + '"'));
});

async function openDesk(p) {
  await p.locator('input[accept*=".foldot"]').setInputFiles('examples/print-desk.foldot');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire="approve"]').waitFor({ state: 'attached' });
}
const wireD = (p, id = 'approve') => p.locator('[data-wire="' + id + '"]').getAttribute('d');
const bendField = (p) => p.getByLabel('Connector bend', { exact: true });
async function pickWire(p, id = 'approve') {
  const point = await p.locator('[data-wire="' + id + '"]').evaluate((e) => {
    const v = e.getPointAtLength(e.getTotalLength() * 0.21).matrixTransform(e.getScreenCTM());
    return [v.x, v.y];
  });
  await p.mouse.click(...point);
  await bendField(p).waitFor();
}
async function dragBend(p, dx, dy) {
  const handle = p.locator('[data-bend]');
  const id = await handle.getAttribute('data-bend');
  const path = await wireD(p, id);
  const box = await handle.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: 5 });
  // WebKit can acknowledge the mouse move before React paints the preview.
  // Keep the pointer down until this wire actually displays a different path.
  await p.waitForFunction(
    ({ id, path }) => {
      const wire = document.querySelector('[data-wire="' + CSS.escape(id) + '"]');
      return wire?.hasAttribute('d') && wire.getAttribute('d') !== path;
    },
    { id, path },
  );
}
async function typeBend(p, value) {
  await bendField(p).fill(String(value));
  await bendField(p).press('Enter');
}

for (const engine of [chromium, firefox, webkit])
  test(
    engine.name() + ' edits Bézier bends and reopens matching paths in both offline HTML files',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 60000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openDesk(p);
      const original = await wireD(p);
      assert.equal(original.match(/ C /g).length, 2);
      assert.notEqual(await wireD(p, 'submit'), await wireD(p, 'revise'));
      if (engine === chromium) await shot(p, 'print-desk');
      await pickWire(p);
      assert.equal(await bendField(p).inputValue(), '-44');
      await dragBend(p, 0, 66);
      assert.notEqual(await wireD(p), original);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.equal(await wireD(p), original);
      await pickWire(p);
      await dragBend(p, 0, 82);
      await p.mouse.up();
      const changed = await wireD(p);
      assert.notEqual(changed, original);
      const bend = Number(await bendField(p).inputValue());
      assert.ok(bend > 20 && bend < 55);
      const label = p.locator('.pr-wires').getByText('Approved', { exact: true });
      assert.equal(Number(await label.getAttribute('y')), 261 + bend);
      if (engine === chromium) await shot(p, 'print-desk-bent');
      await click(p, 'Undo');
      assert.equal(await wireD(p), original);
      await click(p, 'Redo');
      assert.equal(await wireD(p), changed);
      await pickWire(p);
      await typeBend(p, 10001);
      assert.equal(await wireD(p), changed);
      await click(p, 'Reset connector bend');
      assert.equal((await wireD(p)).match(/ C /g).length, 1);
      await typeBend(p, -55);
      const final = await wireD(p);
      assert.equal(Number(await label.getAttribute('y')), 206);
      await click(p, 'Reverse connector');
      assert.equal(Number(await label.getAttribute('y')), 206);
      await click(p, 'Reverse connector');
      assert.equal(await wireD(p), final);
      await click(p, 'elbow');
      assert.equal(await p.locator('[data-bend]').count(), 0);
      await click(p, 'curve');
      assert.equal(await wireD(p), final);
      await p.keyboard.press('Escape');
      await pickWire(p, 'start');
      await dragBend(p, 47, 0);
      await p.mouse.up();
      assert.ok(Number(await bendField(p).inputValue()) > 30);
      const vertical = await wireD(p, 'start');
      await p.keyboard.press('Escape');
      await p.getByText('Saved', { exact: true }).waitFor();
      await p.reload();
      assert.equal(await wireD(p), final);
      assert.equal(await wireD(p, 'start'), vertical);
      const pending = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Export SVG');
      const svg = readFileSync(await (await pending).path(), 'utf8');
      assert.ok(svg.includes('d="' + final + '"') && svg.includes('d="' + vertical + '"'));
      await p.keyboard.press('Escape');
      const editable = await page(await save(p, 'desk', 'Editable'));
      assert.equal(await wireD(editable), final);
      const center = await editable.locator('[data-wire-label="approve"]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      await editable.mouse.dblclick(...center);
      const field = editable.getByLabel('Connector label');
      assert.equal(
        await field.evaluate(
          (e) => document.activeElement === e && e.selectionStart === 0 && e.selectionEnd === e.value.length,
        ),
        true,
      );
      await editable.keyboard.type('Print');
      await editable.keyboard.press('Enter');
      await editable.locator('.pr-wires').getByText('Print', { exact: true }).waitFor();
      await field.fill('Approved');
      await field.press('Enter');
      await typeBend(editable, 38);
      const revised = await wireD(editable);
      assert.notEqual(revised, final);
      await editable.keyboard.press('Escape');
      const copy = await page(await save(editable, 'copy'));
      assert.equal(await wireD(copy), revised);
      const mobile = await page(await save(copy, 'show', 'Presentation'), true);
      // A near-zero scale on the first render can collapse the label glyphs
      // permanently in Chromium on Linux even when the path is visible.
      const captions = mobile.locator('.pr-screen [data-slide-wires] text');
      for (const caption of ['Approved', 'Revise', 'Submit'])
        await mobile.locator('.pr-screen').getByText(caption, { exact: true }).waitFor();
      const bounds = () => captions.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
      const narrow = await bounds();
      assert.equal(narrow.length, 3);
      assert.ok(narrow.every((w) => w > 4));
      const shown = await mobile
        .locator('.pr-screen path[marker-end]')
        .evaluateAll((list) => list.map((el) => el.getAttribute('d')));
      assert.ok(shown.includes(revised) && shown.includes(vertical));
      assert.equal(await mobile.locator('[data-bend]').count(), 0);
      if (engine === chromium) await shot(mobile, 'print-desk-phone');
      await mobile.setViewportSize({ width: 1360, height: 840 });
      await mobile.waitForFunction(() => document.querySelector('.pr-screen')?.clientWidth > 950);
      assert.ok((await bounds()).every((w, i) => w > narrow[i] * 2));
    },
  );

test(
  'Bézier previews stay local and a peer edit wins over a stale drag',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openDesk(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await pickWire(p);
    }
    const original = await wireD(b);
    await dragBend(a, 0, 76);
    assert.notEqual(await wireD(a), original);
    assert.equal(await wireD(b), original);
    await typeBend(b, 23);
    const changed = await wireD(b);
    assert.notEqual(changed, original);
    await b.getByLabel('Connector label').fill('Revised');
    await b.getByLabel('Connector label').press('Enter');
    await a.locator('.pr-wires').getByText('Revised').waitFor();
    await a.mouse.up();
    assert.equal(await wireD(a), changed);
    await pickWire(a);
    await typeBend(a, -14);
    const waitOn = (p, d) =>
      p.waitForFunction((d) => document.querySelector('[data-wire="approve"]')?.getAttribute('d') === d, d);
    await waitOn(b, await wireD(a));
    await click(a, 'Undo');
    await waitOn(b, changed);
    await a.reload();
    await a.getByText('Live', { exact: true }).waitFor();
    assert.equal(await wireD(a), changed);
    await a.locator('.pr-wires').getByText('Revised').waitFor();
    await click(owner, 'Revoke view link');
  },
);

test('Print desk template supports label editing and touch-sized Bézier controls', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await p.getByLabel('Search templates').fill('Print desk');
  await click(p, 'Preview Print desk');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  const label = p.locator('.pr-wires').getByText('Approved', { exact: true });
  await label.tap();
  await bendField(p).waitFor();
  const bar = p.getByRole('toolbar', { name: 'Connector', exact: true });
  assert.ok(
    await bar.evaluate(
      (el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth,
    ),
  );
  const knob = await p.locator('[data-bend]').boundingBox();
  const caption = await label.boundingBox();
  assert.ok(knob.y + knob.height <= caption.y);
  assert.ok(knob.width >= 23 && knob.height >= 23);
  await typeBend(p, 17);
  await shot(p, 'print-desk-touch');
  assert.equal(Number(await label.getAttribute('y')), 278);
  await p.keyboard.press('Escape');
  // At fit zoom the drag handle must leave the label itself tappable.
  await label.tap();
  assert.equal(await bendField(p).inputValue(), '17');
});

for (const engine of [chromium, firefox, webkit])
  test(
    engine.name() +
      ' Bézier line styles, straight-to-curve drag and keyboard actions travel through the handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openDesk(p);
      await pickWire(p);
      const label = p.locator('[data-wire-label=approve]');
      const selected = p.locator('[data-wire=approve]');
      const paint = () =>
        selected.evaluate((e) => {
          const v = e.previousElementSibling;
          const attr = (k) => v.getAttribute(k);
          const id = attr('marker-end')?.slice(5, -1);
          const marker = id && document.getElementById(id);
          return {
            d: attr('d'),
            dash: attr('stroke-dasharray'),
            stroke: attr('stroke'),
            start: attr('marker-start'),
            end: attr('marker-end'),
            orientation: marker?.getAttribute('orient'),
            tip: marker?.querySelector('path').getAttribute('stroke'),
            length: Number(attr('pathLength')),
          };
        });
      await click(p, 'straight');
      const straight = await wireD(p);
      await dragBend(p, 0, -58);
      assert.match(await wireD(p), / C /);
      await p.mouse.up();
      assert.equal(await action(p, 'curve').getAttribute('aria-pressed'), 'true');
      await click(p, 'Undo');
      assert.equal(await wireD(p), straight);
      await pickWire(p);
      await click(p, 'Line style');
      const patterns = [];
      for (const name of ['Solid', 'Dotted', 'Short dash', 'Dashed', 'Long dash', 'Dash dot']) {
        await click(p, name);
        const a = await paint();
        assert.equal(a.d, straight);
        patterns.push(a.dash);
        if (name !== 'Solid') {
          const period = a.dash
            .split(' ')
            .map(Number)
            .reduce((a, b) => a + b, 0);
          assert.ok(Math.abs(a.length / period - Math.round(a.length / period)) < 1e-6);
        }
      }
      assert.equal(new Set(patterns).size, 6);
      await click(p, 'Line weight 3');
      await click(p, 'Line color #008575');
      await click(p, 'Arrowheads None');
      assert.equal((await paint()).end, null);
      await click(p, 'Arrowheads Both');
      const both = await paint();
      assert.equal(both.tip, '#008575');
      assert.equal(both.stroke, both.tip);
      assert.equal(both.start, both.end);
      assert.equal(both.orientation, 'auto-start-reverse');
      if (engine === chromium) await shot(p, 'line-options');
      await p.keyboard.press('Escape');
      await p.keyboard.press(']');
      assert.equal(await bendField(p).inputValue(), '10');
      assert.equal(Number(await label.getAttribute('y')), 271);
      await p.keyboard.press('3');
      assert.match(await wireD(p), / H /);
      await p.keyboard.press('1');
      assert.equal(await wireD(p), straight);
      await p.keyboard.press('2');
      assert.match(await wireD(p), / C /);
      assert.equal((await paint()).dash, both.dash);
      await p.keyboard.press('Shift+d');
      assert.equal((await paint()).dash, null);
      await click(p, 'Undo');
      assert.equal((await paint()).dash, both.dash);
      await pickWire(p);
      await p.keyboard.press('Shift+e');
      assert.equal((await paint()).end, null);
      await click(p, 'Undo');
      await pickWire(p);
      const done = await wireD(p);
      await p.keyboard.press('Shift+r');
      assert.notEqual(await wireD(p), done);
      await p.keyboard.press('Shift+r');
      assert.equal(await wireD(p), done);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Control+0');
      const result = await paint();
      const dl = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Export SVG');
      const svg = readFileSync(await (await dl).path(), 'utf8');
      assert.ok(
        svg.includes('d="' + result.d + '"') &&
          svg.includes('stroke-dasharray="' + result.dash + '"') &&
          svg.includes('orient="auto-start-reverse"'),
      );
      await p.keyboard.press('Escape');
      const q = await page(await save(p, 'styled', 'Editable'));
      assert.equal(await wireD(q), done);
      const show = await page(await save(q, 'demo', 'Presentation'));
      const line = show.locator('[data-slide-wires] path[marker-start]');
      await line.waitFor({ state: 'attached' });
      assert.equal(await line.getAttribute('stroke'), '#008575');
      assert.equal(await line.getAttribute('stroke-width'), '3');
      assert.equal(await line.getAttribute('stroke-dasharray'), result.dash);
      assert.equal(await line.getAttribute('d'), done);
    },
  );

test('Help finds shortcuts, F2 reaches the visible controls and typing stays in the field', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openDesk(p);
  const modal = p.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const search = modal.getByLabel('Search shortcuts');
  await click(p, 'Help');
  await click(p, 'Keyboard shortcuts');
  await search.waitFor();
  await modal.getByText('Powered by Foldot', { exact: true }).waitFor();
  const url = modal.getByRole('link', { name: 'GitHub' });
  assert.equal(await url.getAttribute('href'), 'https://github.com/foldot/foldot');
  assert.match(await url.getAttribute('rel'), /noopener/);
  await search.fill('cmd + k');
  await modal.locator('section').getByText('Quick actions').waitFor();
  await search.fill('missing feature');
  await modal.getByRole('status').waitFor();
  await click(p, 'Clear shortcut search');
  await modal.getByRole('button', { name: 'Connectors', exact: true }).click();
  await modal.getByText('Bézier curve', { exact: true }).waitFor();
  await shot(p, 'shortcut-guide');
  await p.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  await p.keyboard.press('F1');
  await modal.waitFor();
  await p.keyboard.press('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('templates');
  await query.press('Enter');
  await click(p, 'Close templates');
  await p.mouse.click(98, 243);
  await p.keyboard.press('F2');
  const keys = p.locator('.pr-key-tips kbd');
  await keys.first().waitFor();
  const help = await action(p, 'Help').boundingBox();
  const key = await keys.evaluateAll((els, h) => {
    const x = h.x + h.width - 7,
      y = h.y + 3;
    return els.find((el) => {
      const r = el.getBoundingClientRect();
      return Math.abs(r.left + r.width / 2 - x) < 3 && Math.abs(r.top + r.height / 2 - y) < 3;
    })?.textContent;
  }, help);
  assert.ok(key);
  await p.keyboard.type(key.toLowerCase());
  await p.getByRole('dialog', { name: 'Help Center' }).waitFor();
  await click(p, 'Close help');
  await p.keyboard.press('s');
  await p.locator('.pr-fly-shapes').waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+t');
  await p.mouse.click(743, 279);
  await p.locator('.pr-triangle').waitFor();
  await p.keyboard.press('Escape');
  await p.getByLabel('Board name').fill('Review');
  await p.keyboard.type('sgl/');
  assert.equal(await p.getByLabel('Board name').inputValue(), 'Reviewsgl/');
  assert.equal(await modal.count(), 0);
  await p.keyboard.press('Enter');
  await p.setViewportSize({ width: 320, height: 780 });
  await click(p, 'Help');
  await click(p, 'Keyboard shortcuts');
  await search.waitFor();
  assert.ok(
    await modal.evaluate(
      (e) => e.getBoundingClientRect().right <= innerWidth && e.scrollWidth <= e.clientWidth,
    ),
  );
  await shot(p, 'keys-small');
});

test(
  'Bézier pattern and arrowheads sync with a peer label, undo one change and survive reloading',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openDesk(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await pickWire(p);
    }
    await click(a, 'Line style');
    await Promise.all([click(a, 'Dash dot'), b.getByLabel('Connector label').fill('Revisit')]);
    await b.getByLabel('Connector label').press('Enter');
    await a.locator('.pr-wires').getByText('Revisit').waitFor();
    await click(a, 'Arrowheads Both');
    const two = b.locator('.pr-wires path[marker-start][stroke-dasharray]');
    await two.waitFor({ state: 'attached' });
    await click(a, 'Undo');
    await two.waitFor({ state: 'detached' });
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await b.locator('.pr-wires').getByText('Revisit').waitFor();
    const d = await b
      .locator('[data-wire=approve]')
      .evaluate((e) => e.previousElementSibling.getAttribute('stroke-dasharray'));
    assert.equal(d.split(' ').length, 4);
    assert.equal(await two.count(), 0);
    await click(owner, 'Revoke view link');
  },
);

async function openRoutes(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/route-map.foldot');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire="online"]').waitFor({ state: 'attached' });
}
const routeLabel = (p) => p.locator('[data-wire-label=online]');
const routePoint = (p, i) => p.locator('[data-waypoint="' + i + '"]');
const middleOf = async (loc) =>
  loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  });
async function routeGesture(p, loc, x, y, release = true) {
  const [cx, cy] = await middleOf(loc);
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  await p.mouse.move(cx + x, cy + y, { steps: 8 });
  if (release) await p.mouse.up();
}
const pickRoute = async (p) => {
  await p.mouse.click(...(await middleOf(routeLabel(p))));
  await routePoint(p, 0).waitFor();
};
const captionPos = async (p) =>
  routeLabel(p).evaluate((el) => [+el.getAttribute('x'), +el.getAttribute('y')]);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' Bézier waypoints insert, drag, reverse, cancel and persist through offline playback',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openRoutes(p);
      await pickRoute(p);
      const count = () => p.locator('[data-waypoint]').count();
      const d = () => wireD(p, 'online');
      const orig = await d();
      assert.equal(await count(), 4);
      assert.equal(orig.match(/ C /g).length, 5);
      await routeGesture(p, routePoint(p, 1), 50, 50, false);
      assert.notEqual(await d(), orig);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.equal(await d(), orig);
      await pickRoute(p);
      const grip = p.locator('[data-add-point="2"]');
      await routeGesture(p, grip, 11, -54);
      assert.equal(await count(), 5);
      const added = await d();
      assert.notEqual(added, orig);
      await click(p, 'Undo');
      assert.equal(await d(), orig);
      await click(p, 'Redo');
      assert.equal(await d(), added);
      await pickRoute(p);
      await p.mouse.dblclick(...(await middleOf(routePoint(p, 2))));
      assert.equal(await count(), 4);
      assert.equal(await d(), orig);
      await routeGesture(p, routePoint(p, 2), -7, 25);
      const changed = await d();
      assert.notEqual(changed, orig);
      const firstLabel = await captionPos(p);
      await routeGesture(p, routeLabel(p), 235, 62);
      const after = await captionPos(p);
      assert.ok(after[0] > firstLabel[0] + 98);
      assert.equal(await d(), changed);
      await click(p, 'Reverse connector');
      const flipped = await captionPos(p);
      assert.ok(Math.hypot(flipped[0] - after[0], flipped[1] - after[1]) < 0.001);
      await click(p, 'Reverse connector');
      assert.equal(await d(), changed);
      await click(p, 'straight');
      assert.equal((await d()).match(/ L /g).length, 5);
      await click(p, 'elbow');
      assert.match(await d(), / H .* V /);
      await click(p, 'curve');
      assert.equal(await d(), changed);
      await click(p, 'Reset connector path');
      assert.equal((await d()).match(/ C /g).length, 1);
      await click(p, 'Undo');
      assert.equal(await d(), changed);
      await p.keyboard.press('Escape');
      await p.getByText('Saved', { exact: true }).waitFor();
      await p.reload();
      assert.equal(await d(), changed);
      assert.deepEqual(await captionPos(p), after);
      const svg = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Export SVG');
      const raw = readFileSync(await (await svg).path(), 'utf8');
      assert.ok(
        raw.includes('d="' + changed + '"') && raw.includes('x="' + after[0] + '" y="' + after[1] + '"'),
      );
      await p.keyboard.press('Escape');
      const editor = await page(await save(p, 'routes', 'Editable'));
      assert.equal(await wireD(editor, 'online'), changed);
      await pickRoute(editor);
      await editor.keyboard.press('Shift+w');
      assert.equal(await editor.locator('[data-waypoint]').count(), 5);
      await editor.keyboard.press('w');
      assert.equal(await editor.getByLabel('Selected waypoint').inputValue(), '2');
      await editor.keyboard.press('Shift+ArrowUp');
      await editor.keyboard.press('Shift+x');
      assert.equal(await editor.locator('[data-waypoint]').count(), 4);
      await editor.keyboard.press('Shift+Period');
      const edited = await wireD(editor, 'online'),
        moved = await captionPos(editor);
      assert.notEqual(edited, changed);
      const copy = await page(await save(editor, 'routes-copy'));
      assert.equal(await wireD(copy, 'online'), edited);
      const viewer = await page(await save(copy, 'routes-demo', 'Presentation'), true);
      const text = viewer.locator('.pr-screen').getByText('Web edition', { exact: true });
      await text.waitFor();
      assert.deepEqual(await text.evaluate((el) => [+el.getAttribute('x'), +el.getAttribute('y')]), moved);
      assert.ok(
        await viewer
          .locator('[data-slide-wires] path[marker-end]')
          .evaluateAll((els, d) => els.some((v) => v.getAttribute('d') === d), edited),
      );
      assert.equal(await viewer.locator('[data-waypoint]').count(), 0);
      if (engine === chromium) await shot(viewer, 'via-phone');
    },
  );

test(
  'Bézier route edits sync, ignore stale drags, and undo only their author',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await openRoutes(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await pickRoute(p);
    }
    const original = await wireD(a, 'online');
    await routeGesture(a, routePoint(a, 1), 22, -25, false);
    assert.equal(await wireD(b, 'online'), original);
    await routeGesture(b, routePoint(b, 1), -33, 35);
    const other = await wireD(b, 'online');
    assert.notEqual(other, original);
    await b.getByLabel('Connector label').fill('Revised');
    await b.getByLabel('Connector label').press('Enter');
    await a.locator('.pr-wires').getByText('Revised', { exact: true }).waitFor();
    await a.mouse.up();
    assert.equal(await wireD(a, 'online'), other);
    const see = async (p, d) =>
      p.waitForFunction(
        (value) => document.querySelector('[data-wire=online]')?.getAttribute('d') === value,
        d,
      );
    await routeGesture(a, routePoint(a, 1), 5, -55);
    await see(b, await wireD(a, 'online'));
    await click(a, 'Undo');
    await see(b, other);
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    assert.equal(await wireD(b, 'online'), other);
    await b.locator('.pr-wires').getByText('Revised', { exact: true }).waitFor();
    await click(owner, 'Revoke view link');
  },
);

test('Bézier creation tools set the first route and keyboard waypoints are reversible', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Preview Release routes');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  const wires = p.locator('[data-wire]');
  await wires.nth(1).waitFor({ state: 'attached' });
  for (const [route, pattern] of [
    ['straight', / L /],
    ['elbow', / V /],
    ['curve', / C /],
  ]) {
    await click(p, 'Shapes and lines');
    await click(p, 'Draw ' + route + ' connector');
    for (const id of ['design', 'submit']) await p.locator('[data-shape=' + id + ']').click();
    assert.equal(await wires.count(), 3);
    const id = await wires.last().getAttribute('data-wire');
    assert.match(await wireD(p, id), pattern);
    assert.equal(await action(p, 'Auto route').getAttribute('aria-pressed'), String(route !== 'straight'));
    await click(p, 'Add waypoint');
    await routePoint(p, 0).waitFor();
    await p.keyboard.press('Shift+ArrowRight');
    assert.equal(await p.locator('[data-waypoint]').count(), 1);
    await click(p, 'Remove waypoint');
    assert.equal(await p.locator('[data-waypoint]').count(), 0);
    await click(p, 'Delete connector');
    assert.equal(await wires.count(), 2);
  }
  await pickRoute(p);
  await p.keyboard.press('Shift+0');
  assert.equal(await p.locator('[data-waypoint]').count(), 0);
  await click(p, 'Undo');
  await pickRoute(p);
  assert.equal(await p.locator('[data-waypoint]').count(), 4);
});

test('Bézier controls on a phone keep route editing, labels and reset inside the viewport', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openRoutes(p);
  for (const width of [320, 390, 540]) {
    await p.setViewportSize({ width, height: 780 });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.keyboard.press('Shift+1');
    await p.waitForFunction(
      () => document.querySelector('[data-shape=handoff]')?.getBoundingClientRect().width < innerWidth,
    );
    await p.touchscreen.tap(...(await middleOf(routeLabel(p))));
    const bar = p.getByRole('toolbar', { name: 'Connector', exact: true });
    await bar.waitFor();
    assert.ok(
      await bar.evaluate(
        (el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth,
      ),
    );
    const drop = p.getByLabel('Selected waypoint');
    await drop.selectOption('1');
    await action(p, 'Add waypoint').tap();
    assert.equal(await drop.inputValue(), '2');
    assert.equal(await p.locator('[data-waypoint]').count(), 5);
    await action(p, 'Remove waypoint').tap();
    assert.equal(await p.locator('[data-waypoint]').count(), 4);
    if (width === 390) await shot(p, 'waypoints-touch');
    await p.keyboard.press('Escape');
  }
});

async function openDispatch(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/dispatch.foldot');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire="express"]').waitFor({ state: 'attached' });
}
const automaticWire = (p, id = 'express') => p.locator('[data-wire="' + id + '"]');
const autoStatus = (p, id) => automaticWire(p, id).getAttribute('data-route');
async function checkClear(p, id, obstacles) {
  const result = await automaticWire(p, id).evaluate((line, ids) => {
    const boxes = ids.map((id) =>
      document.querySelector('[data-shape="' + id + '"]').getBoundingClientRect(),
    );
    const hits = [];
    for (let j = 0; j <= 250; j++) {
      const v = line.getPointAtLength((line.getTotalLength() * j) / 250).matrixTransform(line.getScreenCTM());
      if (boxes.some((b) => v.x > b.left && v.x < b.right && v.y > b.top && v.y < b.bottom)) hits.push(j);
    }
    return hits;
  }, obstacles);
  assert.deepEqual(result, []);
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' Bézier auto routing respects obstacles, follows movement, and survives both kinds of offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openDispatch(p);
      const d = () => wireD(p, 'express');
      const label = p.locator('[data-wire-label=express]');
      const before = await d();
      assert.equal(await autoStatus(p), 'detour');
      assert.equal(await autoStatus(p, 'ground'), 'detour');
      await checkClear(p, 'express', ['stock', 'dock']);
      await checkClear(p, 'ground', ['quality', 'sorting']);
      assert.ok(before.includes(' C '));
      const lower = await wireD(p, 'ground');
      assert.doesNotMatch(lower, / C /);
      await p.mouse.click(...(await middleOf(label)));
      await click(p, 'Auto route');
      const direct = await d();
      assert.notEqual(before, direct);
      assert.equal(await autoStatus(p), null);
      await p.keyboard.press('Shift+q');
      assert.equal(await d(), before);
      await p.keyboard.press('Escape');
      await routeGesture(p, p.locator('[data-shape=stock]'), 15, 87);
      assert.notEqual(await d(), before);
      await checkClear(p, 'express', ['stock', 'dock']);
      await click(p, 'Undo');
      await p.keyboard.press('Escape');
      assert.equal(await d(), before);
      await routeGesture(p, label, 83, 0);
      const moved = await label.getAttribute('x');
      assert.ok(Number(moved) > 595);
      assert.equal(await d(), before);
      await click(p, 'Reverse connector');
      assert.ok(Math.abs(Number(await label.getAttribute('x')) - Number(moved)) < 0.01);
      await click(p, 'Reverse connector');
      assert.equal(await d(), before);
      await click(p, 'straight');
      assert.equal(await autoStatus(p), null);
      assert.match(await d(), / L /);
      await click(p, 'curve');
      assert.equal(await d(), before);
      await p.keyboard.press('Escape');
      const file = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Save .foldot');
      const raw = JSON.parse(readFileSync(await (await file).path(), 'utf8'));
      const saved = raw.entities.find((v) => v.id === 'shape:express').properties;
      assert.equal(saved.autoRoute, true);
      assert.equal(saved.waypoints, undefined);
      assert.ok(saved.labelPercent > 50);
      await p.keyboard.press('Escape');
      const svg = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Export SVG');
      const xml = readFileSync(await (await svg).path(), 'utf8');
      for (const path of [before, lower]) assert.ok(xml.includes('d="' + path + '"'));
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'dispatch', 'Editable'));
      assert.equal(await wireD(copy, 'express'), before);
      const copyLabel = copy.locator('[data-wire-label=express]');
      await copy.mouse.click(...(await middleOf(copyLabel)));
      await click(copy, 'Add waypoint');
      assert.equal(await autoStatus(copy), null);
      assert.equal(await copy.locator('[data-waypoint]').count(), 1);
      await click(copy, 'Undo');
      assert.equal(await wireD(copy, 'express'), before);
      await copy.keyboard.press('Escape');
      const view = await page(await save(copy, 'show', 'Presentation'), true);
      await view.locator('.pr-play').getByText('Same day', { exact: true }).waitFor();
      const paths = await view
        .locator('path[marker-end]')
        .evaluateAll((lines) => lines.map((e) => e.getAttribute('d')));
      assert.deepEqual(paths, [before, lower]);
      assert.equal(
        await view.locator('.pr-play').getByText('Same day', { exact: true }).getAttribute('x'),
        moved,
      );
    },
  );

test('Bézier auto routing is opt-in for old files, reversible with manual waypoints and accessible on phones', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openRoutes(p);
  const route = () => wireD(p, 'online');
  const original = await route();
  await p.touchscreen.tap(...(await middleOf(routeLabel(p))));
  const button = action(p, 'Auto route');
  assert.equal(await button.getAttribute('aria-pressed'), 'false');
  await button.tap();
  assert.equal(await autoStatus(p, 'online'), 'detour');
  assert.equal(await p.locator('[data-waypoint]').count(), 0);
  await checkClear(p, 'online', ['rights', 'hold']);
  const bar = p.getByRole('toolbar', { name: 'Connector', exact: true });
  assert.ok(
    await bar.evaluate(
      (e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth,
    ),
  );
  await button.tap();
  assert.equal(await route(), original);
  assert.equal(await p.locator('[data-waypoint]').count(), 4);
});
test('Bézier auto route reports a blocked frame, honors manual edits and keeps hidden walls out', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const graph = JSON.parse(readFileSync('examples/dispatch.foldot', 'utf8'));
  const wall = graph.entities.find((s) => s.id === 'shape:stock').properties;
  wall.y = 0;
  wall.height = 670;
  const open = async () => {
    const old = p.url();
    await p.locator('input[accept*=".foldot,"]').setInputFiles({
      name: 'wall.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
    await p.waitForURL((url) => url.href !== old && url.hash.startsWith('#local='));
    await p.locator('[data-wire=express]').waitFor({ state: 'attached' });
  };
  await open();
  assert.equal(await autoStatus(p), 'blocked');
  assert.equal(await automaticWire(p).getAttribute('aria-label'), 'Connector route blocked. Move a shape or add a waypoint.');
  assert.equal(await automaticWire(p).locator('..').locator(':scope > title').textContent(), 'Connector route blocked. Move a shape or add a waypoint.');
  await p.mouse.click(...(await middleOf(p.locator('[data-wire-label=express]'))));
  await p.getByText('No clear route.', { exact: false }).waitFor();
  await typeBend(p, -71);
  assert.equal(await autoStatus(p), null);
  await click(p, 'Undo');
  assert.equal(await autoStatus(p), 'blocked');
  wall.hidden = true;
  await open();
  assert.equal(await autoStatus(p), 'detour');
  await checkClear(p, 'express', ['dock']);
});
test(
  'Bézier obstacle drags update the other editor and the live reviewer without saving computed points',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      p = await page();
    await openDispatch(p);
    await click(p, 'Share');
    await click(p, 'Get view link');
    const edit = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      view = await page();
    for (const client of [a, b]) {
      await client.goto(edit);
      await client.getByText('Live', { exact: true }).waitFor();
    }
    await view.goto(await p.getByLabel('View link', { exact: true }).inputValue());
    await view.getByText('Live', { exact: true }).waitFor();
    await click(view, 'Present');
    const original = await wireD(a, 'express');
    const shown = async (d) =>
      view.waitForFunction(
        (path) =>
          [...document.querySelectorAll('.pr-screen path[marker-end]')].some(
            (el) => el.getAttribute('d') === path,
          ),
        d,
      );
    const sync = async (d) =>
      b.waitForFunction(
        (path) => document.querySelector('[data-wire=express]')?.getAttribute('d') === path,
        d,
      );
    await shown(original);
    await a.keyboard.press('v');
    await routeGesture(a, a.locator('[data-shape=stock]'), 30, 88, false);
    const draft = await wireD(a, 'express');
    assert.notEqual(draft, original);
    assert.equal(await wireD(b, 'express'), original);
    await a.mouse.up();
    const changed = await wireD(a, 'express');
    await sync(changed);
    await shown(changed);
    await click(a, 'Undo');
    await sync(original);
    await shown(original);
    await click(p, 'Revoke view link');
  },
);

test('Bézier auto routing tracks pinned obstacles in a scrolling prototype and restores the original path', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const graph = JSON.parse(readFileSync('examples/dispatch.foldot', 'utf8'));
  graph.entities.find((e) => e.id === 'shape:floor').properties.viewportHeight = 385;
  for (const id of ['dock', 'stock'])
    graph.entities.find((e) => e.id === 'shape:' + id).properties.fixedOnScroll = true;
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'route-scroll.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(graph)),
  });
  await p.waitForURL(/#local=/);
  const initial = await wireD(p, 'express');
  await click(p, 'Present');
  const link = p.locator('.pr-screen [data-slide-wires] path[marker-end]').first();
  assert.equal(await link.getAttribute('d'), initial);
  const scroller = p.locator('.pr-scroll-screen');
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await p.waitForFunction(
    (path) =>
      document.querySelector('.pr-screen [data-slide-wires] path[marker-end]')?.getAttribute('d') !== path,
    initial,
  );
  const changed = await link.getAttribute('d');
  assert.equal(changed.match(/ C /g).length, 1);
  await scroller.evaluate((el) => {
    el.scrollTop = 0;
  });
  await p.waitForFunction(
    (path) =>
      document.querySelector('.pr-screen [data-slide-wires] path[marker-end]')?.getAttribute('d') === path,
    initial,
  );
  await click(p, 'Exit presentation');
  assert.equal(await wireD(p, 'express'), initial);
});

async function openLoop(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/review-loop.foldot');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire=start]').waitFor({ state: 'attached' });
}
const card = (p, id) => p.locator('[data-shape="' + id + '"]');
const startHandle = (p, side) => p.locator('[data-port="' + side + '"]');
async function dragTo(p, from, end, release = true) {
  const start = await middleOf(from);
  await p.mouse.move(...start);
  await p.mouse.down();
  await p.mouse.move(...end, { steps: 10 });
  if (release) await p.mouse.up();
}
// WebKit can deliver the final pointer move after Playwright resolves mouse.move.
// Wait for the snapped preview itself before comparing it to the committed path.
async function previewAt(p, target) {
  const path = await p.waitForFunction(([x, y]) => {
    const preview = document.querySelector('[data-connection-preview]');
    if (!preview || preview.hasAttribute('stroke-dasharray')) return;
    const end = preview.getPointAtLength(preview.getTotalLength()).matrixTransform(preview.getScreenCTM());
    if (Math.hypot(end.x - x, end.y - y) < 1.5) return preview.getAttribute('d');
  }, target);
  return path.jsonValue();
}
const edgeOf = (p, id, side) =>
  card(p, id).evaluate((el, side) => {
    const r = el.getBoundingClientRect();
    const matrix = new DOMMatrix(getComputedStyle(el).transform);
    const scale = r.width / (el.offsetWidth * Math.abs(matrix.a) + el.offsetHeight * Math.abs(matrix.c));
    const x = ((side === 'right' ? 1 : side === 'left' ? -1 : 0) * el.offsetWidth) / 2;
    const y = ((side === 'bottom' ? 1 : side === 'top' ? -1 : 0) * el.offsetHeight) / 2;
    return [
      r.left + r.width / 2 + (x * matrix.a + y * matrix.c) * scale,
      r.top + r.height / 2 + (x * matrix.b + y * matrix.d) * scale,
    ];
  }, side);
const getPorts = async (p) => {
  await click(p, 'Line style');
  const pair = await Promise.all(
    ['Start side', 'End side'].map((name) => p.getByLabel(name, { exact: true }).inputValue()),
  );
  await p.keyboard.press('Escape');
  return pair;
};
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' Bézier side handles preview, snap to a rotated card and retarget either side of the same object',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openLoop(p);
      const wires = p.locator('[data-wire]');
      await p.keyboard.press('v');
      await card(p, 'brief').click();
      assert.equal(await p.locator('[data-port]').count(), 4);
      const target = await edgeOf(p, 'rework', 'left');
      await dragTo(p, startHandle(p, 'bottom'), target, false);
      const planned = await previewAt(p, target);
      assert.equal(await wires.count(), 5);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.equal(await wires.count(), 5);
      await card(p, 'brief').click();
      await dragTo(p, startHandle(p, 'bottom'), target);
      await wires.nth(5).waitFor({ state: 'attached' });
      const edge = wires.last(),
        id = await edge.getAttribute('data-wire');
      assert.equal(await edge.getAttribute('d'), planned);
      assert.deepEqual(await getPorts(p), ['bottom', 'left']);
      const anchors = (side) => p.locator('[data-anchor=' + side + ']');
      const old = await wireD(p, id);
      await dragTo(p, anchors('end'), await edgeOf(p, 'rework', 'bottom'));
      const bent = await wireD(p, id);
      assert.notEqual(bent, old);
      assert.deepEqual(await getPorts(p), ['bottom', 'bottom']);
      await dragTo(p, anchors('start'), await edgeOf(p, 'brief', 'left'));
      assert.deepEqual(await getPorts(p), ['left', 'bottom']);
      await click(p, 'Reverse connector');
      assert.deepEqual(await getPorts(p), ['bottom', 'left']);
      await p.keyboard.press('Shift+u');
      assert.deepEqual(await getPorts(p), ['', '']);
      await click(p, 'Undo');
      await p.keyboard.press('Escape');
      const restored = await wireD(p, id);
      await p.getByText('Saved', { exact: true }).waitFor();
      await p.reload();
      assert.equal(await wireD(p, id), restored);
      const download = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Save .foldot');
      const graph = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
      const saved = graph.entities.find((s) => s.id === 'shape:' + id).properties;
      assert.deepEqual([saved.fromPort, saved.toPort], ['bottom', 'left']);
      await p.keyboard.press('Escape');
      const editor = await page(await save(p, 'loop', 'Editable'));
      assert.equal(await wireD(editor, id), restored);
      const svg = editor.waitForEvent('download');
      await click(editor, 'Export');
      await click(editor, 'Export SVG');
      assert.ok(readFileSync(await (await svg).path(), 'utf8').includes('d="' + restored + '"'));
      await editor.keyboard.press('Escape');
      const show = await page(await save(editor, 'loop-player', 'Presentation'), true);
      await show.locator('.pr-play').getByText('Retry').waitFor();
      const paths = await show
        .locator('[data-slide-wires] path[marker-end]')
        .evaluateAll((nodes) => nodes.map((e) => e.getAttribute('d')));
      assert.ok(paths.includes(restored));
      assert.equal(await show.locator('[data-port]').count(), 0);
    },
  );
test('Bézier side selection from the toolbar remains editable with keyboard, automatic placement and undo', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Preview Review loop');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  const initial = await wireD(p, 'start');
  await p.locator('[data-wire-label=start]').click();
  await click(p, 'Line style');
  const start = p.getByLabel('Start side', { exact: true }),
    end = p.getByLabel('End side', { exact: true });
  await start.selectOption('bottom');
  await end.selectOption('bottom');
  assert.notEqual(await wireD(p, 'start'), initial);
  await end.selectOption('');
  await p.keyboard.press('Escape');
  assert.deepEqual(await getPorts(p), ['bottom', '']);
  await click(p, 'Undo');
  await click(p, 'Undo');
  await click(p, 'Undo');
  assert.equal(await wireD(p, 'start'), initial);
  await p.locator('[data-wire-label=start]').click();
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('end side top');
  await search.press('Enter');
  assert.deepEqual(await getPorts(p), ['right', 'top']);
  await click(p, 'Undo');
  assert.equal(await wireD(p, 'start'), initial);
});
test('Bézier connection handles support tap then tap, empty-space cancellation and locked targets', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openLoop(p);
  await p.keyboard.press('v');
  await card(p, 'brief').tap();
  await startHandle(p, 'bottom').tap();
  await p.touchscreen.tap(...(await edgeOf(p, 'rework', 'bottom')));
  await p.locator('[data-wire]').nth(5).waitFor({ state: 'attached' });
  assert.deepEqual(await getPorts(p), ['bottom', 'bottom']);
  await p.keyboard.press('Escape');
  await card(p, 'layout').tap();
  await click(p, 'Lock');
  await p.keyboard.press('Escape');
  await card(p, 'brief').tap();
  await startHandle(p, 'bottom').tap();
  // On a dense phone layout, neighboring cards can sit under a source target.
  assert.equal(await p.locator('[data-port]').count(), 0);
  await card(p, 'layout').tap();
  assert.equal(await p.locator('[data-wire]').count(), 6);
  await p.keyboard.press('Escape');
  await card(p, 'brief').tap();
  await startHandle(p, 'bottom').tap();
  await p.touchscreen.tap(200, 640);
  assert.equal(await p.locator('[data-wire]').count(), 6);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[data-connection-preview]').count(), 0);
});
test(
  'Bézier pinned links sync and stale endpoint drags preserve a peer edit',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openLoop(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await a.keyboard.press('v');
    await card(a, 'brief').click();
    await dragTo(a, startHandle(a, 'bottom'), await edgeOf(a, 'rework', 'left'), false);
    assert.equal(await b.locator('[data-wire]').count(), 5);
    await a.mouse.up();
    await b.locator('[data-wire]').nth(5).waitFor({ state: 'attached' });
    const id = await a.locator('[data-wire]').last().getAttribute('data-wire');
    assert.equal(await wireD(b, id), await wireD(a, id));
    await a.keyboard.press('Escape');
    for (const p of [a, b]) await p.mouse.click(...(await middleOf(p.locator('[data-wire-label=retry]'))));
    await dragTo(a, a.locator('[data-anchor=end]'), await edgeOf(a, 'layout', 'left'), false);
    await click(b, 'Line style');
    await b.getByLabel('End side', { exact: true }).selectOption('right');
    const remote = await wireD(b, 'retry');
    await b.keyboard.press('Escape');
    const field = b.getByLabel('Connector label');
    await field.fill('Return');
    await field.press('Enter');
    await a.locator('.pr-wires').getByText('Return', { exact: true }).waitFor();
    await a.mouse.up();
    assert.equal(await wireD(a, 'retry'), remote);
    assert.deepEqual(await getPorts(a), ['top', 'right']);
    await click(a, 'Undo');
    await b.locator('[data-wire="' + id + '"]').waitFor({ state: 'detached' });
    assert.equal(await wireD(b, 'retry'), remote);
    await click(owner, 'Revoke view link');
  },
);

async function openSignal(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/signal-flow.foldot');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire=one]').waitFor({ state: 'attached' });
}
const edgeLocation = async (p, id, u, v) =>
  card(p, id).evaluate(
    (el, [u, v]) => {
      const r = el.getBoundingClientRect();
      const m = new DOMMatrix(getComputedStyle(el).transform);
      const scale = r.width / (el.offsetWidth * Math.abs(m.a) + el.offsetHeight * Math.abs(m.c));
      const x = (u - 0.5) * el.offsetWidth,
        y = (v - 0.5) * el.offsetHeight;
      return [
        r.left + r.width / 2 + (x * m.a + y * m.c) * scale,
        r.top + r.height / 2 + (x * m.b + y * m.d) * scale,
      ];
    },
    [u, v],
  );
const wireEnd = (p, id, start = false) =>
  p.locator('[data-wire="' + id + '"]').evaluate((el, first) => {
    const pt = el.getPointAtLength(first ? 0 : el.getTotalLength()).matrixTransform(el.getScreenCTM());
    return [pt.x, pt.y];
  }, start);
const nearEdge = (actual, expected, epsilon = 1.5) =>
  assert.ok(
    Math.hypot(expected[0] - actual[0], expected[1] - actual[1]) < epsilon,
    JSON.stringify({ actual, expected }),
  );
async function pinField(p, which, value) {
  const field = p.getByLabel(which + ' percent', { exact: true });
  await field.fill(String(value));
  await field.press('Enter');
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' Bézier perimeter handles support a precise drag, coordinate input, reversal and offline transfer',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openSignal(p);
      const input = await edgeLocation(p, 'synth', 1, 0.21),
        output = await edgeLocation(p, 'mixer', 0, 0.335);
      await p.keyboard.press('l');
      await p.mouse.move(...input);
      await p.locator('[data-edge-preview]').first().waitFor({ state: 'attached' });
      await p.mouse.down();
      await p.mouse.move(...output, { steps: 10 });
      const preview = await previewAt(p, output);
      await p.mouse.up();
      const added = p.locator('[data-wire]').nth(5);
      await added.waitFor({ state: 'attached' });
      const id = await added.getAttribute('data-wire');
      assert.equal(await wireD(p, id), preview);
      nearEdge(await wireEnd(p, id, true), input);
      nearEdge(await wireEnd(p, id), output);
      assert.deepEqual(await getPorts(p), ['custom', 'custom']);
      await click(p, 'Line style');
      await pinField(p, 'End Y', 85);
      nearEdge(await wireEnd(p, id), await edgeLocation(p, 'mixer', 0, 0.85));
      const exact = await wireD(p, id);
      await pinField(p, 'End Y', 120);
      assert.equal(await wireD(p, id), exact);
      await p.keyboard.press('Escape');
      await click(p, 'Reverse connector');
      nearEdge(await wireEnd(p, id, true), await edgeLocation(p, 'mixer', 0, 0.85));
      await click(p, 'Reverse connector');
      assert.equal(await wireD(p, id), exact);
      await p.keyboard.press('Shift+u');
      assert.deepEqual(await getPorts(p), ['', '']);
      await click(p, 'Undo');
      assert.equal(await wireD(p, id), exact);
      await p.keyboard.press('Escape');
      await p.getByText('Saved', { exact: true }).waitFor();
      await p.reload();
      assert.equal(await wireD(p, id), exact);
      const source = await page(await save(p, 'signal', 'Editable'));
      assert.equal(await wireD(source, id), exact);
      const svg = source.waitForEvent('download');
      await click(source, 'Export');
      await click(source, 'Export SVG');
      assert.ok(readFileSync(await (await svg).path(), 'utf8').includes('d="' + exact + '"'));
      await source.keyboard.press('Escape');
      const mobile = await page(await save(source, 'signal-play', 'Presentation'), true);
      await mobile.locator('.pr-play').getByText('Input 1', { exact: true }).waitFor();
      const paths = await mobile
        .locator('.pr-screen [data-slide-wires] path[marker-end]')
        .evaluateAll((lines) => lines.map((l) => l.getAttribute('d')));
      assert.ok(paths.includes(exact));
      assert.equal(await mobile.locator('[data-edge-preview]').count(), 0);
    },
  );
test('Bézier perimeter snapping can bypass a midpoint, return to automatic and slide around rounded corners', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await click(p, 'Board menu');
  await click(p, 'Templates');
  await click(p, 'Preview Signal flow');
  await click(p, 'Create board');
  await p.waitForURL(/#local=/);
  const target = await edgeLocation(p, 'mixer', 0, 0.52);
  await p.locator('[data-wire-label=one]').click();
  const end = p.locator('[data-anchor=end]');
  await dragTo(p, end, target);
  assert.deepEqual(await getPorts(p), ['right', 'left']);
  await p.keyboard.down('Alt');
  await dragTo(p, end, target);
  await p.keyboard.up('Alt');
  assert.deepEqual(await getPorts(p), ['right', 'custom']);
  nearEdge(await wireEnd(p, 'one'), target);
  await dragTo(p, end, await middleOf(card(p, 'mixer')));
  assert.deepEqual(await getPorts(p), ['right', '']);
  const corner = await edgeLocation(p, 'mixer', 0.02, 0.02);
  await dragTo(p, end, corner);
  const result = await wireEnd(p, 'one');
  const center = await edgeLocation(p, 'mixer', 22 / 208, 22 / 300);
  const box = await card(p, 'mixer').boundingBox();
  assert.ok(Math.abs(Math.hypot(result[0] - center[0], result[1] - center[1]) - (22 * box.width) / 208) < 1);
  await dragTo(p, end, await edgeLocation(p, 'mixer', 0, 0.61), false);
  await p.keyboard.press('Escape');
  await p.mouse.up();
  nearEdge(await wireEnd(p, 'one'), result);
});
test(
  'Bézier perimeter coordinates let two editors pin different ends and undo one side in a live review',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSignal(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      review = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.mouse.click(...(await middleOf(p.locator('[data-wire-label=main]'))));
      await click(p, 'Line style');
    }
    await review.goto(await owner.getByLabel('View link', { exact: true }).inputValue());
    await review.getByText('Live', { exact: true }).waitFor();
    await click(review, 'Present');
    const first = await wireEnd(a, 'main', true);
    await Promise.all([pinField(a, 'Start Y', 82), pinField(b, 'End Y', 68)]);
    const waitForPoint = async (p, start, goal) =>
      p.waitForFunction(
        ([start, x, y]) => {
          const el = document.querySelector('[data-wire=main]');
          const pt = el.getPointAtLength(start ? 0 : el.getTotalLength()).matrixTransform(el.getScreenCTM());
          return Math.hypot(pt.x - x, pt.y - y) < 1.5;
        },
        [start, ...goal],
      );
    const source = await edgeLocation(a, 'mixer', 1, 0.82),
      target = await edgeLocation(a, 'monitors', 0, 0.68);
    for (const p of [a, b]) {
      await waitForPoint(p, true, source);
      await waitForPoint(p, false, target);
    }
    const waitView = (d) =>
      review.waitForFunction(
        (path) =>
          [...document.querySelectorAll('.pr-screen path[marker-end]')].some(
            (l) => l.getAttribute('d') === path,
          ),
        d,
      );
    await waitView(await wireD(a, 'main'));
    await click(a, 'Undo');
    await waitForPoint(b, true, first);
    nearEdge(await wireEnd(b, 'main'), target);
    await waitView(await wireD(b, 'main'));
    await click(owner, 'Revoke view link');
  },
);

test('Bézier perimeter can start and finish with separate touches and dismiss invalid coordinate edits', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openSignal(p);
  await p.locator('.pr-stage').waitFor();
  await p.keyboard.press('l');
  const input = await edgeLocation(p, 'mixer', 1, 0.21),
    output = await edgeLocation(p, 'synth', 0, 0.78);
  await p.touchscreen.tap(...input);
  await p.getByText('Choose a destination', { exact: false }).waitFor();
  await p.touchscreen.tap(...output);
  const added = p.locator('[data-wire]').nth(5);
  await added.waitFor({ state: 'attached' });
  const id = await added.getAttribute('data-wire');
  nearEdge(await wireEnd(p, id, true), input, 2);
  nearEdge(await wireEnd(p, id), output, 2);
  await action(p, 'Line style').tap();
  const y = p.getByLabel('Start Y percent');
  const initial = await y.inputValue(),
    before = await wireD(p, id);
  await y.fill('64');
  await y.press('Escape');
  assert.equal(await y.inputValue(), initial);
  assert.equal(await wireD(p, id), before);
  await pinField(p, 'Start Y', 63);
  assert.notEqual(await wireD(p, id), before);
  await p.keyboard.press('Escape');
  await click(p, 'Undo');
  assert.equal(await wireD(p, id), before);
});

const stepMenu = (p) => p.getByRole('menu', { name: 'Connect to new shape', exact: true });
const editContent = (p) => p.getByLabel('Edit content', { exact: true });
async function oneStep(p) {
  await click(p, 'Board menu');
  await click(p, 'New board');
  await p.waitForURL(/#local=/);
  await p.waitForFunction(
    () =>
      document.querySelector('input[aria-label="Board name"]')?.value === 'Untitled' &&
      !document.querySelector('[data-shape]'),
  );
  await p.mouse.click(220, 230);
  await p.keyboard.press('r');
  await p.mouse.click(318, 386);
  if (!(await editContent(p).count())) await p.keyboard.press('Enter');
  await editContent(p).fill('Review brief');
  await editContent(p).press('Enter');
  await p.keyboard.press('v');
  await p.locator('[data-kind=rect]').click();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' Bézier quick create waits for confirmation, supports undo and hands off a linked flow',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await oneStep(p);
      const menu = stepMenu(p),
        wires = p.locator('[data-wire]'),
        shapes = p.locator('[data-shape]');
      const drop = () => dragTo(p, startHandle(p, 'right'), [655, 386]);
      await drop();
      await menu.waitFor();
      assert.equal(await shapes.count(), 1);
      assert.equal(await wires.count(), 0);
      assert.equal(await p.locator('[data-connection-preview]').count(), 1);
      await p.keyboard.press('Escape');
      assert.equal(await menu.count(), 0);
      assert.equal(await shapes.count(), 1);
      await drop();
      await menu.getByRole('menuitem', { name: 'Diamond' }).click();
      await editContent(p).press('Enter');
      assert.equal(await shapes.count(), 2);
      assert.equal(await wires.count(), 1);
      await click(p, 'Undo');
      assert.equal(await shapes.count(), 1);
      assert.equal(await wires.count(), 0);
      await click(p, 'Redo');
      assert.equal(await shapes.count(), 2);
      assert.equal(await wires.count(), 1);
      const decision = p.locator('[data-kind=diamond]');
      nearEdge(await middleOf(decision), [655, 386]);
      await decision.click({ position: { x: 47, y: 29 } });
      await p.keyboard.press('Enter');
      await editContent(p).fill('Approved?');
      await editContent(p).press('Enter');
      await p.keyboard.press('Alt+Shift+n');
      await menu.waitFor();
      await p.keyboard.press('r');
      await editContent(p).fill('Publish');
      await editContent(p).press('Enter');
      assert.equal(await shapes.count(), 3);
      assert.equal(await wires.count(), 2);
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'connected', 'Editable'));
      await text(copy, 'Publish').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 2);
      assert.equal(await copy.locator('[data-shape]').count(), 3);
      const source = await copy.locator('[data-kind=rect]').first().getAttribute('data-shape');
      const id = await copy.locator('[data-wire]').first().getAttribute('data-wire');
      nearEdge(await wireEnd(copy, id, true), await edgeOf(copy, source, 'right'));
    },
  );
test('Bézier quick create supports two taps, a narrow viewport and a precise starting position', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openSignal(p);
  await p.keyboard.press('l');
  const input = await edgeLocation(p, 'synth', 0.995, 0.22);
  await p.touchscreen.tap(...input);
  await p.touchscreen.tap(302, 628);
  const menu = stepMenu(p);
  await menu.waitFor();
  const ghost = p.locator('.pr-quick-preview');
  await ghost.waitFor();
  nearEdge(await middleOf(ghost), [302, 628], 2);
  const r = await menu.boundingBox();
  const draft = await ghost.boundingBox();
  assert.ok(r.y + r.height <= draft.y || r.y >= draft.y + draft.height);
  assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 390 && r.y + r.height <= 844);
  await menu.getByRole('menuitem', { name: 'Sticky note' }).tap();
  await shot(p, 'quick-touch-drop');
  nearEdge(await middleOf(p.locator('[data-kind=note]').last()), [302, 628], 2);
  const lower = await startHandle(p, 'bottom').boundingBox();
  const zoom = await p.locator('.pr-zoom').boundingBox();
  assert.ok(lower.height >= 43.99 && lower.y + lower.height <= zoom.y);
  await editContent(p).fill('Monitor');
  await editContent(p).press('Enter');
  const wires = p.locator('[data-wire]');
  assert.equal(await wires.count(), 6);
  nearEdge(await wireEnd(p, await wires.last().getAttribute('data-wire'), true), input, 3);
  nearEdge(await middleOf(p.locator('[data-kind=note]').last()), [302, 628], 2);
});
test('Bézier quick create uses menu keys, ignores locked objects and stays out of the way when retargeting', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openSignal(p);
  await p.keyboard.press('v');
  await card(p, 'synth').click();
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('connect to new shape');
  await search.press('Enter');
  const menu = stepMenu(p);
  await menu.waitFor();
  await p.keyboard.press('End');
  await p.keyboard.press('Enter');
  assert.equal(await menu.count(), 0);
  await card(p, 'synth').click();
  await click(p, 'Lock');
  await p.keyboard.press('Escape');
  await card(p, 'voice').click();
  await dragTo(p, startHandle(p, 'right'), await middleOf(card(p, 'synth')));
  assert.equal(await menu.count(), 0);
  await p.mouse.click(...(await middleOf(p.locator('[data-wire-label=cue]'))));
  const prior = await wireD(p, 'cue');
  await dragTo(p, p.locator('[data-anchor=end]'), [800, 633]);
  assert.equal(await menu.count(), 0);
  assert.equal(await wireD(p, 'cue'), prior);
});
test(
  'Bézier quick create keeps drafts private and respects a peer lock before commit',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSignal(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
    }
    const links = b.locator('[data-wire]');
    await card(a, 'synth').click();
    await a.keyboard.press('Alt+Shift+n');
    await stepMenu(a).waitFor();
    await a.locator('.pr-quick-preview').waitFor();
    assert.equal(await b.locator('.pr-quick-preview').count(), 0);
    assert.equal(await links.count(), 5);
    await card(b, 'synth').click();
    await click(b, 'Lock');
    await startHandle(a, 'right').waitFor({ state: 'detached' });
    await a.locator('.pr-quick-preview').waitFor({ state: 'detached' });
    await a.keyboard.press('n');
    await a.getByText('This starting object is no longer available.').waitFor();
    assert.equal(await links.count(), 5);
    await card(a, 'bass').click();
    await a.keyboard.press('Alt+Shift+n');
    await stepMenu(a).waitFor();
    await a.keyboard.press('n');
    await editContent(a).press('Enter');
    await links.nth(5).waitFor({ state: 'attached' });
    assert.equal(await b.locator('[data-kind=note]').count(), 1);
    await click(a, 'Undo');
    await links.nth(5).waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-kind=note]').count(), 0);
  },
);

test('Bézier quick create repeats notes from the keyboard and produces a playable offline prototype', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await startFromNotes(p);
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  const first = p.locator('.pr-stage .pr-note').filter({ hasText: 'Explore trails' });
  await first.click();
  for (const title of ['Follow the river', 'Reach the bridge']) {
    await p.keyboard.press('Alt+Shift+n');
    await stepMenu(p).waitFor();
    assert.ok(
      await stepMenu(p)
        .getByRole('menuitem', { name: 'Sticky note' })
        .evaluate((el) => el === document.activeElement),
    );
    await p.keyboard.press('Enter');
    await editContent(p).fill(title);
    await editContent(p).press('Enter');
  }
  const notes = p.locator('.pr-stage .pr-note');
  assert.equal(await notes.count(), 5);
  assert.equal(await p.locator('[data-wire]').count(), 2);
  const colors = await notes.evaluateAll((ns) => ns.map((n) => getComputedStyle(n).backgroundColor));
  assert.equal(colors[0], colors[3]);
  assert.equal(colors[0], colors[4]);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await first.click();
  for (const title of ['Follow the river', 'Reach the bridge'])
    await notes.filter({ hasText: title }).click({ modifiers: ['Shift'] });
  await click(p, 'Properties');
  await click(p, 'Create prototype');
  await p.locator('.pr-stage .pr-frame').nth(2).waitFor();
  const exported = await page(await save(p, 'connected-notes', 'Presentation'), true);
  await link(exported, /Follow the river/);
  await link(exported, /Reach the bridge/);
  await link(exported, /Restart$/);
});

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' Bézier quick repeat keeps sticky notes separate and connects new shapes while typing',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      const field = editContent(p);
      const notes = p.locator('.pr-stage .pr-note'),
        wires = p.locator('[data-wire]');
      await startFromNotes(p);
      await p.keyboard.press('Escape');
      await p.keyboard.press('v');
      const first = notes.filter({ hasText: 'Explore trails' });
      await first.dblclick();
      await field.fill('Explore trails today');
      await field.press('Control+Enter');
      await notes.nth(3).waitFor();
      assert.equal(await field.inputValue(), '');
      assert.ok(await field.evaluate((e) => document.activeElement === e));
      await field.fill('Look up weather');
      await field.press('Meta+Enter');
      await notes.nth(4).waitFor();
      await field.fill('Pack water');
      await field.press('Enter');
      assert.equal(await wires.count(), 0);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      for (const name of ['Explore trails today', 'Look up weather', 'Pack water'])
        await notes.filter({ hasText: name }).waitFor();
      const bounds = await notes.evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
      assert.ok(bounds[3].left > bounds[0].right && bounds[4].left > bounds[3].right);
      assert.ok(Math.abs(bounds[3].width - bounds[0].width) < 1);
      await notes.last().click();
      await p.keyboard.press('Control+Enter');
      await field.press('Enter');
      const latest = await notes.last().boundingBox();
      assert.ok(latest.x + latest.width <= 1360);
      await p.keyboard.press('Shift+1');
      assert.equal(await notes.count(), 6);
      await click(p, 'Undo');
      assert.equal(await notes.count(), 5);
      await oneStep(p);
      const rect = p.locator('[data-kind=rect]');
      await p.keyboard.press('Control+Enter');
      await field.fill('Check details');
      await field.press('Control+Enter');
      await field.fill('Send for approval');
      await field.press('Enter');
      assert.equal(await rect.count(), 3);
      assert.equal(await wires.count(), 2);
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'repeat-steps', 'Editable'));
      await text(copy, 'Send for approval').waitFor();
      await text(copy, 'Check details').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 2);
    },
  );
test('Bézier quick repeat protects composition, avoids locked sources and leaves typed content on undo', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await oneStep(p);
  const rect = p.locator('[data-kind=rect]'),
    wires = p.locator('[data-wire]'),
    field = editContent(p);
  await p.keyboard.press('Enter');
  await field.fill('初次评审');
  await field.evaluate((el) =>
    el.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        ctrlKey: true,
        isComposing: true,
        bubbles: true,
      }),
    ),
  );
  assert.equal(await rect.count(), 1);
  assert.equal(await field.inputValue(), '初次评审');
  await field.press('Control+Enter');
  await field.press('Enter');
  assert.equal(await wires.count(), 1);
  await click(p, 'Undo');
  await text(p, '初次评审').waitFor();
  assert.equal(await wires.count(), 0);
  assert.equal(await rect.count(), 1);
  await rect.click();
  await click(p, 'Lock');
  await p.keyboard.press('Control+Enter');
  assert.equal(await rect.count(), 1);
  assert.equal(await wires.count(), 0);
});
test(
  'Bézier quick repeat sends the committed label and a new connection to a peer',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await oneStep(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await a.keyboard.press('v');
    await a.locator('[data-kind=rect]').dblclick();
    await editContent(a).fill('Ask for a review');
    await editContent(a).press('Control+Enter');
    await editContent(a).press('Enter');
    await b.locator('[data-wire]').waitFor({ state: 'attached' });
    await text(b, 'Ask for a review').waitFor();
    assert.equal(await b.locator('[data-kind=rect]').count(), 2);
    await click(a, 'Undo');
    await b.locator('[data-wire]').waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-kind=rect]').count(), 1);
    await text(b, 'Ask for a review').waitFor();
  },
);

async function openRail(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/rail-services.foldot');
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire=express]').waitFor({ state: 'attached' });
}
const railMarkers = (p, id = 'express') =>
  p.locator('[data-wire="' + id + '"]').evaluate((el) => {
    const path = el.previousElementSibling;
    return ['start', 'end'].map((where) => {
      const id = path.getAttribute('marker-' + where)?.slice(5, -1);
      if (!id) return null;
      const marker = document.getElementById(id);
      const tip = marker.querySelector('path');
      return {
        d: tip.getAttribute('d'),
        stroke: tip.getAttribute('stroke'),
        fill: tip.getAttribute('fill'),
        orient: marker.getAttribute('orient'),
      };
    });
  });
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' Bézier independent tips match the toolbar, keyboard, vector and offline player',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openRail(p);
      const original = await railMarkers(p);
      assert.match(original[0].d, / A /);
      assert.equal(original[0].orient, 'auto-start-reverse');
      assert.equal(original[1].orient, 'auto');
      assert.equal(original[1].fill, '#006f63');
      const initial = await wireD(p, 'express');
      await pickWire(p, 'express');
      await click(p, 'Line style');
      await click(p, 'Start tip · Bar');
      await click(p, 'End tip · Diamond');
      await click(p, 'Line color #dc4249');
      await click(p, 'Dash dot');
      const tips = await railMarkers(p);
      assert.equal(tips[0].fill, 'none');
      assert.match(tips[0].d, / V /);
      assert.equal(tips[0].stroke, '#dc4249');
      assert.equal(tips[1].fill, '#dc4249');
      assert.match(tips[1].d, / L .* L .* L /);
      await click(p, 'Swap tips');
      const swapped = await railMarkers(p);
      assert.deepEqual(
        swapped.map((t) => t.d),
        [tips[1].d, tips[0].d],
      );
      assert.equal(await wireD(p, 'express'), initial);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+y');
      assert.deepEqual(await railMarkers(p), tips);
      await p.keyboard.press('Shift+i');
      assert.deepEqual(await railMarkers(p), [null, tips[1]]);
      await p.keyboard.press('Shift+o');
      assert.match((await railMarkers(p))[1].d, / A /);
      await p.keyboard.press('Control+k');
      const search = p.getByLabel('Find tools and actions');
      await search.fill('start tip bar');
      await search.press('Enter');
      await p.keyboard.press('Control+k');
      await search.fill('end tip diamond');
      await search.press('Enter');
      assert.deepEqual(await railMarkers(p), tips);
      await p.keyboard.press('Shift+r');
      assert.notEqual(await wireD(p, 'express'), initial);
      assert.deepEqual(await railMarkers(p), tips);
      await p.keyboard.press('Shift+r');
      await click(p, 'Line style');
      await click(p, 'Arrowheads None');
      assert.deepEqual(await railMarkers(p), [null, null]);
      await p.keyboard.press('Escape');
      await click(p, 'Undo');
      assert.deepEqual(await railMarkers(p), tips);
      await p.getByText('Saved', { exact: true }).waitFor();
      await p.reload();
      assert.deepEqual(await railMarkers(p), tips);
      const dl = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Export SVG');
      const svg = readFileSync(await (await dl).path(), 'utf8');
      for (const tip of tips)
        assert.ok(svg.includes('d="' + tip.d + '" fill="' + tip.fill + '" stroke="' + tip.stroke + '"'));
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'routes', 'Editable'));
      assert.deepEqual(await railMarkers(copy), tips);
      const player = await page(await save(copy, 'rail', 'Presentation'), true);
      const line = player.locator('[data-slide-wires] path[stroke="#dc4249"][marker-start]');
      await line.waitFor({ state: 'attached' });
      assert.equal(await line.getAttribute('d'), initial);
      const result = await line.evaluate((path) =>
        ['start', 'end'].map((pos) => {
          const ref = path.getAttribute('marker-' + pos).slice(5, -1);
          return document.getElementById(ref).querySelector('path').getAttribute('d');
        }),
      );
      assert.deepEqual(
        result,
        tips.map((x) => x.d),
      );
      assert.equal(await player.locator('.pr-stage').count(), 0);
    },
  );
test('Bézier independent tips stay reachable at phone widths, including start-only and repeated tips', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openRail(p);
  await p.keyboard.press('Shift+1');
  const label = p.locator('[data-wire-label=express]');
  await p.touchscreen.tap(...(await middleOf(label)));
  await action(p, 'Line style').tap();
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const menu = p.getByRole('group', { name: 'Line appearance' });
    const r = await menu.boundingBox();
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height);
    assert.ok(await menu.evaluate((e) => e.scrollWidth <= e.clientWidth));
    await action(p, 'Start tip · Open arrow').tap();
    await action(p, 'End tip · None').tap();
    const [a, b] = await railMarkers(p);
    assert.equal(a.fill, 'none');
    assert.equal(b, null);
    await action(p, 'End tip · Open arrow').tap();
    assert.ok(await action(p, 'Swap tips').isDisabled());
    await action(p, 'Start tip · Circle').tap();
    await action(p, 'End tip · Inward triangle').tap();
    assert.equal((await railMarkers(p))[1].fill, '#006f63');
  }
});
test(
  'Bézier independent tips on a live wire merge across editors and undo only one end in review',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openRail(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      view = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await pickWire(p, 'express');
      await click(p, 'Line style');
    }
    await view.goto(await owner.getByLabel('View link', { exact: true }).inputValue());
    await view.getByText('Live', { exact: true }).waitFor();
    await click(view, 'Present');
    const first = await railMarkers(a),
      bar = (await railMarkers(a, 'shuttle'))[0].d,
      diamond = (await railMarkers(a, 'night'))[1].d;
    const check = (p, start, end) =>
      p.waitForFunction(
        ([start, end]) => {
          const line =
            document.querySelector('[data-wire=express]')?.previousElementSibling ??
            document.querySelector('[data-slide-wires] path[marker-start][stroke="#006f63"]');
          if (!line) return false;
          return [start, end].every((d, i) => {
            const id = line.getAttribute(i ? 'marker-end' : 'marker-start')?.slice(5, -1);
            return id && document.getElementById(id)?.querySelector('path')?.getAttribute('d') === d;
          });
        },
        [start, end],
      );
    await Promise.all([click(a, 'Start tip · Bar'), click(b, 'End tip · Diamond')]);
    for (const p of [a, b, view]) await check(p, bar, diamond);
    await click(a, 'Undo');
    for (const p of [a, b, view]) await check(p, first[0].d, diamond);
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await check(b, first[0].d, diamond);
    await click(owner, 'Revoke view link');
  },
);

const wireHalo = (p) => p.locator('[data-wire-selected]');
async function extendWire(p, id, label = false) {
  const point = await p.locator('[data-wire="' + id + '"]').evaluate((el) => {
    const v = el.getPointAtLength(el.getTotalLength() * 0.25).matrixTransform(el.getScreenCTM());
    return [v.x, v.y];
  });
  await p.keyboard.down('Shift');
  await p.mouse.click(...(label ? await middleOf(p.locator('[data-wire-label="' + id + '"]')) : point));
  await p.keyboard.up('Shift');
}
async function paintedWires(p) {
  return p.locator('[data-wire]').evaluateAll((lines) =>
    Object.fromEntries(
      lines.map((hit) => {
        const line = hit.previousElementSibling;
        const tip = (pos) => {
          const ref = line.getAttribute('marker-' + pos);
          return ref && document.getElementById(ref.slice(5, -1)).querySelector('path').getAttribute('d');
        };
        return [
          hit.getAttribute('data-wire'),
          {
            d: line.getAttribute('d'),
            dash: line.getAttribute('stroke-dasharray'),
            stroke: line.getAttribute('stroke'),
            weight: line.getAttribute('stroke-width'),
            start: tip('start'),
            end: tip('end'),
          },
        ];
      }),
    ),
  );
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' Bézier multi-select edits one channel, swaps individual tips and preserves offline playback',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openRail(p);
      const initial = await paintedWires(p);
      await pickWire(p, 'express');
      await extendWire(p, 'local');
      await extendWire(p, 'night', true);
      assert.equal(await wireHalo(p).count(), 3);
      assert.equal(await p.locator('[data-anchor]').count(), 0);
      assert.equal(await p.getByLabel('Connector label').count(), 0);
      await click(p, 'Line style');
      assert.equal(
        await p.getByRole('group', { name: 'Line appearance' }).getByText('Mixed', { exact: true }).count(),
        4,
      );
      assert.equal(await action(p, 'Line weight 4').getAttribute('aria-pressed'), 'true');
      assert.equal(await p.getByLabel('Line hex color').inputValue(), '');
      assert.equal(await p.getByLabel('Start side', { exact: true }).count(), 0);
      await click(p, 'Swap tips');
      const swapped = await paintedWires(p);
      for (const id of ['express', 'local', 'night']) {
        assert.deepEqual(swapped[id], { ...initial[id], start: initial[id].end, end: initial[id].start });
      }
      assert.deepEqual(swapped.shuttle, initial.shuttle);
      await p.keyboard.press('Escape');
      await click(p, 'Undo');
      assert.deepEqual(await paintedWires(p), initial);
      await click(p, 'Line style');
      const color = p.getByLabel('Line hex color');
      await color.fill('bad-value');
      await color.press('Enter');
      assert.equal(await color.inputValue(), '');
      await color.fill('#203040');
      await color.press('Escape');
      assert.equal(await color.inputValue(), '');
      await color.fill('059');
      await color.press('Enter');
      assert.equal(await color.inputValue(), '#005599');
      await p.keyboard.press('Escape');
      const changed = await paintedWires(p);
      for (const id of ['express', 'local', 'night'])
        assert.deepEqual(changed[id], { ...initial[id], stroke: '#005599' });
      assert.deepEqual(changed.shuttle, initial.shuttle);
      await p.keyboard.press('Control+z');
      assert.deepEqual(await paintedWires(p), initial);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await paintedWires(p), changed);
      await p.keyboard.press('Escape');
      assert.equal(await wireHalo(p).count(), 0);
      const copy = await page(await save(p, 'routes-edited', 'Editable'));
      await copy.locator('[data-wire=express]').waitFor({ state: 'attached' });
      assert.deepEqual(await paintedWires(copy), changed);
      const player = await page(await save(copy, 'routes-preview', 'Presentation'), true);
      await player.locator('[data-slide-wires] path[marker-end]').first().waitFor({ state: 'attached' });
      assert.equal(await player.locator('[data-slide-wires] path[marker-end][stroke="#005599"]').count(), 3);
      assert.equal(await player.locator('[data-wire-selected]').count(), 0);
    },
  );
test('Bézier multi-select copies appearance without changing labels or routes, deletes together and restores the graph', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openRail(p);
  const before = await paintedWires(p),
    cardCount = await p.locator('[data-shape]').count();
  await pickWire(p, 'local');
  await p.keyboard.press('Control+Alt+c');
  await pickWire(p, 'express');
  await extendWire(p, 'shuttle', true);
  await p.keyboard.press('Control+Alt+v');
  const after = await paintedWires(p);
  for (const id of ['express', 'shuttle']) assert.deepEqual(after[id], { ...before.local, d: before[id].d });
  assert.deepEqual(after.night, before.night);
  await click(p, 'Undo');
  assert.deepEqual(await paintedWires(p), before);
  await extendWire(p, 'express');
  assert.equal(await wireHalo(p).count(), 0);
  assert.equal(await p.getByLabel('Connector label').inputValue(), 'Shuttle');
  await extendWire(p, 'express', true);
  await click(p, 'Delete selected connectors');
  assert.equal(await p.locator('[data-wire]').count(), 2);
  assert.equal(await p.locator('[data-shape]').count(), cardCount);
  await click(p, 'Undo');
  assert.deepEqual(await paintedWires(p), before);
  await p.keyboard.press('Shift+k');
  assert.equal(await wireHalo(p).count(), 4);
  await p.keyboard.press('2');
  assert.equal(await action(p, 'curve').getAttribute('aria-pressed'), 'true');
  await p.keyboard.press('Shift+q');
  assert.equal(await action(p, 'Auto route').getAttribute('aria-pressed'), 'true');
  await p.keyboard.press('Backspace');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 4);
});
test('Bézier multi-select supports touch toggling and style paste at narrow widths', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openRail(p);
  const tap = async (id) =>
    p.touchscreen.tap(...(await middleOf(p.locator('[data-wire-label="' + id + '"]'))));
  await p.keyboard.press('Shift+1');
  await tap('local');
  await action(p, 'Line style').tap();
  await action(p, 'Copy style').tap();
  await p.keyboard.press('Escape');
  await tap('express');
  await action(p, 'Select multiple connectors').tap();
  await tap('night');
  await tap('shuttle');
  assert.equal(await wireHalo(p).count(), 3);
  await tap('shuttle');
  assert.equal(await wireHalo(p).count(), 2);
  await action(p, 'Line style').tap();
  assert.ok(await action(p, 'Paste style').isEnabled());
  const toolbar = p.getByRole('toolbar', { name: 'Connector', exact: true });
  const menu = p.getByRole('group', { name: 'Line appearance' });
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const el of [toolbar, menu])
      assert.ok(
        await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.x >= 0 &&
            r.right <= innerWidth + 1 &&
            r.bottom <= innerHeight + 1 &&
            e.scrollWidth <= e.clientWidth + 1
          );
        }),
      );
  }
  await action(p, 'Paste style').tap();
  await p.keyboard.press('Escape');
  const after = await paintedWires(p);
  assert.equal(after.express.stroke, after.local.stroke);
  assert.equal(after.night.end, after.local.end);
  await action(p, 'Select all connectors').tap();
  assert.equal(await wireHalo(p).count(), 4);
  await p.keyboard.press('Escape');
  assert.equal(await wireHalo(p).count(), 0);
});
test('Bézier multi-select filters locked and hidden wires and clears at page changes', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const graph = JSON.parse(readFileSync('examples/rail-services.foldot', 'utf8'));
  graph.entities.find((e) => e.id === 'shape:night').properties.locked = true;
  graph.entities.find((e) => e.id === 'shape:local-from').properties.hidden = true;
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'locked.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(graph)),
  });
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire=express]').waitFor({ state: 'attached' });
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('select all connectors');
  await search.press('Enter');
  assert.equal(await wireHalo(p).count(), 2);
  await extendWire(p, 'night');
  assert.equal(await wireHalo(p).count(), 2);
  await p.keyboard.press('Control+k');
  await search.fill('line weight 8');
  await search.press('Enter');
  await p.keyboard.press('Shift+2');
  await click(p, 'Export');
  const [dl] = await Promise.all([p.waitForEvent('download'), click(p, 'Save .foldot')]);
  const result = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  const weights = Object.fromEntries(
    result.entities.filter((e) => e.type === 'wire').map((e) => [e.id, e.properties.weight]),
  );
  assert.deepEqual(weights, { 'shape:express': 8, 'shape:local': 4, 'shape:night': 4, 'shape:shuttle': 8 });
  await p.keyboard.press('Escape');
  await click(p, 'Pages');
  await click(p, 'Add page');
  assert.equal(await wireHalo(p).count(), 0);
  assert.equal(await action(p, 'Line style').count(), 0);
});
test(
  'Bézier multi-select syncs to a viewer and preserves remote color and label through undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openRail(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      view = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await pickWire(p, 'express');
    }
    await view.goto(await owner.getByLabel('View link', { exact: true }).inputValue());
    await view.getByText('Live', { exact: true }).waitFor();
    await click(view, 'Present');
    await extendWire(a, 'night');
    assert.equal(await wireHalo(a).count(), 2);
    assert.equal(await wireHalo(b).count(), 0);
    await click(a, 'Line style');
    await click(b, 'Line style');
    await Promise.all([click(a, 'Line weight 8'), click(b, 'Line color #dc4249')]);
    await b.keyboard.press('Escape');
    await b.getByLabel('Connector label').fill('Direct');
    await b.getByLabel('Connector label').press('Enter');
    const review = view.locator('[data-slide-wires] path[marker-end][stroke-width="8"]');
    await review.nth(1).waitFor({ state: 'attached' });
    await view.locator('.pr-play').getByText('Direct', { exact: true }).waitFor();
    await a.keyboard.press('Escape');
    await click(a, 'Undo');
    await review.first().waitFor({ state: 'detached' });
    assert.equal(await view.locator('[data-slide-wires] path[marker-end][stroke="#dc4249"]').count(), 1);
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await b.locator('[data-wire-label=express]').filter({ hasText: 'Direct' }).waitFor();
    assert.equal((await paintedWires(b)).express.stroke, '#dc4249');
    await click(owner, 'Revoke view link');
  },
);

async function openLineMatches(p) {
  const graph = JSON.parse(readFileSync('examples/rail-services.foldot', 'utf8'));
  const props = (id) => graph.entities.find((e) => e.id === 'shape:' + id).properties;
  const common = { stroke: '#a91e67', weight: 2.5, dash: 'dotted', startTip: 'none', endTip: 'open' };
  Object.assign(props('express'), common);
  Object.assign(props('local'), common, {
    stroke: '#A91E67',
    startTip: undefined,
    endTip: undefined,
    arrowheads: 'end',
  });
  Object.assign(props('shuttle'), common, { weight: 6 });
  Object.assign(props('night'), common, { locked: true });
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'match.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(graph)),
  });
  await p.waitForURL(/#local=/);
  await p.locator('[data-wire=express]').waitFor({ state: 'attached' });
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' Bézier matching line styles handles older presets, locked wires, exact weights and single-step undo',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openLineMatches(p);
      const selected = () =>
        wireHalo(p).evaluateAll((els) => els.map((e) => e.getAttribute('data-wire-selected')).sort());
      await pickWire(p, 'express');
      await p.keyboard.press('Shift+j');
      assert.deepEqual(await selected(), ['express', 'local']);
      await click(p, 'Line style');
      const field = p.getByLabel('Custom line weight', { exact: true });
      assert.equal(await field.inputValue(), '2.5');
      for (const n of ['', '0.5', '41']) {
        await field.fill(n);
        await field.press('Enter');
        assert.equal(await field.inputValue(), '2.5');
      }
      await field.fill('12');
      await field.press('Escape');
      assert.equal(await field.inputValue(), '2.5');
      await field.press('ArrowUp');
      assert.equal(await field.inputValue(), '2.75');
      await field.press('Shift+ArrowUp');
      assert.equal(await field.inputValue(), '3.75');
      await field.press('Enter');
      await p.keyboard.press('Escape');
      await click(p, 'Undo');
      await click(p, 'Line style');
      assert.equal(await field.inputValue(), '2.5');
      await p.keyboard.press('Escape');
      await click(p, 'Redo');
      await click(p, 'Line style');
      assert.equal(await field.inputValue(), '3.75');
      await p.keyboard.press('Escape');
      await pickWire(p, 'local');
      await click(p, 'Line style');
      await p.getByLabel('Select same', { exact: true }).selectOption('stroke');
      assert.deepEqual(await selected(), ['express', 'local', 'shuttle']);
      await click(p, 'Line style');
      assert.equal(await field.inputValue(), '');
      await field.fill('4.125');
      await field.press('Enter');
      await click(p, 'End tip · Solid arrow');
      await click(p, 'Line color #008575');
      assert.equal(await p.getByLabel('Line hex color').inputValue(), '#008575');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'same-stroke', 'Editable'));
      await copy.locator('[data-wire=night]').waitFor({ state: 'attached' });
      await pickWire(copy, 'local');
      await copy.keyboard.press('Shift+j');
      assert.equal(await wireHalo(copy).count(), 3);
      await click(copy, 'Line style');
      assert.equal(await copy.getByLabel('Custom line weight').inputValue(), '4.125');
      await copy.keyboard.press('Escape');
      await copy.keyboard.press('Escape');
      const show = await page(await save(copy, 'stroke-show', 'Presentation'), true);
      await show.locator('[data-slide-wires] path[marker-end]').first().waitFor({ state: 'attached' });
      assert.equal(
        await show.locator('[data-slide-wires] path[marker-end][stroke-width="4.125"]').count(),
        3,
      );
      assert.equal(await show.locator('[data-slide-wires] path[marker-end][stroke-width="2.5"]').count(), 1);
    },
  );
test('Bézier matching line controls fit a two-row narrow selection and target the full thick stroke', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openRail(p);
  await pickWire(p, 'express');
  await p.keyboard.press('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('select same path type');
  await query.press('Enter');
  assert.equal(await wireHalo(p).count(), 2);
  await click(p, 'Line style');
  const field = p.getByLabel('Custom line weight');
  await field.fill('32');
  await field.press('Enter');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  const pos = await p.locator('[data-wire=express]').evaluate((el) => {
    const v = el.getPointAtLength(el.getTotalLength() * 0.35).matrixTransform(el.getScreenCTM());
    return [v.x, v.y + 13];
  });
  await p.mouse.click(...pos);
  await p.getByLabel('Connector label').waitFor();
  await p.keyboard.press('Shift+k');
  assert.equal(await wireHalo(p).count(), 4);
  for (const width of [320, 360, 375, 390, 428, 480]) {
    await p.setViewportSize({ width, height: 680 });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const toolbar = p.getByRole('toolbar', { name: 'Connector', exact: true });
    const rect = await toolbar.boundingBox();
    assert.ok(
      rect.height <= 86 && rect.x >= 0 && rect.x + rect.width <= width + 1,
      JSON.stringify({ width, rect }),
    );
    assert.ok(await toolbar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
});
test('Bézier matching line by color, weight, pattern, tips and path type works on touch', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openLineMatches(p);
  await p.keyboard.press('Shift+1');
  const source = p.locator('[data-wire-label=express]');
  for (const [key, n] of [
    ['stroke', 3],
    ['weight', 2],
    ['dash', 3],
    ['tips', 3],
    ['routing', 2],
    ['appearance', 2],
  ]) {
    await p.touchscreen.tap(...(await middleOf(source)));
    await action(p, 'Line style').tap();
    await p.getByLabel('Select same', { exact: true }).selectOption(key);
    assert.equal(await wireHalo(p).count(), n);
    await p.keyboard.press('Escape');
  }
});

async function openIsland(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/island-pass.foldot');
  await p.waitForURL(/#local=/);
  await card(p, 'idea-1').waitFor();
}
const storyReview = (p) => p.getByRole('dialog', { name: 'Update from notes', exact: true });
async function openUpdate(p) {
  await p.keyboard.press('v');
  await card(p, 'idea-1').click();
  await p.keyboard.press('Shift+f');
  await storyReview(p).waitFor();
}
async function includeTides(p) {
  const modal = storyReview(p);
  await modal.locator('summary').click();
  await modal.getByLabel('View tide times').check();
  await modal.getByText('7 changes', { exact: true }).waitFor();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' update from notes previews changes, adds a screen and preserves custom edits in offline copies',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 95000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine),
        p = await page();
      await openIsland(p);
      await openUpdate(p);
      const review = storyReview(p);
      await review.getByText('4 changes', { exact: true }).waitFor();
      await review.getByText('Your boarding pass', { exact: true }).waitFor();
      await review.getByText('Edited manually', { exact: true }).waitFor();
      await includeTides(p);
      await review.getByRole('button', { name: 'Cancel' }).click();
      assert.equal(await p.locator('.pr-stage .pr-frame').count(), 3);
      assert.equal(await text(p, 'Pick a time').count(), 1);
      await p.keyboard.press('Shift+f');
      await includeTides(p);
      await click(p, 'Apply changes');
      await review.waitFor({ state: 'hidden' });
      await p.locator('.pr-stage .pr-frame').nth(3).waitFor();
      await text(p, 'Your boarding pass').waitFor();
      await text(p, 'GATE  04     ·     2 ADULTS').waitFor();
      assert.equal(await text(p, 'Choose a sailing').count(), 2);
      assert.equal(await text(p, 'Pick a time').count(), 0);
      await click(p, 'Undo');
      await text(p, 'Pick a time').waitFor();
      assert.equal(await p.locator('.pr-stage .pr-frame').count(), 3);
      await click(p, 'Redo');
      await p.locator('.pr-stage .pr-frame').nth(3).waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      await p.getByText('Saved', { exact: true }).waitFor();
      await p.reload();
      await openUpdate(p);
      await review.getByText('No changes to apply', { exact: true }).waitFor();
      assert.ok(await action(p, 'Apply changes').isDisabled());
      await p.keyboard.press('Escape');
      await review.waitFor({ state: 'detached' });
      await p.keyboard.press('Escape');
      await click(p, 'Present');
      await link(p, /Check departures/);
      await link(p, /Show ticket/);
      await slideText(p, 'Your boarding pass').waitFor();
      await link(p, /Plan return/);
      await link(p, /Restart$/);
      await click(p, 'Exit presentation');
      await p.keyboard.press('Escape');
      const source = await page(await save(p, 'island-source', 'Editable'));
      await source.keyboard.press('v');
      await card(source, 'idea-1').dblclick();
      await editContent(source).fill('Next sailing');
      await editContent(source).press('Enter');
      await source.keyboard.press('Shift+f');
      await storyReview(source).getByText('Next sailing', { exact: true }).waitFor();
      await click(source, 'Apply changes');
      await storyReview(source).waitFor({ state: 'hidden' });
      const next = source.waitForEvent('download');
      await click(source, 'Save a copy');
      const revised = join(dir, 'ferry-revision.html');
      await (await next).saveAs(revised);
      const editor = await page(revised);
      await editor.locator('.pr-stage .pr-text').getByText('Next sailing', { exact: true }).waitFor();
      await click(editor, 'Export');
      const { payload, file } = await presentation(editor, dir, 'island-player');
      assert.doesNotMatch(
        JSON.stringify(payload),
        /sourceNote|storySlot|storyRoot|idea-1|Pick a time|Get a ticket/,
      );
      assert.equal(payload.graph.entities.filter((s) => s.type === 'frame').length, 4);
      const player = await page(file, true);
      await link(player, /Check departures/);
      await slideText(player, 'Next sailing').waitFor();
      await link(player, /Show ticket/);
      await link(player, /Plan return/);
      await link(player, /Restart$/);
      assert.equal(await player.locator('.pr-stage').count(), 0);
    },
  );
test('update from notes works on a newly generated flow, including returning to its sources', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await startFromNotes(p);
  await click(p, 'Properties');
  await click(p, 'Create prototype');
  await p.locator('.pr-stage .pr-frame').nth(2).waitFor();
  await click(p, 'Properties');
  await click(p, 'Select source notes');
  await p.locator('.pr-note.pr-picked').nth(2).waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await p.keyboard.press('v');
  await p.locator('.pr-note').filter({ hasText: 'Choose a guide' }).dblclick();
  await editContent(p).fill('Meet a guide');
  await editContent(p).press('Enter');
  await click(p, 'Properties');
  await click(p, 'Update from notes');
  await storyReview(p).getByText('2 changes', { exact: true }).waitFor();
  await click(p, 'Apply changes');
  await p.keyboard.press('Escape');
  await click(p, 'Present');
  await link(p, /Meet a guide/);
  await link(p, /Get a ticket/);
  await link(p, /Restart$/);
});
test(
  'update from notes protects an open preview when a peer writes and keeps review in sync through undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openIsland(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page(),
      viewer = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await viewer.goto(await owner.getByLabel('View link', { exact: true }).inputValue());
    await viewer.getByText('Live', { exact: true }).waitFor();
    await click(viewer, 'Present');
    await openUpdate(a);
    await includeTides(a);
    await b.keyboard.press('v');
    await card(b, 'idea-1').dblclick();
    await editContent(b).fill('Pick a morning');
    await editContent(b).press('Enter');
    await action(a, 'Refresh preview').waitFor();
    assert.equal(await action(a, 'Apply changes').count(), 0);
    await click(a, 'Refresh preview');
    await storyReview(a).getByText('Pick a morning', { exact: true }).waitFor();
    await click(a, 'Apply changes');
    await b.locator('.pr-stage .pr-text').getByText('Pick a morning', { exact: true }).waitFor();
    await viewer
      .locator('.pr-play')
      .getByRole('button', { name: /Check departures/ })
      .waitFor();
    await link(viewer, /Check departures/);
    await slideText(viewer, 'Pick a morning').waitFor();
    await click(a, 'Undo');
    await text(b, 'Pick a time').waitFor();
    await slideText(viewer, 'Pick a time').waitFor();
    assert.equal(await card(b, 'idea-1').innerText(), 'Pick a morning');
    await click(owner, 'Revoke view link');
  },
);
test('update from notes supports a narrow phone and cancels without adding frames', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openIsland(p);
  await p.keyboard.press('Shift+1');
  await p.waitForFunction(
    () => document.querySelector('[data-shape=idea-1]').getBoundingClientRect().width < 120,
  );
  await p.keyboard.press('v');
  await card(p, 'idea-1').tap();
  await action(p, 'Properties').tap();
  await action(p, 'Update from notes').tap();
  await includeTides(p);
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const el of [storyReview(p), action(p, 'Apply changes'), action(p, 'Cancel')]) {
      assert.ok(
        await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.top >= -1 &&
            r.bottom <= innerHeight + 1 &&
            r.left >= -1 &&
            r.right <= innerWidth + 1 &&
            e.clientWidth + 1 >= e.scrollWidth
          );
        }),
      );
    }
  }
  await action(p, 'Cancel').tap();
  await p.keyboard.press('Shift+1');
  await p.locator('.pr-stage .pr-frame').nth(2).waitFor();
  assert.equal(await p.locator('.pr-stage .pr-frame').count(), 3);
});

const designDialog = (p) => p.getByRole('dialog', { name: 'Use frame design', exact: true });
async function openRidge(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/ridge-club.foldot');
  await p.waitForURL(/#local=/);
  await card(p, 'note-0').waitFor();
}
async function mapRidge(p) {
  await p.getByLabel('Step number', { exact: true }).selectOption('badge');
  await p.getByLabel('Note color', { exact: true }).selectOption('banner');
  await p.locator('.pr-design-preview img').evaluate((img) => img.decode());
}
async function designThree(p) {
  await p.keyboard.press('v');
  await card(p, 'note-0').click();
  for (const id of ['note-1', 'note-2']) await card(p, id).click({ modifiers: ['Shift'] });
  await p.keyboard.press('Shift+h');
  await designDialog(p).waitFor();
  await mapRidge(p);
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' frame design builds from another page, extends and hands off a four-step flow',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openRidge(p);
      await designThree(p);
      assert.equal(await p.getByLabel('Source frame', { exact: true }).inputValue(), 'summit');
      await click(p, 'Preview Screen 02');
      const svg = decodeURIComponent(await designDialog(p).getByRole('img').getAttribute('src'));
      assert.match(svg, /Choose a date/);
      assert.match(svg, /Check spots/);
      await click(p, 'Create screens');
      const frames = p.locator('.pr-stage .pr-frame');
      await frames.nth(2).waitFor();
      await click(p, 'Undo');
      assert.equal(await frames.count(), 0);
      await click(p, 'Redo');
      await frames.nth(2).waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      await card(p, 'note-1').click();
      await p.keyboard.press('Shift+f');
      const modal = storyReview(p);
      await modal.locator('summary').click();
      await modal.getByLabel('View packing list').check();
      await modal.getByLabel('Design for new screens', { exact: true }).selectOption('summit');
      await mapRidge(p);
      await click(p, 'Apply changes');
      await frames.nth(3).waitFor();
      await text(p, '04').waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const source = await page(await save(p, 'ridge', 'Editable'));
      await source.keyboard.press('v');
      await card(source, 'note-1').dblclick();
      await editContent(source).fill('Pick a weekend');
      await editContent(source).press('Enter');
      await source.keyboard.press('Shift+f');
      await storyReview(source).getByText('Pick a weekend', { exact: true }).waitFor();
      await click(source, 'Apply changes');
      await storyReview(source).waitFor({ state: 'hidden' });
      const next = source.waitForEvent('download');
      await click(source, 'Save a copy');
      const revised = join(dir, 'revision.html');
      await (await next).saveAs(revised);
      const editor = await page(revised);
      await editor.locator('.pr-stage .pr-text').getByText('Pick a weekend', { exact: true }).waitFor();
      await click(editor, 'Export');
      const { payload, file } = await presentation(editor, dir, 'ridge-player');
      assert.equal(payload.graph.entities.filter((s) => s.type === 'frame').length, 4);
      assert.equal(payload.graph.entities.filter((s) => s.type === 'note').length, 0);
      assert.doesNotMatch(
        JSON.stringify(payload),
        /sourceNote|storyRoot|storySlot|note-1|Choose a trail|Summit card|Choose a date/,
      );
      const player = await page(file, true);
      await link(player, /Explore dates$/);
      await slideText(player, 'Pick a weekend').waitFor();
      await link(player, /Check spots$/);
      await link(player, /Prepare$/);
      await slideText(player, 'View packing list').waitFor();
      await link(player, /Restart$/);
      await slideText(player, 'Find a trail').waitFor();
    },
  );
test('frame design chooses notes by touch and cancels without edits', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openRidge(p);
  await card(p, 'note-0').tap();
  await action(p, 'Properties').tap();
  await action(p, 'Use frame design').tap();
  const dialog = designDialog(p);
  await dialog.waitFor();
  assert.ok(await action(p, 'Create screens').isDisabled());
  await dialog.getByLabel('Choose a date', { exact: true }).tap();
  await dialog.getByLabel('Reserve a spot', { exact: true }).tap();
  assert.ok(await action(p, 'Create screens').isEnabled());
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const el of [dialog, action(p, 'Create screens'), action(p, 'Cancel')]) {
      assert.ok(
        await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.top >= -1 &&
            r.bottom <= innerHeight + 1 &&
            r.left >= -1 &&
            r.right <= innerWidth + 1 &&
            e.clientWidth + 1 >= e.scrollWidth
          );
        }),
      );
    }
    assert.ok(await dialog.locator('.pr-story-body').evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
  }
  await dialog.getByLabel('Choose a date', { exact: true }).tap();
  await action(p, 'Cancel').tap();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await p.locator('.pr-stage .pr-frame').count(), 0);
});
test(
  'frame design refreshes a stale preview after a peer edit and undoes only generated artwork',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openRidge(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await designThree(a);
    await b.keyboard.press('v');
    await card(b, 'note-1').dblclick();
    await editContent(b).fill('Choose a hike');
    await editContent(b).press('Enter');
    await action(a, 'Refresh preview').waitFor();
    assert.equal(await action(a, 'Create screens').count(), 0);
    await click(a, 'Refresh preview');
    assert.equal(await a.getByLabel('Note color', { exact: true }).inputValue(), 'banner');
    await click(a, 'Create screens');
    await b.locator('.pr-stage .pr-text').getByText('Choose a hike', { exact: true }).waitFor();
    await text(b, '03').waitFor();
    await click(a, 'Undo');
    await b.locator('.pr-stage .pr-frame').first().waitFor({ state: 'detached' });
    assert.equal(await card(b, 'note-1').innerText(), 'Choose a hike');
    await click(owner, 'Revoke view link');
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' Help Center guides work offline, keep search on return and open the frame picker',
    { skip: engine !== chromium && !process.env.COMPAT },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const start = await page();
      await openRidge(start);
      const p = await page(await save(start, 'help', 'Editable'));
      await p.keyboard.press('v');
      await card(p, 'note-0').click();
      const home = p.getByRole('dialog', { name: 'Help Center', exact: true });
      await p.keyboard.press('?');
      await home.waitFor();
      await p.keyboard.press('Escape');
      await home.waitFor({ state: 'hidden' });
      assert.equal(await card(p, 'note-0').innerText(), 'Find a trail');
      await p.keyboard.press('/');
      const field = home.getByLabel('Search Help Center');
      await field.waitFor();
      assert.equal(await home.locator('.pr-guide-grid button').count(), 6);
      if (engine === chromium) await shot(p, 'help-center');
      await field.fill('bezier');
      await field.press('ArrowDown');
      assert.match(await p.locator(':focus').innerText(), /Draw and style connectors/);
      await p.keyboard.press('Enter');
      await home.getByRole('heading', { name: 'Draw and style connectors' }).waitFor();
      if (engine === chromium) await shot(p, 'help-connector');
      await click(p, 'Help Center');
      assert.equal(await field.inputValue(), 'bezier');
      assert.match(await p.locator(':focus').innerText(), /Draw and style connectors/);
      await field.fill('cmd + k');
      assert.equal(await home.getByRole('status').innerText(), '0 guides · 1 shortcut');
      await home.locator('.pr-guide-matches').getByText('Quick actions').waitFor();
      await field.press('Enter');
      const keys = p.getByRole('dialog', { name: 'Keyboard shortcuts', exact: true });
      await keys.locator('section').getByText('Quick actions').waitFor();
      await click(p, 'Help Center');
      await field.fill('frame design');
      await field.press('Enter');
      await home.getByRole('heading', { name: 'Design screens from notes' }).waitFor();
      await click(p, 'Use frame design');
      await designDialog(p).getByLabel('Choose a date').waitFor();
      await click(p, 'Cancel');
      assert.equal(await p.locator('.pr-stage .pr-frame').count(), 0);
      await p.keyboard.press('F1');
      await keys.waitFor();
      await keys.getByLabel('Search shortcuts').fill('Shift H');
      await keys.getByText('Use frame design', { exact: true }).waitFor();
      await p.keyboard.press('Escape');
      await keys.waitFor({ state: 'hidden' });
      await click(p, 'Help');
      for (const [width, height] of [
        [320, 568],
        [844, 390],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await field.waitFor();
        for (const target of [home, home.locator('.pr-help-list'), field, action(p, 'Close help')]) {
          assert.ok(
            await target.evaluate((e) => {
              const r = e.getBoundingClientRect();
              return (
                r.x >= -1 &&
                r.y >= -1 &&
                r.right <= innerWidth + 1 &&
                r.bottom <= innerHeight + 1 &&
                e.scrollWidth <= e.clientWidth + 1
              );
            }),
            width + 'px',
          );
        }
      }
      if (engine === chromium) await shot(p, 'help-mobile');
      await field.fill('offline');
      await field.press('Enter');
      await home.getByRole('heading', { name: 'Hand off an offline file' }).waitFor();
      await p.keyboard.press('Escape');
      await home.waitFor({ state: 'hidden' });
      // Fit immediately, before ResizeObserver necessarily delivers the desktop size.
      await p.setViewportSize({ width: 1360, height: 840 });
      await p.keyboard.press('Shift+1');
      await p.waitForFunction(() => {
        const first = document.querySelector('[data-shape="note-0"]').getBoundingClientRect();
        const last = document.querySelector('[data-shape="note-3"]').getBoundingClientRect();
        return first.width > 150 && first.left > 70 && last.right < innerWidth;
      });
      await card(p, 'note-0').dblclick();
      await editContent(p).fill('Which trail');
      await editContent(p).press('End');
      await editContent(p).press('?');
      await editContent(p).press('/');
      assert.equal(await editContent(p).inputValue(), 'Which trail?/');
      assert.equal(await home.count(), 0);
    },
  );

const ridgeTitle = (p, name) => p.locator('.pr-stage .pr-text').filter({ hasText: name });
async function inspectRidge(p, layer) {
  await p.keyboard.press('v');
  await layer.click();
  await click(p, 'Properties');
  await action(p, 'Go to design').waitFor();
}
async function setRidgeNumber(p, name, value) {
  const box = p.getByRole('spinbutton', { name, exact: true });
  await box.fill(String(value));
  await box.press('Enter');
}
async function ridgeOverview(p) {
  if (await action(p, 'Close properties').count()) await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
}
const linkedAppearance = (p) => p.getByLabel('Link appearance', { exact: true });
const titleSize = async (p, name) => ridgeTitle(p, name).evaluate((el) => el.style.fontSize);
async function linkedRidge(p) {
  await designThree(p);
  assert.equal(await linkedAppearance(p).isChecked(), false);
  await linkedAppearance(p).check();
  await click(p, 'Create screens');
  await p.locator('.pr-stage .pr-frame').nth(2).waitFor();
  await ridgeOverview(p);
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' linked appearance protects per-screen edits and follows design changes offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 100000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openRidge(p);
      await linkedRidge(p);
      await card(p, 'note-1').click();
      await p.keyboard.press('Shift+f');
      const modal = storyReview(p);
      await modal.locator('summary').click();
      await modal.getByLabel('View packing list').check();
      assert.ok(await linkedAppearance(p).isChecked());
      assert.equal(await modal.getByLabel('Design for new screens', { exact: true }).inputValue(), 'summit');
      assert.equal(await modal.getByLabel('Note color', { exact: true }).inputValue(), 'banner');
      await click(p, 'Apply changes');
      await text(p, '04').waitFor();
      await ridgeOverview(p);
      await inspectRidge(p, ridgeTitle(p, 'Choose a date'));
      await setRidgeNumber(p, 'Font size', 26);
      await click(p, 'Go to design');
      await card(p, 'title').waitFor();
      await p.getByText('4 linked screens', { exact: true }).waitFor();
      await setRidgeNumber(p, 'Font size', 28);
      await p.getByLabel('Go to linked screen').selectOption({ index: 2 });
      await action(p, 'Go to design').waitFor();
      await ridgeOverview(p);
      assert.equal(await titleSize(p, 'Choose a date'), '26px');
      assert.equal(await titleSize(p, 'Reserve a spot'), '28px');
      const offline = await page(await save(p, 'linked-screen', 'Editable'));
      await inspectRidge(offline, text(offline, 'Screen 02'));
      await click(offline, 'Reset appearance (1)');
      await ridgeOverview(offline);
      assert.equal(await titleSize(offline, 'Choose a date'), '28px');
      await click(offline, 'Undo');
      assert.equal(await titleSize(offline, 'Choose a date'), '26px');
      await click(offline, 'Redo');
      assert.equal(await titleSize(offline, 'Choose a date'), '28px');
      await inspectRidge(offline, text(offline, 'Screen 02'));
      await click(offline, 'Detach design');
      await ridgeOverview(offline);
      await inspectRidge(offline, ridgeTitle(offline, 'Reserve a spot'));
      await click(offline, 'Go to design');
      await card(offline, 'title').waitFor();
      await offline.getByText('3 linked screens', { exact: true }).waitFor();
      await setRidgeNumber(offline, 'Font size', 30);
      await offline.getByLabel('Go to linked screen').selectOption({ index: 1 });
      await action(offline, 'Go to design').waitFor();
      await ridgeOverview(offline);
      assert.equal(await titleSize(offline, 'Choose a date'), '28px');
      assert.equal(await titleSize(offline, 'Reserve a spot'), '30px');
      await click(offline, 'Export');
      const { file, payload } = await presentation(offline, dir, 'linked-player');
      assert.equal(payload.graph.entities.filter((s) => s.type === 'frame').length, 4);
      assert.doesNotMatch(
        JSON.stringify(payload),
        /instanceOf|overrides|storySlot|sourceNote|storyRoot|Summit card|Choose a trail/,
      );
      const player = await page(file, true);
      for (const name of [/Explore dates$/, /Check spots$/, /Prepare$/, /Restart$/]) await link(player, name);
      await slideText(player, 'Find a trail').waitFor();
    },
  );
test(
  'linked appearance keeps edits on one screen when another editor changes the design',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openRidge(owner);
    await linkedRidge(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await inspectRidge(a, ridgeTitle(a, 'Choose a date'));
    await inspectRidge(b, ridgeTitle(b, 'Reserve a spot'));
    await click(b, 'Go to design');
    await card(b, 'title').waitFor();
    await setRidgeNumber(a, 'Font size', 25);
    await setRidgeNumber(b, 'Font size', 30);
    const waitSize = (p, n) =>
      p.waitForFunction(
        (n) =>
          [...document.querySelectorAll('.pr-stage .pr-text')].some(
            (s) => s.textContent === 'Reserve a spot' && s.style.fontSize === n + 'px',
          ),
        n,
      );
    await waitSize(a, 30);
    assert.equal(await titleSize(a, 'Choose a date'), '25px');
    await click(b, 'Undo');
    await waitSize(a, 32);
    assert.equal(await titleSize(a, 'Choose a date'), '25px');
    await click(b, 'Redo');
    await waitSize(a, 30);
    const late = await page();
    await late.goto(url);
    await late.getByText('Live', { exact: true }).waitFor();
    await waitSize(late, 30);
    assert.equal(await titleSize(late, 'Choose a date'), '25px');
    await click(owner, 'Revoke view link');
  },
);

test('linked appearance on a phone keeps the inspector full height through a page switch', async (t) => {
  const { page, save } = await setup(t);
  const a = await page();
  await openRidge(a);
  await linkedRidge(a);
  const p = await page(await save(a, 'touch-design', 'Editable'), true);
  await p.keyboard.press('Shift+1');
  const label = text(p, 'Screen 02');
  await label.tap();
  await action(p, 'Properties').tap();
  const panel = p.locator('[data-single-pane] .pr-inspector');
  const check = async (frame) => {
    await frame.waitFor({ state: 'attached' });
    await checkPhoneInspector(p);
  };
  await check(label.locator('..'));
  await shot(p, 'linked-screen-touch');
  await action(p, 'Go to design').tap();
  await check(card(p, 'summit'));
  await p.getByLabel('Go to linked screen').selectOption({ index: 2 });
  await check(label.locator('..'));
  await action(p, 'Close properties').tap();
  await panel.waitFor({ state: 'detached' });
});

const followLayout = (p) => p.getByLabel('Follow layout', { exact: true });
const titleBox = (p, label) =>
  ridgeTitle(p, label).evaluate((el) => [el.style.left, el.style.top, el.style.width]);
async function followRidge(p) {
  await designThree(p);
  assert.equal(await followLayout(p).count(), 0);
  await linkedAppearance(p).check();
  assert.equal(await followLayout(p).isChecked(), false);
  await followLayout(p).check();
  await click(p, 'Create screens');
  await p.locator('.pr-stage .pr-frame').nth(2).waitFor();
  await ridgeOverview(p);
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' linked layout follows individual fields and freezes only layout offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 100000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openRidge(p);
      await followRidge(p);
      await card(p, 'note-1').click();
      await p.keyboard.press('Shift+f');
      const modal = storyReview(p);
      await modal.locator('summary').click();
      await modal.getByLabel('View packing list').check();
      assert.ok(await followLayout(p).isChecked());
      await click(p, 'Apply changes');
      await text(p, '04').waitFor();
      await ridgeOverview(p);
      await inspectRidge(p, ridgeTitle(p, 'Choose a date'));
      await setRidgeNumber(p, 'X', 44);
      await setRidgeNumber(p, 'Y', 330);
      await click(p, 'Go to design');
      await card(p, 'title').waitFor();
      await setRidgeNumber(p, 'Width', 271);
      await setRidgeNumber(p, 'X', 36);
      await setRidgeNumber(p, 'Y', 300);
      await p.getByLabel('Go to linked screen').selectOption({ index: 2 });
      await action(p, 'Go to design').waitFor();
      await ridgeOverview(p);
      assert.deepEqual(await titleBox(p, 'Choose a date'), ['492px', '850px', '271px']);
      assert.deepEqual(await titleBox(p, 'Find a trail'), ['36px', '820px', '271px']);
      assert.deepEqual(await titleBox(p, 'View packing list'), ['1380px', '820px', '271px']);
      const q = await page(await save(p, 'follow-layout', 'Editable'));
      await inspectRidge(q, ridgeTitle(q, 'Choose a date'));
      await click(q, 'Reset X to design');
      assert.equal(await action(q, 'Reset X to design').count(), 0);
      await action(q, 'Reset Y to design').waitFor();
      await ridgeOverview(q);
      assert.deepEqual(await titleBox(q, 'Choose a date'), ['484px', '850px', '271px']);
      await inspectRidge(q, text(q, 'Screen 02'));
      await click(q, 'Reset layout (1)');
      await ridgeOverview(q);
      assert.deepEqual(await titleBox(q, 'Choose a date'), ['484px', '820px', '271px']);
      await click(q, 'Undo');
      assert.deepEqual(await titleBox(q, 'Choose a date'), ['484px', '850px', '271px']);
      await inspectRidge(q, text(q, 'Screen 02'));
      await followLayout(q).uncheck();
      await ridgeOverview(q);
      await inspectRidge(q, ridgeTitle(q, 'Find a trail'));
      await click(q, 'Go to design');
      await card(q, 'title').waitFor();
      await setRidgeNumber(q, 'Font size', 26);
      await setRidgeNumber(q, 'Y', 275);
      await q.getByLabel('Go to linked screen').selectOption({ index: 2 });
      await action(q, 'Go to design').waitFor();
      await ridgeOverview(q);
      assert.deepEqual(await titleBox(q, 'Choose a date'), ['484px', '850px', '271px']);
      assert.deepEqual(await titleBox(q, 'Find a trail'), ['36px', '795px', '271px']);
      assert.equal(await titleSize(q, 'Choose a date'), '26px');
      await inspectRidge(q, text(q, 'Screen 02'));
      await followLayout(q).check();
      await action(q, 'Reset layout (1)').waitFor();
      await ridgeOverview(q);
      assert.deepEqual(await titleBox(q, 'Choose a date'), ['484px', '850px', '271px']);
      await click(q, 'Export');
      const { payload, file } = await presentation(q, dir, 'layout-player');
      assert.doesNotMatch(
        JSON.stringify(payload),
        /layoutLink|instanceOf|storySlot|overrides|sourceNote|storyRoot/,
      );
      const heading = payload.graph.entities.find(
        (s) => s.type === 'text' && s.properties.text === 'Choose a date',
      );
      assert.deepEqual(
        [heading.properties.x, heading.properties.y, heading.properties.width],
        [36, 330, 271],
      );
      const player = await page(file, true);
      for (const name of [/Explore dates$/, /Check spots$/, /Prepare$/, /Restart$/]) await link(player, name);
      await slideText(player, 'Find a trail').waitFor();
    },
  );
test(
  'linked layout persists a remote width and a local Y across undo, redo and a late join',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openRidge(owner);
    await followRidge(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await inspectRidge(a, ridgeTitle(a, 'Choose a date'));
    await inspectRidge(b, ridgeTitle(b, 'Reserve a spot'));
    await click(b, 'Go to design');
    await card(b, 'title').waitFor();
    // Hold the width draft open while the other editor moves a linked
    // title. A remote instance change must not discard the source edit.
    const width = b.getByRole('spinbutton', { name: 'Width', exact: true });
    await width.fill('284');
    await setRidgeNumber(a, 'Y', 315);
    await width.press('Enter');
    assert.equal(await width.inputValue(), '284');
    const waitWidth = (p, n) =>
      p.waitForFunction(
        (n) =>
          [...document.querySelectorAll('.pr-stage .pr-text')].some(
            (s) => s.textContent === 'Choose a date' && s.style.width === n + 'px',
          ),
        n,
      );
    await waitWidth(a, 284);
    assert.deepEqual(await titleBox(a, 'Choose a date'), ['472px', '835px', '284px']);
    await click(b, 'Undo');
    await waitWidth(a, 312);
    assert.deepEqual(await titleBox(a, 'Choose a date'), ['472px', '835px', '312px']);
    await click(b, 'Redo');
    await waitWidth(a, 284);
    const late = await page();
    await late.goto(url);
    await late.getByText('Live', { exact: true }).waitFor();
    await waitWidth(late, 284);
    assert.deepEqual(await titleBox(late, 'Choose a date'), ['472px', '835px', '284px']);
    await click(owner, 'Revoke view link');
  },
);

const layerReview = (p) => p.getByRole('dialog', { name: 'Review design layers', exact: true });
const meetingTimes = (p) => text(p, '08:30 · East trailhead');
async function openLayerReview(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/ridge-review.foldot');
  await p.waitForURL(/#local=/);
  await text(p, 'Screen 02').waitFor();
}
async function inspectChanges(p, frame = 'Screen 02') {
  await p.keyboard.press('v');
  await text(p, frame).click();
  await p.keyboard.press('Alt+Shift+l');
  await layerReview(p).waitFor();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' design layer review compares screens, checks nested changes and resolves a conflict offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 100000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openLayerReview(p);
      await inspectChanges(p);
      const modal = layerReview(p);
      const read = (name) => modal.getByLabel(name, { exact: true });
      const group = read('Include all 4 screens');
      const add = read('Add Meeting time'),
        remove = read('Remove Afternoon sun');
      const parent = read('Add Trail tag'),
        move = read('Move Trail label');
      await modal.getByText('Overlaps Headline').waitFor();
      assert.ok(!(await add.isChecked()));
      assert.ok(!(await remove.isChecked()));
      await modal.locator('figure img').evaluateAll((nodes) => Promise.all(nodes.map((el) => el.decode())));
      assert.notEqual(
        await modal.getByRole('img', { name: /Before/ }).getAttribute('src'),
        await modal.getByRole('img', { name: /After/ }).getAttribute('src'),
      );
      await click(p, 'Cancel');
      await modal.waitFor({ state: 'detached' });
      assert.equal(await meetingTimes(p).count(), 0);
      await click(p, 'Properties');
      await click(p, 'Review design layers');
      await group.check();
      assert.match(await modal.getByRole('status').innerText(), /11 selected/);
      await parent.uncheck();
      assert.ok(await move.isDisabled());
      assert.ok(!(await move.isChecked()));
      await parent.check();
      await move.check();
      await click(p, 'Keep as local');
      await read('Review screen').selectOption('copy-0');
      assert.ok(await add.isChecked());
      await remove.check();
      assert.match(await modal.getByRole('status').innerText(), /13 selected.*1 to remove/);
      await click(p, 'Apply changes');
      await modal.waitFor({ state: 'detached' });
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      await meetingTimes(p).nth(2).waitFor();
      assert.equal(await meetingTimes(p).count(), 3);
      assert.equal(await p.locator('.pr-stage .pr-ellipse').count(), 3);
      await click(p, 'Undo');
      assert.equal(await meetingTimes(p).count(), 0);
      await click(p, 'Redo');
      await meetingTimes(p).nth(2).waitFor();
      const q = await page(await save(p, 'layer-review', 'Editable'));
      await inspectChanges(q);
      assert.equal(await layerReview(q).getByLabel('Remove Afternoon sun').count(), 0);
      await layerReview(q).getByText('Overlaps Headline').waitFor();
      await click(q, 'Cancel');
      await layerReview(q).waitFor({ state: 'detached' });
      await q.keyboard.press('Escape');
      await inspectRidge(q, ridgeTitle(q, 'Choose a date'));
      await click(q, 'Reset Y to design');
      await ridgeOverview(q);
      await inspectChanges(q);
      assert.ok(await layerReview(q).getByLabel('Add Meeting time').isChecked());
      await click(q, 'Apply changes');
      await layerReview(q).waitFor({ state: 'detached' });
      await meetingTimes(q).nth(3).waitFor();
      await q.keyboard.press('Escape');
      await q.keyboard.press('Shift+1');
      const next = q.waitForEvent('download');
      await click(q, 'Save a copy');
      const file = join(dir, 'updated.html');
      await (await next).saveAs(file);
      const r = await page(file);
      await meetingTimes(r).nth(3).waitFor();
      await click(r, 'Export');
      const player = await presentation(r, dir, 'structure-player');
      assert.doesNotMatch(
        JSON.stringify(player.payload),
        /designChange|sourceNote|layoutLink|instanceOf|storySlot/,
      );
      const play = await page(player.file, true);
      await link(play, /Explore dates$/);
      await slideText(play, '08:30 · East trailhead').waitFor();
      await link(play, /Check spots$/);
      await link(play, /Prepare$/);
      await link(play, /Restart$/);
    },
  );
test('design layer review applies one screen at a time on touch with reachable controls', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openLayerReview(p);
  await p.keyboard.press('Shift+1');
  await text(p, 'Screen 01').tap();
  await action(p, 'Properties').tap();
  await action(p, 'Review design layers').tap();
  const modal = layerReview(p);
  await modal.waitFor();
  assert.ok(!(await modal.getByLabel('Include all 4 screens').isChecked()));
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const el of [modal, action(p, 'Apply changes'), action(p, 'Cancel')])
      assert.ok(
        await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.top >= -1 &&
            r.bottom <= innerHeight + 1 &&
            r.left >= -1 &&
            r.right <= innerWidth + 1 &&
            e.clientWidth >= e.scrollWidth - 1
          );
        }),
        width + 'x' + height,
      );
  }
  await action(p, 'Apply changes').tap();
  await modal.waitFor({ state: 'detached' });
  await meetingTimes(p).first().waitFor();
  assert.equal(await meetingTimes(p).count(), 1);
});
test(
  'design layer review blocks stale changes and applies a batch across editors with a single undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openLayerReview(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await inspectChanges(a);
    await layerReview(a).getByLabel('Include all 4 screens').check();
    await b.keyboard.press('v');
    await card(b, 'note-1').dblclick();
    await editContent(b).fill('Ask about dates');
    await editContent(b).press('Enter');
    await action(a, 'Refresh preview').waitFor();
    assert.equal(await action(a, 'Apply changes').count(), 0);
    await click(a, 'Refresh preview');
    await layerReview(a).getByLabel('Include all 4 screens').check();
    await click(a, 'Apply changes');
    await meetingTimes(b).nth(2).waitFor();
    await click(a, 'Undo');
    await meetingTimes(b).first().waitFor({ state: 'detached' });
    assert.equal(await card(b, 'note-1').innerText(), 'Ask about dates');
    await click(a, 'Redo');
    await meetingTimes(b).nth(2).waitFor();
    const late = await page();
    await late.goto(url);
    await late.getByText('Live', { exact: true }).waitFor();
    await meetingTimes(late).nth(2).waitFor();
    await inspectChanges(late);
    await layerReview(late).getByText('Overlaps Headline').waitFor();
    assert.equal(await layerReview(late).getByLabel('Move Trail label').count(), 0);
    await click(owner, 'Revoke view link');
  },
);

const meetingRows = (p) => p.locator('.pr-stage .pr-text').filter({ hasText: 'East trailhead' });
const meetingY = (p) =>
  meetingRows(p).evaluateAll((rows) => rows.map((el) => parseFloat(el.style.top)).sort((a, b) => a - b));
async function choosePosition(p) {
  const review = layerReview(p);
  await review.getByLabel('Include all 4 screens').check();
  await click(p, 'Find space');
  await review.getByText('Local position · X 24, Y 286', { exact: true }).waitFor();
  assert.equal(await review.getByLabel('Add Meeting time').isChecked(), true);
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' design layer placement previews an alternate position and keeps it across an offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 100000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openLayerReview(p);
      await inspectChanges(p);
      const modal = layerReview(p),
        after = modal.getByRole('img', { name: /After/ });
      await modal.getByText('Conflict', { exact: true }).waitFor();
      const before = await after.getAttribute('src');
      assert.match(decodeURIComponent(before), /#bb430a/);
      await choosePosition(p);
      assert.notEqual(await after.getAttribute('src'), before);
      await modal.getByText('New position', { exact: true }).waitFor();
      await click(p, 'Use original position');
      await modal.getByText('Overlaps Headline', { exact: true }).waitFor();
      await click(p, 'Find space');
      await click(p, 'Cancel');
      await modal.waitFor({ state: 'hidden' });
      assert.equal(await meetingRows(p).count(), 0);
      await p.keyboard.press('Escape');
      await inspectChanges(p);
      await choosePosition(p);
      await click(p, 'Apply changes');
      await modal.waitFor({ state: 'hidden' });
      await ridgeOverview(p);
      await meetingRows(p).nth(3).waitFor();
      assert.deepEqual(await meetingY(p), [806, 896, 896, 896]);
      assert.deepEqual(await titleBox(p, 'Choose a date'), ['492px', '850px', '270px']);
      await click(p, 'Undo');
      assert.equal(await meetingRows(p).count(), 0);
      await click(p, 'Redo');
      await meetingRows(p).nth(3).waitFor();
      const q = await page(await save(p, 'placed', 'Editable'));
      await meetingRows(q).nth(3).waitFor();
      await inspectRidge(q, meetingRows(q).nth(1));
      assert.equal(await action(q, 'Reset X to design').count(), 0);
      await action(q, 'Reset Y to design').waitFor();
      await click(q, 'Go to design');
      await card(q, 'meet').waitFor();
      await setRidgeNumber(q, 'X', 30);
      await setRidgeNumber(q, 'Y', 380);
      await q.getByLabel('Go to linked screen').selectOption({ index: 2 });
      await action(q, 'Go to design').waitFor();
      await ridgeOverview(q);
      assert.deepEqual(await meetingY(q), [806, 900, 900, 900]);
      assert.equal(
        await meetingRows(q)
          .nth(1)
          .evaluate((el) => el.style.left),
        '478px',
      );
      const next = q.waitForEvent('download');
      await click(q, 'Save a copy');
      const file = join(dir, 'moved.html');
      await (await next).saveAs(file);
      const r = await page(file);
      await meetingRows(r).nth(3).waitFor();
      assert.deepEqual(await meetingY(r), [806, 900, 900, 900]);
      await click(r, 'Export');
      const player = await presentation(r, dir, 'placed-player');
      const rows = player.payload.graph.entities.filter(
        (s) => s.type === 'text' && s.properties.text.includes('East trailhead'),
      );
      assert.equal(rows.length, 4);
      assert.equal(rows.filter((s) => s.properties.y === 286).length, 1);
      assert.doesNotMatch(
        JSON.stringify(player.payload),
        /designChange|sourceNote|layoutLink|instanceOf|storySlot|#bb430a|Local position/,
      );
      const play = await page(player.file, true);
      await link(play, /Explore dates$/);
      await slideText(play, '08:30 · East trailhead').waitFor();
    },
  );
test('design layer placement keeps the controls reachable on a phone and clears a deselected suggestion', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openLayerReview(p);
  await p.keyboard.press('Shift+1');
  await text(p, 'Screen 02').tap();
  await action(p, 'Properties').tap();
  await action(p, 'Review design layers').tap();
  const modal = layerReview(p);
  await action(p, 'Find space').tap();
  await modal.getByLabel('Add Meeting time').uncheck();
  await action(p, 'Find space').waitFor();
  assert.equal(await action(p, 'Use original position').count(), 0);
  await action(p, 'Find space').tap();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const el of [
      modal,
      action(p, 'Apply changes'),
      action(p, 'Cancel'),
      modal.locator('.pr-story-body'),
    ])
      assert.ok(
        await el.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.top >= -1 &&
            r.bottom <= innerHeight + 1 &&
            r.left >= -1 &&
            r.right <= innerWidth + 1 &&
            e.clientWidth >= e.scrollWidth - 1
          );
        }),
        width + 'x' + height,
      );
  }
  await action(p, 'Apply changes').tap();
  await modal.waitFor({ state: 'hidden' });
  await meetingRows(p).first().waitFor();
  assert.deepEqual(await meetingY(p), [806]);
});
test(
  'design layer placement syncs to another editor and remains one undo step',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openLayerReview(owner);
    await click(owner, 'Share');
    await click(owner, 'Get view link');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await inspectChanges(a);
    await choosePosition(a);
    await click(a, 'Apply changes');
    await meetingRows(b).nth(3).waitFor();
    assert.deepEqual(await meetingY(b), [806, 896, 896, 896]);
    await click(a, 'Undo');
    await meetingRows(b).first().waitFor({ state: 'detached' });
    await click(a, 'Redo');
    await meetingRows(b).nth(3).waitFor();
    const late = await page();
    await late.goto(url);
    await late.getByText('Live', { exact: true }).waitFor();
    await meetingRows(late).nth(3).waitFor();
    assert.deepEqual(await meetingY(late), [806, 896, 896, 896]);
    await click(owner, 'Revoke view link');
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' Bézier line preview follows the selection and remains reachable in a short touch viewport',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 60000 },
    async (t) => {
      const { page } = await setup(t, engine),
        p = await page(undefined, true);
      await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
      await openRail(p);
      await p.keyboard.press('Shift+1');
      const spot = await p.locator('[data-wire=express]').evaluate((el) => {
        const pt = el.getPointAtLength(el.getTotalLength() * 0.21).matrixTransform(el.getScreenCTM());
        return [pt.x, pt.y];
      });
      await p.touchscreen.tap(...spot);
      const trigger = action(p, 'Line style');
      await trigger.tap();
      const panel = p.getByRole('group', { name: 'Line appearance' });
      const preview = panel.getByRole('img', { name: /Line preview/ });
      await preview.waitFor();
      const original = await preview.getAttribute('aria-label');
      await action(p, 'Dash dot').tap();
      await action(p, 'Line weight 3').tap();
      await action(p, 'Start tip · Diamond').tap();
      assert.match(await preview.getAttribute('aria-label'), /3 px, dash-dot, Diamond/);
      const end = action(p, 'End tip · Circle');
      await end.tap();
      assert.equal(await preview.locator('path').count(), 3);
      assert.match(await preview.getAttribute('aria-label'), /Diamond to Circle/);
      assert.notEqual(await preview.getAttribute('aria-label'), original);
      for (const [width, height] of [
        [320, 568],
        [844, 390],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await p.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
            ),
        );
        const box = await panel.boundingBox(),
          bar = await p.getByRole('toolbar', { name: 'Connector', exact: true }).boundingBox();
        assert.ok(box.y >= bar.y + bar.height && box.y + box.height <= height);
        if (width > 680) {
          const rail = await p.locator('.pr-tools').boundingBox();
          assert.ok(rail.x + rail.width + 4 <= bar.x);
        }
        await panel.evaluate((el) => (el.scrollTop = el.scrollHeight));
        const head = await preview.boundingBox();
        assert.ok(head.y >= box.y && head.y + head.height < box.y + box.height);
        assert.deepEqual(
          await panel
            .locator('button,select,input')
            .evaluateAll((nodes) =>
              nodes
                .filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44)
                .map((el) => el.getAttribute('aria-label')),
            ),
          [],
        );
        if (width === 844) await shot(p, engine.name() + '-connector-preview-landscape');
      }
      await action(p, 'Close line style').tap();
      await panel.waitFor({ state: 'detached' });
      assert.ok(await trigger.evaluate((el) => el === document.activeElement));
      await trigger.press('Enter');
      await panel.waitFor();
      await p.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
      assert.ok(await trigger.evaluate((el) => el === document.activeElement));
    },
  );

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' quick create previews a side, changes kind, branches from the same port and reopens offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await oneStep(p);
      const el = p.locator('[data-kind=rect]').first(),
        before = await el.boundingBox(),
        wires = p.locator('[data-wire]');
      const ghost = p.locator('.pr-quick-preview'),
        port = startHandle(p, 'right');
      await port.hover();
      await ghost.waitFor();
      assert.equal(await wires.count(), 0);
      assert.equal(await p.locator('[data-shape]').count(), 1);
      const draft = await ghost.boundingBox();
      assert.ok(draft.x > before.x + before.width);
      await port.click();
      const menu = stepMenu(p);
      await menu.waitFor();
      const oval = menu.getByRole('menuitem', { name: 'Ellipse' });
      await oval.hover();
      await p.locator('.pr-quick-preview.pr-ellipse').waitFor();
      await p.keyboard.press('Escape');
      assert.equal(await wires.count(), 0);
      await port.click();
      await oval.click();
      const input = editContent(p);
      await input.waitFor();
      assert.equal(await input.inputValue(), '');
      assert.ok(await input.evaluate((e) => document.activeElement === e));
      await input.fill('Approve');
      assert.equal(await wires.count(), 1);
      const second = await p.locator('[data-kind=ellipse]').boundingBox();
      assert.ok(Math.abs(second.x - draft.x) < 1 && Math.abs(second.width - before.width) < 1);
      await p.locator('[data-add-branch=right]').click();
      await menu.getByRole('menuitem', { name: 'Diamond' }).click();
      await input.fill('Revise');
      await input.press('Enter');
      assert.equal(await wires.count(), 2);
      const branch = await p.locator('[data-kind=diamond]').boundingBox();
      assert.ok(branch.y >= second.y + second.height - 1 || branch.y + branch.height <= second.y + 1);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      await text(p, 'Approve').waitFor();
      await text(p, 'Revise').waitFor();
      const local = await page(await save(p, 'branches', 'Editable'));
      await text(local, 'Revise').waitFor();
      assert.equal(await local.locator('[data-wire]').count(), 2);
      assert.equal(await local.locator('.pr-quick-preview').count(), 0);
    },
  );
test('quick create uses four arrow keys, preserves the first note and leaves notes disconnected on click', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await startFromNotes(p);
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  const original = p.locator('.pr-note').filter({ hasText: 'Explore trails' });
  await original.click();
  await startHandle(p, 'bottom').click();
  const edit = editContent(p);
  await edit.waitFor();
  await edit.press('Enter');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await click(p, 'Undo');
  await p.keyboard.press('Shift+1');
  assert.equal(await p.locator('[data-kind=note]').count(), 3);
  await original.click();
  await p.keyboard.press('Alt+Shift+ArrowUp');
  await edit.fill('Plan route');
  await edit.press('Enter');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  const added = p.locator('.pr-note').filter({ hasText: 'Plan route' });
  assert.ok((await added.boundingBox()).y < (await original.boundingBox()).y);
});
test('quick create shows a persistent shapes library, recent shapes and a touch direction picker', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await oneStep(p);
  const clickTool = (label) => action(p, label).click();
  await clickTool('Shapes and lines');
  await clickTool('More shapes');
  const library = p.getByRole('complementary', { name: 'Shape library' });
  await library.waitFor();
  await library.getByRole('button', { name: 'Ellipse (O)', exact: true }).click();
  await p.mouse.click(830, 415);
  await p.keyboard.press('Escape');
  await library.getByRole('button', { name: 'Recent Ellipse', exact: true }).waitFor();
  await clickTool('Close shape library');
  assert.equal(await library.count(), 0);
  const q = await page(undefined, true);
  await openLoop(q);
  await q.keyboard.press('v');
  await card(q, 'brief').tap();
  await action(q, 'Quick create').tap();
  const menu = stepMenu(q);
  await menu.getByRole('menuitemradio', { name: 'Create to bottom' }).tap();
  await menu.getByRole('menuitem', { name: 'Ellipse' }).tap();
  await editContent(q).fill('Touch input');
  await editContent(q).press('Enter');
  await text(q, 'Touch input').waitFor();
  assert.equal(await q.locator('[data-wire]').count(), 6);
});

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' quick create continues directly from a label through two ports and an offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 65000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await oneStep(p);
      const field = editContent(p);
      const wires = p.locator('[data-wire]');
      const cards = p.locator('[data-shape]');
      const right = startHandle(p, 'right');
      await p.keyboard.press('Enter');
      await field.fill('Draft');
      await right.hover();
      await p.locator('.pr-quick-preview.pr-rect').waitFor();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await right.click();
      await text(p, 'Draft').waitFor();
      await stepMenu(p).waitFor();
      await p.keyboard.press('Enter');
      await field.fill('Review');
      await right.click();
      await stepMenu(p).getByRole('menuitem', { name: 'Ellipse' }).click();
      assert.equal(await field.inputValue(), '');
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      assert.equal(await wires.count(), 2);
      assert.equal(await cards.count(), 3);
      assert.equal(await p.locator('[data-port]').count(), 4);
      if (engine === chromium) await shot(p, 'continue-writing');
      await field.fill('发布');
      await startHandle(p, 'bottom').click();
      await stepMenu(p).waitFor();
      await p.keyboard.press('Escape');
      await text(p, '发布').waitFor();
      assert.equal(await cards.count(), 3);
      assert.equal(await wires.count(), 2);
      const file = await save(p, 'next-by-port', 'Editable');
      const copy = await page(file);
      await text(copy, 'Review').waitFor();
      await text(copy, '发布').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 2);
      await copy.keyboard.press('v');
      await copy.locator('[data-kind=ellipse]').dblclick();
      await editContent(copy).fill('Offline');
      await startHandle(copy, 'bottom').click();
      await stepMenu(copy).waitFor();
      await copy.keyboard.press('d');
      await editContent(copy).press('Enter');
      assert.equal(await copy.locator('[data-wire]').count(), 3);
      await click(copy, 'Undo');
      await text(copy, 'Offline').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 2);
      const again = await page(await save(copy, 'saved-again'));
      await text(again, 'Offline').waitFor();
      assert.equal(await again.locator('[data-wire]').count(), 2);
    },
  );
}

test('quick create protects composing text and preserves the last draft when dragging from an editor', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await oneStep(p);
  await p.keyboard.press('Enter');
  const input = editContent(p);
  await input.fill('评审');
  await input.dispatchEvent('compositionstart', { bubbles: true });
  await startHandle(p, 'right').click();
  assert.equal(await stepMenu(p).count(), 0);
  assert.equal(await input.inputValue(), '评审');
  assert.ok(await input.evaluate((el) => el === document.activeElement));
  await input.dispatchEvent('compositionend', { bubbles: true });
  await dragTo(p, startHandle(p, 'right'), [710, 430], false);
  await p.locator('.pr-quick-preview').waitFor();
  await p.mouse.up();
  await stepMenu(p).waitFor();
  await p.keyboard.press('r');
  await input.press('Enter');
  await text(p, '评审').waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 1);
  await click(p, 'Undo');
  await text(p, '评审').waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await p.keyboard.press('Escape');
  await p.keyboard.press('n');
  await p.mouse.click(850, 450);
  await input.fill('First idea');
  await startHandle(p, 'left').click();
  await text(p, 'First idea').waitFor();
  assert.equal(await input.inputValue(), '');
  assert.equal(await p.locator('[data-kind=note]').count(), 2);
  assert.equal(await p.locator('[data-wire]').count(), 0);
});

test(
  'quick create while typing keeps the picker private and stops on a conflicting draft',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const host = await page();
    await oneStep(host);
    await click(host, 'Share');
    const url = await host.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      await p.locator('[data-kind=rect]').dblclick();
    }
    await editContent(a).fill('Local draft');
    await editContent(b).fill('Peer version');
    await editContent(b).press('Enter');
    await text(b, 'Peer version').waitFor();
    // The room has applied the peer edit once an independent change arrives.
    await b.keyboard.press('Escape');
    await b.keyboard.press('r');
    await b.mouse.click(1100, 630);
    await a.locator('[data-kind=rect]').nth(1).waitFor();
    await startHandle(a, 'right').click();
    await a.getByLabel('Your draft').waitFor();
    assert.equal(await a.getByLabel('Your draft').inputValue(), 'Local draft');
    await text(a, 'Peer version').waitFor();
    assert.equal(await stepMenu(a).count(), 0);
    await click(a, 'Close draft');
    await a.locator('[data-kind=rect]').filter({ hasText: 'Peer version' }).dblclick();
    await editContent(a).fill('Merged');
    await startHandle(a, 'bottom').click();
    await stepMenu(a).waitFor();
    await text(b, 'Merged').waitFor();
    assert.equal(await b.locator('.pr-quick-preview,[data-wire]').count(), 0);
    await a.keyboard.press('o');
    await b.locator('[data-kind=ellipse]').waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 1);
  },
);

test('shape library keyboard filtering isolates canvas commands and restores focus', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await oneStep(p);
  await p.keyboard.press('Alt+b');
  const library = p.getByRole('complementary', { name: 'Shape library' });
  const input = library.getByRole('searchbox');
  await input.waitFor();
  await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Search shapes');
  await input.fill('  Connector  ');
  assert.equal(await library.locator('.pr-library-grid button').count(), 3);
  await input.press('ArrowDown');
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.locator(':focus').getAttribute('aria-label'), 'Draw straight connector');
  await p.keyboard.press('Delete');
  assert.equal(await p.locator('[data-kind=rect]').count(), 1);
  await p.keyboard.press('Escape');
  assert.equal(await input.inputValue(), '');
  await input.fill('椭圆');
  assert.equal(await library.locator('.pr-library-grid button').count(), 1);
  await input.press('Enter');
  assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
  await p.mouse.click(840, 410);
  await p.locator('[data-kind=ellipse]').waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Alt+b');
  await input.fill('invalid shape');
  await library.getByRole('status').waitFor();
  await input.press('Enter');
  await input.press('Escape');
  await input.press('Escape');
  assert.equal(await library.count(), 0);
  await p.keyboard.press('Alt+b');
  assert.equal(await input.inputValue(), '');
  await library.getByRole('button', { name: 'Recent Ellipse' }).waitFor();
  await click(p, 'Close shape library');
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-kind=ellipse]').count(), 0);
  await text(p, 'Review brief').waitFor();
});

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' quick create keeps labels legible at overview scale without resizing the artwork',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 55000 },
    async (t) => {
      const { page } = await setup(t, engine);
      for (const percent of [25, 10]) {
        const p = await page(undefined, true);
        await click(p, 'Board menu');
        await click(p, 'New board');
        await p.waitForURL(/#local=/);
        await p.waitForFunction(
          () => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled',
        );
        await click(p, 'Zoom and navigation');
        const zoom = p.getByLabel('Zoom percentage');
        await zoom.fill(String(percent));
        await zoom.press('Enter');
        await p.locator('.pr-root').focus();
        await p.keyboard.press('r');
        await p.touchscreen.tap(195, 422);
        await p.keyboard.press('Enter');
        const field = editContent(p);
        await field.fill('Draft');
        await field.press('Control+Shift+Enter');
        await stepMenu(p).getByRole('menuitem', { name: 'Ellipse' }).tap();
        await field.fill('审核发布');
        const card = p.locator('[data-kind=ellipse]');
        const before = await card.getAttribute('style');
        const body = await card.boundingBox();
        const box = await field.boundingBox();
        assert.ok(box.height >= 43.9 && box.width >= 44);
        assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
        if (percent === 10) assert.ok(box.y > body.y + body.height);
        assert.equal(await p.locator('[data-port]').count(), percent === 10 ? 0 : 4);
        assert.ok(
          await field.evaluate((input) => {
            const a = input.getBoundingClientRect();
            const clear = [...document.querySelectorAll('[data-port],.pr-options,.pr-zoom')].every(
              (control) => {
                const b = control.getBoundingClientRect();
                return a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom;
              },
            );
            return clear && input === document.activeElement && input.scrollHeight <= input.clientHeight + 1;
          }),
        );
        await p.emulateMedia({ colorScheme: 'dark' });
        await p.locator('.pr-root[data-foldot-theme=dark]').waitFor();
        if (engine === chromium) await shot(p, 'quick-label-' + percent);
        await field.press('End');
        await field.press('Shift+Enter');
        await field.pressSequentially('Proof');
        await field.press('Control+Alt+Enter');
        await stepMenu(p).getByRole('menuitem', { name: 'Diamond' }).tap();
        await field.fill('Skip?');
        await field.press('Enter');
        assert.equal(await p.locator('[data-wire]').count(), 2);
        assert.equal(await card.getAttribute('style'), before);
        await p.keyboard.press('Escape');
        await p.keyboard.press('Shift+1');
        await card.dblclick();
        assert.equal(await field.inputValue(), '审核发布\nProof');
        await p.close();
      }
    },
  );

test('quick create moves formatting controls clear of a small label near the top edge', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await p.setViewportSize({ width: 1256, height: 768 });
  await click(p, 'Board menu');
  await click(p, 'New board');
  await p.waitForURL(/#local=/);
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  await click(p, 'Zoom and navigation');
  const zoom = p.getByLabel('Zoom percentage');
  await zoom.fill('10');
  await zoom.press('Enter');
  await p.locator('.pr-root').focus();
  await p.keyboard.press('r');
  await p.mouse.click(628, 114);
  await p.keyboard.press('Enter');
  const field = editContent(p);
  await field.fill('Ready');
  const a = await field.boundingBox();
  const b = await p.locator('.pr-options').boundingBox();
  assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
  await field.click();
  assert.ok(await field.evaluate((n) => n === document.activeElement));
});

test('quick create touch ports stay on screen and tap through to a chosen destination', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await click(p, 'Board menu');
    await click(p, 'New board');
    await p.waitForURL(/#local=/);
    await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
    await p.locator('.pr-root').focus();
    await p.keyboard.press('r');
    await p.touchscreen.tap(width / 2, height / 2);
    await p.keyboard.press('Enter');
    const field = editContent(p);
    await field.fill('Draft');
    await field.press('Control+Shift+Enter');
    await stepMenu(p).getByRole('menuitem', { name: 'Ellipse' }).tap();
    await field.fill('Review');
    for (const side of ['left', 'right', 'top', 'bottom']) {
      const el = startHandle(p, side);
      const box = await el.boundingBox();
      assert.ok(box.width >= 43.99 && box.height >= 43.99);
      assert.ok(
        box.x >= -0.01 &&
          box.y >= -0.01 &&
          box.x + box.width <= width + 0.01 &&
          box.y + box.height <= height + 0.01,
        JSON.stringify(box),
      );
      assert.ok(
        await el.evaluate((node) => {
          const b = node.getBoundingClientRect();
          return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === node;
        }),
        side,
      );
    }
    await startHandle(p, 'left').tap();
    await text(p, 'Review').waitFor();
    await p.touchscreen.tap(width / 2, height > 500 ? height - 170 : height / 2 + 98);
    await stepMenu(p).waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('[data-wire]').count(), 1);
    await p.close();
  }
});

test('shape library search does not change board data or image exports across themes', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await oneStep(p);
  await p.keyboard.press('Escape');
  async function get(label) {
    await click(p, 'Export');
    const [download] = await Promise.all([p.waitForEvent('download'), click(p, label)]);
    await p.keyboard.press('Escape');
    return readFileSync(await download.path());
  }
  const labels = ['Save .foldot', 'Export SVG', 'Export PNG'];
  const before = [];
  for (const label of labels) before.push(await get(label));
  await p.emulateMedia({ colorScheme: 'dark' });
  await p.locator('.pr-root[data-foldot-theme=dark]').waitFor();
  await p.keyboard.press('Control+k');
  await p.getByLabel('Find tools and actions').fill('search shape library');
  await p.keyboard.press('Enter');
  const input = p.getByLabel('Search shapes');
  await input.fill('decision');
  await p.getByRole('button', { name: 'Diamond (D)', exact: true }).waitFor();
  await input.press('Escape');
  await input.press('Escape');
  for (const [i, label] of labels.entries()) assert.ok(before[i].equals(await get(label)), label);
});

test('shape library search filters shapes and connectors without changing the board', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await action(p, 'Shapes and lines').click();
  await action(p, 'More shapes').click();
  const library = p.getByRole('complementary', { name: 'Shape library' });
  await library.waitFor();
  const search = library.getByLabel('Search shapes');
  await search.fill('ellipse');
  await library.getByRole('button', { name: 'Ellipse (O)', exact: true }).waitFor();
  assert.equal(await library.getByRole('button', { name: 'Rectangle (R)', exact: true }).count(), 0);
  await search.fill('curve');
  await library.getByRole('button', { name: 'Draw curve connector', exact: true }).waitFor();
  assert.equal(await library.getByRole('button', { name: 'Ellipse (O)', exact: true }).count(), 0);
  await search.fill('no such shape');
  await library.getByText('No matching shapes', { exact: true }).waitFor();
  await library.getByRole('button', { name: 'Clear shape search', exact: true }).click();
  await library.getByRole('button', { name: 'Rectangle (R)', exact: true }).waitFor();
});

test('shape library search remains reachable on a phone viewport', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await action(p, 'Shapes and lines').click();
  await action(p, 'More shapes').click();
  const library = p.getByRole('complementary', { name: 'Shape library' });
  await library.waitFor();
  const search = library.getByLabel('Search shapes');
  await search.fill('arrow');
  await library.getByRole('button', { name: 'Arrow (A)', exact: true }).waitFor();
  const box = await library.boundingBox();
  assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844);
  const clear = library.getByRole('button', { name: 'Clear shape search' });
  const target = await clear.boundingBox();
  assert.ok(target.width >= 44 && target.height >= 44);
  await clear.tap();
  await search.fill('circle');
  await library.getByRole('button', { name: 'Ellipse (O)' }).tap();
  assert.equal(await library.count(), 0);
  await p.locator('.pr-tools[data-tool=ellipse]').waitFor();
});

test('quick create follows each side, previews a drag and undoes the new link with its card', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await oneStep(p);
  const ghost = p.locator('.pr-quick-preview'),
    wires = p.locator('[data-wire]'),
    first = p.locator('[data-kind=rect]').first();
  const initial = await first.boundingBox();
  for (const [key, side] of [
    ['Up', 'top'],
    ['Down', 'bottom'],
    ['Left', 'left'],
    ['Right', 'right'],
  ]) {
    await p.keyboard.press('Alt+Shift+Arrow' + key);
    const menu = stepMenu(p);
    await menu.waitFor();
    assert.equal(
      await menu.getByRole('menuitemradio', { name: 'Create to ' + side }).getAttribute('aria-checked'),
      'true',
    );
    // The temporary view may pan to reveal an off-screen neighbor.
    const box = await first.boundingBox();
    const b = await ghost.boundingBox();
    const picker = await menu.boundingBox();
    for (const rect of [box, b]) {
      assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 1360 && rect.y + rect.height <= 840);
      assert.ok(
        rect.x + rect.width < picker.x ||
          rect.x > picker.x + picker.width ||
          rect.y + rect.height < picker.y ||
          rect.y > picker.y + picker.height,
      );
    }
    assert.ok(
      side === 'left'
        ? b.x + b.width <= box.x
        : side === 'right'
          ? b.x >= box.x + box.width
          : side === 'top'
            ? b.y + b.height <= box.y
            : b.y >= box.y + box.height,
    );
    await p.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    assert.deepEqual(await first.boundingBox(), initial);
    assert.equal(await wires.count(), 0);
  }
  await dragTo(p, startHandle(p, 'right'), [800, 460], false);
  await ghost.waitFor();
  assert.equal(await wires.count(), 0);
  await p.mouse.up();
  await stepMenu(p).waitFor();
  await p.keyboard.press('r');
  await editContent(p).press('Enter');
  assert.equal(await wires.count(), 1);
  await click(p, 'Undo');
  assert.equal(await wires.count(), 0);
  assert.equal(await p.locator('[data-shape]').count(), 1);
});
test(
  'quick create keeps a preview local and rejects a source locked by a collaborator',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await oneStep(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.locator('[data-kind=rect]').click();
    }
    await startHandle(a, 'right').click();
    await stepMenu(a).waitFor();
    await a.locator('.pr-quick-preview').waitFor();
    assert.equal(await b.locator('.pr-quick-preview').count(), 0);
    await click(b, 'Lock');
    await a.locator('.pr-quick-preview').waitFor({ state: 'detached' });
    await a.keyboard.press('o');
    await a.getByText('This starting object is no longer available.').waitFor();
    for (const p of [a, b]) assert.equal(await p.locator('[data-shape]').count(), 1);
  },
);

async function openSteps(p) {
  const note = (id, x, text, fill) => ({
    kind: 'note',
    id,
    x,
    y: 175,
    width: 168,
    height: 134,
    size: 19,
    z: 1,
    angle: 0,
    text,
    fill,
    ink: '#102339',
    bold: true,
  });
  const source = note('start', 0, 'Collect', '#ffedaa'),
    target = note('end', 690, 'Publish', '#c7eded');
  const data = {
    version: 1,
    title: 'Studio · Handoff',
    grid: 'dots',
    shapes: [
      source,
      target,
      {
        ...note('edge', 0, 'Ready', '#ffffff'),
        kind: 'wire',
        width: 1,
        height: 1,
        from: 'start',
        to: 'end',
        fromPort: 'right',
        toPort: 'left',
        routing: 'curve',
        stroke: '#13665d',
        weight: 3,
        autoRoute: true,
      },
    ],
  };
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'studio.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.waitForURL(/#local=/);
  await card(p, 'start').waitFor();
}
const insertDialog = (p) => p.getByRole('dialog', { name: 'Insert step', exact: true });
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' insert step preserves the wire during preview and plays the updated branch after an offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openSteps(p);
      await p.keyboard.press('v');
      await pickWire(p, 'edge');
      const present = insertDialog(p),
        wires = p.locator('[data-wire]'),
        first = await wireD(p, 'edge');
      await p.keyboard.press('Alt+Shift+n');
      await present.waitFor();
      const input = present.getByLabel('Step name');
      assert.ok(await input.evaluate((el) => el === document.activeElement));
      await input.fill('Discard');
      assert.equal(await wires.count(), 1);
      await p.keyboard.press('Escape');
      await present.waitFor({ state: 'detached' });
      assert.equal(await wireD(p, 'edge'), first);
      assert.ok(await action(p, 'Insert step').evaluate((el) => el === document.activeElement));
      await click(p, 'Insert step');
      await present.waitFor();
      await input.fill('Review');
      const img = present.getByRole('img');
      await img.evaluate((el) => el.decode());
      assert.match(decodeURIComponent(await img.getAttribute('src')), /Review/);
      await present.getByRole('slider').press('ArrowRight');
      await present.getByText('51%', { exact: true }).waitFor();
      await input.press('Enter');
      await present.waitFor({ state: 'detached' });
      const added = p.locator('.pr-note').filter({ hasText: 'Review' });
      await added.waitFor();
      assert.equal(await wires.count(), 2);
      assert.equal(await p.locator('[data-wire-label=edge]').textContent(), 'Ready');
      await click(p, 'Undo');
      assert.equal(await wires.count(), 1);
      assert.equal(await wireD(p, 'edge'), first);
      await click(p, 'Redo');
      assert.equal(await wires.count(), 2);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      await p.keyboard.press('v');
      await card(p, 'start').click();
      await added.click({ modifiers: ['Shift'] });
      await card(p, 'end').click({ modifiers: ['Shift'] });
      await click(p, 'Properties');
      await click(p, 'Create prototype');
      await p.locator('.pr-frame').nth(2).waitFor();
      await p.keyboard.press('Escape');
      const offline = await page(await save(p, 'inserted', 'Editable'));
      await offline.locator('.pr-note').filter({ hasText: 'Review' }).waitFor();
      assert.equal(await offline.locator('[data-wire]').count(), 2);
      const show = await page(await save(p, 'demo-step', 'Presentation'));
      await link(show, /Ready/);
      await link(show, /Publish/);
      await show.locator('.pr-play').getByText('Publish', { exact: true }).waitFor();
      assert.equal(await show.locator('.pr-stage').count(), 0);
    },
  );
test('insert step handles touch, keyboard position and a blank label at phone widths', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await openSteps(p);
  await p.keyboard.press('Shift+1');
  await pickWire(p, 'edge');
  await action(p, 'Insert step').tap();
  const dialog = insertDialog(p);
  await dialog.getByRole('button', { name: 'Diamond' }).tap();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const box = await dialog.boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    assert.deepEqual(
      await dialog
        .locator('button,input')
        .evaluateAll((nodes) =>
          nodes.filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44).map((el) => el.outerHTML),
        ),
      [],
    );
    await dialog.getByRole('slider').press('ArrowLeft');
  }
  await dialog.getByText('47%', { exact: true }).waitFor();
  await dialog.getByRole('button', { name: 'Insert step', exact: true }).tap();
  const label = editContent(p);
  await label.fill('内部评审');
  await label.press('Enter');
  await p.locator('[data-kind=diamond]').filter({ hasText: '内部评审' }).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 2);
});
test(
  'insert step refreshes a stale preview, checks a peer lock and undoes both halves in the room',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSteps(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
    }
    await pickWire(a, 'edge');
    await click(a, 'Insert step');
    const d = insertDialog(a);
    await d.getByLabel('Step name').fill('Interior');
    await card(b, 'end').click();
    await click(b, 'Lock');
    await d.getByRole('button', { name: 'Refresh preview' }).click();
    await d
      .getByRole('alert')
      .filter({ hasText: /Unlock both/ })
      .waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 1);
    await click(b, 'Unlock');
    await d.getByRole('button', { name: 'Refresh preview' }).click();
    await d.getByRole('button', { name: 'Insert step', exact: true }).click();
    await b.locator('.pr-note').filter({ hasText: 'Interior' }).waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await click(a, 'Undo');
    await b.locator('.pr-note').filter({ hasText: 'Interior' }).waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-wire]').count(), 1);
  },
);

test('quick create accepts shifted shape keys from the directional picker', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await oneStep(p);
  await startHandle(p, 'right').click();
  await stepMenu(p).waitFor();
  await p.keyboard.press('Shift+t');
  await editContent(p).fill('Decision');
  await editContent(p).press('Enter');
  await p.locator('[data-kind=triangle]').filter({ hasText: 'Decision' }).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 1);
});

async function openLane(p, layout = 'grid', between = false) {
  const vertical = layout === 'vertical',
    grid = layout === 'grid';
  const f = {
    id: 'lane',
    kind: 'frame',
    x: 124,
    y: 64,
    z: 1,
    angle: 0,
    width: grid ? 448 : 570,
    height: 180,
    padding: 28,
    gap: 100,
    rowGap: 48,
    crossAlign: 'center',
    layout,
    fill: '#f0f3f5',
    text: 'Studio / Release',
    ink: '#102339',
    size: 18,
    ...(vertical ? { width: 256, sizingY: 'hug' } : grid ? {} : { sizingX: 'hug', sizingY: 'hug' }),
  };
  const item = (id, z, text, fill) => ({
    kind: 'rect',
    id,
    x: 0,
    y: 0,
    width: 146,
    height: 96,
    parent: f.id,
    size: 18,
    z,
    angle: 0,
    text,
    fill,
    radius: 12,
    ink: '#ffffff',
    bold: true,
  });
  const shapes = [
    f,
    item('draft', 10, 'Draft', '#284896'),
    item('ship', 40, 'Ship', '#007668'),
    {
      kind: 'wire',
      id: 'review',
      x: 0,
      y: 0,
      z: 100,
      angle: 0,
      size: 16,
      text: '',
      fill: '#ffffff',
      ink: '#102339',
      width: 1,
      height: 1,
      from: 'draft',
      to: 'ship',
      fromPort: vertical ? 'bottom' : 'right',
      toPort: vertical ? 'top' : 'left',
      routing: 'curve',
      stroke: '#256e5b',
      weight: 2,
      autoRoute: true,
    },
  ];
  if (between) shapes.push(item('format', 30, 'Format', '#614694'));
  const url = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'lane.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Studio', grid: 'dots', shapes })),
  });
  await p.waitForURL((u) => u.href !== url && u.hash.startsWith('#local='));
  await card(p, 'draft').waitFor();
}
async function chooseLane(p) {
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  const point = await p.locator('[data-wire=review]').evaluate((el) => {
    const v = el.getPointAtLength(el.getTotalLength() * 0.16).matrixTransform(el.getScreenCTM());
    return [v.x, v.y];
  });
  await p.mouse.click(...point);
  await action(p, 'Insert step').waitFor();
  await p.keyboard.press('Alt+Shift+n');
  await insertDialog(p).waitFor();
}
const laneHeight = (p) => card(p, 'lane').evaluate((el) => el.style.height);
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' insert step in auto layout reflows a grid only after approval and survives both offline handoffs',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openLane(p);
      await chooseLane(p);
      const dialog = insertDialog(p),
        approval = dialog.getByRole('checkbox', { name: /Expand frame/ }),
        submit = dialog.getByRole('button', { name: 'Insert step', exact: true });
      await dialog.getByText('Grid layout').waitFor();
      await dialog.getByText('448 × 180 → 448 × 296 px').waitFor();
      assert.equal(await submit.isDisabled(), true);
      assert.equal(await laneHeight(p), '180px');
      await approval.check();
      await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert.equal(await laneHeight(p), '180px');
      assert.equal(await p.locator('[data-wire]').count(), 1);
      await click(p, 'Insert step');
      await dialog.getByLabel('Step name').fill('Review');
      assert.equal(await approval.isChecked(), false);
      await approval.check();
      await submit.click();
      await dialog.waitFor({ state: 'detached' });
      const added = p.locator('.pr-stage [data-kind=rect]').filter({ hasText: 'Review' });
      await added.waitFor();
      assert.equal(await laneHeight(p), '296px');
      assert.ok((await added.boundingBox()).x > (await card(p, 'draft').boundingBox()).x);
      assert.ok((await added.boundingBox()).y < (await card(p, 'ship').boundingBox()).y);
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await click(p, 'Undo');
      assert.equal(await laneHeight(p), '180px');
      assert.equal(await p.locator('[data-wire]').count(), 1);
      await click(p, 'Redo');
      assert.equal(await laneHeight(p), '296px');
      await p.keyboard.press('Escape');
      const editor = await page(await save(p, 'grid-source', 'Editable'));
      await editor.locator('.pr-stage').getByText('Review', { exact: true }).waitFor();
      assert.equal(await laneHeight(editor), '296px');
      const show = await page(await save(p, 'grid-play', 'Presentation'));
      await show.locator('.pr-play').getByText('Review', { exact: true }).waitFor();
      assert.equal(await show.locator('.pr-stage').count(), 0);
    },
  );
test('insert step in auto layout offers discrete gaps and keeps vertical content sizing', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openLane(p, 'horizontal', true);
  await chooseLane(p);
  const dialog = insertDialog(p);
  const track = dialog.getByRole('slider', { name: 'Position from start' });
  assert.equal(await track.inputValue(), '1');
  await track.press('ArrowRight');
  assert.equal(await track.inputValue(), '2');
  await dialog.getByLabel('Step name').fill('Second gap');
  await dialog.getByLabel('Step name').press('Enter');
  const added = p.locator('.pr-stage [data-kind=rect]').filter({ hasText: 'Second gap' });
  await added.waitFor();
  assert.ok((await added.boundingBox()).x > (await card(p, 'format').boundingBox()).x);
  await openLane(p, 'vertical');
  await chooseLane(p);
  await dialog.getByText('Vertical layout').waitFor();
  await dialog.getByLabel('Step name').fill('Review');
  await dialog.getByLabel('Step name').press('Enter');
  assert.equal(await laneHeight(p), '544px');
  await click(p, 'Undo');
  assert.equal(await laneHeight(p), '348px');
});
test('insert step in auto layout keeps mobile approval and cancel visible through resizing', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await openLane(p);
  await chooseLane(p);
  const dialog = insertDialog(p),
    approval = dialog.getByRole('checkbox', { name: /Expand frame/ });
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const target of [
      approval.locator('..'),
      dialog.getByRole('button', { name: 'Cancel' }),
      dialog.getByRole('button', { name: 'Insert step', exact: true }),
    ]) {
      const box = await target.boundingBox();
      assert.ok(
        box.height >= 44 &&
          box.width >= 44 &&
          box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height <= height,
        JSON.stringify({ box, width, height }),
      );
    }
  }
  await approval.locator('..').tap();
  assert.ok(await approval.isChecked());
  await dialog.getByRole('button', { name: 'Diamond' }).tap();
  assert.equal(await approval.isChecked(), false);
  await approval.check();
  await dialog.getByRole('button', { name: 'Insert step', exact: true }).tap();
  const field = editContent(p);
  await field.fill('移动审核');
  await field.press('Enter');
  await p.locator('[data-kind=diamond]').filter({ hasText: '移动审核' }).waitFor();
});
test(
  'insert step in auto layout refreshes after peer changes without retaining resize permission',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openLane(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await chooseLane(a);
    const dialog = insertDialog(a),
      approval = dialog.getByRole('checkbox', { name: /Expand frame/ });
    await dialog.getByLabel('Step name').fill('Review');
    await approval.check();
    await b.keyboard.press('v');
    await card(b, 'ship').dblclick();
    await editContent(b).fill('Updated');
    await editContent(b).press('Enter');
    await dialog.getByRole('button', { name: 'Refresh preview' }).click();
    assert.equal(await approval.isChecked(), false);
    assert.equal(await dialog.getByLabel('Step name').inputValue(), 'Review');
    await approval.check();
    await dialog.getByRole('button', { name: 'Insert step', exact: true }).click();
    await b.locator('.pr-stage').getByText('Review', { exact: true }).waitFor();
    assert.equal(await laneHeight(b), '296px');
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[data-shape=lane]')?.style.height === '180px');
    await b.locator('.pr-stage').getByText('Updated', { exact: true }).waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 1);
  },
);

test('insert step in auto layout keeps gap controls available when one position is blocked', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openLane(p, 'horizontal', true);
  await p.keyboard.press('v');
  await card(p, 'format').click();
  await click(p, 'Lock');
  await p.keyboard.press('Escape');
  await chooseLane(p);
  const dialog = insertDialog(p),
    submit = dialog.getByRole('button', { name: 'Insert step', exact: true });
  await dialog.getByRole('alert').filter({ hasText: 'Unlock affected layers' }).waitFor();
  assert.equal(await submit.isDisabled(), true);
  const name = dialog.getByLabel('Step name');
  await name.fill('After format');
  await dialog.getByRole('slider').press('End');
  await dialog.getByRole('img').waitFor();
  await submit.click();
  await p.locator('.pr-stage').getByText('After format', { exact: true }).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 2);
});

async function openReleaseStack(p, example = 'release-stack') {
  const before = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/' + example + '.foldot');
  await p.waitForURL((u) => u.href !== before && u.hash.startsWith('#local='));
  await card(p, 'workspace').waitFor();
}
const stackHeights = (p) =>
  p.evaluate(() =>
    ['release', 'section', 'workspace'].map(
      (id) => document.querySelector('[data-shape="' + id + '"]').style.height,
    ),
  );
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' insert step in nested auto layout previews each frame and undoes the entire stack across offline copies',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openReleaseStack(p);
      const old = ['180px', '254px', '456px'],
        after = ['352px', '426px', '628px'];
      await chooseLane(p);
      const dialog = insertDialog(p),
        approve = dialog.getByRole('checkbox', { name: 'Expand 3 fixed frames' });
      const rows = dialog.getByRole('list', { name: 'Frame size changes' }).getByRole('listitem');
      const field = dialog.getByLabel('Step name');
      await field.fill('Review');
      assert.equal(await rows.count(), 3);
      assert.match(await rows.nth(1).innerText(), /664 × 254 → 664 × 426/);
      const submit = dialog.getByRole('button', { name: 'Insert step', exact: true });
      assert.equal(await submit.isDisabled(), true);
      await field.press('Enter');
      assert.deepEqual(await stackHeights(p), old);
      await approve.check();
      await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert.deepEqual(await stackHeights(p), old);
      await click(p, 'Insert step');
      await field.fill('Review');
      assert.equal(await approve.isChecked(), false);
      const preview = await dialog.getByRole('img').evaluate(async (img) => {
        await img.decode();
        return decodeURIComponent(img.src);
      });
      await approve.check();
      await field.press('Enter');
      await dialog.waitFor({ state: 'detached' });
      assert.deepEqual(await stackHeights(p), after);
      const paths = await p
        .locator('[data-wire]')
        .evaluateAll((lines) => lines.map((el) => el.getAttribute('d')));
      assert.equal(paths.length, 2);
      for (const path of paths) assert.ok(preview.includes('d="' + path + '"'));
      await click(p, 'Undo');
      assert.deepEqual(await stackHeights(p), old);
      assert.equal(await p.locator('[data-wire]').count(), 1);
      await click(p, 'Redo');
      assert.deepEqual(await stackHeights(p), after);
      await p.keyboard.press('Escape');
      const offline = await page(await save(p, 'stack-source', 'Editable'));
      await offline.locator('.pr-stage').getByText('Review', { exact: true }).waitFor();
      assert.deepEqual(await stackHeights(offline), after);
      assert.equal(await offline.locator('[data-wire]').count(), 2);
      const show = await page(await save(p, 'stack-show', 'Presentation'));
      await show.locator('.pr-play').getByText('Review', { exact: true }).waitFor();
      assert.equal(await show.locator('.pr-stage').count(), 0);
    },
  );
test('insert step in nested auto layout keeps touch controls visible and resets permission on shape change', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await openReleaseStack(p);
  await chooseLane(p);
  const dialog = insertDialog(p),
    approve = dialog.getByRole('checkbox', { name: 'Expand 3 fixed frames' });
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await dialog.getByRole('listitem').last().scrollIntoViewIfNeeded();
    assert.ok(
      await dialog.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth + 1 &&
          el.querySelector('.pr-step-body').scrollWidth <= el.querySelector('.pr-step-body').clientWidth + 1,
      ),
    );
    for (const target of [
      approve.locator('..'),
      dialog.getByRole('button', { name: 'Cancel' }),
      dialog.getByRole('button', { name: 'Insert step', exact: true }),
    ]) {
      const box = await target.boundingBox();
      assert.ok(
        box.height >= 44 &&
          box.width >= 44 &&
          box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width &&
          box.y + box.height <= height,
        JSON.stringify({ box, width, height }),
      );
    }
  }
  await approve.locator('..').tap();
  await dialog.getByRole('button', { name: 'Diamond' }).tap();
  assert.equal(await approve.isChecked(), false);
  await approve.check();
  await dialog.getByRole('button', { name: 'Insert step', exact: true }).tap();
  const input = editContent(p);
  await input.fill('团队评审');
  await input.press('Enter');
  await p.locator('[data-kind=diamond]').filter({ hasText: '团队评审' }).waitFor();
  assert.deepEqual(await stackHeights(p), ['352px', '426px', '628px']);
});
test(
  'insert step in nested auto layout asks again after a remote edit and keeps the peer text on undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openReleaseStack(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await chooseLane(a);
    const dialog = insertDialog(a),
      approve = dialog.getByRole('checkbox', { name: 'Expand 3 fixed frames' });
    await dialog.getByLabel('Step name').fill('Review');
    await approve.check();
    await b.keyboard.press('v');
    await card(b, 'publish').dblclick();
    await editContent(b).fill('Updated');
    await editContent(b).press('Enter');
    await dialog.getByRole('button', { name: 'Refresh preview' }).click();
    assert.equal(await approve.isChecked(), false);
    assert.equal(await dialog.getByLabel('Step name').inputValue(), 'Review');
    await approve.check();
    await dialog.getByRole('button', { name: 'Insert step', exact: true }).click();
    await b.locator('.pr-stage').getByText('Review', { exact: true }).waitFor();
    assert.deepEqual(await stackHeights(b), ['352px', '426px', '628px']);
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[data-shape=workspace]')?.style.height === '456px');
    await b.locator('.pr-stage').getByText('Updated', { exact: true }).waitFor();
    assert.deepEqual(await stackHeights(b), ['180px', '254px', '456px']);
    assert.equal(await b.locator('[data-wire]').count(), 1);
  },
);

const calendarPosition = (p) =>
  p.evaluate(() =>
    ['workspace', 'calendar'].map((id) => {
      const style = document.querySelector('[data-shape="' + id + '"]').style;
      return [style.left, style.top, style.height];
    }),
  );
const originalCalendar = [
  ['0px', '0px', '456px'],
  ['0px', '504px', '96px'],
];
const clearCalendar = [
  ['0px', '-172px', '628px'],
  ['0px', '504px', '96px'],
];
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' insert step offers a reversible frame move and preserves nearby artwork offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openReleaseStack(p, 'release-calendar');
      await chooseLane(p);
      const dialog = insertDialog(p),
        field = dialog.getByLabel('Step name');
      const move = dialog.getByRole('button', { name: 'Move frame up 172 px' });
      const approve = dialog.getByRole('checkbox', { name: 'Expand 3 fixed frames' });
      const confirm = dialog.getByRole('button', { name: 'Insert step', exact: true });
      await field.fill('Review');
      await dialog.getByText('Publication calendar').waitFor();
      await approve.check();
      assert.ok(await confirm.isDisabled());
      await field.press('Enter');
      assert.deepEqual(await calendarPosition(p), originalCalendar);
      await move.press('Space');
      await dialog.getByText('Overlap avoided').waitFor();
      assert.ok(await confirm.isEnabled());
      assert.deepEqual(await calendarPosition(p), originalCalendar);
      await dialog.getByRole('button', { name: 'Diamond' }).click();
      assert.equal(await move.getAttribute('aria-pressed'), 'false');
      assert.ok(!(await approve.isChecked()));
      await move.click();
      await approve.check();
      const preview = await dialog.getByRole('img').evaluate(async (img) => {
        await img.decode();
        return decodeURIComponent(img.src);
      });
      await field.press('Enter');
      await dialog.waitFor({ state: 'detached' });
      assert.deepEqual(await calendarPosition(p), clearCalendar);
      const paths = await p
        .locator('[data-wire]')
        .evaluateAll((lines) => lines.map((el) => el.getAttribute('d')));
      assert.equal(paths.length, 2);
      for (const path of paths) assert.ok(preview.includes('d="' + path + '"'));
      await click(p, 'Undo');
      assert.deepEqual(await calendarPosition(p), originalCalendar);
      await click(p, 'Redo');
      assert.deepEqual(await calendarPosition(p), clearCalendar);
      await p.keyboard.press('Escape');
      const offline = await page(await save(p, 'calendar-source', 'Editable'));
      await card(offline, 'calendar').waitFor();
      assert.deepEqual(await calendarPosition(offline), clearCalendar);
      const play = await page(await save(p, 'calendar-play', 'Presentation'));
      await play.locator('.pr-play').getByText('Review', { exact: true }).waitFor();
      assert.equal(await play.locator('.pr-stage').count(), 0);
    },
  );
test('insert step on a phone can keep the overlap explicitly or cancel without a change', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openReleaseStack(p, 'release-calendar');
  await chooseLane(p);
  const dialog = insertDialog(p);
  const keep = dialog.getByRole('button', { name: 'Keep overlap' });
  const approve = dialog.getByRole('checkbox');
  const confirm = dialog.getByRole('button', { name: 'Insert step', exact: true });
  await p.setViewportSize({ width: 320, height: 568 });
  await keep.tap();
  assert.ok(await confirm.isDisabled());
  await approve.check();
  await dialog.getByRole('button', { name: 'Cancel' }).tap();
  assert.deepEqual(await calendarPosition(p), originalCalendar);
  await p.keyboard.press('Alt+Shift+n');
  await approve.check();
  assert.equal(await keep.getAttribute('aria-pressed'), 'false');
  assert.ok(await confirm.isDisabled());
  await keep.tap();
  await confirm.tap();
  await dialog.waitFor({ state: 'detached' });
  assert.deepEqual(await calendarPosition(p), [['0px', '0px', '628px'], originalCalendar[1]]);
});
test(
  'insert step clears both placement and expansion after a peer edit and undoes the move in the room',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openReleaseStack(owner, 'release-calendar');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
    }
    await chooseLane(a);
    const dialog = insertDialog(a),
      move = dialog.getByRole('button', { name: 'Move frame up 172 px' }),
      approve = dialog.getByRole('checkbox');
    await dialog.getByLabel('Step name').fill('Review');
    await move.click();
    await approve.check();
    await b.keyboard.press('v');
    await card(b, 'calendar').dblclick();
    await editContent(b).fill('Updated calendar');
    await editContent(b).press('Enter');
    await dialog.getByRole('button', { name: 'Refresh preview' }).click();
    await dialog.getByText('Updated calendar').waitFor();
    assert.ok(!(await approve.isChecked()));
    assert.equal(await move.getAttribute('aria-pressed'), 'false');
    await move.click();
    await approve.check();
    await dialog.getByRole('button', { name: 'Insert step', exact: true }).click();
    await text(b, 'Review').waitFor();
    assert.deepEqual(await calendarPosition(b), clearCalendar);
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[data-shape=workspace]')?.style.height === '456px');
    assert.deepEqual(await calendarPosition(b), originalCalendar);
    await text(b, 'Updated calendar').waitFor();
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' quick create commits the preview when alternating pointer and keyboard input',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 60000 },
    async (t) => {
      const { page } = await setup(t, engine),
        p = await page();
      await oneStep(p);
      const menu = stepMenu(p);
      const tile = (name) => menu.getByRole('menuitem', { name, exact: true });
      const preview = async (name, kind) => {
        await p.locator('.pr-quick-preview.pr-' + kind).waitFor();
        assert.ok(await tile(name).evaluate((e) => e === document.activeElement));
        assert.equal(await p.locator('[data-wire]').count(), 0);
      };
      await startHandle(p, 'right').click();
      await tile('Ellipse').hover();
      await preview('Ellipse', 'ellipse');
      await p.keyboard.press('ArrowLeft');
      await preview('Rectangle', 'rect');
      await p.keyboard.press('ArrowRight');
      await preview('Ellipse', 'ellipse');
      await p.keyboard.press('Shift+ArrowDown');
      await preview('Ellipse', 'ellipse');
      await menu.getByRole('menuitemradio', { name: 'Create to bottom', checked: true }).waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Alt+Shift+ArrowRight');
      await preview('Rectangle', 'rect');
      await tile('Ellipse').hover();
      await preview('Ellipse', 'ellipse');
      await p.keyboard.press('Enter');
      const input = editContent(p);
      await input.waitFor();
      assert.ok(await input.evaluate((e) => document.activeElement === e));
      assert.equal(await p.locator('[data-kind=ellipse]').count(), 1);
      assert.equal(await p.locator('[data-wire]').count(), 1);
      await input.press('Enter');
      await click(p, 'Undo');
      assert.equal(await p.locator('[data-kind=ellipse]').count(), 0);
      assert.equal(await p.locator('[data-wire]').count(), 0);
    },
  );

async function openReviewFlow(p) {
  const before = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/review.foldot');
  await p.waitForURL((u) => u.href !== before && u.hash.startsWith('#local='));
  await card(p, 'review').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const changePicker = (p) => p.getByRole('menu', { name: 'Change shape', exact: true });
const reviewKind = (p) => card(p, 'review').getAttribute('data-kind');
const reviewWires = (p) =>
  p
    .locator('[data-wire]')
    .evaluateAll((lines) => lines.map((e) => [e.getAttribute('data-wire'), e.getAttribute('d')]));
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' change shape previews in place and preserves connections and text across offline copies',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openReviewFlow(p);
      const review = card(p, 'review'),
        menu = changePicker(p),
        diamond = menu.getByRole('menuitem', { name: 'Diamond' });
      await review.click();
      const original = await reviewWires(p);
      await p.keyboard.press('Alt+Shift+s');
      await menu.waitFor();
      assert.equal(await menu.getByRole('menuitem').count(), 10);
      await diamond.hover();
      assert.equal(await reviewKind(p), 'diamond');
      await p.keyboard.press('Escape');
      assert.equal(await reviewKind(p), 'rect');
      assert.deepEqual(await reviewWires(p), original);
      await selectTool(p, 'Change shape');
      await menu.getByRole('menuitem', { name: 'Triangle' }).hover();
      const preview = await reviewWires(p);
      assert.notDeepEqual(preview, original);
      await p.keyboard.press('Enter');
      await menu.waitFor({ state: 'detached' });
      assert.equal(await reviewKind(p), 'triangle');
      assert.deepEqual(await reviewWires(p), preview);
      await click(p, 'Undo');
      assert.deepEqual(await reviewWires(p), original);
      assert.equal(await reviewKind(p), 'rect');
      await click(p, 'Redo');
      assert.equal(await reviewKind(p), 'triangle');
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'review', 'Editable'));
      await card(copy, 'review').waitFor();
      assert.equal(await reviewKind(copy), 'triangle');
      assert.deepEqual(await reviewWires(copy), preview);
      await card(copy, 'review').click();
      await copy.keyboard.press('Alt+Shift+s');
      await copy.keyboard.press('d');
      assert.equal(await reviewKind(copy), 'diamond');
      const next = await page(await save(copy, 'approved', 'Editable'));
      await card(next, 'review').waitFor();
      assert.equal(await reviewKind(next), 'diamond');
      await text(next, 'Review').waitFor();
      assert.equal((await reviewWires(next)).length, 2);
    },
  );
test('change shape handles a mixed selection, shortcut search and one undo', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openReviewFlow(p);
  await card(p, 'review').click();
  await card(p, 'release').click({ modifiers: ['Shift'] });
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('Change shape');
  await search.press('Enter');
  const menu = changePicker(p);
  await menu.waitFor();
  assert.equal(await reviewKind(p), 'rect');
  assert.equal(await card(p, 'release').getAttribute('data-kind'), 'ellipse');
  await menu.getByRole('menuitem', { name: 'Chevron' }).click();
  assert.equal(await reviewKind(p), 'chevron');
  assert.equal(await card(p, 'release').getAttribute('data-kind'), 'chevron');
  assert.equal(await card(p, 'draft').getAttribute('data-kind'), 'rect');
  await click(p, 'Undo');
  assert.equal(await reviewKind(p), 'rect');
  assert.equal(await card(p, 'release').getAttribute('data-kind'), 'ellipse');
});
test('change shape on touch keeps controls reachable at 320 px and after rotating', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openReviewFlow(p);
  await card(p, 'review').tap();
  await selectTool(p, 'Change shape', true);
  const menu = changePicker(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const rect = await menu.boundingBox();
    assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height);
    assert.deepEqual(
      await menu
        .locator('button')
        .evaluateAll((nodes) =>
          nodes.filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44).map((el) => el.ariaLabel),
        ),
      [],
    );
  }
  await menu.getByRole('menuitem', { name: 'Ellipse' }).tap();
  assert.equal(await reviewKind(p), 'ellipse');
  assert.equal((await reviewWires(p)).length, 2);
});
test(
  'change shape previews stay private and a peer edit cancels the draft without overwriting text',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openReviewFlow(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
    }
    await card(a, 'review').click();
    await selectTool(a, 'Change shape');
    const menu = changePicker(a);
    await menu.getByRole('menuitem', { name: 'Diamond' }).hover();
    assert.equal(await reviewKind(a), 'diamond');
    assert.equal(await reviewKind(b), 'rect');
    await card(b, 'review').dblclick();
    await editContent(b).fill('Legal review');
    await editContent(b).press('Enter');
    await menu.waitFor({ state: 'detached' });
    await text(a, 'Legal review').waitFor();
    assert.equal(await reviewKind(a), 'rect');
    await selectTool(a, 'Change shape');
    await a.keyboard.press('d');
    await b.locator('[data-shape=review][data-kind=diamond]').waitFor();
    assert.equal((await reviewWires(b)).length, 2);
    await click(a, 'Undo');
    await b.locator('[data-shape=review][data-kind=rect]').waitFor();
    await text(b, 'Legal review').waitFor();
  },
);

async function openFittedLabels(p) {
  const before = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/shape-labels.foldot');
  await p.waitForURL((u) => u.href !== before && u.hash.startsWith('#local='));
  await card(p, 'decision').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const labelFit = (p) => card(p, 'decision').locator('.pr-fitted-text');
const labelMetrics = (el) =>
  el.evaluate((node) => ({
    lines: [...node.children].map((c) => c.textContent),
    size: parseFloat(node.style.fontSize),
    clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
  }));
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' fit text to shape shares wrapping across the editor, SVG, offline player and editable copy',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine),
        p = await page();
      await openFittedLabels(p);
      const review = card(p, 'decision'),
        label = labelFit(p);
      const original = await labelMetrics(label);
      assert.equal(original.clipped, false);
      assert.ok(original.size <= 30 && original.lines.length > 1);
      assert.equal(original.lines.join('').replaceAll(' ', ''), 'Hastheeditorialteamsignedoff?');
      const before = await reviewWires(p);
      await review.click();
      const fit = action(p, 'Fit text to shape');
      assert.equal(await fit.getAttribute('aria-pressed'), 'true');
      await p.keyboard.press('Alt+Shift+f');
      await label.waitFor({ state: 'detached' });
      assert.equal(await fit.getAttribute('aria-pressed'), 'false');
      assert.equal(await review.locator(':scope > span').textContent(), 'Has the editorial team signed off?');
      await fit.click();
      assert.deepEqual(await labelMetrics(label), original);
      assert.deepEqual(await reviewWires(p), before);
      await p.keyboard.press('Escape');
      const pending = p.waitForEvent('download');
      await click(p, 'Export');
      await click(p, 'Export SVG');
      const svg = join(dir, 'labels.svg');
      await (await pending).saveAs(svg);
      const raw = readFileSync(svg, 'utf8');
      for (const line of original.lines) assert.ok(raw.includes('>' + line + '</text>'));
      await p.keyboard.press('Escape');
      const player = await page(await save(p, 'labels-play', 'Presentation'));
      const playerText = player.locator('.pr-play .pr-fitted-text').filter({ hasText: original.lines[0] });
      assert.deepEqual(await labelMetrics(playerText), original);
      assert.equal(await player.locator('.pr-stage').count(), 0);
      const copy = await page(await save(p, 'labels-edit', 'Editable'));
      assert.deepEqual(await labelMetrics(labelFit(copy)), original);
      await card(copy, 'decision').click();
      await copy.keyboard.press('Alt+Shift+s');
      await copy.keyboard.press('o');
      assert.equal(await card(copy, 'decision').getAttribute('data-kind'), 'ellipse');
      assert.equal((await labelMetrics(labelFit(copy))).clipped, false);
      await copy.keyboard.press('Escape');
      const again = await page(await save(copy, 'labels-copy', 'Editable'));
      await labelFit(again).waitFor();
      assert.equal(await card(again, 'decision').getAttribute('data-kind'), 'ellipse');
      assert.equal(
        (await labelMetrics(labelFit(again))).lines.join('').replaceAll(' ', ''),
        'Hastheeditorialteamsignedoff?',
      );
    },
  );
test('fit text to shape offers one undo for mixed selections and keyboard access through properties', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openFittedLabels(p);
  const decision = card(p, 'decision'),
    draft = card(p, 'draft');
  await decision.click();
  await p.keyboard.press('Alt+Shift+f');
  await labelFit(p).waitFor({ state: 'detached' });
  await draft.click({ modifiers: ['Shift'] });
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('Fit text to shape');
  await search.press('Enter');
  await labelFit(p).waitFor();
  await p.keyboard.press('Alt+Shift+f');
  assert.equal(await p.locator('.pr-stage .pr-fitted-text').count(), 1);
  await click(p, 'Undo');
  assert.equal(await p.locator('.pr-stage .pr-fitted-text').count(), 3);
  await p.keyboard.press('Escape');
  await decision.click();
  await click(p, 'Properties');
  const check = p.getByRole('checkbox', { name: 'Fit text to shape' });
  assert.ok(await check.isChecked());
  await p.getByText(/Displayed at .*maximum 30 px/).waitFor();
  await check.press('Space');
  await labelFit(p).waitFor({ state: 'detached' });
  await check.press('Space');
  await labelFit(p).waitFor();
});
test('fit text to shape preserves a long draft in a narrow touch viewport and restores the original label on undo', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openFittedLabels(p);
  const review = card(p, 'decision');
  await review.tap();
  const fit = action(p, 'Fit text to shape');
  assert.ok((await fit.boundingBox()).height >= 44);
  await fit.tap();
  await labelFit(p).waitFor({ state: 'detached' });
  await fit.tap();
  await review.dblclick();
  const field = editContent(p);
  const text = '图文校样 👩🏽‍💻 '.repeat(130);
  await field.fill(text);
  await field.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
  assert.ok(await field.isVisible());
  await field.press('Enter');
  assert.equal(await labelFit(p).getAttribute('data-truncated'), 'true');
  assert.ok((await labelFit(p).textContent()).endsWith('…'));
  await review.dblclick();
  assert.equal(await field.inputValue(), text);
  await field.press('Escape');
  await action(p, 'More tools').tap();
  await action(p, 'Undo').tap();
  assert.equal(await labelFit(p).getAttribute('data-truncated'), null);
});
test(
  'fit text to shape synchronizes the mode and preserves a peer edit on undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openFittedLabels(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await labelFit(p).waitFor();
    }
    await card(a, 'decision').click();
    await a.keyboard.press('Alt+Shift+f');
    await labelFit(b).waitFor({ state: 'detached' });
    await card(b, 'decision').dblclick();
    await editContent(b).fill('Ready?');
    await editContent(b).press('Enter');
    await text(a, 'Ready?').waitFor();
    await click(a, 'Undo');
    await labelFit(b).waitFor();
    for (const p of [a, b]) {
      assert.equal(await labelFit(p).textContent(), 'Ready?');
      assert.equal((await reviewWires(p)).length, 2);
    }
  },
);

test('fit text to shape leaves a touch target for editing after the inspector closes in landscape', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 844, height: 390 });
  await openFittedLabels(p);
  const review = card(p, 'decision');
  await review.tap();
  await action(p, 'Properties').tap();
  await p.getByRole('checkbox', { name: 'Fit text to shape' }).waitFor();
  await p.keyboard.press('Escape');
  const bar = p.getByRole('toolbar', { name: 'Selection' });
  const box = await bar.boundingBox(),
    item = await review.boundingBox();
  assert.ok(
    box.x + box.width <= item.x ||
      item.x + item.width <= box.x ||
      box.y + box.height <= item.y ||
      item.y + item.height <= box.y,
  );
  await review.dblclick();
  await editContent(p).waitFor();
  await editContent(p).press('Enter');
  await bar.waitFor();
  await p.setViewportSize({ width: 1360, height: 840 });
  await p.waitForFunction(() => document.querySelector('.pr-options')?.style.maxWidth === '');
  assert.ok((await bar.boundingBox()).width > box.width);
});

test('fit text to shape scales tracking with the displayed size inside a star', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const graph = JSON.parse(readFileSync('examples/shape-labels.foldot', 'utf8'));
  const approval = graph.entities.find((s) => s.id === 'shape:decision');
  approval.type = 'star';
  Object.assign(approval.properties, {
    width: 244,
    height: 188,
    size: 28,
    align: 'left',
    letterSpacing: 0.1,
    stroke: '#102339',
    weight: 5,
    bold: false,
    text: 'Ready for approval?',
  });
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'approval.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
  const label = labelFit(p);
  const fit = await labelMetrics(label);
  assert.ok(fit.size < 28);
  assert.equal(fit.clipped, false);
  const tracking = await label.evaluate((el) => parseFloat(getComputedStyle(el).letterSpacing));
  assert.ok(Math.abs(tracking - fit.size * 0.1) < 0.05);
  assert.equal(fit.lines.join('').replaceAll(' ', ''), 'Readyforapproval?');
});

async function openEditorialFlow(p, example = 'editorial-flow') {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/' + example + '.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const flowPreview = (p) => p.getByRole('dialog', { name: 'Prototype from flow', exact: true });
const flowReview = (p) => p.getByRole('dialog', { name: 'Update from flow', exact: true });
const previewAction = (dialog, name) => dialog.getByRole('button', { name, exact: true });
const editorialFrames = (p) => p.locator('.pr-stage .pr-frame');

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' prototype from flow traces a mixed cycle, plays both routes and updates an offline copy',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 95000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine),
        p = await page();
      await openEditorialFlow(p);
      const draft = card(p, 'draft'),
        dialog = flowPreview(p);
      await draft.click();
      await p.keyboard.press('Alt+Shift+p');
      await dialog.waitFor();
      await dialog.getByText('4 connected steps · 4 new screens').waitFor();
      await previewAction(dialog, 'Review').press('Enter');
      await dialog.getByText('Screen 02 · Approved?', { exact: true }).waitFor();
      await previewAction(dialog, 'Request changes').press('Enter');
      await previewAction(dialog, 'Resubmit').press('Enter');
      await previewAction(dialog, 'Review').click();
      await previewAction(dialog, 'Approve').click();
      await previewAction(dialog, 'Restart').click();
      assert.equal(await editorialFrames(p).count(), 0);
      await p.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert.equal(await editorialFrames(p).count(), 0);
      await selectTool(p, 'Prototype from flow');
      const img = dialog.getByRole('img');
      await img.evaluate((i) => i.decode());
      const rect = await img.boundingBox();
      await p.mouse.click(rect.x + rect.width / 2, rect.y + (rect.height * (432 - 49)) / 432);
      await dialog.getByText('Screen 02 · Approved?', { exact: true }).waitFor();
      await previewAction(dialog, 'Create screens').click();
      await dialog.waitFor({ state: 'detached' });
      await editorialFrames(p).nth(3).waitFor();
      assert.equal(await editorialFrames(p).count(), 4);
      await click(p, 'Undo');
      assert.equal(await editorialFrames(p).count(), 0);
      await click(p, 'Redo');
      await editorialFrames(p).nth(3).waitFor();
      await p.keyboard.press('Escape');
      await click(p, 'Export');
      const { payload, file } = await presentation(p, dir, 'editorial');
      assert.equal(payload.graph.entities.filter((s) => s.type === 'frame').length, 4);
      assert.doesNotMatch(
        JSON.stringify(payload),
        /sourceNote|storyRoot|storySlot|RELEASE PLAN|EDITORIAL|SPRING ISSUE/,
      );
      const playback = await page(file);
      for (const name of ['Review', 'Request changes', 'Resubmit', 'Review', 'Approve', 'Restart'])
        await playback.locator('.pr-play').getByRole('button', { name, exact: true }).click();
      assert.equal(await playback.locator('.pr-stage').count(), 0);
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'flow-source', 'Editable'));
      await card(copy, 'review').waitFor();
      await copy.keyboard.press('Shift+1');
      await card(copy, 'review').dblclick();
      await editContent(copy).fill('Ready to print?');
      await editContent(copy).press('Enter');
      await copy.keyboard.press('Shift+f');
      await flowReview(copy).getByText('Ready to print?', { exact: true }).waitFor();
      await previewAction(flowReview(copy), 'Apply changes').click();
      await copy
        .locator('.pr-stage [data-kind=text]')
        .getByText('Ready to print?', { exact: true })
        .waitFor();
      await copy.keyboard.press('Escape');
      const reopened = await page(await save(copy, 'flow-edited', 'Editable'));
      await reopened
        .locator('.pr-stage [data-kind=text]')
        .getByText('Ready to print?', { exact: true })
        .waitFor();
      await click(reopened, 'Present');
      await link(reopened, 'Review');
      await slideText(reopened, 'Ready to print?').waitFor();
      await link(reopened, 'Approve');
      await link(reopened, /^Restart$/);
    },
  );
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' prototype from flow keeps distinct choices to one screen in preview and offline playback',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 60000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openEditorialFlow(p, 'press-options');
      await card(p, 'draft').click();
      await p.keyboard.press('Alt+Shift+p');
      const dialog = flowPreview(p);
      await dialog.getByText('4 connected steps · 4 new screens').waitFor();
      const names = ['Standard print', 'Rush print'];
      for (const name of names) {
        await previewAction(dialog, 'Review').press('Enter');
        await previewAction(dialog, name).press('Enter');
        await dialog.getByText('Screen 03 · Send to print', { exact: true }).waitFor();
        await previewAction(dialog, 'Restart').press('Enter');
      }
      await previewAction(dialog, 'Create screens').click();
      await editorialFrames(p).nth(3).waitFor();
      assert.equal(await editorialFrames(p).count(), 4);
      await click(p, 'Undo');
      assert.equal(await editorialFrames(p).count(), 0);
      await click(p, 'Redo');
      await p.keyboard.press('Escape');
      const source = await page(await save(p, 'press-source', 'Editable'));
      await editorialFrames(source).nth(3).waitFor();
      const playback = await page(await save(source, 'press-play', 'Presentation'));
      for (const name of names) {
        await link(playback, /^Review$/);
        await link(playback, name);
        await slideText(playback, 'Send to print').waitFor();
        await link(playback, /^Restart$/);
      }
      await link(playback, /^Review$/);
      await link(playback, 'Request changes');
      await link(playback, 'Resubmit');
      await slideText(playback, 'Submit the draft').waitFor();
    },
  );

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' prototype starts from the last quick-created label and hands off only the chosen path',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/quick-drop.foldot');
      await card(p, 'idea').waitFor();
      await p.keyboard.press('v');
      await card(p, 'idea').dblclick();
      const field = editContent(p);
      await field.press('Control+Enter');
      await field.fill('Review');
      await field.press('Control+Shift+Enter');
      await stepMenu(p).getByRole('menuitem', { name: 'Ellipse' }).click();
      await field.fill('Publish');
      const preview = flowPreview(p);
      await field.dispatchEvent('compositionstart', { bubbles: true });
      await field.press('Alt+Shift+p');
      assert.equal(await preview.count(), 0);
      assert.equal(await field.inputValue(), 'Publish');
      await field.dispatchEvent('compositionend', { bubbles: true });
      await field.press('Alt+Shift+p');
      await preview.getByText('3 connected steps · 3 new screens').waitFor();
      const start = preview.getByLabel('Start at');
      assert.equal(await start.inputValue(), 'idea');
      const review = await p
        .locator('[data-kind=rect]')
        .filter({ hasText: 'Review' })
        .getAttribute('data-shape');
      await previewAction(preview, 'Review').click();
      await previewAction(preview, 'Publish').click();
      await start.selectOption(review);
      await preview.getByText('Screen 01 · Review', { exact: true }).waitFor();
      await preview.getByText('2 connected steps · 2 new screens').waitFor();
      await p.keyboard.press('Escape');
      await preview.waitFor({ state: 'detached' });
      assert.equal(await editorialFrames(p).count(), 0);
      await text(p, 'Publish').waitFor();
      await p.locator('[data-kind=ellipse]').click();
      await selectTool(p, 'Prototype from flow');
      assert.equal(await start.inputValue(), 'idea');
      await start.selectOption(review);
      await previewAction(preview, 'Create screens').click();
      await editorialFrames(p).nth(1).waitFor();
      assert.equal(await editorialFrames(p).count(), 2);
      await click(p, 'Undo');
      assert.equal(await editorialFrames(p).count(), 0);
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await click(p, 'Redo');
      await p.keyboard.press('Escape');
      const play = await page(await save(p, 'only-review', 'Presentation'));
      await link(play, 'Publish');
      await link(play, /^Restart$/);
      assert.equal(await play.locator('.pr-stage').count(), 0);
      const source = await page(await save(p, 'launch-source', 'Editable'));
      await source.keyboard.press('v');
      await source.keyboard.press('Shift+1');
      await source.locator('[data-kind=ellipse]').filter({ hasText: 'Publish' }).first().click();
      await source.keyboard.press('Alt+Shift+p');
      await flowPreview(source).getByText('3 connected steps · 3 new screens').waitFor();
    },
  );

test('prototype starts require a choice for a merge and keep the selector and actions available on touch', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openEditorialFlow(p, 'launch-routes');
  await card(p, 'release').tap();
  await selectTool(p, 'Prototype from flow', true);
  const d = flowPreview(p);
  const select = d.getByLabel('Start at');
  await d.getByText('Choose a starting step').waitFor();
  assert.equal(await select.inputValue(), '');
  assert.ok(await previewAction(d, 'Create screens').isDisabled());
  assert.equal(await d.getByRole('img').count(), 0);
  if (process.env.SHOTS) await shot(p, 'merge-prompt');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    for (const [id, name] of [
      ['draft', 'Draft'],
      ['proof', 'Press proof'],
      ['review', 'Review'],
    ]) {
      await select.selectOption(id);
      await d.getByText('Screen 01 · ' + name, { exact: true }).waitFor();
      await d.getByRole('img').evaluate((i) => i.decode());
      const a = await select.boundingBox();
      const b = await previewAction(d, 'Create screens').boundingBox();
      assert.ok(a.height >= 44 && a.y >= 0 && b.y + b.height <= height && a.x + a.width <= width);
      if (id === 'proof') await shot(p, 'merge-' + width);
    }
  }
  await previewAction(d, 'Create screens').tap();
  await editorialFrames(p).nth(1).waitFor();
  assert.equal(await editorialFrames(p).count(), 2);
});

test(
  'prototype starts keep a valid choice after refresh and require a new one after a peer locks it',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await openEditorialFlow(owner, 'launch-routes');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'release').click();
    await a.keyboard.press('Alt+Shift+p');
    const d = flowPreview(a);
    const start = d.getByLabel('Start at');
    await start.selectOption('proof');
    await card(b, 'draft').dblclick();
    await editContent(b).fill('Revised draft');
    await editContent(b).press('Enter');
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await start.inputValue(), 'proof');
    assert.equal(await editorialFrames(b).count(), 0);
    await card(b, 'proof').click();
    await b.keyboard.press('Control+Shift+l');
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await start.inputValue(), '');
    assert.equal(await start.locator('option[value=proof]').count(), 0);
    assert.ok(await previewAction(d, 'Create screens').isDisabled());
    await start.selectOption('draft');
    await d.getByText('Screen 01 · Revised draft', { exact: true }).waitFor();
    await previewAction(d, 'Create screens').click();
    await b.waitForFunction(() => document.querySelectorAll('.pr-stage .pr-frame').length === 3);
    await click(a, 'Undo');
    await b.waitForFunction(() => !document.querySelector('.pr-stage .pr-frame'));
    await text(b, 'Revised draft').waitFor();
  },
);

const linkedUpdates = (p) => p.getByRole('region', { name: 'Linked prototypes' });
const reviewExport = (p) => linkedUpdates(p).getByRole('button').first();
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' export review keeps the current presentation until confirmed and updates the offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 80000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine);
      const p = await page();
      await openIsland(p);
      await click(p, 'Export');
      await linkedUpdates(p).getByText('4 changes · 1 new step · 1 kept').waitFor();
      assert.equal(await scope(p).inputValue(), 'screen-0');
      const before = await presentation(p, dir, 'island-original-' + engine.name());
      assert.match(JSON.stringify(before.payload), /Pick a time/);
      assert.doesNotMatch(
        JSON.stringify(before.payload),
        /Check departures|View tide times|sourceNote|storySlot/,
      );
      await reviewExport(p).press('Enter');
      const d = storyReview(p);
      await d.getByText('4 changes', { exact: true }).waitFor();
      await d.getByText('Edited manually', { exact: true }).waitFor();
      await p.keyboard.press('Escape');
      await d.waitFor({ state: 'detached' });
      await p.waitForFunction(() => document.activeElement?.closest('.pr-source-updates'));
      assert.equal(await scope(p).inputValue(), 'screen-0');
      assert.equal(await editorialFrames(p).count(), 3);
      await reviewExport(p).click();
      await previewAction(d, 'Include connected steps').click();
      await previewAction(d, 'Apply changes').click();
      await d.waitFor({ state: 'detached' });
      await p.getByText('4 of 4 frames included', { exact: true }).waitFor();
      assert.equal(await scope(p).inputValue(), 'screen-0');
      await linkedUpdates(p).getByText('1 kept', { exact: true }).waitFor();
      const after = await presentation(p, dir, 'island-updated-' + engine.name());
      const payload = JSON.stringify(after.payload);
      assert.match(payload, /Your boarding pass/);
      assert.match(payload, /Choose a sailing/);
      assert.doesNotMatch(payload, /Pick a time|sourceNote|storyRoot|storySlot|Linked prototypes/);
      const playback = await page(after.file);
      for (const label of [/Check departures/, /Show ticket/, /Plan return/, /Restart$/])
        await link(playback, label);
      await p.keyboard.press('Escape');
      await click(p, 'Undo');
      await text(p, 'Pick a time').waitFor();
      assert.equal(await editorialFrames(p).count(), 3);
      await click(p, 'Redo');
      await p.locator('.pr-stage .pr-frame').nth(3).waitFor();
      const copy = await page(await save(p, 'island-reviewed', 'Editable'));
      await click(copy, 'Export');
      await linkedUpdates(copy).getByText('1 kept', { exact: true }).waitFor();
      await reviewExport(copy).click();
      await storyReview(copy).getByText('No changes to apply', { exact: true }).waitFor();
      assert.ok(await action(copy, 'Apply changes').isDisabled());
    },
  );

test('export review works on short touch screens and returns focus to scope once all changes are applied', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await sourceExample(p);
  await card(p, 'draft').dblclick();
  await editContent(p).fill('Approve the print run');
  await editContent(p).press('Enter');
  await p.keyboard.press('Escape');
  await action(p, 'Export').tap();
  const initial = await scope(p).inputValue();
  await linkedUpdates(p).getByText('1 change', { exact: true }).waitFor();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await reviewExport(p).scrollIntoViewIfNeeded();
    const box = await reviewExport(p).boundingBox();
    assert.ok(
      box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= width &&
        box.y + box.height <= height &&
        box.height >= 44,
    );
    assert.ok(await p.locator('.pr-export').evaluate((n) => n.scrollWidth <= n.clientWidth));
    await reviewExport(p).tap();
    await flowReview(p).getByText('Approve the print run', { exact: true }).waitFor();
    await previewAction(flowReview(p), 'Cancel').tap();
    assert.equal(await scope(p).inputValue(), initial);
  }
  await reviewExport(p).tap();
  await previewAction(flowReview(p), 'Apply changes').tap();
  await linkedUpdates(p).waitFor({ state: 'detached' });
  await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Presentation scope');
  assert.equal(await scope(p).inputValue(), initial);
  await p.keyboard.press('Escape');
  await click(p, 'Undo');
  await click(p, 'Export');
  await linkedUpdates(p).getByText('1 change', { exact: true }).waitFor();
});

test(
  'export review refreshes after a peer edit and does not publish draft changes',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const host = await page();
    await openIsland(host);
    await click(host, 'Share');
    const url = await host.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await click(a, 'Export');
    await scope(a).selectOption('');
    await reviewExport(a).click();
    const d = storyReview(a);
    await previewAction(d, 'Include connected steps').click();
    assert.equal(await editorialFrames(b).count(), 3);
    await card(b, 'idea-1').dblclick();
    await editContent(b).fill('Choose a later boat');
    await editContent(b).press('Enter');
    await previewAction(d, 'Refresh preview').waitFor();
    assert.equal(await previewAction(d, 'Apply changes').count(), 0);
    await previewAction(d, 'Refresh preview').click();
    await d.getByText('Choose a later boat', { exact: true }).waitFor();
    await previewAction(d, 'Apply changes').click();
    await b.locator('.pr-stage .pr-text').getByText('Choose a later boat', { exact: true }).waitFor();
    assert.equal(await scope(a).inputValue(), '');
    assert.equal(await editorialFrames(b).count(), 3);
    await a.keyboard.press('Escape');
    await click(a, 'Undo');
    await text(b, 'Pick a time').waitFor();
    await text(b, 'Choose a later boat').waitFor();
  },
);

test('prototype from flow keeps the full parallel choice group above the phone footer', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openEditorialFlow(p, 'press-options');
  await card(p, 'draft').tap();
  await selectTool(p, 'Prototype from flow', true);
  const dialog = flowPreview(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await previewAction(dialog, 'Review').tap();
    const group = dialog.getByRole('group', { name: 'Try a branch' });
    await previewAction(dialog, 'Rush print').waitFor();
    assert.equal(await group.getByRole('button').count(), 3);
    const visible = await group.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const bounds = el.closest('[role=region]').getBoundingClientRect();
      return (
        r.top >= bounds.top - 1 &&
        r.bottom <= bounds.bottom + 1 &&
        [...el.children].every((b) => b.offsetHeight >= 44)
      );
    });
    assert.ok(visible, String(width));
    await previewAction(dialog, 'Request changes').tap();
    await previewAction(dialog, 'Resubmit').tap();
  }
});

test(
  'prototype from flow revises only the renamed parallel choice in a room',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const a = await page();
    await openEditorialFlow(a, 'press-options');
    await click(a, 'Share');
    const url = await a.getByLabel('Edit link', { exact: true }).inputValue();
    const b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'draft').click();
    await selectTool(a, 'Prototype from flow');
    await previewAction(flowPreview(a), 'Create screens').click();
    const button = (p, name) => p.locator('.pr-stage [data-kind=button]').getByText(name, { exact: true });
    await button(b, 'Rush print').waitFor();
    await b.keyboard.press('Shift+1');
    await b.mouse.dblclick(...(await middleOf(b.locator('[data-wire-label=rush]'))));
    const field = b.getByLabel('Connector label');
    await field.fill('Same day');
    await field.press('Enter');
    await a.locator('[data-wire-label=rush]').filter({ hasText: 'Same day' }).waitFor();
    await a.keyboard.press('Shift+1');
    await card(a, 'review').click();
    await a.keyboard.press('Shift+f');
    const dialog = flowReview(a);
    await dialog.getByText('1 change', { exact: true }).waitFor();
    await previewAction(dialog, 'Apply changes').click();
    await button(b, 'Same day').waitFor();
    assert.equal(await button(b, 'Standard print').count(), 1);
    await click(a, 'Undo');
    await button(b, 'Rush print').waitFor();
    assert.equal(await button(b, 'Standard print').count(), 1);
    assert.equal(await b.locator('[data-wire-label=rush]').textContent(), 'Same day');
  },
);

test('prototype from flow keeps mobile controls reachable and marks an unavailable branch', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openEditorialFlow(p);
  await card(p, 'revise').tap();
  await p.keyboard.press('Control+Shift+l');
  await p.keyboard.press('Escape');
  await card(p, 'draft').tap();
  await selectTool(p, 'Prototype from flow', true);
  const dialog = flowPreview(p);
  await dialog.getByText(/1 link skipped/).waitFor();
  await dialog.getByText('3 connected steps · 3 new screens').waitFor();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await previewAction(dialog, 'Review').tap();
    assert.equal(await previewAction(dialog, 'Request changes').count(), 0);
    const small = await dialog
      .locator('button')
      .evaluateAll((nodes) =>
        nodes.filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44).map((el) => el.textContent),
      );
    assert.deepEqual(small, []);
    const rect = await dialog.boundingBox();
    assert.ok(rect.y >= 0 && rect.y + rect.height <= height && rect.x >= 0 && rect.x + rect.width <= width);
    await previewAction(dialog, 'Approve').tap();
    await previewAction(dialog, 'Restart').tap();
  }
  await previewAction(dialog, 'Cancel').tap();
  assert.equal(await editorialFrames(p).count(), 0);
});
test('prototype from flow accepts an explicit shape selection and reselects its sources', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openEditorialFlow(p);
  await card(p, 'review').click();
  await card(p, 'print').click({ modifiers: ['Shift'] });
  await click(p, 'Properties');
  await click(p, 'Create prototype');
  await editorialFrames(p).nth(1).waitFor();
  assert.equal(await editorialFrames(p).count(), 2);
  await click(p, 'Properties');
  await click(p, 'Select source steps');
  await p.locator('.pr-stage .pr-picked[data-kind=diamond]').waitFor();
  assert.equal(await p.locator('.pr-stage .pr-picked[data-kind=ellipse]').count(), 1);
  assert.equal(await p.locator('.pr-stage .pr-picked[data-kind=note]').count(), 0);
});
test(
  'prototype from flow refreshes after a peer edit and commits and undoes both routes in the room',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openEditorialFlow(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'draft').click();
    await selectTool(a, 'Prototype from flow');
    const dialog = flowPreview(a);
    await previewAction(dialog, 'Review').click();
    assert.equal(await editorialFrames(b).count(), 0);
    await card(b, 'review').dblclick();
    await editContent(b).fill('Legal approval?');
    await editContent(b).press('Enter');
    await previewAction(dialog, 'Refresh preview').waitFor();
    assert.equal(await previewAction(dialog, 'Create screens').count(), 0);
    await previewAction(dialog, 'Refresh preview').click();
    await previewAction(dialog, 'Review').click();
    await dialog.getByText('Screen 02 · Legal approval?', { exact: true }).waitFor();
    await previewAction(dialog, 'Create screens').click();
    await editorialFrames(b).nth(3).waitFor();
    await b.locator('.pr-stage [data-kind=text]').getByText('Legal approval?', { exact: true }).waitFor();
    await click(a, 'Undo');
    await editorialFrames(b).first().waitFor({ state: 'detached' });
    await card(b, 'review').dblclick();
    assert.equal(await editContent(b).inputValue(), 'Legal approval?');
    await editContent(b).press('Escape');
    assert.equal(await b.locator('[data-wire]').count(), 4);
  },
);

async function openStudioHandoff(p) {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/studio-handoff.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const studioScreen = (p) => p.locator('.pr-stage .pr-frame').filter({ hasText: 'Screen 02' });
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' nested flow keeps auto layout, previews cross-frame branches and separates flow from full-page handoffs',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 95000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine),
        p = await page();
      await openStudioHandoff(p);
      const draft = card(p, 'draft'),
        dialog = flowPreview(p);
      const geometry = () =>
        draft.evaluate((e) => [e.style.left, e.style.top, e.style.width, e.style.height]);
      const before = await geometry();
      assert.equal(before[0], '840px');
      await draft.click();
      await p.keyboard.press('Alt+Shift+p');
      await dialog.waitFor();
      await dialog.getByText('Source frame · Editorial studio', { exact: true }).waitFor();
      await previewAction(dialog, 'Review').press('Enter');
      await previewAction(dialog, 'Revise').press('Enter');
      await previewAction(dialog, 'Restart').click();
      await previewAction(dialog, 'Create screens').click();
      await dialog.waitFor({ state: 'detached' });
      await studioScreen(p).waitFor();
      await click(p, 'Undo');
      await p.keyboard.press('Shift+1');
      assert.equal(await editorialFrames(p).count(), 3);
      assert.deepEqual(await geometry(), before);
      await click(p, 'Redo');
      await p.keyboard.press('Shift+1');
      await editorialFrames(p).nth(6).waitFor();
      assert.deepEqual(await geometry(), before);
      await p.keyboard.press('Escape');
      await studioScreen(p).click({ position: { x: 4, y: 4 } });
      await click(p, 'Export');
      const included = p.getByText('4 of 5 frames included', { exact: true });
      await included.waitFor();
      assert.ok(await scope(p).inputValue());
      await scope(p).selectOption('');
      await p.getByText(/Includes source frame · Editorial studio/).waitFor();
      const whole = await presentation(p, dir, 'with-studio');
      assert.match(JSON.stringify(whole.payload), /Working copy/);
      assert.equal(whole.payload.graph.entities.filter((s) => s.type === 'frame').length, 7);
      await p.keyboard.press('Escape');
      await click(p, 'Export');
      await scope(p).selectOption({ label: 'Flow 1' });
      await included.waitFor();
      assert.equal(await p.getByText(/Includes source frame/).count(), 0);
      const { payload, file } = await presentation(p, dir, 'studio-player');
      assert.equal(payload.graph.entities.filter((s) => s.type === 'frame').length, 4);
      assert.doesNotMatch(
        JSON.stringify(payload),
        /sourceNote|storyRoot|storySlot|Working copy|internal notes|Editorial studio|Print room/,
      );
      const player = await page(file);
      for (const name of ['Review', 'Revise', 'Restart', 'Review', 'Approve', 'Restart'])
        await player.locator('.pr-play').getByRole('button', { name, exact: true }).click();
      assert.equal(await player.locator('.pr-stage').count(), 0);
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'studio-source', 'Editable'));
      await card(copy, 'review').waitFor();
      await copy.keyboard.press('Shift+1');
      await card(copy, 'review').dblclick();
      await editContent(copy).fill('Ready to print?');
      await editContent(copy).press('Enter');
      await copy.keyboard.press('Shift+f');
      await flowReview(copy).getByText('Ready to print?', { exact: true }).waitFor();
      await previewAction(flowReview(copy), 'Apply changes').click();
      await copy
        .locator('.pr-stage [data-kind=text]')
        .getByText('Ready to print?', { exact: true })
        .waitFor();
      await copy.keyboard.press('Escape');
      const reopened = await page(await save(copy, 'studio-edited', 'Editable'));
      await reopened
        .locator('.pr-stage [data-kind=text]')
        .getByText('Ready to print?', { exact: true })
        .waitFor();
      await click(reopened, 'Present');
      await link(reopened, 'Review');
      await slideText(reopened, 'Ready to print?').waitFor();
    },
  );
test('nested flow filters frame paths, preserves checked steps and includes reachable additions in one undo', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openStudioHandoff(p);
  await card(p, 'draft').click();
  await card(p, 'review').click({ modifiers: ['Shift'] });
  await click(p, 'Properties');
  await click(p, 'Create prototype');
  await studioScreen(p).waitFor();
  await p.keyboard.press('Shift+f');
  const dialog = flowReview(p);
  await dialog.getByText('2 connected steps have no screens.', { exact: true }).waitFor();
  await dialog.locator('summary').filter({ hasText: 'Include more steps' }).click();
  const filter = dialog.getByLabel('Filter by frame', { exact: true });
  await filter.selectOption({ label: 'Editorial studio / Print room' });
  const print = dialog.getByRole('checkbox', { name: /Print issue/ });
  await print.check();
  await dialog.getByText('1 connected step has no screen.', { exact: true }).waitFor();
  await filter.selectOption('');
  assert.equal(await print.isChecked(), true);
  await previewAction(dialog, 'Include connected steps').click();
  assert.equal(await previewAction(dialog, 'Include connected steps').count(), 0);
  await previewAction(dialog, 'Apply changes').click();
  await dialog.waitFor({ state: 'detached' });
  await p.keyboard.press('Shift+1');
  await editorialFrames(p).nth(6).waitFor();
  await click(p, 'Undo');
  assert.equal(await editorialFrames(p).count(), 5);
  await click(p, 'Redo');
  assert.equal(await editorialFrames(p).count(), 7);
});
test(
  'nested flow refuses a parent locked by a peer and refreshes the branch list after unlocking',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openStudioHandoff(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'draft').click();
    await selectTool(a, 'Prototype from flow');
    const dialog = flowPreview(a);
    await dialog.getByText('4 connected steps · 4 new screens').waitFor();
    await card(b, 'press').click({ position: { x: 11, y: 11 } });
    await b.keyboard.press('Control+Shift+l');
    await previewAction(dialog, 'Refresh preview').click();
    await dialog.getByText(/2 links skipped/).waitFor();
    await dialog.getByText('2 connected steps · 2 new screens').waitFor();
    assert.equal(await editorialFrames(b).count(), 3);
    await click(b, 'Undo');
    await previewAction(dialog, 'Refresh preview').click();
    await dialog.getByText('4 connected steps · 4 new screens').waitFor();
    await previewAction(dialog, 'Create screens').click();
    await b.waitForFunction(() => document.querySelectorAll('.pr-stage .pr-frame').length > 3);
    await b.keyboard.press('Shift+1');
    await editorialFrames(b).nth(6).waitFor();
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelectorAll('.pr-stage .pr-frame').length === 3);
    assert.equal(await b.locator('[data-wire]').count(), 3);
  },
);

test('nested flow touch ports leave the neighboring step selectable and the frame filter works without a keyboard', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openStudioHandoff(p);
  const draft = card(p, 'draft'),
    review = card(p, 'review');
  await draft.tap();
  const port = startHandle(p, 'right');
  assert.equal(await p.locator('[data-port]').count(), 4);
  const circle = await port.boundingBox(),
    box = await review.boundingBox();
  assert.ok(circle.width >= 43.99 && circle.height >= 43.99);
  assert.ok(
    Math.hypot(
      box.x + box.width / 2 - circle.x - circle.width / 2,
      box.y + box.height / 2 - circle.y - circle.height / 2,
    ) > 22,
  );
  await review.tap();
  await p.locator('[data-shape=review].pr-picked').waitFor();
  await p.keyboard.press('Escape');
  await draft.tap();
  await action(p, 'Properties').tap();
  await action(p, 'Use frame design').tap();
  const dialog = designDialog(p);
  const filter = dialog.getByRole('combobox', { name: 'Filter by frame' });
  await filter.selectOption('desk');
  await dialog.getByRole('checkbox', { name: /Ready\?/ }).check();
  await filter.selectOption('press');
  await dialog.getByRole('checkbox', { name: /Print issue/ }).check();
  await filter.selectOption('desk');
  assert.ok(await dialog.getByRole('checkbox', { name: /Ready\?/ }).isChecked());
  await previewAction(dialog, 'Review').tap();
  await previewAction(dialog, 'Create screens').tap();
  await dialog.waitFor({ state: 'detached' });
  await p.keyboard.press('Shift+1');
  await editorialFrames(p).nth(5).waitFor();
  assert.equal(await editorialFrames(p).count(), 6);
});

async function openBook(p) {
  const before = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/press-run.foldot');
  await p.waitForURL((u) => u.href !== before && u.hash.startsWith('#local='));
  await card(p, 'step-1').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const bookFinder = (p) => p.getByRole('dialog', { name: 'Go to screen', exact: true });
const findScreen = (p) => bookFinder(p).getByRole('searchbox', { name: 'Find a screen' });
async function jumpScreen(p, query) {
  const field = findScreen(p);
  await field.fill(query);
  await field.press('Enter');
  await bookFinder(p).waitFor({ state: 'detached' });
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' long prototype previews sixteen steps and navigates an offline copy by number and headline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 95000 },
    async (t) => {
      const { page, save, dir } = await setup(t, engine),
        p = await page();
      await openBook(p);
      const draft = card(p, 'step-1'),
        dialog = flowPreview(p);
      await draft.click();
      await p.keyboard.press('Alt+Shift+p');
      await dialog.waitFor();
      await dialog.getByText('16 connected steps · 16 new screens').waitFor();
      await previewAction(dialog, 'Go to screen').click();
      const field = findScreen(p);
      await field.press('PageDown');
      await bookFinder(p).getByText('9–16 of 16').waitFor();
      await field.fill('No such headline');
      await bookFinder(p)
        .getByText(/No matching screens/)
        .waitFor();
      await field.fill('Binding');
      await field.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
      assert.ok(await bookFinder(p).isVisible());
      await field.press('Enter');
      await dialog.getByText('Screen 13 · Binding', { exact: true }).waitFor();
      await previewAction(dialog, 'Inspect').click();
      await dialog.getByText('Screen 14 · Quality check', { exact: true }).waitFor();
      await previewAction(dialog, 'Go to screen').click();
      await field.press('Escape');
      await bookFinder(p).waitFor({ state: 'detached' });
      assert.ok(await dialog.isVisible());
      assert.equal(await editorialFrames(p).count(), 0);
      await previewAction(dialog, 'Create screens').click();
      await dialog.waitFor({ state: 'detached' });
      await editorialFrames(p).nth(15).waitFor();
      await click(p, 'Undo');
      assert.equal(await editorialFrames(p).count(), 0);
      await click(p, 'Redo');
      await p.keyboard.press('Shift+1');
      await editorialFrames(p).nth(15).waitFor();
      await p.keyboard.press('Escape');
      await click(p, 'Export');
      const { payload, file } = await presentation(p, dir, 'book-flow');
      assert.equal(payload.graph.entities.filter((s) => s.type === 'frame').length, 16);
      assert.doesNotMatch(
        JSON.stringify(payload),
        /sourceNote|storyRoot|storySlot|FOLIO    \/    BOOKS|A book from pitch to print/,
      );
      const playback = await page(file);
      await slideText(playback, 'Pitch').waitFor();
      await playback.keyboard.press('g');
      await jumpScreen(playback, '#13');
      await slideText(playback, 'Binding').waitFor();
      await click(playback, 'Back');
      await slideText(playback, 'Pitch').waitFor();
      await click(playback, 'Go to screen');
      await jumpScreen(playback, 'quality');
      await slideText(playback, 'Quality check').waitFor();
      await link(playback, /^Pack$/);
      await link(playback, /^Publish$/);
      await link(playback, /^Restart$/);
      await slideText(playback, 'Pitch').waitFor();
      assert.equal(await playback.locator('.pr-stage').count(), 0);
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'book-source', 'Editable'));
      await card(copy, 'step-13').waitFor();
      await copy.keyboard.press('Shift+1');
      await card(copy, 'step-13').dblclick();
      await editContent(copy).fill('Hand binding');
      await editContent(copy).press('Enter');
      await copy.keyboard.press('Shift+f');
      await flowReview(copy).getByText('Hand binding', { exact: true }).waitFor();
      await previewAction(flowReview(copy), 'Apply changes').click();
      await copy.locator('.pr-stage [data-kind=text]').getByText('Hand binding', { exact: true }).waitFor();
      await copy.keyboard.press('Escape');
      const reopened = await page(await save(copy, 'book-edited', 'Editable'));
      await reopened
        .locator('.pr-stage [data-kind=text]')
        .getByText('Hand binding', { exact: true })
        .waitFor();
      await click(reopened, 'Present');
      await click(reopened, 'Go to screen');
      await jumpScreen(reopened, 'Hand binding');
      await slideText(reopened, 'Hand binding').waitFor();
    },
  );
test('long prototype extends a two-step selection in one edit and preserves checks across source search pages', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openBook(p);
  await card(p, 'step-1').click();
  await card(p, 'step-2').click({ modifiers: ['Shift'] });
  await click(p, 'Properties');
  await click(p, 'Create prototype');
  await studioScreen(p).waitFor();
  await p.keyboard.press('Shift+f');
  const dialog = flowReview(p);
  await dialog.getByText('14 connected steps have no screens.', { exact: true }).waitFor();
  await dialog.locator('summary').filter({ hasText: 'Include more steps' }).click();
  const search = dialog.getByRole('searchbox', { name: 'Find steps' });
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await dialog.getByRole('checkbox', { name: 'Book launch' }).check();
  await search.fill('Binding');
  await dialog.getByRole('checkbox', { name: 'Binding' }).check();
  await search.fill('launch');
  assert.ok(await dialog.getByRole('checkbox', { name: 'Book launch' }).isChecked());
  await previewAction(dialog, 'Include connected steps').click();
  await previewAction(dialog, 'Apply changes').click();
  await dialog.waitFor({ state: 'detached' });
  await p.keyboard.press('Shift+1');
  await editorialFrames(p).nth(15).waitFor();
  assert.equal(await editorialFrames(p).count(), 16);
  await click(p, 'Undo');
  assert.equal(await editorialFrames(p).count(), 2);
  await click(p, 'Redo');
  assert.equal(await editorialFrames(p).count(), 16);
});
test('long prototype finder keeps touch controls visible and supports search and restart at phone widths', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openBook(p);
  await card(p, 'step-1').tap();
  await selectTool(p, 'Prototype from flow', true);
  await previewAction(flowPreview(p), 'Create screens').tap();
  await editorialFrames(p).nth(15).waitFor();
  await action(p, 'Present').tap();
  await slideText(p, 'Pitch').waitFor();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const toolbar = p.getByRole('toolbar', { name: 'Playback' });
    const metrics = await toolbar.evaluate((el) => [el.clientWidth, el.scrollWidth]);
    assert.ok(metrics[0] + 1 >= metrics[1], JSON.stringify(metrics));
    await action(p, 'Go to screen').tap();
    await findScreen(p).waitFor();
    const small = await bookFinder(p)
      .locator('button,label')
      .evaluateAll((nodes) =>
        nodes.filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44).map((el) => el.textContent),
      );
    assert.deepEqual(small, []);
    await jumpScreen(p, '16');
    await slideText(p, 'Book launch').waitFor();
    if (width === 320) await action(p, 'Go to screen').tap();
    await action(p, 'Restart prototype').tap();
    await slideText(p, 'Pitch').waitFor();
  }
});
test(
  'long prototype stale preview and three-digit steps remain consistent after a peer edit and undo',
  { skip: !process.env.SYNC, timeout: 95000 },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    const data = JSON.parse(readFileSync('examples/press-run.foldot', 'utf8'));
    const sample = data.entities.find((s) => s.id === 'shape:step-2');
    const edge = data.entities.find((s) => s.id === 'shape:action-1');
    for (let n = 17; n <= 101; n++) {
      const id = 'shape:step-' + n,
        wire = 'shape:action-' + (n - 1);
      data.entities.push({
        ...sample,
        id,
        properties: {
          ...sample.properties,
          text: 'Stage ' + n,
          x: 54 + (n % 10) * 300,
          y: 1000 + Math.floor(n / 10) * 160,
          z: n + 150,
        },
      });
      data.entities.push({
        ...edge,
        id: wire,
        properties: { ...edge.properties, text: 'Open ' + n, z: n + 300 },
      });
      data.relations.push(
        { from: id, kind: 'page', target: 'page:first' },
        { from: wire, kind: 'page', target: 'page:first' },
        { from: wire, kind: 'from', target: 'shape:step-' + (n - 1) },
        { from: wire, kind: 'to', target: id },
      );
    }
    await owner
      .locator('input[accept*=".foldot,"]')
      .setInputFiles({
        name: 'large.foldot',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(data)),
      });
    await card(owner, 'step-1').waitFor();
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'step-1').click();
    await a.keyboard.press('Alt+Shift+p');
    const dialog = flowPreview(a);
    await dialog.getByText('101 connected steps · 101 new screens').waitFor();
    await previewAction(dialog, 'Go to screen').click();
    await findScreen(a).fill('100');
    await card(b, 'step-100').dblclick();
    await editContent(b).fill('Print approval');
    await editContent(b).press('Enter');
    await previewAction(dialog, 'Refresh preview').click();
    await previewAction(dialog, 'Go to screen').click();
    await jumpScreen(a, 'Print approval');
    await dialog.getByText('Screen 100 · Print approval').waitFor();
    await previewAction(dialog, 'Create screens').click();
    await dialog.waitFor({ state: 'detached' });
    await b.waitForFunction(() => document.querySelector('.pr-stage .pr-frame'));
    await b.keyboard.press('Shift+1');
    await editorialFrames(b).nth(100).waitFor();
    await b.locator('.pr-stage .pr-text').getByText('Print approval', { exact: true }).waitFor();
    await click(a, 'Undo');
    await editorialFrames(b).first().waitFor({ state: 'detached' });
    await card(b, 'step-100').waitFor();
    assert.ok((await card(b, 'step-100').textContent()).includes('Print'));
  },
);

async function openKiln(p) {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/kiln-route.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'throw').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const stepHere = (p) => p.getByRole('button', { name: 'Insert step here', exact: true });
async function pickHere(p, percent, touch = false) {
  const at = await p.locator('[data-wire=kiln]').evaluate((edge, n) => {
    const point = edge
      .getPointAtLength((edge.getTotalLength() * n) / 100)
      .matrixTransform(edge.getScreenCTM());
    return [point.x, point.y];
  }, percent);
  if (touch) await p.touchscreen.tap(...at);
  else await p.mouse.click(...at);
  await stepHere(p).waitFor();
  return at;
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' insert step here keeps the chosen point and the two legs across an offline handoff',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 85000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openKiln(p);
      const original = await wireD(p, 'kiln'),
        d = insertDialog(p),
        wires = p.locator('[data-wire]');
      const point = await pickHere(p, 63);
      await stepHere(p).click();
      const field = d.getByLabel('Step name');
      await field.waitFor();
      const slider = d.getByRole('slider');
      assert.ok(Math.abs(Number(await slider.inputValue()) - 63) < 0.6);
      assert.equal(await d.getByRole('group', { name: 'Step shape' }).getByRole('button').count(), 9);
      await d.getByRole('button', { name: 'Triangle' }).click();
      await p.keyboard.press('ArrowRight');
      await d.getByRole('button', { name: 'Polygon', pressed: true }).waitFor();
      await p.keyboard.press('End');
      await d.getByRole('button', { name: 'Callout', pressed: true }).waitFor();
      const value = Number(await slider.inputValue());
      await slider.press('Shift+ArrowLeft');
      assert.ok(Math.abs(Number(await slider.inputValue()) - value + 0.1) < 0.001);
      await p.keyboard.press('Escape');
      await d.waitFor({ state: 'detached' });
      assert.ok(await stepHere(p).evaluate((e) => e === document.activeElement));
      assert.equal(await wireD(p, 'kiln'), original);
      await p.keyboard.press('Alt+Shift+n');
      await d.waitFor();
      assert.equal(await slider.inputValue(), '50');
      await p.keyboard.press('Escape');
      // WebKit dispatches native dialog cancellation asynchronously. Wait for
      // the centered dialog to close before checking the picked position again.
      await d.waitFor({ state: 'detached' });
      assert.ok(await action(p, 'Insert step').evaluate((e) => e === document.activeElement));
      await p.keyboard.press('Alt+Shift+Enter');
      await d.waitFor();
      assert.equal(Number(await slider.inputValue()), value);
      await d.getByRole('button', { name: 'Chevron', exact: true }).click();
      await field.fill('First firing');
      await d.getByRole('img').evaluate((i) => i.decode());
      assert.equal(await wires.count(), 1);
      await field.press('Enter');
      await d.waitFor({ state: 'detached' });
      const step = p.locator('.pr-stage [data-kind=chevron]').filter({ hasText: 'First firing' });
      await step.waitFor();
      const box = await step.boundingBox();
      assert.ok(Math.hypot(box.x + box.width / 2 - point[0], box.y + box.height / 2 - point[1]) < 3);
      assert.equal(await wires.count(), 2);
      assert.equal(await p.locator('[data-wire-label=kiln]').textContent(), 'Air dry');
      await click(p, 'Undo');
      assert.equal(await wireD(p, 'kiln'), original);
      assert.equal(await step.count(), 0);
      await click(p, 'Redo');
      await step.waitFor();
      await p.keyboard.press('Escape');
      const copy = await page(await save(p, 'kiln', 'Editable'));
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-kind=chevron]').getByText('First firing').waitFor();
      await card(copy, 'throw').click();
      await copy.keyboard.press('Alt+Shift+p');
      const dialog = flowPreview(copy);
      await previewAction(dialog, 'Air dry').click();
      await dialog.getByText('Screen 02 · First firing').waitFor();
      await previewAction(dialog, 'Create screens').click();
      await editorialFrames(copy).nth(2).waitFor();
      await copy.keyboard.press('Escape');
      const play = await page(await save(copy, 'kiln-play', 'Presentation'));
      for (const name of ['Air dry', 'Apply glaze', /^Restart$/]) await link(play, name);
      await slideText(play, 'Shape the clay').waitFor();
    },
  );
test('insert step here offers nine touch targets above the footer and clears on deselection', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openKiln(p);
  const dialog = insertDialog(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.keyboard.press('Shift+1');
    await pickHere(p, 63, true);
    const button = await stepHere(p).boundingBox();
    assert.ok(button.height >= 44 && button.width >= 44);
    await stepHere(p).tap();
    await dialog.getByRole('button', { name: 'Star', exact: true }).tap();
    const group = dialog.getByRole('group', { name: 'Step shape' });
    const controls = await group
      .locator('button')
      .evaluateAll((nodes) => nodes.map((el) => [el.offsetWidth, el.offsetHeight]));
    assert.equal(controls.length, 9);
    assert.ok(controls.every(([w, h]) => w >= 44 && h >= 44));
    const range = await dialog.getByRole('slider').boundingBox();
    const footer = await dialog.locator('footer').boundingBox();
    assert.ok(range.y + range.height <= footer.y + 1, 'slider below footer at ' + width);
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).tap();
    await p.keyboard.press('Escape');
    await stepHere(p).waitFor({ state: 'detached' });
  }
});
test(
  'insert step here keeps a private choice until a second editor has finished changing the wire',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openKiln(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await pickHere(a, 63);
    await stepHere(a).click();
    const d = insertDialog(a);
    await d.getByRole('button', { name: 'Star', exact: true }).click();
    await d.getByLabel('Step name').fill('Fire');
    assert.equal(await b.locator('[data-wire]').count(), 1);
    assert.equal(await stepHere(b).count(), 0);
    await pickHere(b, 34);
    const label = b.getByLabel('Connector label');
    await label.fill('Leave to dry');
    await label.press('Enter');
    await d.getByText('Preview paused').waitFor();
    await d.getByRole('button', { name: 'Refresh preview' }).click();
    assert.equal(await d.getByLabel('Step name').inputValue(), 'Fire');
    await d.getByRole('button', { name: 'Star', pressed: true }).waitFor();
    await d.getByRole('button', { name: 'Insert step', exact: true }).click();
    await b.locator('[data-kind=star]').getByText('Fire').waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await click(a, 'Undo');
    await b.locator('[data-kind=star]').waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-wire-label=kiln]').textContent(), 'Leave to dry');
    assert.equal(await b.locator('[data-wire]').count(), 1);
  },
);

async function openProof(p) {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/print-check.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'proof').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const onProofLine = (p, portion = 0.5) =>
  p.locator('[data-wire=publish]').evaluate((path, t) => {
    const point = path.getPointAtLength(path.getTotalLength() * t).matrixTransform(path.getScreenCTM());
    return [point.x, point.y];
  }, portion);
async function dragProof(p, portion = 0.5) {
  const xy = await onProofLine(p, portion);
  await p.mouse.move(...(await middleOf(card(p, 'proof'))));
  await p.mouse.down();
  await p.mouse.move(...xy, { steps: 10 });
  await p.locator('[data-step-drop]').nth(1).waitFor({ state: 'attached' });
  return xy;
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' insert step by dragging an existing note keeps its ID and pinned comment through an offline copy',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 85000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openProof(p);
      const before = await card(p, 'proof').boundingBox(),
        original = await wireD(p, 'publish');
      const wires = p.locator('[data-wire]');
      const target = await dragProof(p);
      const preview = await wires.evaluateAll((items) => items.map((s) => s.getAttribute('d')).sort());
      assert.equal(await card(p, 'proof').count(), 1);
      await p.mouse.up();
      await p.locator('[data-step-drop]').first().waitFor({ state: 'detached' });
      assert.deepEqual(
        await wires.evaluateAll((items) => items.map((s) => s.getAttribute('d')).sort()),
        preview,
      );
      const after = await card(p, 'proof').boundingBox();
      assert.ok(
        Math.hypot(after.x + after.width / 2 - target[0], after.y + after.height / 2 - target[1]) < 2,
      );
      assert.equal(await p.locator('[data-wire-label=publish]').textContent(), 'Send proof');
      await click(p, 'Undo');
      assert.deepEqual(await card(p, 'proof').boundingBox(), before);
      assert.equal(await wires.count(), 1);
      assert.equal(await wireD(p, 'publish'), original);
      await click(p, 'Redo');
      await wires.nth(1).waitFor({ state: 'attached' });
      await p.keyboard.press('Escape');
      const file = await save(p, 'proof', 'Editable');
      const text = readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0];
      const graph = JSON.parse(Buffer.from(text, 'base64').toString('utf8'));
      assert.equal(graph.entities.filter((e) => e.type === 'note').length, 1);
      assert.ok(
        graph.relations.some(
          (r) => r.kind === 'anchor' && r.from === 'shape:pin' && r.target === 'shape:proof',
        ),
      );
      assert.ok(
        graph.relations.some(
          (r) => r.kind === 'to' && r.from === 'shape:publish' && r.target === 'shape:proof',
        ),
      );
      assert.ok(graph.relations.some((r) => r.kind === 'from' && r.target === 'shape:proof'));
      const copy = await page(file);
      await card(copy, 'proof').waitFor();
      await copy.keyboard.press('Shift+1');
      await card(copy, 'layout').click();
      await copy.keyboard.press('Alt+Shift+p');
      const d = flowPreview(copy);
      await previewAction(d, 'Send proof').click();
      await d.getByText('Screen 02 · Proofread', { exact: true }).waitFor();
      await previewAction(d, 'Create screens').click();
      await editorialFrames(copy).nth(2).waitFor();
      await copy.keyboard.press('Escape');
      const html = await save(copy, 'proof-play', 'Presentation');
      const payload = readFileSync(html, 'utf8').split('id="slides">')[1].split('</script>')[0];
      assert.doesNotMatch(payload, /Check the map legend|sourceNote|storySlot|WORKSHOP/);
      const play = await page(html);
      for (const name of [/^Send proof$/, /^Print$/, /^Restart$/]) await link(play, name);
      await slideText(play, 'Layout').waitFor();
    },
  );
test('insert step drag cancels on Escape and Shift restores a plain move without reconnecting', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openProof(p);
  const note = card(p, 'proof'),
    before = await note.boundingBox();
  const original = await wireD(p, 'publish');
  const preview = p.locator('[data-step-drop]');
  await dragProof(p);
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.deepEqual(await note.boundingBox(), before);
  assert.equal(await wireD(p, 'publish'), original);
  assert.equal(await p.locator('[data-wire]').count(), 1);
  await dragProof(p);
  await p.keyboard.down('Shift');
  await preview.first().waitFor({ state: 'detached' });
  await p.keyboard.up('Shift');
  await preview.nth(1).waitFor({ state: 'attached' });
  await p.keyboard.down('Shift');
  await p.mouse.up();
  await p.keyboard.up('Shift');
  assert.equal(await p.locator('[data-wire]').count(), 1);
  assert.ok((await note.boundingBox()).y < before.y - 60);
  await click(p, 'Undo');
  assert.deepEqual(await note.boundingBox(), before);
});
test('insert step from a selected wire offers an existing note with keyboard and touch, and resets the choice on cancel', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openProof(p);
  const dialog = insertDialog(p),
    confirm = dialog.getByRole('button', { name: 'Insert step', exact: true });
  const choice = dialog.getByLabel('Existing step', { exact: true });
  await p.touchscreen.tap(...(await onProofLine(p, 0.61)));
  await p.keyboard.press('Alt+Shift+e');
  await choice.waitFor();
  assert.ok(await confirm.isDisabled());
  assert.ok(Math.abs(Number(await dialog.getByRole('slider').inputValue()) - 61) < 2);
  await choice.selectOption('proof');
  await dialog.getByRole('img').evaluate((i) => i.decode());
  assert.equal(await dialog.getByLabel('Step name').count(), 0);
  await p.keyboard.press('Escape');
  await action(p, 'Insert step').tap();
  await dialog.getByLabel('Step name').waitFor();
  await dialog.getByRole('button', { name: 'Use existing' }).tap();
  assert.equal(await choice.inputValue(), '');
  await choice.selectOption('proof');
  await confirm.tap();
  await p.locator('[data-wire]').nth(1).waitFor({ state: 'attached' });
  assert.equal(await card(p, 'proof').count(), 1);
  await p.keyboard.press('Escape');
  await p.touchscreen.tap(...(await onProofLine(p, 0.52)));
  await p.keyboard.press('Alt+Shift+e');
  await dialog.getByText('No available steps').waitFor();
  assert.ok(await confirm.isDisabled());
});
test(
  'insert step drag remains local, cancels after a peer edit and undoes both wires in a room',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openProof(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await card(b, 'proof').boundingBox();
    await dragProof(a);
    assert.equal(await b.locator('[data-wire]').count(), 1);
    assert.deepEqual(await card(b, 'proof').boundingBox(), before);
    await card(b, 'proof').dblclick();
    await editContent(b).fill('Legal check');
    await editContent(b).press('Enter');
    await a.locator('[data-step-drop]').first().waitFor({ state: 'detached' });
    await a.mouse.up();
    await a.getByText('The board changed. Try moving the step again.').waitFor();
    await card(a, 'proof').getByText('Legal check').waitFor();
    assert.equal(await a.locator('[data-wire]').count(), 1);
    await dragProof(a);
    await a.mouse.up();
    await b.locator('[data-wire]').nth(1).waitFor({ state: 'attached' });
    await click(a, 'Undo');
    await b.locator('[data-wire]').nth(1).waitFor({ state: 'detached' });
    assert.deepEqual(await card(b, 'proof').boundingBox(), before);
    assert.equal(await card(b, 'proof').innerText(), 'Legal check');
  },
);
test('insert step drag waits for grid expansion approval and restores the original external note', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const data = JSON.parse(readFileSync('examples/studio-lane.foldot', 'utf8'));
  const check = JSON.parse(readFileSync('examples/print-check.foldot', 'utf8')).entities.find(
    (e) => e.id === 'shape:proof',
  );
  Object.assign(check.properties, { x: 290, y: 468, width: 160, height: 120, z: 1000 });
  data.entities.push(check);
  data.relations.push({ from: check.id, kind: 'page', target: 'page:first' });
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'lane.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  const note = card(p, 'proof'),
    edge = p.locator('[data-wire]').first(),
    d = insertDialog(p);
  await note.waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  const box = () => note.evaluate((e) => [e.style.left, e.style.top, e.style.width, e.style.height]);
  const before = await box();
  const drag = async () => {
    const point = await edge.evaluate((el) => {
      const q = el.getPointAtLength(el.getTotalLength() * 0.5).matrixTransform(el.getScreenCTM());
      return [q.x, q.y];
    });
    await p.mouse.move(...(await middleOf(note)));
    await p.mouse.down();
    await p.mouse.move(...point, { steps: 10 });
    await p.locator('[data-step-drop]').waitFor({ state: 'attached' });
    await p.mouse.up();
    await d.waitFor();
    assert.equal(await d.getByLabel('Existing step').inputValue(), 'proof');
    assert.deepEqual(await box(), before);
  };
  await drag();
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[data-wire]').count(), 1);
  assert.deepEqual(await box(), before);
  await drag();
  const apply = d.getByRole('button', { name: 'Insert step', exact: true });
  assert.ok(await apply.isDisabled());
  await d.getByRole('checkbox', { name: /Expand frame/ }).check();
  await apply.click();
  await p.locator('[data-wire]').nth(1).waitFor({ state: 'attached' });
  assert.equal(await note.count(), 1);
  await click(p, 'Undo');
  assert.deepEqual(await box(), before);
  assert.equal(await p.locator('[data-wire]').count(), 1);
});

async function openDispatchReview(p) {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/dispatch-review.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'route').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const joinDialog = (p) => p.getByRole('dialog', { name: 'Insert flow', exact: true });
const joinPoint = (p, portion = 0.5) =>
  p.locator('[data-wire=send]').evaluate((path, t) => {
    const point = path.getPointAtLength(path.getTotalLength() * t).matrixTransform(path.getScreenCTM());
    return [point.x, point.y];
  }, portion);
async function dragDelivery(p) {
  const point = await joinPoint(p);
  await card(p, 'route').click();
  for (const id of ['post', 'rush']) await card(p, id).click({ modifiers: ['Shift'] });
  await p.mouse.move(...(await middleOf(card(p, 'route'))));
  await p.mouse.down();
  await p.mouse.move(...point, { steps: 10 });
  await p.locator('[data-step-drop]').nth(2).waitFor({ state: 'attached' });
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' insert flow previews and commits both delivery options and plays the joined prototype offline',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 95000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openDispatchReview(p);
      const original = await wireD(p, 'send'),
        d = joinDialog(p),
        wires = p.locator('[data-wire]');
      const start = await card(p, 'route').boundingBox();
      await dragDelivery(p);
      const paths = () => wires.evaluateAll((items) => items.map((s) => s.getAttribute('d')).sort());
      const before = await paths();
      assert.equal(before.length, 5);
      await p.mouse.up();
      await d.waitFor();
      assert.equal(await wires.count(), 3);
      assert.deepEqual(await card(p, 'route').boundingBox(), start);
      assert.equal(await d.getByLabel('Connected flow').inputValue(), 'route');
      await d.getByText(/2 returns to Track order/).waitFor();
      const img = d.getByRole('img');
      await img.evaluate((i) => i.decode());
      const svg = decodeURIComponent(await img.getAttribute('src'));
      for (const path of before) assert.ok(svg.includes('d="' + path + '"'));
      await d.getByRole('button', { name: 'Insert flow', exact: true }).click();
      await d.waitFor({ state: 'detached' });
      assert.deepEqual(await paths(), before);
      await click(p, 'Undo');
      assert.equal(await wireD(p, 'send'), original);
      assert.equal(await wires.count(), 3);
      assert.deepEqual(await card(p, 'route').boundingBox(), start);
      await click(p, 'Redo');
      await wires.nth(4).waitFor({ state: 'attached' });
      await p.keyboard.press('Escape');
      const file = await save(p, 'joined', 'Editable');
      const graph = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      assert.ok(
        graph.relations.some(
          (r) => r.kind === 'anchor' && r.from === 'shape:pin' && r.target === 'shape:rush',
        ),
      );
      assert.ok(
        graph.relations.some((r) => r.kind === 'to' && r.from === 'shape:send' && r.target === 'shape:route'),
      );
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      await card(copy, 'order').click();
      await copy.keyboard.press('Alt+Shift+p');
      const preview = flowPreview(copy);
      await preview.getByText('5 connected steps · 5 new screens').waitFor();
      await previewAction(preview, 'Create screens').click();
      await editorialFrames(copy).nth(4).waitFor();
      await copy.keyboard.press('Escape');
      const html = await save(copy, 'joined-play', 'Presentation');
      const payload = readFileSync(html, 'utf8').split('id="slides">')[1].split('</script>')[0];
      assert.doesNotMatch(payload, /Confirm pickup|sourceNote|storySlot|FIELD GUIDE/);
      const play = await page(html);
      for (const name of ['Standard', 'Express']) {
        for (const step of ['Pack', name, 'Track order', 'Restart'])
          await play.locator('.pr-play').getByRole('button', { name: step, exact: true }).click();
        await slideText(play, 'Order').waitFor();
      }
    },
  );
test('insert flow lets one path end, keeps the artwork in place and restores focus on cancel', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openDispatchReview(p);
  const d = joinDialog(p);
  const pos = () => card(p, 'post').boundingBox();
  const before = await pos();
  await p.mouse.click(...(await joinPoint(p, 0.55)));
  await p.keyboard.press('Alt+Shift+j');
  await d.waitFor();
  assert.ok(Math.abs(Number(await d.getByRole('slider').inputValue()) - 55) < 1);
  await d.getByLabel('Continue from').selectOption('post');
  await d.getByRole('checkbox').check();
  await d.getByText(/Other ends keep/).waitFor();
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'detached' });
  assert.ok(await action(p, 'Insert step').evaluate((el) => el === document.activeElement));
  assert.equal(await p.locator('[data-wire]').count(), 3);
  await p.keyboard.press('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('Insert flow');
  await query.press('Enter');
  await d.getByLabel('Continue from').selectOption('post');
  await d.getByRole('checkbox').check();
  await d.getByRole('button', { name: 'Insert flow', exact: true }).click();
  await d.waitFor({ state: 'detached' });
  assert.equal(await p.locator('[data-wire]').count(), 4);
  assert.deepEqual(await pos(), before);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 3);
});
test('insert flow touch controls stay on screen and Shift prevents a join while dragging', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openDispatchReview(p);
  await p.touchscreen.tap(...(await joinPoint(p, 0.59)));
  await action(p, 'Insert step').tap();
  await insertDialog(p).getByRole('button', { name: 'Insert flow', exact: true }).tap();
  const d = joinDialog(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const result = await d.evaluate((el) => {
      const body = el.querySelector('.pr-step-body'),
        bottom = el.querySelector('footer').getBoundingClientRect().top;
      return [
        body.scrollWidth <= body.clientWidth + 1,
        [...el.querySelectorAll('button,select,input[type=range],.pr-flow-keep')].every(
          (node) => node.offsetWidth >= 44 && node.offsetHeight >= 44,
        ),
        el.querySelector('input[type=range]').getBoundingClientRect().bottom <= bottom + 1,
      ];
    });
    assert.deepEqual(result, [true, true, true], String(width));
  }
  await d.getByRole('button', { name: 'Cancel' }).tap();
  await d.waitFor({ state: 'detached' });
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 1360, height: 840 });
  await p.keyboard.press('Shift+1');
  await dragDelivery(p);
  await p.keyboard.down('Shift');
  await p.locator('[data-step-drop]').first().waitFor({ state: 'detached' });
  await p.mouse.up();
  await p.keyboard.up('Shift');
  assert.equal(await d.count(), 0);
  assert.equal(await p.locator('[data-wire]').count(), 3);
  await click(p, 'Undo');
});
test(
  'insert flow protects a remote change during preview and supports shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openDispatchReview(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await dragDelivery(a);
    assert.equal(await b.locator('[data-wire]').count(), 3);
    await a.mouse.up();
    const d = joinDialog(a);
    await d.waitFor();
    await card(b, 'post').dblclick();
    await editContent(b).fill('Local mail');
    await editContent(b).press('Enter');
    await d.getByText('Preview paused').waitFor();
    assert.equal(await d.getByRole('button', { name: 'Insert flow', exact: true }).count(), 0);
    await d.getByRole('button', { name: 'Refresh preview' }).click();
    await d.getByRole('img').evaluate((i) => i.decode());
    assert.match(decodeURIComponent(await d.getByRole('img').getAttribute('src')), /Local mail/);
    await d.getByRole('button', { name: 'Insert flow', exact: true }).click();
    await b.locator('[data-wire]').nth(4).waitFor({ state: 'attached' });
    await click(a, 'Undo');
    await b.locator('[data-wire]').nth(3).waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-wire]').count(), 3);
    assert.equal(await card(b, 'post').innerText(), 'Local mail');
  },
);

async function openParcelPaths(p) {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/parcel-paths.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'dispatch').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const connectedDialog = (p) => p.getByRole('dialog', { name: 'Select connected', exact: true });
const connectedSteps = (p) =>
  p
    .locator('.pr-stage .pr-picked[data-shape]')
    .evaluateAll((nodes) => nodes.map((el) => el.dataset.shape).sort());
const connectedWires = (p) =>
  p
    .locator('[data-wire-selected]')
    .evaluateAll((nodes) => nodes.map((el) => el.getAttribute('data-wire-selected')).sort());
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' select connected previews shortest paths and hands off only the chosen wire edits offline',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 85000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openParcelPaths(p);
      const d = connectedDialog(p),
        option = (name) => d.getByRole('button', { name, exact: true });
      await card(p, 'order').click();
      await selectTool(p, 'Select connected');
      await d.getByText('7 steps · 7 connectors').waitFor();
      await option('Entire flow').press('ArrowDown');
      await d.getByText('No other steps in this direction.').waitFor();
      assert.ok(await option('Select steps').isDisabled());
      await p.keyboard.press('Escape');
      await d.waitFor({ state: 'detached' });
      assert.ok(await action(p, 'Select connected').evaluate((el) => el === document.activeElement));
      assert.deepEqual(await connectedSteps(p), ['order']);
      await p.keyboard.press('Alt+Shift+b');
      await d.getByLabel('Connect to', { exact: true }).selectOption('reader');
      await d.getByText('6 steps · 6 connectors · 4 hops').waitFor();
      const img = d.getByRole('img');
      await img.evaluate((i) => i.decode());
      const svg = decodeURIComponent(await img.getAttribute('src'));
      assert.doesNotMatch(svg, /Invoice/);
      assert.match(svg, /By post/);
      assert.match(svg, /Courier/);
      assert.deepEqual(await connectedSteps(p), ['order']);
      await option('Select connectors').click();
      await d.waitFor({ state: 'detached' });
      const expected = ['deliver', 'express', 'pack', 'pickup', 'stamp', 'standard'];
      assert.deepEqual(await connectedWires(p), expected);
      assert.deepEqual(await connectedSteps(p), []);
      assert.ok(await action(p, 'Undo').isDisabled());
      await click(p, 'Line style');
      const hex = p.getByLabel('Line hex color');
      await hex.fill('005599');
      await hex.press('Enter');
      await p.keyboard.press('Escape');
      const paint = await paintedWires(p);
      assert.equal(paint.bill.stroke, '#465F65');
      for (const id of expected) assert.equal(paint[id].stroke, '#005599');
      await click(p, 'Undo');
      const restored = await paintedWires(p);
      assert.equal(restored.bill.stroke, paint.bill.stroke);
      for (const id of expected) assert.equal(restored[id].stroke, '#155446');
      await click(p, 'Redo');
      await p.keyboard.press('Escape');
      const file = await save(p, 'connected', 'Editable');
      const graph = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      const original = JSON.parse(readFileSync('examples/parcel-paths.foldot', 'utf8'));
      assert.deepEqual(graph.relations, original.relations);
      assert.deepEqual(
        graph.entities,
        original.entities.map((s) =>
          expected.includes(s.id.slice(6)) ? { ...s, properties: { ...s.properties, stroke: '#005599' } } : s,
        ),
      );
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      await card(copy, 'dispatch').click();
      await copy.keyboard.press('Alt+Shift+u');
      assert.deepEqual(await connectedSteps(copy), ['dispatch', 'order', 'post', 'route', 'rush']);
      await copy.keyboard.press('Escape');
      await card(copy, 'dispatch').click();
      await copy.keyboard.press('Alt+Shift+d');
      assert.deepEqual(await connectedSteps(copy), ['dispatch', 'invoice', 'reader']);
    },
  );
test('select connected follows stored directions and both equal paths, and duplicates only a whole component', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openParcelPaths(p);
  await card(p, 'order').click();
  await card(p, 'reader').click({ modifiers: ['Shift'] });
  await p.keyboard.press('Alt+Shift+b');
  assert.deepEqual(await connectedSteps(p), ['dispatch', 'order', 'post', 'reader', 'route', 'rush']);
  await p.keyboard.press('Escape');
  await card(p, 'dispatch').click();
  await p.keyboard.press('Alt+Shift+h');
  assert.deepEqual(await connectedSteps(p), ['dispatch', 'invoice', 'post', 'reader', 'rush']);
  await p.keyboard.press('Alt+Shift+c');
  assert.equal((await connectedSteps(p)).length, 7);
  await p.keyboard.press('Control+d');
  assert.equal(await p.locator('[data-wire]').count(), 14);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 7);
  await p.keyboard.press('Escape');
  await card(p, 'post').click({ button: 'right' });
  await p.getByRole('menuitem', { name: 'Select connected', exact: true }).click();
  await connectedDialog(p).getByText('7 steps · 7 connectors').waitFor();
});
test('select connected touch controls keep steps, connectors and zoom available across small screens', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openParcelPaths(p);
  await card(p, 'dispatch').tap();
  await selectTool(p, 'Select connected', true);
  const d = connectedDialog(p),
    opt = (name) => d.getByRole('button', { name, exact: true });
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
    [680, 420],
  ]) {
    await p.setViewportSize({ width, height });
    await opt('Shortest paths').tap();
    await d.getByLabel('Connect to', { exact: true }).selectOption('order');
    await d.getByText('5 steps · 5 connectors · 3 hops').waitFor();
    const metrics = await d.evaluate((el) => {
      const body = el.querySelector('.pr-step-body'),
        bottom = el.querySelector('footer').getBoundingClientRect().top;
      return [
        body.scrollWidth <= body.clientWidth + 1,
        [...el.querySelectorAll('button,select,.pr-connected-zoom')].every(
          (node) => node.offsetWidth >= 44 && node.offsetHeight >= 44,
        ),
        el.querySelector('.pr-connected-zoom').getBoundingClientRect().bottom <= bottom + 1,
      ];
    });
    assert.deepEqual(metrics, [true, true, true], String(width));
  }
  await opt('Downstream').tap();
  await d.getByRole('checkbox').check();
  await opt('Select steps').tap();
  await d.waitFor({ state: 'detached' });
  assert.deepEqual(await connectedSteps(p), ['dispatch', 'invoice', 'reader']);
});
test(
  'select connected preview remains private and refreshes after a remote lock without changing either history',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openParcelPaths(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'post').click();
    await a.keyboard.press('Alt+Shift+r');
    const d = connectedDialog(a);
    await d.getByText('7 steps · 7 connectors').waitFor();
    assert.deepEqual(await connectedSteps(b), []);
    await card(b, 'dispatch').click();
    await b.keyboard.press('Control+Shift+l');
    await d.getByText('Preview paused').waitFor();
    await d.getByRole('button', { name: 'Refresh preview' }).click();
    await d.getByText('4 steps · 3 connectors').waitFor();
    await d.getByRole('button', { name: 'Select steps' }).click();
    assert.deepEqual(await connectedSteps(a), ['order', 'post', 'route', 'rush']);
    assert.ok(await action(a, 'Undo').isDisabled());
    assert.deepEqual(await connectedSteps(b), ['dispatch']);
    await click(b, 'Undo');
    await a.keyboard.press('Alt+Shift+r');
    await connectedDialog(a).getByRole('button', { name: 'Close connected selection' }).click();
  },
);

test('select connected help ranks an exact phrase above incidental matches and preserves focus on return', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openParcelPaths(p);
  await p.keyboard.press('/');
  const home = p.getByRole('dialog', { name: 'Help Center', exact: true });
  const field = home.getByLabel('Search Help Center');
  await field.fill('select   connected');
  await field.press('Enter');
  await home.getByRole('heading', { name: 'Arrange a selection', exact: true }).waitFor();
  await home.getByText('Alt Shift R', { exact: false }).first().waitFor();
  await click(p, 'Help Center');
  assert.match(await p.locator(':focus').innerText(), /Arrange a selection/);
  await field.fill('downstream');
  await field.press('ArrowDown');
  await p.keyboard.press('Enter');
  await home.getByRole('heading', { name: 'Arrange a selection', exact: true }).waitFor();
});

async function openPrintLayout(p) {
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/press-layout.foldot');
  await p.waitForURL((u) => u.href !== prior && u.hash.startsWith('#local='));
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const layoutDialog = (p) => p.getByRole('dialog', { name: 'Arrange flow', exact: true });
const printPositions = (p) =>
  p
    .locator('.pr-stage [data-shape]')
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((el) => [el.dataset.shape, [el.style.left, el.style.top, el.style.width, el.style.height]]),
      ),
    );
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' arrange flow previews branches, preserves the source and survives an offline handoff',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 85000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openPrintLayout(p);
      const d = layoutDialog(p),
        option = (name) => d.getByRole('button', { name, exact: true });
      const before = await printPositions(p);
      await card(p, 'draft').click();
      await p.keyboard.press('Alt+Shift+a');
      await d.getByText('6 layers · 5 columns', { exact: true }).waitFor();
      await d.getByLabel('Step gap', { exact: true }).fill('96.5');
      await d.getByLabel('Branch gap', { exact: true }).fill('72');
      const img = d.getByRole('img');
      await img.evaluate((i) => i.decode());
      const svg = decodeURIComponent(await img.getAttribute('src'));
      assert.doesNotMatch(svg, /Check the page numbers|WEEKLY EDITION/);
      assert.deepEqual(await printPositions(p), before);
      await option('Apply layout').click();
      await d.waitFor({ state: 'detached' });
      const after = await printPositions(p);
      assert.notDeepEqual(after, before);
      assert.equal(after.print[0].replace('px', '') * 1 + 86, after.web[0].replace('px', '') * 1 + 78);
      assert.deepEqual(after.title, before.title);
      assert.equal(await p.locator('[data-wire]').count(), 6);
      for (const path of await p
        .locator('[data-wire]')
        .evaluateAll((items) => items.map((el) => el.getAttribute('d'))))
        assert.ok(svg.includes('d="' + path + '"'));
      await click(p, 'Undo');
      assert.deepEqual(await printPositions(p), before);
      await click(p, 'Redo');
      assert.deepEqual(await printPositions(p), after);
      await p.keyboard.press('Escape');
      const file = await save(p, 'press-layout', 'Editable');
      const graph = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      const original = JSON.parse(readFileSync('examples/press-layout.foldot', 'utf8'));
      assert.deepEqual(graph.relations, original.relations);
      assert.deepEqual(
        graph.entities.map((s) => s.id),
        original.entities.map((s) => s.id),
      );
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      await card(copy, 'draft').waitFor();
      assert.deepEqual(await printPositions(copy), after);
      await card(copy, 'draft').click();
      await copy.keyboard.press('Alt+Shift+p');
      const dialog = flowPreview(copy);
      await dialog.getByText('6 connected steps · 6 new screens').waitFor();
      await previewAction(dialog, 'Create screens').click();
      await editorialFrames(copy).nth(5).waitFor();
      await copy.keyboard.press('Escape');
      const html = await save(copy, 'press-play', 'Presentation');
      assert.doesNotMatch(
        readFileSync(html, 'utf8').split('id="slides">')[1].split('</script>')[0],
        /Check the page numbers|sourceNote|storySlot/,
      );
      const play = await page(html);
      for (const path of ['Paper', 'Web']) {
        for (const name of ['Prepare', path, 'Review', 'Publish', 'Restart'])
          await play.locator('.pr-play').getByRole('button', { name, exact: true }).click();
        await slideText(play, 'Draft').waitFor();
      }
    },
  );
test('arrange flow requires an overlap decision and keeps invalid gap edits local', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openPrintLayout(p);
  const d = layoutDialog(p),
    option = (name) => d.getByRole('button', { name, exact: true });
  const positions = await printPositions(p);
  await card(p, 'draft').click();
  await p.keyboard.press('Alt+Shift+c');
  await selectTool(p, 'Arrange flow');
  await option('Top to bottom').click();
  await option('Find space').waitFor();
  assert.ok(await option('Apply layout').isDisabled());
  await option('Keep overlap').click();
  assert.ok(await option('Apply layout').isEnabled());
  const gap = d.getByLabel('Step gap', { exact: true });
  await gap.fill('2001');
  await d.getByRole('alert').waitFor();
  assert.ok(await option('Apply layout').isDisabled());
  await gap.fill('100');
  assert.ok(await option('Apply layout').isDisabled());
  await option('Find space').click();
  await d.getByText(/Shifted to fit/).waitFor();
  await option('Reset layout options').click();
  assert.equal(await gap.inputValue(), '100');
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'detached' });
  assert.ok(await action(p, 'Arrange flow').evaluate((el) => el === document.activeElement));
  assert.deepEqual(await printPositions(p), positions);
  await p.keyboard.press('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('Arrange flow');
  await query.press('Enter');
  await option('Top to bottom').click();
  await option('Find space').click();
  await option('Apply layout').click();
  await d.waitFor({ state: 'detached' });
  const next = await printPositions(p);
  assert.deepEqual(next.title, positions.title);
  assert.notDeepEqual(next.draft, positions.draft);
  await click(p, 'Undo');
  assert.deepEqual(await printPositions(p), positions);
});
test('arrange flow keeps mobile controls above the footer and cancels without changing the graph', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openPrintLayout(p);
  const before = await printPositions(p);
  await card(p, 'draft').tap();
  await selectTool(p, 'Select connected', true);
  await connectedDialog(p).getByRole('button', { name: 'Select steps' }).tap();
  await selectTool(p, 'Arrange flow', true);
  const d = layoutDialog(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
    [680, 420],
  ]) {
    await p.setViewportSize({ width, height });
    await d.getByRole('button', { name: 'Left to right' }).tap();
    await d.getByRole('img').evaluate((i) => i.decode());
    const result = await d.evaluate((el) => {
      const body = el.querySelector('.pr-step-body'),
        bottom = el.querySelector('footer').getBoundingClientRect().top;
      return [
        body.scrollWidth <= body.clientWidth + 1,
        [...el.querySelectorAll('button,input')].every(
          (node) => node.offsetWidth >= 44 && node.offsetHeight >= 44,
        ),
        el.querySelector('input').getBoundingClientRect().bottom <= bottom + 1,
      ];
    });
    assert.deepEqual(result, [true, true, true], String(width));
  }
  await d.getByRole('button', { name: 'Cancel' }).tap();
  await d.waitFor({ state: 'detached' });
  assert.deepEqual(await printPositions(p), before);
});
test(
  'arrange flow refreshes after a peer edit and preserves the peer label on shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openPrintLayout(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await printPositions(b);
    await card(a, 'draft').click();
    await a.keyboard.press('Alt+Shift+a');
    const d = layoutDialog(a);
    await d.getByLabel('Branch gap', { exact: true }).fill('72');
    assert.deepEqual(await printPositions(b), before);
    await card(b, 'web').dblclick();
    await editContent(b).fill('Online');
    await editContent(b).press('Enter');
    await d.getByText('Preview paused').waitFor();
    await d.getByRole('button', { name: 'Refresh preview' }).click();
    const img = d.getByRole('img');
    await img.evaluate((i) => i.decode());
    assert.match(decodeURIComponent(await img.getAttribute('src')), /Online/);
    assert.equal(await d.getByLabel('Branch gap', { exact: true }).inputValue(), '72');
    await d.getByRole('button', { name: 'Apply layout' }).click();
    await b.waitForFunction(
      (old) => document.querySelector('[data-shape=web]').style.top !== old,
      before.web[1],
    );
    await click(a, 'Undo');
    await b.waitForFunction(
      (old) => document.querySelector('[data-shape=web]').style.top === old,
      before.web[1],
    );
    assert.equal(await card(b, 'web').innerText(), 'Online');
    assert.deepEqual(await printPositions(b), before);
  },
);

const spacingHandle = (p, dir = 'horizontal') =>
  p.getByRole('slider', { name: 'Adjust ' + dir + ' spacing', exact: true });
async function openSpacingExample(p, vertical = false) {
  const graph = JSON.parse(readFileSync('examples/spacing.foldot', 'utf8'));
  if (vertical)
    for (const e of graph.entities) {
      if (['shape:draft', 'shape:review', 'shape:publish'].includes(e.id)) {
        const s = e.properties;
        s.y = s.x + 64;
        s.x = 244;
      }
    }
  const prior = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'spacing.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(graph)),
  });
  await p.waitForURL((u) => prior !== u.href && u.hash.startsWith('#local='));
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
async function selectSpacing(p, dir = 'horizontal') {
  await card(p, 'draft').click();
  await p.keyboard.press('Alt+Shift+c');
  const grip = spacingHandle(p, dir);
  await grip.waitFor();
  return grip;
}
async function dragSpacing(p, grip, dx, dy) {
  const r = await grip.boundingBox();
  const x = Math.round(r.x + r.width / 2),
    y = Math.round(r.y + r.height / 2);
  const axis = await grip.getAttribute('data-spacing');
  const start = Number(await grip.getAttribute('aria-valuenow'));
  const zoom = await p.locator('.pr-world').evaluate((el) => new DOMMatrix(el.style.transform).a);
  const gap = start + Math.round((axis === 'horizontal' ? dx : dy) / zoom);
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: 5 });
  // WebKit may still be dispatching the five moves. The dragging flag appears
  // on the first move, but the assertions compare the last preview to the drop.
  await p.locator(`[data-spacing="${axis}"][data-dragging][aria-valuenow="${gap}"]`).waitFor();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' adjust spacing drags all gaps in a row, cancels and reopens offline',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 65000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openSpacingExample(p);
      const grip = await selectSpacing(p);
      const before = await printPositions(p);
      const gap = () => grip.getAttribute('aria-valuenow');
      assert.equal(await gap(), '72');
      await dragSpacing(p, grip, 28, 2);
      const proposed = await printPositions(p);
      const value = Number(await gap());
      assert.ok(value > 72);
      assert.deepEqual(proposed.draft, before.draft);
      assert.equal(parseFloat(proposed.review[0]), 280 + value);
      assert.equal(parseFloat(proposed.publish[0]), 436 + 2 * value);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.deepEqual(await printPositions(p), before);
      await dragSpacing(p, grip, 28, 2);
      await p.mouse.up();
      assert.deepEqual(await printPositions(p), proposed);
      await click(p, 'Undo');
      assert.deepEqual(await printPositions(p), before);
      await click(p, 'Redo');
      assert.deepEqual(await printPositions(p), proposed);
      await p.keyboard.press('Escape');
      const file = await save(p, 'spacing', 'Editable');
      const next = await page(file);
      await card(next, 'draft').waitFor();
      assert.deepEqual(await printPositions(next), proposed);
      assert.equal(await next.locator('[data-wire]').count(), 2);
      await next.keyboard.press('v');
      await next.keyboard.press('Shift+1');
      assert.equal(await (await selectSpacing(next)).getAttribute('aria-valuenow'), String(value));
    },
  );
test('adjust spacing on a column keeps focus and connects keyboard, quick actions and the inspector', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openSpacingExample(p, true);
  const grip = await selectSpacing(p, 'vertical');
  const focused = () => p.waitForFunction(() => document.activeElement?.dataset.spacing === 'vertical');
  await p.keyboard.press('Alt+Shift+g');
  await focused();
  await p.keyboard.press('Shift+ArrowUp');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await grip.getAttribute('aria-valuenow'), '81');
  const result = await printPositions(p);
  assert.equal(result.draft[1], '188px');
  assert.equal(result.review[1], '425px');
  assert.equal(result.publish[1], '662px');
  await p.keyboard.press('Escape');
  await grip.waitFor();
  await p.keyboard.press('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('Adjust spacing');
  await query.press('Enter');
  await focused();
  await p.keyboard.press('Home');
  assert.equal(await grip.getAttribute('aria-valuenow'), '0');
  await p.keyboard.press('Enter');
  await click(p, 'Properties');
  const input = p.getByLabel('Vertical gap', { exact: true });
  assert.equal(await input.inputValue(), '0');
  await input.fill('42.5');
  await input.press('Enter');
  await p.keyboard.press('Escape');
  await grip.waitFor();
  assert.equal(await grip.getAttribute('aria-valuenow'), '42.5');
  // Closing the inspector restores the canvas width before the next drag.
  await p.locator('.pr-sidebar .pr-inspector').waitFor({ state: 'detached' });
  await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await dragSpacing(p, grip, 0, -12);
  assert.ok(Number(await grip.getAttribute('aria-valuenow')) < 42.5);
  await p.mouse.up();
  await click(p, 'Undo');
  assert.equal(await grip.getAttribute('aria-valuenow'), '42.5');
});
test('adjust spacing touch targets stay clear of both toolbars and pointer cancellation restores all three cards', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openSpacingExample(p);
  const grip = await selectSpacing(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.keyboard.press('Shift+1');
    await p.waitForFunction(() => {
      const el = document.querySelector('[data-spacing]');
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return (
        r.width >= 44 &&
        r.height >= 44 &&
        [r.x + 1, r.right - 1].every((x) =>
          [r.y + 1, r.bottom - 1].every((y) => el.contains(document.elementFromPoint(x, y))),
        )
      );
    });
  }
  const initial = await printPositions(p);
  const cdp = await p.context().newCDPSession(p);
  const { x, y, width, height } = await grip.boundingBox();
  const point = { x: x + width / 2, y: y + height / 2 };
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [point]);
  await send('touchMove', [{ ...point, x: point.x + 14 }]);
  await p.locator('[data-spacing][data-dragging]').waitFor();
  assert.notDeepEqual(await printPositions(p), initial);
  await send('touchCancel', []);
  await p.locator('[data-spacing][data-dragging]').waitFor({ state: 'detached' });
  assert.deepEqual(await printPositions(p), initial);
});
test(
  'adjust spacing keeps previews private, rejects a stale drag and preserves a peer edit on undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSpacingExample(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await printPositions(b);
    const grip = await selectSpacing(a);
    await dragSpacing(a, grip, 18, 0);
    assert.deepEqual(await printPositions(b), before);
    await card(b, 'review').dblclick();
    await editContent(b).fill('Legal');
    await editContent(b).press('Enter');
    await a.getByText('The board changed. Adjust spacing again.', { exact: true }).waitFor();
    await a.mouse.up();
    assert.deepEqual(await printPositions(a), before);
    await card(a, 'review').getByText('Legal', { exact: true }).waitFor();
    await dragSpacing(a, grip, -18, 0);
    await a.mouse.up();
    await b.waitForFunction(
      (old) => document.querySelector('[data-shape=review]').style.left !== old,
      before.review[0],
    );
    await click(a, 'Undo');
    await b.waitForFunction(
      (old) => document.querySelector('[data-shape=review]').style.left === old,
      before.review[0],
    );
    assert.deepEqual(await printPositions(b), before);
    assert.equal(await card(b, 'review').innerText(), 'Legal');
  },
);

test('adjust spacing leaves every card accessible in a narrow touch column', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openSpacingExample(p, true);
  const grip = await selectSpacing(p, 'vertical');
  const bar = p.getByRole('toolbar', { name: 'Selection', exact: true });
  await bar.locator('button').first().waitFor();
  const side = await bar.boundingBox();
  const control = await grip.boundingBox();
  for (const id of ['draft', 'review', 'publish']) {
    const box = await card(p, id).boundingBox();
    for (const ui of [side, control]) {
      assert.ok(
        ui.x + ui.width <= box.x ||
          ui.y + ui.height <= box.y ||
          ui.x >= box.x + box.width ||
          ui.y >= box.y + box.height,
      );
    }
  }
  await bar.getByRole('button', { name: 'Arrange flow', exact: true }).tap();
  await layoutDialog(p).waitFor();
  await p.keyboard.press('Escape');
  await grip.waitFor();
  await p.setViewportSize({ width: 1360, height: 840 });
  await p.keyboard.press('Shift+1');
  await p.waitForFunction(() => !document.querySelector('.pr-options')?.hasAttribute('data-column'));
  assert.equal(await grip.getAttribute('aria-valuenow'), '72');
});

async function openOrderExample(p, vertical = false) {
  const graph = JSON.parse(readFileSync('examples/reorder.foldot', 'utf8'));
  if (vertical)
    for (const e of graph.entities) {
      const i = ['shape:draft', 'shape:print', 'shape:review', 'shape:send'].indexOf(e.id);
      if (i >= 0) {
        e.properties.x = 224;
        e.properties.y = [300, 530, 750, 970][i];
      }
    }
  const prior = p.url();
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'reorder.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
  await p.waitForURL((u) => prior !== u.href && u.hash.startsWith('#local='));
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const orderPicker = (p) => p.getByRole('combobox', { name: 'Item to move', exact: true });
async function pickSequence(p) {
  await card(p, 'draft').click();
  await p.keyboard.press('Alt+Shift+c');
  await action(p, 'Reorder selection').waitFor();
}
async function dragItem(p, from, to) {
  await card(p, from).hover();
  const handle = p.locator('[data-reorder=' + from + ']');
  await handle.waitFor();
  const r = await handle.boundingBox(),
    b = await card(p, to).boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
  await p.locator('.pr-order-position').waitFor();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' reorder selection previews mixed gaps and preserves links and the pin through an offline copy',
    {
      skip: engine !== chromium && !process.env.COMPAT,
      timeout: 65000,
    },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openOrderExample(p);
      await pickSequence(p);
      const before = await printPositions(p);
      const grab = async () => dragItem(p, 'print', 'review');
      await grab();
      const proposed = await printPositions(p);
      assert.deepEqual(proposed.review, ['308px', '342px', '211px', '138px']);
      assert.deepEqual(proposed.print, ['611px', '342px', '207px', '138px']);
      assert.deepEqual(proposed.draft, before.draft);
      assert.deepEqual(proposed.send, before.send);
      assert.equal(await p.locator('.pr-order-position').innerText(), '3 / 4');
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.deepEqual(await printPositions(p), before);
      await grab();
      const path = () => p.locator('[data-wire]').evaluateAll((ns) => ns.map((n) => n.getAttribute('d')));
      const preview = await path();
      assert.equal(preview.length, 3);
      await p.mouse.up();
      assert.deepEqual(await printPositions(p), proposed);
      assert.deepEqual(await path(), preview);
      await click(p, 'Undo');
      assert.deepEqual(await printPositions(p), before);
      await click(p, 'Redo');
      assert.deepEqual(await printPositions(p), proposed);
      await p.keyboard.press('Escape');
      const file = await save(p, 'reordered', 'Editable');
      const graph = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      const original = JSON.parse(readFileSync('examples/reorder.foldot', 'utf8'));
      for (const item of original.entities) {
        if (item.id === 'shape:print') item.properties.x = 611;
        if (item.id === 'shape:review') item.properties.x = 308;
      }
      assert.deepEqual(graph, original);
      const next = await page(file);
      await card(next, 'print').waitFor();
      await next.keyboard.press('Shift+1');
      assert.deepEqual(await printPositions(next), proposed);
      const pin = next.locator('.pr-pin').first();
      const box = await card(next, 'print').boundingBox(),
        r = await pin.boundingBox();
      assert.ok(r.x + r.width / 2 > box.x && r.x + r.width / 2 < box.x + box.width + 1);
      await pin.click();
      await next.getByText('Check the ink before printing.', { exact: true }).first().waitFor();
    },
  );
test('reorder selection keyboard picks a layer without edits, moves it to both ends and restores focus', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openOrderExample(p);
  await pickSequence(p);
  const before = await printPositions(p);
  const press = (k) => p.keyboard.press(k);
  const picker = orderPicker(p);
  await press('Alt+Shift+o');
  await picker.waitFor();
  assert.equal(await picker.inputValue(), 'draft');
  assert.ok(await action(p, 'Move earlier').isDisabled());
  await press('ArrowRight');
  assert.equal(await picker.inputValue(), 'print');
  assert.deepEqual(await printPositions(p), before);
  await press('Shift+End');
  assert.equal(await picker.inputValue(), 'print');
  assert.equal((await printPositions(p)).print[0], '907px');
  assert.ok(await action(p, 'Move later').isDisabled());
  await press('Shift+Home');
  assert.equal((await printPositions(p)).print[0], '64px');
  await press('Shift+ArrowRight');
  assert.deepEqual(await printPositions(p), before);
  await picker.selectOption('review');
  await click(p, 'Move earlier');
  assert.equal((await printPositions(p)).review[0], '308px');
  await click(p, 'Finish reordering');
  await picker.waitFor({ state: 'detached' });
  assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
  await press('Control+z');
  assert.deepEqual(await printPositions(p), before);
  await press('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('Reorder selection');
  await query.press('Enter');
  await picker.waitFor();
  await press('Escape');
  await picker.waitFor({ state: 'detached' });
  assert.deepEqual(await printPositions(p), before);
});
test('reorder selection uses a touch column without hiding cards, supports dragging and rolls back touch cancellation', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openOrderExample(p, true);
  await pickSequence(p);
  const initial = await printPositions(p);
  await action(p, 'Reorder selection').tap();
  const picker = orderPicker(p);
  await picker.waitFor();
  const bar = p.getByRole('toolbar', { name: 'Selection', exact: true });
  const ui = await bar.boundingBox();
  for (const id of ['draft', 'print', 'review', 'send']) {
    const box = await card(p, id).boundingBox();
    assert.ok(
      ui.x + ui.width <= box.x ||
        ui.y + ui.height <= box.y ||
        ui.x >= box.x + box.width ||
        ui.y >= box.y + box.height,
    );
  }
  const targets = await bar
    .locator('button,select')
    .evaluateAll((ns) => ns.map((n) => [n.offsetWidth, n.offsetHeight]));
  assert.deepEqual(
    targets.filter(([w, h]) => w < 44 || h < 44),
    [],
  );
  const cdp = await p.context().newCDPSession(p);
  const pt = async (id) => {
    const r = await card(p, id).boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const from = await pt('print'),
    to = await pt('review');
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  for (const end of ['touchCancel', 'touchEnd']) {
    await send('touchStart', [from]);
    await send('touchMove', [to]);
    await p.locator('.pr-order-position').waitFor();
    assert.equal((await printPositions(p)).review[1], '530px');
    await send(end, []);
    await p.locator('.pr-order-position').waitFor({ state: 'detached' });
    if (end === 'touchCancel') assert.deepEqual(await printPositions(p), initial);
  }
  assert.equal((await printPositions(p)).print[1], '750px');
  assert.equal(await picker.inputValue(), 'print');
  await action(p, 'Move earlier').tap();
  assert.deepEqual(await printPositions(p), initial);
  await action(p, 'Finish reordering').tap();
  await picker.waitFor({ state: 'detached' });
});
test(
  'reorder selection cancels a stale drag and preserves a peer label when undoing a later move',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openOrderExample(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await printPositions(b);
    await pickSequence(a);
    await dragItem(a, 'print', 'review');
    assert.deepEqual(await printPositions(b), before);
    await card(b, 'review').dblclick();
    await editContent(b).fill('Legal');
    await editContent(b).press('Enter');
    await a.getByText('The board changed. Reorder again.', { exact: true }).waitFor();
    await a.mouse.up();
    assert.deepEqual(await printPositions(a), before);
    await dragItem(a, 'print', 'review');
    await a.mouse.up();
    await b.waitForFunction(() => document.querySelector('[data-shape=review]').style.left === '308px');
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[data-shape=review]').style.left === '607px');
    assert.deepEqual(await printPositions(b), before);
    assert.equal(await card(b, 'review').innerText(), 'Legal');
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' free drop keeps the size, outline and connector preview through keyboard and pointer changes',
    { skip: engine !== chromium && !process.env.COMPAT },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await oneStep(p);
      const ghost = p.locator('.pr-quick-preview');
      const source = await p.locator('[data-kind=rect]').boundingBox();
      const menu = stepMenu(p);
      const path = p.locator('[data-quick-path]');
      const point = [755, 510];
      await dragTo(p, startHandle(p, 'right'), point, false);
      await ghost.waitFor();
      await p.mouse.up();
      await menu.waitFor();
      await p.locator('.pr-quick-preview.pr-rect').waitFor();
      const before = await menu.boundingBox();
      const hover = async (kind) => {
        await menu.locator('[data-kind-choice=' + kind + ']').hover();
        await p.locator('.pr-quick-preview.pr-' + kind).waitFor();
        assert.deepEqual(await menu.boundingBox(), before);
        const box = await ghost.boundingBox();
        nearEdge(await middleOf(ghost), point);
        assert.ok(
          before.x > box.x + box.width ||
            before.x + before.width < box.x ||
            before.y > box.y + box.height ||
            before.y + before.height < box.y,
        );
      };
      await hover('note');
      const note = await path.getAttribute('d');
      await hover('diamond');
      // An ellipse and a diamond of equal width can share the same inlet.
      await p.keyboard.press('ArrowLeft');
      await p.locator('.pr-quick-preview.pr-ellipse').waitFor();
      const ellipse = await path.getAttribute('d');
      assert.notEqual(ellipse, note);
      assert.ok(await path.getAttribute('marker-end'));
      // The line sample is now part of the picker. Preview the selected
      // pattern on the actual path without moving the pending card.
      assert.equal(await quickPattern(p).inputValue(), 'solid');
      assert.equal(await path.getAttribute('stroke-dasharray'), null);
      await p.keyboard.press('Alt+4');
      await p.keyboard.press('Alt+4');
      assert.equal(await quickPattern(p).inputValue(), 'short-dash');
      const pattern = await patternPaint(path);
      assert.equal(pattern.d, ellipse);
      assert.ok(Number(pattern.offset) > 0);
      assert.deepEqual(pattern.dash.split(' ').map((n) => n / pattern.width), [2, 2.5]);
      assert.equal(Number(pattern.offset), Number(pattern.width));
      assert.ok(await path.getAttribute('marker-end'));
      assert.equal(await p.locator('[data-wire]').count(), 0);
      assert.equal(await p.locator('[data-shape]').count(), 1);
      const draft = await ghost.boundingBox();
      nearEdge([draft.width, draft.height], [source.width, source.height]);
      await p.keyboard.press('Enter');
      await editContent(p).waitFor();
      assert.ok(await editContent(p).evaluate((el) => el === document.activeElement));
      assert.equal(await ghost.count(), 0);
      const added = p.locator('[data-kind=ellipse]');
      const committed = await added.boundingBox();
      nearEdge([committed.width, committed.height], [draft.width, draft.height]);
      nearEdge(await middleOf(added), point);
      assert.equal(await p.locator('[data-wire]').getAttribute('d'), ellipse);
      assert.deepEqual(await patternPaint(p.locator('[data-wire]'), true), pattern);
      await editContent(p).fill('Release');
      await editContent(p).press('Enter');
      const copy = await page(await save(p, 'free-drop', 'Editable'));
      await text(copy, 'Release').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 1);
      assert.equal(await copy.locator('.pr-quick-preview,[data-quick-path]').count(), 0);
      const reopened = await patternPaint(copy.locator('[data-wire]'), true);
      assert.deepEqual(reopened.dash.split(' ').map((n) => n / reopened.width), [2, 2.5]);
    },
  );

test('free drop clears the selection toolbar for the second tap and leaves both ends visible on phones', async (t) => {
  const { page } = await setup(t);
  for (const [width, height, x, y] of [
    [844, 390, 599, 205],
    [320, 568, 237, 253],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/quick-drop.foldot');
    const source = card(p, 'idea');
    await source.waitFor();
    await p.keyboard.press('v');
    await p.keyboard.press('Shift+1');
    await source.tap();
    const bar = p.getByRole('toolbar', { name: 'Selection', exact: true });
    await bar.waitFor();
    await startHandle(p, 'right').tap();
    await bar.waitFor({ state: 'detached' });
    await p.touchscreen.tap(x, y);
    const menu = stepMenu(p);
    await menu.waitFor();
    const r = await menu.boundingBox();
    for (const item of [source, p.locator('.pr-quick-preview')]) {
      const g = await item.boundingBox();
      assert.ok(
        r.x + r.width <= g.x || r.x >= g.x + g.width || r.y + r.height <= g.y || r.y >= g.y + g.height,
      );
    }
    assert.ok(
      await menu
        .locator('button')
        .evaluateAll((nodes) => nodes.every((n) => n.offsetWidth >= 44 && n.offsetHeight >= 44)),
    );
    await menu.getByRole('menuitem', { name: /Cancel/ }).tap();
    await menu.waitFor({ state: 'detached' });
    assert.equal(await p.locator('[data-wire]').count(), 0);
    await bar.waitFor();
    await p.close();
  }
});

async function openSwap(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/grid-order.foldot');
  await p.waitForURL(/#local=/);
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' grid swap previews a cross-row exchange, cancels and hands off the original anchors offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openSwap(p);
      await pickSequence(p);
      const before = await printPositions(p),
        after = { ...before, ink: before.bind, bind: before.ink };
      const paths = () => p.locator('[data-wire]').evaluateAll((ns) => ns.map((n) => n.getAttribute('d')));
      const wires = await paths();
      assert.equal(wires.length, 5);
      for (const cancel of [true, false]) {
        await dragItem(p, 'bind', 'ink');
        await p.locator('.pr-order-position').filter({ hasText: 'R2 · C2' }).waitFor();
        assert.deepEqual(await printPositions(p), after);
        const draft = await paths();
        assert.notDeepEqual(draft, wires);
        if (cancel) await p.keyboard.press('Escape');
        await p.mouse.up();
        assert.deepEqual(await printPositions(p), cancel ? before : after);
        assert.deepEqual(await paths(), cancel ? wires : draft);
      }
      await click(p, 'Undo');
      assert.deepEqual(await printPositions(p), before);
      await click(p, 'Redo');
      assert.deepEqual(await printPositions(p), after);
      await p.keyboard.press('Escape');
      const file = await save(p, 'studio', 'Editable');
      const data = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      const expected = JSON.parse(readFileSync('examples/grid-order.foldot', 'utf8'));
      for (const s of expected.entities) {
        if (s.id === 'shape:bind') s.properties.y = 584;
        if (s.id === 'shape:ink') s.properties.y = 350;
      }
      assert.deepEqual(data, expected);
      const q = await page(file);
      await card(q, 'draft').waitFor();
      await q.keyboard.press('Shift+1');
      assert.deepEqual(await printPositions(q), after);
      await q.locator('.pr-pin').first().click();
      await q.getByText('Check the binding before the show.', { exact: true }).first().waitFor();
    },
  );
test('grid swap keyboard navigation follows rows and columns, keeps focus and never wraps at edges', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openSwap(p);
  await pickSequence(p);
  const key = (k) => p.keyboard.press(k),
    before = await printPositions(p),
    picker = orderPicker(p);
  await key('Alt+Shift+o');
  await picker.waitFor();
  assert.ok(await action(p, 'Swap left').isDisabled());
  for (const [k, id] of [
    ['ArrowUp', 'draft'],
    ['ArrowRight', 'bind'],
    ['ArrowDown', 'ink'],
    ['ArrowRight', 'dry'],
    ['ArrowRight', 'dry'],
    ['Home', 'draft'],
    ['End', 'dry'],
  ]) {
    await key(k);
    assert.equal(await picker.inputValue(), id);
  }
  await key('Shift+ArrowRight');
  assert.deepEqual(await printPositions(p), before);
  await key('Shift+Home');
  assert.equal(await picker.inputValue(), 'dry');
  assert.deepEqual(await printPositions(p), { ...before, dry: before.draft, draft: before.dry });
  await key('Shift+End');
  assert.deepEqual(await printPositions(p), before);
  await key('Enter');
  await picker.waitFor({ state: 'detached' });
  assert.ok(await p.locator('.pr-root').evaluate((e) => e === document.activeElement));
});
test('grid swap on narrow and landscape touch screens keeps all directions tappable and responds after a quick drag', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await openSwap(p);
    await card(p, 'draft').tap();
    await p.keyboard.press('Alt+Shift+c');
    await action(p, 'Reorder selection').tap();
    const bar = p.getByRole('toolbar', { name: 'Selection', exact: true });
    await orderPicker(p).waitFor();
    const all = await bar.evaluate((e) => {
      const box = e.getBoundingClientRect();
      return [...e.querySelectorAll('button,select')]
        .filter((t) => {
          const r = t.getBoundingClientRect();
          return (
            r.width < 44 ||
            r.height < 44 ||
            r.left < box.left - 1 ||
            r.right > box.right + 1 ||
            r.top < box.top - 1 ||
            r.bottom > box.bottom + 1 ||
            !t.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        })
        .map((t) => t.getAttribute('aria-label'));
    });
    assert.deepEqual(all, []);
    const before = await printPositions(p);
    const cdp = await p.context().newCDPSession(p);
    const dispatch = async (type, id) => {
      const [x, y] = id ? await middleOf(card(p, id)) : [0, 0];
      await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: id ? [{ x, y }] : [] });
    };
    await dispatch('touchStart', 'bind');
    await dispatch('touchMove', 'ink');
    await p.locator('.pr-order-position').filter({ hasText: 'R2 · C2' }).waitFor();
    await dispatch('touchEnd');
    await orderPicker(p).waitFor();
    assert.deepEqual(await printPositions(p), { ...before, ink: before.bind, bind: before.ink });
    await action(p, 'Swap up').tap();
    assert.deepEqual(await printPositions(p), before);
    await action(p, 'Finish reordering').tap();
    await orderPicker(p).waitFor({ state: 'detached' });
    await p.close();
  }
});
test(
  'grid swap keeps previews private, rejects stale input and syncs undo without losing a peer edit',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSwap(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await printPositions(b);
    await pickSequence(a);
    await dragItem(a, 'bind', 'ink');
    assert.deepEqual(await printPositions(b), before);
    await card(b, 'proof').dblclick();
    await editContent(b).fill('First proof');
    await editContent(b).press('Enter');
    await a.getByText('The board changed. Reorder again.', { exact: true }).waitFor();
    await a.mouse.up();
    assert.deepEqual(await printPositions(a), before);
    await dragItem(a, 'bind', 'ink');
    await a.mouse.up();
    await b.waitForFunction(() => document.querySelector('[data-shape=bind]').style.top === '584px');
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[data-shape=bind]').style.top === '350px');
    assert.deepEqual(await printPositions(b), before);
    assert.equal(await card(b, 'proof').innerText(), 'First proof');
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' grid spacing previews each axis independently and round trips the linked cards offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openSwap(p);
      await pickSequence(p);
      const h = spacingHandle(p),
        v = spacingHandle(p, 'vertical');
      const before = await printPositions(p);
      const value = async (el) => Number(await el.getAttribute('aria-valuenow'));
      assert.equal(await value(h), 104);
      assert.equal(await value(v), 94);
      await dragSpacing(p, v, 29, -20);
      const preview = await printPositions(p);
      assert.equal(await value(h), 104);
      assert.ok((await value(v)) < 94);
      assert.deepEqual(preview.bind, before.bind);
      assert.equal(preview.ink[0], before.ink[0]);
      assert.notEqual(preview.ink[1], before.ink[1]);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.deepEqual(await printPositions(p), before);
      await dragSpacing(p, h, -33, 18);
      const gap = await value(h);
      assert.ok(gap < 104 && gap > 0);
      assert.equal(await value(v), 94);
      await p.mouse.up();
      const expected = JSON.parse(readFileSync('examples/grid-order.foldot', 'utf8'));
      for (const e of expected.entities) {
        if (['shape:ink', 'shape:bind'].includes(e.id)) e.properties.x = 302 + gap;
        if (['shape:dry', 'shape:proof'].includes(e.id)) e.properties.x = 540 + 2 * gap;
      }
      const after = await printPositions(p);
      assert.equal(after.ink[0], 302 + gap + 'px');
      assert.equal(after.ink[1], before.ink[1]);
      assert.equal(after.proof[0], 540 + 2 * gap + 'px');
      await click(p, 'Undo');
      assert.deepEqual(await printPositions(p), before);
      await click(p, 'Redo');
      assert.deepEqual(await printPositions(p), after);
      await p.keyboard.press('Escape');
      const file = await save(p, 'spaced', 'Editable');
      const graph = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      assert.deepEqual(graph, expected);
      const q = await page(file);
      await card(q, 'draft').waitFor();
      await q.keyboard.press('Shift+1');
      assert.deepEqual(await printPositions(q), after);
      await pickSequence(q);
      assert.equal(await value(spacingHandle(q)), gap);
      assert.equal(await value(spacingHandle(q, 'vertical')), 94);
    },
  );
test('grid spacing keyboard switches axes, edits exact decimals and cancels invalid input', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openSwap(p);
  await pickSequence(p);
  const key = (k) => p.keyboard.press(k),
    focus = (dir) => p.waitForFunction((d) => document.activeElement?.dataset.spacing === d, dir);
  await key('Alt+Shift+g');
  await focus('horizontal');
  await key('Shift+ArrowLeft');
  await key('Tab');
  await focus('vertical');
  await key('Home');
  await key('Shift+Tab');
  await focus('horizontal');
  await key('Enter');
  const before = await printPositions(p);
  assert.equal(before.ink[1], '490px');
  assert.equal(before.bind[0], '396px');
  await click(p, 'Properties');
  const h = p.getByLabel('Horizontal gap', { exact: true }),
    v = p.getByLabel('Vertical gap', { exact: true });
  assert.equal(await h.inputValue(), '94');
  assert.equal(await v.inputValue(), '0');
  await v.fill('-1');
  await v.press('Enter');
  assert.equal(await v.inputValue(), '0');
  assert.deepEqual(await printPositions(p), before);
  await v.fill('13.5');
  await v.press('Enter');
  await h.fill('22.75');
  await h.press('Enter');
  const after = await printPositions(p);
  assert.equal(after.ink[1], '503.5px');
  assert.equal(after.proof[0], '585.5px');
  assert.equal(after.bind[0], '324.75px');
  assert.equal(after.bind[1], '350px');
  assert.deepEqual(after.draft, before.draft);
  await key('Escape');
  await click(p, 'Undo');
  await click(p, 'Undo');
  assert.deepEqual(await printPositions(p), before);
});
test('grid spacing handles mixed column gaps without disturbing the rows', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const graph = JSON.parse(readFileSync('examples/grid-order.foldot', 'utf8'));
  graph.entities.find((s) => s.id === 'shape:bind').properties.x += 32;
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'mixed.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
  await card(p, 'draft').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await pickSequence(p);
  await spacingHandle(p, 'vertical').waitFor();
  assert.equal(await spacingHandle(p).count(), 0);
  await click(p, 'Properties');
  const h = p.getByLabel('Horizontal gap', { exact: true }),
    v = p.getByLabel('Vertical gap', { exact: true });
  assert.equal(await h.getAttribute('placeholder'), 'Mixed');
  await v.fill('40');
  await v.press('Enter');
  assert.equal((await printPositions(p)).bind[0], '438px');
  await h.fill('104');
  await h.press('Enter');
  await p.keyboard.press('Escape');
  await spacingHandle(p).waitFor();
  const after = await printPositions(p);
  assert.equal(after.bind[0], '406px');
  assert.equal(after.ink[1], '530px');
});
test('grid spacing touch targets remain separate and roll back a cancelled drag', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await openSwap(p);
    await card(p, 'draft').tap();
    await p.keyboard.press('Alt+Shift+c');
    const v = spacingHandle(p, 'vertical');
    await v.waitFor();
    await p.waitForFunction(() => {
      const els = [...document.querySelectorAll('[data-spacing]')];
      return (
        els.length === 2 &&
        els.every((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.width >= 44 &&
            r.height >= 44 &&
            [r.left + 1, r.right - 1].every((x) =>
              [r.top + 1, r.bottom - 1].every((y) => e.contains(document.elementFromPoint(x, y))),
            )
          );
        })
      );
    });
    const before = await printPositions(p),
      cdp = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    for (const cancel of [true, false]) {
      const [x, y] = await middleOf(v);
      await send('touchStart', [{ x, y }]);
      await send('touchMove', [{ x, y: y - 12 }]);
      await p.locator('[data-dragging][data-spacing=vertical]').waitFor();
      const moved = await printPositions(p);
      assert.notEqual(moved.ink[1], before.ink[1]);
      assert.equal(moved.ink[0], before.ink[0]);
      await send(cancel ? 'touchCancel' : 'touchEnd', []);
      await p.locator('[data-dragging][data-spacing]').waitFor({ state: 'detached' });
      assert.deepEqual(await printPositions(p), cancel ? before : moved);
    }
    await p.close();
  }
});
test(
  'grid spacing keeps previews private, rejects stale input and syncs undo without losing a peer edit',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSwap(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await printPositions(b);
    await pickSequence(a);
    await dragSpacing(a, spacingHandle(a, 'vertical'), 0, -22);
    assert.deepEqual(await printPositions(b), before);
    await card(b, 'proof').dblclick();
    await editContent(b).fill('First proof');
    await editContent(b).press('Enter');
    await a.getByText('The board changed. Adjust spacing again.', { exact: true }).waitFor();
    await a.mouse.up();
    assert.deepEqual(await printPositions(a), before);
    await dragSpacing(a, spacingHandle(a, 'vertical'), 0, -22);
    await a.mouse.up();
    await b.waitForFunction(() => document.querySelector('[data-shape=ink]').style.top !== '584px');
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelector('[data-shape=ink]').style.top === '584px');
    assert.deepEqual(await printPositions(b), before);
    assert.equal(await card(b, 'proof').innerText(), 'First proof');
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' quick create hints disappear on input and stay out of empty labels and offline copies',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      // Keep testing a low-contrast surface even when Auto would choose a light stage.
      await chooseWorkspace(p, 'theme');
      await oneStep(p);
      await startHandle(p, 'right').click();
      await stepMenu(p).getByRole('menuitem', { name: 'Ellipse' }).click();
      const input = editContent(p);
      const shown = (el) =>
        el.evaluate((node) => node.matches(':placeholder-shown') && node === document.activeElement);
      assert.equal(await input.getAttribute('placeholder'), 'Add text');
      assert.equal(await input.inputValue(), '');
      assert.ok(await shown(input));
      // The default outlined card and its dark ink sit on the workspace.
      const artwork = p.locator('[data-kind=ellipse]');
      const style = () => artwork.evaluate((n) => n.getAttribute('style'));
      const before = await style();
      await p.emulateMedia({ colorScheme: 'dark' });
      await p.locator('.pr-root[data-foldot-theme=dark]').waitFor();
      assert.ok(await input.evaluate((n) => getComputedStyle(n).backgroundColor !== 'rgba(0, 0, 0, 0)'));
      assert.ok(await shown(input));
      assert.equal(await style(), before);
      await p.emulateMedia({ colorScheme: 'light' });
      await p.locator('.pr-root[data-foldot-theme=light]').waitFor();
      assert.ok(await shown(input));
      assert.equal(await style(), before);
      await input.fill('评审');
      assert.equal(await shown(input), false);
      await input.fill('');
      assert.ok(await shown(input));
      await input.press('Enter');
      await p.keyboard.press('Escape');
      const file = await save(p, 'empty-label', 'Editable');
      const graph = JSON.parse(
        Buffer.from(
          readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0],
          'base64',
        ).toString('utf8'),
      );
      assert.equal(graph.entities.find((s) => s.type === 'ellipse').properties.text, '');
      assert.ok(!JSON.stringify(graph).includes('Add text'));
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      const target = copy.locator('[data-kind=ellipse]');
      await target.waitFor();
      assert.equal(await target.innerText(), '');
      await copy.keyboard.press('v');
      await target.dblclick();
      const edit = editContent(copy);
      await edit.waitFor();
      assert.ok(await shown(edit));
      await edit.fill('Add text');
      await edit.press('Enter');
      assert.equal(await target.innerText(), 'Add text');
      await click(copy, 'Undo');
      assert.equal(await target.innerText(), '');
    },
  );
test(
  'quick create hints only appear in the active editor while a peer sees an empty shape',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      p = await page();
    await oneStep(p);
    await click(p, 'Share');
    const url = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const tab of [a, b]) {
      await tab.goto(url);
      await tab.getByText('Live', { exact: true }).waitFor();
      await tab.keyboard.press('v');
    }
    await a.locator('[data-kind=rect]').dblclick();
    await editContent(a).press('Control+Enter');
    const next = b.locator('[data-kind=rect]').nth(1);
    await next.waitFor();
    assert.equal(await editContent(a).getAttribute('placeholder'), 'Add text');
    assert.equal(await editContent(b).count(), 0);
    assert.equal(await next.innerText(), '');
    await editContent(a).fill('检查');
    await editContent(a).press('Enter');
    await next.getByText('检查', { exact: true }).waitFor();
    await click(a, 'Undo');
    await b.waitForFunction(() => document.querySelectorAll('[data-kind=rect]')[1]?.innerText === '');
  },
);

const workspaceField = (p) => p.getByRole('combobox', { name: 'Workspace color', exact: true });
async function chooseWorkspace(p, mode) {
  await click(p, 'Zoom and navigation');
  const field = workspaceField(p);
  await field.selectOption(mode);
  await field.focus();
  await field.press('Escape');
  await field.waitFor({ state: 'hidden' });
}
const workspacePaint = (p) => p.locator('.pr-stage').evaluate((el) => getComputedStyle(el).backgroundColor);
const dayStage = 'rgb(245, 247, 246)',
  nightStage = 'rgb(14, 27, 41)';
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' workspace color keeps transparent quick steps readable and offline files free of UI preferences',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await p.emulateMedia({ colorScheme: 'dark' });
      await oneStep(p);
      await p.locator('.pr-root[data-foldot-theme=dark]').waitFor();
      const first = p.locator('[data-kind=rect]').first();
      assert.equal(await workspacePaint(p), dayStage);
      assert.equal(await first.getAttribute('data-underlay'), 'light');
      await startHandle(p, 'right').click();
      await stepMenu(p).getByRole('menuitem', { name: 'Ellipse' }).click();
      const input = editContent(p);
      await input.fill('Publish');
      await input.press('Enter');
      await p.keyboard.press('Escape');
      const styles = () =>
        p.locator('[data-shape]').evaluateAll((nodes) => nodes.map((el) => el.getAttribute('style')));
      const before = await styles();
      const firstFile = await save(p, 'light-stage', 'Editable');
      await p.keyboard.press('Alt+Shift+w');
      const field = workspaceField(p);
      await p.waitForFunction(() => document.activeElement?.tagName === 'SELECT');
      assert.equal(await field.inputValue(), 'auto');
      await field.selectOption('theme');
      assert.equal(await workspacePaint(p), nightStage);
      await field.press('Escape');
      assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
      assert.deepEqual(await styles(), before);
      const next = await save(p, 'dark-stage', 'Editable');
      assert.ok(readFileSync(firstFile).equals(readFileSync(next)));
      const offline = await page(next);
      await offline.emulateMedia({ colorScheme: 'dark' });
      await offline.locator('.pr-root[data-foldot-theme=dark]').waitFor();
      await offline.locator('[data-kind=ellipse]').waitFor();
      assert.equal(await workspacePaint(offline), dayStage);
      await chooseWorkspace(offline, 'dark');
      assert.equal(await workspacePaint(offline), nightStage);
      await offline.reload();
      await offline.locator('[data-kind=ellipse]').waitFor();
      assert.equal(await workspacePaint(offline), dayStage);
      await click(p, 'Undo');
      await p.locator('[data-kind=ellipse]').getByText('Publish').waitFor({ state: 'detached' });
      assert.equal(await workspacePaint(p), nightStage);
      await chooseWorkspace(p, 'auto');
      assert.equal(await workspacePaint(p), dayStage);
    },
  );
test('workspace color follows this device across tabs and quick actions, preserving an explicit board background', async (t) => {
  const { page } = await setup(t),
    independent = await page(),
    shared = await independent.context().browser().newContext();
  shared.setDefaultTimeout(7500);
  const a = await shared.newPage(),
    b = await shared.newPage();
  await a.goto(app);
  await b.goto(app);
  await oneStep(a);
  await b.locator('.pr-stage').waitFor();
  await a.keyboard.press('Control+k');
  const q = a.getByLabel('Find tools and actions');
  await q.fill('Workspace color');
  await q.press('Enter');
  await a.waitForFunction(() => document.activeElement?.tagName === 'SELECT');
  await workspaceField(a).selectOption('dark');
  await b.locator('.pr-stage[data-workspace=dark]').waitFor();
  await a.reload();
  await a.locator('.pr-stage[data-workspace=dark]').waitFor();
  assert.equal(await workspacePaint(a), nightStage);
  await chooseWorkspace(b, 'light');
  await a.locator('.pr-stage[data-workspace=light]').waitFor();
  await openSwap(a);
  assert.equal(await workspacePaint(a), 'rgb(250, 249, 244)');
  await click(a, 'Zoom and navigation');
  assert.ok(await workspaceField(a).isDisabled());
  assert.equal(await workspaceField(a).inputValue(), 'paper');
  await chooseWorkspace(b, 'dark');
  assert.equal(await workspacePaint(a), 'rgb(250, 249, 244)');
});
for (const include of [false, true])
  test(
    'workspace color stays out of graph, SVG and PNG ' +
      (include ? 'with canvas color' : 'with transparency'),
    async (t) => {
      const { page } = await setup(t),
        p = await page();
      await oneStep(p);
      await p.keyboard.press('Escape');
      if (include) {
        await click(p, 'Export');
        await p.getByRole('checkbox', { name: 'Include canvas color' }).check();
        await p.keyboard.press('Escape');
      }
      const download = async (label) => {
        await click(p, 'Export');
        assert.equal(await p.getByRole('checkbox', { name: 'Include canvas color' }).isChecked(), include);
        const [file] = await Promise.all([p.waitForEvent('download'), click(p, label)]);
        await p.keyboard.press('Escape');
        return readFileSync(await file.path());
      };
      await chooseWorkspace(p, 'light');
      const labels = ['Save .foldot', 'Export SVG', 'Export PNG'];
      const before = [];
      for (const label of labels) before.push(await download(label));
      await chooseWorkspace(p, 'dark');
      for (const [i, label] of labels.entries()) assert.ok(before[i].equals(await download(label)), label);
    },
  );
test(
  'workspace color remains private when a collaborator edits a label and undoes the change',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await oneStep(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
    }
    await chooseWorkspace(a, 'dark');
    assert.equal(await workspacePaint(a), nightStage);
    assert.equal(await workspacePaint(b), dayStage);
    await b.locator('[data-kind=rect]').dblclick();
    await editContent(b).fill('Ready');
    await editContent(b).press('Enter');
    await text(a, 'Ready').waitFor();
    assert.equal(await workspacePaint(a), nightStage);
    await click(b, 'Undo');
    await text(a, 'Review brief').waitFor();
    assert.equal(await workspacePaint(a), nightStage);
    assert.equal(await workspacePaint(b), dayStage);
  },
);

async function openReview(p, v) {
  await click(p, 'Share');
  await click(p, 'Get view link');
  await v.goto(await p.getByLabel('View link', { exact: true }).inputValue());
  const image = v.locator('.pr-viewer img');
  await image.evaluate((el) => el.decode());
  return image;
}
const reviewBackground = (v) =>
  v.locator('.pr-viewer img').evaluate((el) => getComputedStyle(el.parentElement).backgroundColor);
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' review workspace keeps the artwork intact across contrast, zoom and live label edits',
    { skip: !process.env.SYNC || (engine !== chromium && !process.env.COMPAT), timeout: 85000 },
    async (t) => {
      const { page } = await setup(t, engine),
        owner = await page(),
        v = await page();
      await oneStep(owner);
      await v.emulateMedia({ colorScheme: 'dark' });
      const img = await openReview(owner, v);
      const svg = await img.getAttribute('src');
      assert.equal(await reviewBackground(v), dayStage);
      assert.equal(await v.locator('.pr-viewer').getAttribute('data-foldot-theme'), 'dark');
      await v.locator('.pr-viewer').focus();
      await v.keyboard.press('Alt+Shift+w');
      const field = workspaceField(v);
      assert.ok(await field.evaluate((e) => document.activeElement === e));
      await field.selectOption('theme');
      assert.equal(await reviewBackground(v), nightStage);
      await field.selectOption('light');
      await click(v, 'Zoom in');
      await click(v, 'Fit');
      assert.equal(await reviewBackground(v), dayStage);
      assert.equal(await img.getAttribute('src'), svg);
      assert.equal(await v.locator('.pr-stage').count(), 0);
      assert.equal(await v.evaluate(() => localStorage.getItem('foldot:workspace-color')), null);
      const editor = await page();
      await editor.goto(await owner.getByLabel('Edit link', { exact: true }).inputValue());
      await editor.getByText('Live', { exact: true }).waitFor();
      await editor.keyboard.press('v');
      await editor.locator('[data-kind=rect]').dblclick();
      await editContent(editor).fill('Ready to print');
      await editContent(editor).press('Enter');
      await v.waitForFunction(() =>
        decodeURIComponent(document.querySelector('.pr-viewer img')?.src || '').includes('Ready to print'),
      );
      assert.equal(await field.inputValue(), 'light');
      await click(owner, 'Revoke view link');
      await v.getByText('View link unavailable', { exact: true }).waitFor();
      assert.equal(await img.count(), 0);
    },
  );
test(
  'review workspace respects saved paper on a narrow phone and restores the picker with undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page(),
      v = await page(undefined, true);
    await v.setViewportSize({ width: 320, height: 568 });
    await v.emulateMedia({ colorScheme: 'dark' });
    await oneStep(owner);
    await openReview(owner, v);
    assert.equal(await reviewBackground(v), dayStage);
    const field = workspaceField(v);
    const zoom = v.getByRole('group', { name: 'Review zoom' }).getByRole('button');
    const onOneRow = async () => {
      const positions = await zoom.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      assert.equal(positions.length, 3);
      assert.equal(new Set(positions).size, 1);
    };
    await onOneRow();
    await field.selectOption('dark');
    assert.ok(
      await v
        .locator('.pr-viewer header')
        .evaluate((e) =>
          [...e.querySelectorAll('button,select')].every(
            (el) =>
              el.offsetWidth >= 44 && el.offsetHeight >= 44 && el.getBoundingClientRect().right <= innerWidth,
          ),
        ),
    );
    const editor = await page();
    await editor.goto(await owner.getByLabel('Edit link', { exact: true }).inputValue());
    await editor.getByText('Live', { exact: true }).waitFor();
    await editor.getByLabel('Background color', { exact: true }).evaluate((el) => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      set.call(el, '#ffeebb');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await field.waitFor({ state: 'detached' });
    await onOneRow();
    assert.equal(await reviewBackground(v), 'rgb(255, 238, 187)');
    await click(editor, 'Undo');
    await field.waitFor();
    assert.equal(await field.inputValue(), 'dark');
    assert.equal(await reviewBackground(v), nightStage);
    await click(owner, 'Revoke view link');
    await v.getByText('View link unavailable', { exact: true }).waitFor();
  },
);
test(
  'review workspace chooses the backing per page and ignores hidden and framed content',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page(),
      v = await page();
    const label = {
      id: 'title',
      kind: 'text',
      x: 10,
      y: 15,
      width: 175,
      height: 80,
      text: 'Black title',
      ink: '#102339',
      fill: '#ffffff',
      size: 20,
      z: 1,
      angle: 0,
    };
    const data = {
      title: 'Print examples',
      version: 1,
      pages: [
        { id: 'first', name: 'Day' },
        { id: 'second', name: 'Night' },
      ],
      shapes: [
        label,
        { ...label, id: 'unseen', ink: '#ffffff', text: 'Hidden title', hidden: true, z: 2 },
        { ...label, id: 'night', page: 'second', ink: '#ffffff', text: 'White title', z: 3 },
        {
          ...label,
          id: 'frame',
          page: 'second',
          kind: 'frame',
          x: 15,
          y: 135,
          width: 280,
          height: 125,
          z: 4,
        },
        { ...label, id: 'inside', page: 'second', parent: 'frame', z: 5 },
      ],
    };
    await owner.locator('input[accept*=".foldot,"]').setInputFiles({
      name: 'contrast.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
    await card(owner, 'title').waitFor();
    await v.emulateMedia({ colorScheme: 'light' });
    const img = await openReview(owner, v);
    assert.equal(await reviewBackground(v), dayStage);
    assert.ok(!decodeURIComponent(await img.getAttribute('src')).includes('Hidden title'));
    await v.getByLabel('View page').selectOption({ label: 'Night' });
    assert.equal(await reviewBackground(v), nightStage);
    await v.getByLabel('View page').selectOption({ label: 'Day' });
    assert.equal(await reviewBackground(v), dayStage);
    await click(owner, 'Revoke view link');
    await v.getByText('View link unavailable', { exact: true }).waitFor();
  },
);

const sequenceDialog = (p) => p.getByRole('dialog', { name: 'Connect in order', exact: true });
const sequenceSteps = (dialog) => dialog.locator('ol b').allTextContents();
async function sixNotes(p) {
  await click(p, 'Board menu');
  await click(p, 'New board');
  await p.waitForURL(/#local=/);
  await p.waitForFunction(
    () =>
      document.querySelector('input[aria-label="Board name"]')?.value === 'Untitled' &&
      !document.querySelector('[data-shape]'),
  );
  const root = p.locator('.pr-root');
  await root.focus();
  await root.evaluate((el) => {
    const e = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    e.clipboardData.setData('text/plain', 'Draft\nReview\nProof\nPublish\nBind\nPrint');
    el.dispatchEvent(e);
  });
  await p.locator('.pr-note.pr-picked').nth(5).waitFor();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' connect in order previews pasted notes, preserves placement, undoes once and hands off a six-screen flow',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await sixNotes(p);
      await click(p, 'More selection tools');
      const d = sequenceDialog(p),
        wires = p.locator('[data-wire]'),
        before = await printPositions(p);
      const open = async () => {
        await p.keyboard.press('Alt+Shift+i');
        await d.waitFor();
      };
      await open();
      await d.getByLabel('Step order').selectOption('columns');
      assert.deepEqual(await sequenceSteps(d), ['Draft', 'Publish', 'Review', 'Bind', 'Proof', 'Print']);
      await p.keyboard.press('Escape');
      await d.waitFor({ state: 'detached' });
      assert.equal(await wires.count(), 0);
      assert.ok(await action(p, 'Connect in order').evaluate((el) => document.activeElement === el));
      await open();
      await d.getByLabel('Step order').selectOption('snake');
      assert.deepEqual(await sequenceSteps(d), ['Draft', 'Review', 'Proof', 'Print', 'Bind', 'Publish']);
      await d.getByRole('img').evaluate((el) => el.decode());
      const svg = decodeURIComponent(await d.getByRole('img').getAttribute('src'));
      assert.equal(await wires.count(), 0);
      await d.getByRole('button', { name: 'Connect', exact: true }).click();
      await d.waitFor({ state: 'detached' });
      await wires.nth(4).waitFor({ state: 'attached' });
      assert.deepEqual(await printPositions(p), before);
      for (const path of await wires.evaluateAll((nodes) => nodes.map((el) => el.getAttribute('d'))))
        assert.ok(svg.includes('d="' + path + '"'));
      await click(p, 'Undo');
      assert.equal(await wires.count(), 0);
      assert.deepEqual(await printPositions(p), before);
      await click(p, 'Redo');
      assert.equal(await wires.count(), 5);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Control+a');
      await open();
      await d.getByLabel('Step order').selectOption('snake');
      await d.getByText('5 already linked').waitFor();
      await d.getByLabel('Preview prototype next').check();
      await d.getByRole('button', { name: 'Preview', exact: true }).click();
      const proto = p.getByRole('dialog', { name: 'Prototype from flow' });
      await proto.getByText('6 connected steps · 6 new screens').waitFor();
      await previewAction(proto, 'Create screens').click();
      await editorialFrames(p).nth(5).waitFor();
      await p.keyboard.press('Escape');
      const editable = await save(p, 'connected', 'Editable'),
        play = await page(await save(p, 'connected-play', 'Presentation'));
      for (const name of ['Review', 'Proof', 'Print', 'Bind', 'Publish', 'Restart'])
        await play.locator('.pr-play').getByRole('button', { name, exact: true }).click();
      await slideText(play, 'Draft').waitFor();
      const copy = await page(editable);
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-wire]').nth(4).waitFor({ state: 'attached' });
      assert.equal(await copy.locator('.pr-note').count(), 6);
    },
  );
test('connect in order customizes the route with name buttons, keyboard and reverse, then reuses existing wires', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await sixNotes(p);
  const d = sequenceDialog(p),
    key = (k) => p.keyboard.press(k);
  await key('Control+k');
  const q = p.getByLabel('Find tools and actions');
  await q.fill('Connect in order');
  await q.press('Enter');
  await d.waitFor();
  await d.getByRole('button', { name: 'Reverse order' }).click();
  assert.deepEqual(await sequenceSteps(d), ['Print', 'Bind', 'Publish', 'Proof', 'Review', 'Draft']);
  await d.getByRole('button', { name: /Start with step 3/ }).click();
  assert.equal((await sequenceSteps(d))[0], 'Publish');
  await d.getByRole('button', { name: /Start with step 1/ }).focus();
  await key('Shift+ArrowDown');
  assert.equal((await sequenceSteps(d))[1], 'Publish');
  await d.getByRole('button', { name: 'Elbow' }).click();
  await key('Control+Enter');
  await d.waitFor({ state: 'detached' });
  const links = p.locator('[data-wire]');
  assert.equal(await links.count(), 5);
  await selectTool(p, 'Connect in order');
  await d.getByLabel('Step order').selectOption('selection');
  assert.deepEqual(await sequenceSteps(d), ['Print', 'Publish', 'Bind', 'Proof', 'Review', 'Draft']);
  await d.getByText('5 already linked').waitFor();
  assert.equal(await links.count(), 5);
  await key('Escape');
  await key('Control+z');
  assert.equal(await links.count(), 0);
});
test('connect in order keeps all six notes available on narrow touch displays and opens a prototype after one commit', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await sixNotes(p);
    const d = sequenceDialog(p);
    await selectTool(p, 'Connect in order', true);
    await d.getByLabel('Step order').selectOption('snake');
    await d.getByRole('button', { name: 'Move step 6 up' }).tap();
    assert.equal((await sequenceSteps(d))[4], 'Publish');
    await d.getByRole('button', { name: 'Straight' }).tap();
    assert.ok(
      await d.evaluate((el) =>
        [...el.querySelectorAll('button,select,footer label')].every(
          (n) => n.offsetWidth >= 44 && n.offsetHeight >= 44,
        ),
      ),
    );
    await d.getByText('Preview prototype next').tap();
    await d.getByRole('button', { name: 'Connect', exact: true }).tap();
    const proto = p.getByRole('dialog', { name: 'Prototype from flow' });
    await proto.getByText('6 connected steps · 6 new screens').waitFor();
    await p.keyboard.press('Escape');
    await proto.waitFor({ state: 'detached' });
    assert.equal(await p.locator('[data-wire]').count(), 5);
    await p.close();
  }
});
test(
  'connect in order keeps drafts private, refreshes after a peer edit and syncs one undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await sixNotes(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.keyboard.press('Control+a');
    await selectTool(a, 'Connect in order');
    const dialog = sequenceDialog(a);
    await dialog.getByLabel('Step order').selectOption('snake');
    assert.equal(await b.locator('[data-wire]').count(), 0);
    await b.locator('.pr-note').filter({ hasText: 'Draft' }).dblclick();
    await editContent(b).fill('First draft');
    await editContent(b).press('Enter');
    await dialog.getByText('The board changed. Refresh before connecting.').waitFor();
    await dialog.getByRole('button', { name: 'Refresh preview' }).click();
    await dialog.getByText('First draft', { exact: true }).waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 0);
    await dialog.getByRole('button', { name: 'Connect', exact: true }).click();
    await b.locator('[data-wire]').nth(4).waitFor({ state: 'attached' });
    await click(a, 'Undo');
    await b.locator('[data-wire]').first().waitFor({ state: 'detached' });
    await text(b, 'First draft').waitFor();
    assert.equal(await b.locator('.pr-note').count(), 6);
  },
);

async function openPrintBranches(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/print-branches.foldot');
  await card(p, 'choice').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await p.keyboard.press('Control+a');
}
async function branchPlan(p, pattern = 'split-join') {
  await selectTool(p, 'Connect in order');
  const d = sequenceDialog(p);
  await d.getByLabel('Step order').selectOption('columns');
  await d.getByLabel('Connection pattern').selectOption(pattern);
  return d;
}
const branchField = (d, label) => d.getByLabel('Branch label for ' + label, { exact: true });
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' branch connections lead through two labelled paths to the same screen and play offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openPrintBranches(p);
      const before = await printPositions(p);
      const d = await branchPlan(p);
      const standard = branchField(d, 'Standard print'),
        rush = branchField(d, 'Rush print');
      await standard.fill('This week');
      await standard.press('Enter');
      assert.ok(await rush.evaluate((n) => n === document.activeElement));
      await rush.fill('Today');
      await d.getByText('4 steps · 4 new connectors').waitFor();
      assert.equal(await p.locator('[data-wire]').count(), 0);
      const picture = d.getByRole('img');
      await picture.evaluate((n) => n.decode());
      const svg = decodeURIComponent(await picture.getAttribute('src'));
      assert.ok(svg.includes('This week') && svg.includes('Today'));
      await d.getByLabel('Preview prototype next').check();
      await p.keyboard.press('Control+Enter');
      const proto = p.getByRole('dialog', { name: 'Prototype from flow' });
      await proto.getByText('4 connected steps · 4 new screens').waitFor();
      assert.deepEqual(await printPositions(p), before);
      const wires = p.locator('[data-wire]');
      assert.equal(await wires.count(), 4);
      for (const path of await wires.evaluateAll((ns) => ns.map((n) => n.getAttribute('d'))))
        assert.ok(svg.includes('d="' + path + '"'));
      for (const [label, step] of [
        ['This week', 'Standard print'],
        ['Today', 'Rush print'],
      ]) {
        await previewAction(proto, label).click();
        await proto.getByText(new RegExp('Screen 0[23] · ' + step)).waitFor();
        await previewAction(proto, 'Delivery').click();
        await proto.getByText('Screen 04 · Delivery', { exact: true }).waitFor();
        await previewAction(proto, 'Restart').click();
      }
      await previewAction(proto, 'Create screens').click();
      await editorialFrames(p).nth(3).waitFor();
      await p.keyboard.press('Escape');
      const editable = await save(p, 'branches', 'Editable'),
        play = await page(await save(p, 'branches-play', 'Presentation'));
      for (const [label, step] of [
        ['Today', 'Rush print'],
        ['This week', 'Standard print'],
      ]) {
        const choose = (name) => play.locator('.pr-play').getByRole('button', { name, exact: true }).click();
        await choose(label);
        await slideText(play, step).waitFor();
        await choose('Delivery');
        await slideText(play, 'Delivery').waitFor();
        await choose('Restart');
      }
      const copy = await page(editable);
      await card(copy, 'choice').waitFor();
      await copy.keyboard.press('Shift+1');
      assert.equal(await copy.locator('[data-wire]').count(), 4);
      await click(p, 'Undo');
      await editorialFrames(p).first().waitFor({ state: 'detached' });
      assert.equal(await wires.count(), 4);
      await click(p, 'Undo');
      assert.equal(await wires.count(), 0);
      assert.deepEqual(await printPositions(p), before);
    },
  );
test('branch connections keep names with cards, reject long labels, cancel and reuse existing edges', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openPrintBranches(p);
  const d = await branchPlan(p);
  const first = branchField(d, 'Standard print'),
    second = branchField(d, 'Rush print');
  await first.fill('🚀'.repeat(26));
  await d.getByRole('alert').waitFor();
  assert.equal(await first.getAttribute('aria-invalid'), 'true');
  assert.ok(await previewAction(d, 'Connect').isDisabled());
  await p.keyboard.press('Control+Enter');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  assert.deepEqual(await sequenceSteps(d), ['Print run?', 'Standard print', 'Rush print', 'Delivery']);
  await first.fill('This week');
  await second.fill('Today');
  await previewAction(d, 'Move step 3 up').click();
  assert.equal(await first.inputValue(), 'This week');
  assert.equal(await second.inputValue(), 'Today');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await branchPlan(p, 'branch');
  await first.fill('Custom');
  await previewAction(d, 'Straight').click();
  await previewAction(d, 'Connect').click();
  assert.equal(await p.locator('[data-wire]').count(), 3);
  await branchPlan(p);
  await d.getByText('2 already linked').waitFor();
  assert.equal(await first.count(), 0);
  assert.equal(await d.locator('.pr-branch-field').getByText('Already linked', { exact: true }).count(), 2);
  await previewAction(d, 'Connect').click();
  assert.equal(await p.locator('[data-wire]').count(), 5);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 3);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 0);
});
test('branch connections support touch, convergence and keyboard changes of start and end', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await openPrintBranches(p);
    await selectTool(p, 'Connect in order', true);
    const d = sequenceDialog(p);
    await d.getByLabel('Step order').selectOption('columns');
    await d.getByLabel('Connection pattern').selectOption('merge');
    await previewAction(d, 'Reverse order').tap();
    assert.deepEqual(await sequenceSteps(d), ['Delivery', 'Rush print', 'Standard print', 'Print run?']);
    assert.ok(
      await d.evaluate((el) =>
        [...el.querySelectorAll('button,select,footer label,input[type=text]')].every(
          (n) => n.offsetWidth >= 44 && n.offsetHeight >= 44,
        ),
      ),
    );
    await branchField(d, 'Delivery').fill('Return');
    await previewAction(d, 'Elbow').tap();
    await previewAction(d, 'Connect').tap();
    assert.equal(await p.locator('[data-wire]').count(), 3);
    await p.keyboard.press('Escape');
    await p.keyboard.press('Control+a');
    await p.keyboard.press('Alt+Shift+i');
    await d.getByLabel('Step order').selectOption('columns');
    await d.getByLabel('Connection pattern').selectOption('split-join');
    await d.locator('.pr-sequence-name').nth(2).focus();
    await p.keyboard.press('Shift+ArrowDown');
    assert.deepEqual(await sequenceSteps(d), ['Print run?', 'Standard print', 'Delivery', 'Rush print']);
    await p.keyboard.press('Escape');
    await p.close();
  }
});
test(
  'branch connections refresh stale labels, stay private and publish in a single undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openPrintBranches(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.keyboard.press('Control+a');
    const d = await branchPlan(a);
    await branchField(d, 'Rush print').fill('Today');
    assert.equal(await b.locator('[data-wire]').count(), 0);
    await card(b, 'rush').dblclick();
    await editContent(b).fill('Priority print');
    await editContent(b).press('Enter');
    await d.getByText('The board changed. Refresh before connecting.').waitFor();
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await branchField(d, 'Priority print').inputValue(), 'Today');
    await previewAction(d, 'Connect').click();
    await b.locator('[data-wire]').nth(3).waitFor({ state: 'attached' });
    await b.locator('.pr-stage').getByText('Today', { exact: true }).first().waitFor();
    await click(a, 'Undo');
    await b.locator('[data-wire]').first().waitFor({ state: 'detached' });
    assert.equal(await card(b, 'rush').innerText(), 'Priority print');
  },
);

async function choiceSource(p) {
  await openPrintBranches(p);
  const d = await branchPlan(p);
  await branchField(d, 'Standard print').fill('This week');
  await branchField(d, 'Rush print').fill('Today');
  await previewAction(d, 'Connect').click();
  await d.waitFor({ state: 'detached' });
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
}
const choicesPanel = (p) => p.getByRole('dialog', { name: 'Edit choices', exact: true });
const choiceLabels = (d) => d.getByRole('list', { name: 'Outgoing choices' }).locator('b').allTextContents();
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' edit choices reviews an order change, keeps the same buttons and plays the revised offline flow',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await choiceSource(p);
      const source = card(p, 'choice');
      await source.click();
      await p.keyboard.press('Alt+Shift+p');
      const preview = p.getByRole('dialog', { name: 'Prototype from flow' });
      await previewAction(preview, 'Create screens').click();
      await editorialFrames(p).nth(3).waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const actions = () =>
        p
          .locator('[data-kind=button]')
          .evaluateAll((ns) =>
            Object.fromEntries(ns.map((el) => [el.innerText, [el.dataset.shape, el.style.top]])),
          );
      const before = await actions();
      await source.click();
      await p.keyboard.press('Alt+Shift+t');
      const d = choicesPanel(p);
      await d.waitFor();
      assert.deepEqual(await choiceLabels(d), ['This week', 'Today']);
      assert.ok(await d.getByLabel('Review screens next').isChecked());
      await previewAction(d, 'Move choice down').click();
      assert.deepEqual(await choiceLabels(d), ['Today', 'This week']);
      assert.deepEqual(await actions(), before);
      await previewAction(d, 'Save choices').click();
      const review = flowReview(p);
      await review.getByText('Today → This week', { exact: true }).waitFor();
      assert.deepEqual(await actions(), before);
      await previewAction(review, 'Apply changes').click();
      await review.waitFor({ state: 'detached' });
      const sorted = await actions();
      assert.deepEqual(sorted.Today, [before.Today[0], before['This week'][1]]);
      assert.deepEqual(sorted['This week'], [before['This week'][0], before.Today[1]]);
      await click(p, 'Undo');
      assert.deepEqual(await actions(), before);
      await click(p, 'Redo');
      assert.deepEqual(await actions(), sorted);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const edit = await page(await save(p, 'revised', 'Editable'));
      await card(edit, 'choice').waitFor();
      await edit.keyboard.press('Shift+1');
      await edit.keyboard.press('v');
      await card(edit, 'choice').click();
      await click(edit, 'Edit choices');
      const offline = choicesPanel(edit);
      assert.deepEqual(await choiceLabels(offline), ['Today', 'This week']);
      await offline.getByLabel('Choice label').fill('Same day');
      await edit.keyboard.press('Control+Enter');
      await previewAction(flowReview(edit), 'Apply changes').click();
      await flowReview(edit).waitFor({ state: 'detached' });
      await edit.keyboard.press('Escape');
      await edit.keyboard.press('Shift+1');
      const copy = await page(await save(edit, 'revised-copy', 'Editable'));
      await card(copy, 'choice').waitFor();
      await copy.keyboard.press('Shift+1');
      const play = await page(await save(copy, 'revised-play', 'Presentation'));
      const stage = play.locator('.pr-play');
      for (const [name, screen] of [
        ['Same day', 'Rush print'],
        ['This week', 'Standard print'],
      ]) {
        await stage.getByRole('button', { name, exact: true }).click();
        await slideText(play, screen).waitFor();
        await stage.getByRole('button', { name: 'Delivery', exact: true }).click();
        await slideText(play, 'Delivery').waitFor();
        await stage.getByRole('button', { name: 'Restart', exact: true }).click();
      }
    },
  );
test('edit choices handles focus, keyboard, parallel labels, retargeting and removal without moving any cards', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await choiceSource(p);
  const before = await printPositions(p),
    key = (k) => p.keyboard.press(k);
  await card(p, 'choice').click();
  await click(p, 'Edit choices');
  const d = choicesPanel(p),
    field = d.getByLabel('Choice label'),
    target = d.getByLabel('Choice destination');
  await field.waitFor();
  assert.ok(await field.evaluate((n) => document.activeElement === n));
  await field.fill('Private');
  await key('Escape');
  await d.waitFor({ state: 'detached' });
  assert.ok(await action(p, 'Edit choices').evaluate((n) => document.activeElement === n));
  await key('Control+k');
  const query = p.getByLabel('Find tools and actions');
  await query.fill('Edit choices');
  await query.press('Enter');
  await d.waitFor();
  assert.deepEqual(await choiceLabels(d), ['This week', 'Today']);
  await target.selectOption('rush');
  await field.fill(' Today ');
  await d.getByRole('alert').waitFor();
  assert.ok(await previewAction(d, 'Save choices').isDisabled());
  await field.fill('Express');
  await field.press('Enter');
  assert.equal(await field.inputValue(), 'Today');
  await previewAction(d, 'Add choice').click();
  await target.selectOption('delivery');
  await field.fill('Collect');
  const list = d.getByRole('list', { name: 'Outgoing choices' });
  await list.getByRole('button').last().focus();
  await key('Shift+ArrowUp');
  assert.deepEqual(await choiceLabels(d), ['Express', 'Collect', 'Today']);
  await previewAction(d, 'Save choices').click();
  assert.equal(await p.locator('[data-wire]').count(), 5);
  await click(p, 'Edit choices');
  assert.deepEqual(await choiceLabels(d), ['Express', 'Collect', 'Today']);
  await previewAction(d, 'Remove choice').click();
  await d.getByText(/Saving will remove 1 connector/).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 5);
  await previewAction(d, 'Save choices').click();
  assert.equal(await p.locator('[data-wire]').count(), 4);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 5);
  await click(p, 'Undo');
  assert.equal(await p.locator('[data-wire]').count(), 4);
  assert.deepEqual(await printPositions(p), before);
});
test('edit choices on a narrow phone keeps targets in view and respects an invalid label', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await choiceSource(p);
  await card(p, 'choice').tap();
  await action(p, 'Edit choices').tap();
  const d = choicesPanel(p),
    field = d.getByLabel('Choice label');
  await field.fill('🚀'.repeat(26));
  await d.getByRole('alert').waitFor();
  await field.press('Control+Enter');
  assert.ok(await d.isVisible());
  await field.fill('In 48 hours');
  await previewAction(d, 'Move choice down').tap();
  assert.ok(
    await d.evaluate((el) =>
      [...el.querySelectorAll('button,input[type=text],select')].every(
        (n) => n.offsetWidth >= 44 && n.offsetHeight >= 44,
      ),
    ),
  );
  await previewAction(d, 'Save choices').tap();
  await d.waitFor({ state: 'detached' });
  await action(p, 'Edit choices').tap();
  assert.deepEqual(await choiceLabels(d), ['Today', 'In 48 hours']);
});
test(
  'edit choices refuses a stale draft and synchronizes one undo without erasing the peer label',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await choiceSource(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'choice').click();
    await click(a, 'Edit choices');
    const d = choicesPanel(a);
    await d.getByLabel('Choice label').fill('Draft only');
    assert.equal(await b.getByText('Draft only', { exact: true }).count(), 0);
    await card(b, 'rush').dblclick();
    await editContent(b).fill('Peer rush');
    await editContent(b).press('Enter');
    await d.getByRole('alert').filter({ hasText: 'The board changed' }).waitFor();
    await previewAction(d, 'Reload choices').click();
    assert.equal(await d.getByLabel('Choice label').inputValue(), 'This week');
    await d.getByLabel('Choice label').fill('Pickup');
    await previewAction(d, 'Move choice down').click();
    await previewAction(d, 'Save choices').click();
    await text(b, 'Pickup').first().waitFor();
    await click(a, 'Undo');
    await text(b, 'This week').first().waitFor();
    assert.equal(await card(b, 'rush').innerText(), 'Peer rush');
  },
);

async function sourceExample(p, legacy = false) {
  const data = JSON.parse(readFileSync('examples/choice-links.foldot', 'utf8'));
  if (legacy) data.relations = data.relations.filter((r) => r.kind !== 'sourceWire');
  const url = p.url();
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'press.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.waitForURL((u) => u.href !== url && u.hash.startsWith('#local='));
  await p.waitForFunction(
    (t) => document.querySelector('input[aria-label="Board name"]')?.value === t,
    data.entities.find((e) => e.type === 'board').properties.title,
  );
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  return data;
}
const sourceButton = (p, caption) => p.locator('[data-kind=button]').filter({ hasText: caption });
const sourcePayload = (file) =>
  JSON.parse(
    Buffer.from(readFileSync(file, 'utf8').split('id="board">')[1].split('</script>')[0], 'base64').toString(
      'utf8',
    ),
  );
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' choice links survive a deferred review, a parallel label swap and an editable offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      const data = await sourceExample(p);
      const linked = data.relations.filter((r) => r.kind === 'sourceWire');
      assert.equal(linked.length, 5);
      const original = await sourceButton(p, 'Rush print').getAttribute('data-shape');
      assert.ok(linked.some((r) => r.from === 'shape:' + original && r.target === 'shape:rush'));
      await card(p, 'review').click();
      await p.keyboard.press('Alt+Shift+t');
      const d = choicesPanel(p),
        field = d.getByLabel('Choice label');
      await field.fill('Rush print');
      await field.press('Enter');
      await field.fill('Standard print');
      await d.getByLabel('Review screens next').uncheck();
      await previewAction(d, 'Save choices').click();
      await d.waitFor({ state: 'detached' });
      await p.keyboard.press('Escape');
      const pending = await save(p, 'pending-choices', 'Editable');
      assert.deepEqual(
        sourcePayload(pending).relations.filter((r) => r.kind === 'sourceWire'),
        linked,
      );
      const q = await page(pending);
      await q.locator('.pr-stage [data-shape]').first().waitFor();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await card(q, 'review').click();
      await q.keyboard.press('Shift+f');
      const review = flowReview(q);
      await review.getByText('2 changes', { exact: true }).waitFor();
      await previewAction(review, 'Apply changes').click();
      await review.waitFor({ state: 'detached' });
      await q.keyboard.press('Escape');
      await q.keyboard.press('Shift+1');
      assert.equal(await sourceButton(q, 'Standard print').getAttribute('data-shape'), original);
      await sourceButton(q, 'Standard print').click();
      await q.keyboard.press('Alt+Shift+k');
      await q.locator('[data-bend=rush]').waitFor({ state: 'attached' });
      assert.equal(await q.getByLabel('Connector label', { exact: true }).inputValue(), 'Standard print');
      await q.keyboard.press('Alt+Shift+k');
      assert.equal(await q.locator('.pr-picked[data-shape]').getAttribute('data-shape'), original);
      await q.keyboard.press('Escape');
      await q.keyboard.press('Shift+1');
      const saved = await save(q, 'linked-copy', 'Editable'),
        copy = await page(saved);
      await copy.locator('.pr-stage [data-shape]').first().waitFor();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await sourceButton(copy, 'Standard print').click();
      await click(copy, 'Go to source connector');
      await copy.locator('[data-bend=rush]').waitFor({ state: 'attached' });
      await copy.keyboard.press('Escape');
      const play = await save(copy, 'linked-play', 'Presentation');
      const slides = JSON.parse(readFileSync(play, 'utf8').split('id="slides">')[1].split('</script>')[0]);
      assert.doesNotMatch(JSON.stringify(slides), /sourceWire|storySlot|sourceNote/);
      const player = await page(play);
      await link(player, /^Review$/);
      await link(player, /^Standard print$/);
      await link(player, /^Restart$/);
      await link(player, /^Review$/);
      await link(player, /^Rush print$/);
      await link(player, /^Restart$/);
    },
  );
test('choice links opt in on an older board, undo in a single step and export a compatible copy', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  const legacy = await sourceExample(p, true);
  const button = sourceButton(p, 'Rush print');
  const before = await save(p, 'unlinked', 'Editable');
  assert.deepEqual(sourcePayload(before), legacy);
  await button.click();
  assert.equal(await action(p, 'Go to source connector').count(), 0);
  await p.keyboard.press('Shift+f');
  const review = flowReview(p),
    bind = review.getByRole('checkbox', { name: 'Link 5 buttons to source connectors' });
  await bind.waitFor();
  assert.ok(!(await bind.isChecked()));
  assert.ok(await previewAction(review, 'Apply changes').isDisabled());
  await bind.check();
  await previewAction(review, 'Apply changes').click();
  await review.waitFor({ state: 'detached' });
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  const after = sourcePayload(await save(p, 'linked', 'Editable'));
  assert.deepEqual(after.entities, legacy.entities);
  assert.equal(after.relations.filter((r) => r.kind === 'sourceWire').length, 5);
  await click(p, 'Export');
  const dl = p.waitForEvent('download');
  await click(p, 'Save without choice links');
  const file = await dl;
  assert.match(file.suggestedFilename(), /-compatible\.foldot$/);
  assert.deepEqual(JSON.parse(readFileSync(await file.path(), 'utf8')), legacy);
  await p.keyboard.press('Escape');
  await click(p, 'Undo');
  assert.deepEqual(sourcePayload(await save(p, 'undone', 'Editable')), legacy);
  await click(p, 'Redo');
  assert.deepEqual(sourcePayload(await save(p, 'restored', 'Editable')), after);
});
test('choice links navigate both ways on a narrow touch surface without changing the document', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  const graph = await sourceExample(p);
  await sourceButton(p, 'Rush print').tap();
  for (const name of ['Go to source connector', 'Go to linked buttons']) {
    const btn = action(p, name);
    const box = await btn.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44);
    await btn.tap();
  }
  assert.equal(await p.locator('.pr-picked[data-shape]').innerText(), 'Rush print');
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 1100, height: 780 });
  assert.deepEqual(sourcePayload(await save(p, 'touched', 'Editable')), graph);
});
test(
  'choice links sync an old board upgrade and survive a second editor reloading the room',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await sourceExample(owner, true);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await sourceButton(b, 'Rush print').click();
    assert.equal(await action(b, 'Go to source connector').count(), 0);
    await card(a, 'review').click();
    await a.keyboard.press('Shift+f');
    const review = flowReview(a);
    await review.getByRole('checkbox', { name: 'Link 5 buttons to source connectors' }).check();
    await previewAction(review, 'Apply changes').click();
    await action(b, 'Go to source connector').waitFor();
    await b.reload();
    await b.getByText('Live', { exact: true }).waitFor();
    await b.keyboard.press('v');
    await b.keyboard.press('Shift+1');
    await sourceButton(b, 'Rush print').click();
    await click(b, 'Go to source connector');
    await b.locator('[data-bend=rush]').waitFor({ state: 'attached' });
    await click(a, 'Undo');
    await action(b, 'Go to linked buttons').waitFor({ state: 'detached' });
    await click(a, 'Redo');
    await action(b, 'Go to linked buttons').waitFor();
  },
);

async function repeatSample(p) {
  const seed = {
    id: 'seed',
    kind: 'rect',
    width: 118,
    height: 96,
    fill: '#007668',
    text: 'Proof',
    ink: '#ffffff',
    size: 20,
    z: 1,
    x: 0,
    y: 0,
    angle: 0,
  };
  const graph = {
    version: 1,
    title: 'Repeat',
    grid: 'plain',
    paper: '#f7f6ed',
    shapes: [seed, { ...seed, id: 'other', text: 'Other', x: 295, y: 220, z: 2, fill: '#7A4B7A' }],
  };
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'repeat.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(graph)),
  });
  await card(p, 'seed').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const repeatDialog = (p) => p.getByRole('dialog', { name: 'Repeat copies' });
const copyPositions = (p) =>
  p
    .locator('[data-kind=rect]')
    .evaluateAll((nodes) =>
      nodes.map((el) => [
        parseFloat(el.style.left),
        parseFloat(el.style.top),
        el.classList.contains('pr-picked'),
      ]),
    );
async function pullCopy(p) {
  const [x, y] = await middleOf(card(p, 'seed'));
  await p.mouse.move(x, y);
  await p.keyboard.down('Alt');
  await p.mouse.down();
  await p.mouse.move(x + 161, y + 22, { steps: 7 });
  await p.locator('[data-kind=rect]').nth(2).waitFor();
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' smart duplicate previews the dragged object, cancels on Escape and repeats the final displacement until selection changes',
    { skip: engine !== chromium && !process.env.COMPAT },
    async (t) => {
      const { page } = await setup(t, engine),
        p = await page(),
        press = (k) => p.keyboard.press(k);
      await repeatSample(p);
      await click(p, 'Actual size');
      await card(p, 'other').click();
      await pullCopy(p);
      assert.deepEqual(await copyPositions(p), [
        [0, 0, true],
        [295, 220, false],
        [161, 22, false],
      ]);
      await press('Escape');
      await p.mouse.up();
      await p.keyboard.up('Alt');
      assert.deepEqual(await copyPositions(p), [
        [0, 0, true],
        [295, 220, false],
      ]);
      await card(p, 'other').click();
      await pullCopy(p);
      await p.mouse.up();
      await p.keyboard.up('Alt');
      await press('Control+d');
      assert.deepEqual((await copyPositions(p)).slice(-2), [
        [161, 22, false],
        [322, 44, true],
      ]);
      await press('Shift+ArrowDown');
      await press('Control+d');
      assert.deepEqual((await copyPositions(p)).at(-1), [483, 86, true]);
      await press('Alt+Shift+m');
      const modal = repeatDialog(p);
      assert.equal(await modal.getByLabel('X offset').inputValue(), '161');
      assert.equal(await modal.getByLabel('Y offset').inputValue(), '32');
      await press('Escape');
      await modal.waitFor({ state: 'hidden' });
      await card(p, 'other').click();
      await press('Control+d');
      assert.deepEqual((await copyPositions(p)).at(-1), [305, 230, true]);
      await press('Control+z');
      assert.deepEqual((await copyPositions(p))[1], [295, 220, true]);
    },
  );
  test(
    engine.name() +
      ' repeat copies validates offsets, restores the grid selection on redo and survives independent offline edits',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page(),
        press = (k) => p.keyboard.press(k);
      await repeatSample(p);
      await card(p, 'seed').click();
      await press('Alt+Shift+m');
      const d = repeatDialog(p),
        field = (name) => d.getByLabel(name, { exact: true }),
        submit = previewAction(d, 'Create copies');
      await field('Copies').waitFor();
      assert.ok(await field('Copies').evaluate((el) => el === document.activeElement));
      await field('Copies').fill('0');
      await d.getByRole('alert').waitFor();
      assert.ok(await submit.isDisabled());
      await field('Copies').fill('2');
      await field('Rotation').fill('15');
      await field('X offset').fill('145');
      await field('X offset').press('Shift+ArrowUp');
      assert.equal(await field('X offset').inputValue(), '155');
      await field('X offset').press('Enter');
      await d.waitFor({ state: 'hidden' });
      const offset = await copyPositions(p);
      assert.deepEqual(offset.slice(-2), [
        [155, 0, false],
        [310, 0, true],
      ]);
      await press('Control+z');
      await press('Control+Shift+z');
      assert.deepEqual(await copyPositions(p), offset);
      await press('Control+z');
      await click(p, 'Repeat copies');
      await previewAction(d, 'Grid').click();
      await field('Copies').fill('5');
      await field('Columns').fill('3');
      await d.getByRole('img').evaluate((i) => i.decode());
      assert.equal((await copyPositions(p)).length, 2);
      await submit.click();
      await d.waitFor({ state: 'hidden' });
      const grid = await copyPositions(p);
      assert.deepEqual(grid, [
        [0, 0, true],
        [295, 220, false],
        [142, 0, true],
        [284, 0, true],
        [0, 120, true],
        [142, 120, true],
        [284, 120, true],
      ]);
      await press('Control+z');
      assert.deepEqual(await copyPositions(p), grid.slice(0, 2));
      await press('Control+Shift+z');
      assert.deepEqual(await copyPositions(p), grid);
      const receiver = await page(await save(p, 'labels', 'Editable'));
      await text(receiver, 'Proof').nth(5).waitFor();
      await receiver.keyboard.press('v');
      await card(receiver, 'seed').dblclick();
      await editContent(receiver).fill('Proof 1');
      await editContent(receiver).press('Enter');
      const copy = await page(await save(receiver, 'edited'));
      await text(copy, 'Proof 1').waitFor();
      assert.equal(await text(copy, 'Proof').count(), 5);
      assert.equal(await text(p, 'Proof').count(), 6);
    },
  );
}
test(
  'repeat copies keeps its preview private and preserves a peer edit across refresh and undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await repeatSample(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'seed').click();
    await click(a, 'Repeat copies');
    const d = repeatDialog(a);
    await d.getByLabel('Copies', { exact: true }).fill('2');
    await d.getByRole('img').evaluate((i) => i.decode());
    assert.equal(await text(b, 'Proof').count(), 1);
    await card(b, 'seed').dblclick();
    await editContent(b).fill('Revised');
    await editContent(b).press('Enter');
    await d.getByRole('alert').filter({ hasText: 'The board changed' }).waitFor();
    await previewAction(d, 'Refresh preview').click();
    await previewAction(d, 'Create copies').click();
    await text(b, 'Revised').nth(2).waitFor();
    await a.keyboard.press('Control+z');
    await text(b, 'Revised').nth(1).waitFor({ state: 'detached' });
    assert.equal(await card(b, 'seed').innerText(), 'Revised');
  },
);

test('repeat copies in touch landscape keeps the toolbar off the label and the first tap only selects', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/label-sheet.foldot');
  const name = card(p, 'name');
  await name.waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await name.tap();
  const toolbar = p.getByRole('toolbar', { name: 'Selection' });
  await toolbar.waitFor();
  const rect = await toolbar.boundingBox(),
    label = await card(p, 'label').boundingBox();
  assert.ok(rect.x >= label.x + label.width || rect.x + rect.width <= label.x);
  assert.equal(await p.locator('[data-shape]').count(), 8);
  await action(p, 'Repeat copies').tap();
  const d = repeatDialog(p);
  await previewAction(d, 'Grid').tap();
  await d.getByLabel('Columns').fill('2');
  await previewAction(d, 'Create copies').tap();
  await d.waitFor({ state: 'hidden' });
  assert.equal(await p.locator('[data-shape]').count(), 32);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-shape]').count(), 8);
});

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' choose next shape while typing commits the label and continues down until the selection changes',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 65000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page(),
        press = (k) => p.keyboard.press(k);
      await oneStep(p);
      const d = stepMenu(p),
        field = editContent(p),
        wires = p.locator('[data-wire]'),
        cells = p.locator('[data-shape]');
      await press('Enter');
      await field.fill('草稿');
      await field.evaluate((el) =>
        el.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            ctrlKey: true,
            shiftKey: true,
            isComposing: true,
            bubbles: true,
          }),
        ),
      );
      assert.equal(await field.inputValue(), '草稿');
      assert.equal(await d.count(), 0);
      await field.press('Shift+Enter');
      assert.ok((await field.inputValue()).includes('\n'));
      await field.fill('草稿');
      await field.press('Control+Shift+Enter');
      await d.waitFor();
      await text(p, '草稿').waitFor();
      assert.equal(await cells.count(), 1);
      assert.equal(await wires.count(), 0);
      await press('Shift+ArrowDown');
      const checked = async (side) =>
        assert.equal(
          await d.getByRole('menuitemradio', { name: 'Create to ' + side }).getAttribute('aria-checked'),
          'true',
        );
      await checked('bottom');
      await press('d');
      await field.waitFor();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await field.fill('评审');
      await field.press('Meta+Shift+Enter');
      await checked('bottom');
      await press('o');
      await field.fill('送印');
      await field.press('Control+Enter');
      await field.fill('发布');
      await field.press('Enter');
      await press('Escape');
      await press('Shift+1');
      assert.equal(await cells.count(), 4);
      assert.equal(await wires.count(), 3);
      const coords = await cells.evaluateAll((ns) =>
        ns.map((n) => [n.dataset.kind, parseFloat(n.style.left), parseFloat(n.style.top)]),
      );
      assert.deepEqual(
        coords.map((c) => c[0]),
        ['rect', 'diamond', 'ellipse', 'ellipse'],
      );
      assert.ok(
        coords.every((c, i) => c[1] === coords[0][1] && (!i || c[2] > coords[i - 1][2])),
        JSON.stringify(coords),
      );
      await cells.first().click();
      await press('Control+Shift+Enter');
      await checked('right');
      await press('Escape');
      await d.waitFor({ state: 'hidden' });
      assert.equal(await cells.count(), 4);
      const reopened = await page(await save(p, 'vertical', 'Editable'));
      await text(reopened, '发布').waitFor();
      assert.equal(await reopened.locator('[data-wire]').count(), 3);
    },
  );
}
test('choose next shape on sticky notes supports four directions and leaves no wires or placeholder on undo', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await oneStep(p);
  await p.keyboard.press('Delete');
  await p.keyboard.press('n');
  await p.mouse.click(640, 355);
  const f = editContent(p),
    notes = p.locator('[data-kind=note]');
  if (!(await f.count())) await p.keyboard.press('Enter');
  await f.fill('First');
  await f.press('Control+Shift+Enter');
  const menu = stepMenu(p);
  await menu.waitFor();
  await menu.getByRole('menuitemradio', { name: 'Create to left' }).click();
  await menu.getByRole('menuitem', { name: 'Sticky note', exact: true }).click();
  await f.fill('Second');
  await f.press('Control+Enter');
  await f.press('Enter');
  assert.equal(await notes.count(), 3);
  const xs = await notes.evaluateAll((ns) => ns.map((n) => parseFloat(n.style.left)));
  assert.ok(xs[0] > xs[1] && xs[1] > xs[2], JSON.stringify(xs));
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await click(p, 'Undo');
  assert.equal(await notes.count(), 2);
  await text(p, 'Second').waitFor();
});

test('choose next shape on a small touch screen keeps both steps clear, restores zoom and edits the approved shape', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await repeatSample(p);
  const seed = card(p, 'seed');
  await seed.tap();
  await action(p, 'Zoom and navigation').tap();
  const zoom = p.getByLabel('Zoom percentage');
  await zoom.fill('200');
  await zoom.press('Enter');
  const start = await seed.boundingBox();
  await action(p, 'Quick create').tap();
  const m = stepMenu(p);
  const ghost = p.locator('.pr-quick-preview');
  for (const side of ['bottom', 'left', 'top', 'right']) {
    await m.getByRole('menuitemradio', { name: 'Create to ' + side }).tap();
    const options = await m.boundingBox();
    for (const el of [seed, ghost]) {
      const r = await el.boundingBox();
      assert.ok(
        r.x >= 11 && r.x + r.width <= 309 && r.y >= 80 && r.y + r.height < options.y,
        JSON.stringify({ r, options }),
      );
    }
    assert.equal(await p.locator('[data-shape]').count(), 2);
  }
  await m.getByRole('menuitem', { name: /^Cancel/ }).tap();
  await m.waitFor({ state: 'hidden' });
  assert.deepEqual(await seed.boundingBox(), start);
  await p.getByText('200%', { exact: true }).waitFor();
  await p.keyboard.press('Control+Shift+Enter');
  await m.getByRole('menuitemradio', { name: 'Create to bottom' }).tap();
  await m.getByRole('menuitem', { name: 'Ellipse', exact: true }).tap();
  const f = editContent(p);
  await f.fill('Team');
  await f.press('Enter');
  assert.equal(await p.locator('[data-wire]').count(), 1);
  // The label and the action that created the empty step have separate history entries.
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-kind=ellipse]').innerText(), '');
  assert.equal(await p.locator('[data-wire]').count(), 1);
  await p.keyboard.press('Control+z');
  await p.locator('[data-kind=ellipse]').waitFor({ state: 'detached' });
  assert.equal(await p.locator('[data-wire]').count(), 0);
});
test(
  'choose next shape shares the text but keeps the choice private until confirmed',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      host = await page();
    await oneStep(host);
    await click(host, 'Share');
    const url = await host.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.locator('[data-kind=rect]').dblclick();
    const field = editContent(a);
    await field.fill('Checked');
    await field.press('Control+Shift+Enter');
    await stepMenu(a).waitFor();
    await a.keyboard.press('Shift+ArrowDown');
    await text(b, 'Checked').waitFor();
    assert.equal(await b.locator('[data-wire],.pr-quick-preview').count(), 0);
    await a.keyboard.press('o');
    await b.locator('[data-kind=ellipse]').waitFor();
    await field.press('Enter');
    assert.equal(await b.locator('[data-wire]').count(), 1);
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=ellipse]').waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-wire]').count(), 0);
    await text(b, 'Checked').waitFor();
  },
);

const quickLabel = (p) => p.getByLabel('New connector label', { exact: true });
async function openBranch(p) {
  await oneStep(p);
  await p.keyboard.press('Control+Shift+Enter');
  await stepMenu(p).waitFor();
}
async function labelBranch(p, label, shortcut) {
  const f = quickLabel(p);
  await p.keyboard.press('l');
  assert.ok(await f.evaluate((el) => el === document.activeElement));
  await f.fill(label);
  await f.press('Enter');
  await p.keyboard.press(shortcut);
  await editContent(p).waitFor();
}

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' named branches attach to one source while typing and survive offline playback and editing',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      const key = (k) => p.keyboard.press(k),
        edit = editContent(p);
      await openBranch(p);
      await labelBranch(p, '  Yes  ', 'r');
      await edit.fill('Print');
      await edit.press('Control+Alt+Enter');
      await stepMenu(p).waitFor();
      await text(p, 'Print').waitFor();
      assert.equal(await quickLabel(p).inputValue(), '');
      await labelBranch(p, 'No', 'o');
      await edit.fill('Revise');
      await edit.press('Enter');
      await key('Escape');
      await key('Shift+1');
      const file = await save(p, 'two-choices', 'Editable');
      const raw = sourcePayload(file),
        rels = raw.relations.filter((r) => r.kind === 'from');
      assert.equal(rels.length, 2);
      assert.equal(rels[0].target, rels[1].target);
      assert.deepEqual(
        raw.entities.filter((s) => s.type === 'wire').map((s) => s.properties.text),
        ['Yes', 'No'],
      );
      const next = await page(file);
      await next.keyboard.press('v');
      await next.keyboard.press('Shift+1');
      await next.locator('[data-kind=rect]').filter({ hasText: 'Print' }).click();
      await click(next, 'Add sibling branch');
      await stepMenu(next).waitFor();
      await quickLabel(next).fill('Unconfirmed');
      await next.keyboard.press('Escape');
      await stepMenu(next).waitFor({ state: 'hidden' });
      assert.equal(await next.locator('.pr-picked').innerText(), 'Print');
      await next.keyboard.press('Control+Alt+Enter');
      assert.equal(await quickLabel(next).inputValue(), '');
      await next.keyboard.press('Escape');
      assert.equal(await next.locator('.pr-picked').innerText(), 'Print');
      assert.equal(await next.locator('[data-wire]').count(), 2);
      await next.locator('[data-kind=rect]').filter({ hasText: 'Review brief' }).click();
      await next.keyboard.press('Alt+Shift+p');
      const plan = next.getByRole('dialog', { name: 'Prototype from flow' });
      await previewAction(plan, 'Create screens').click();
      await next.locator('.pr-stage .pr-frame').nth(2).waitFor();
      await next.keyboard.press('Escape');
      const editable = await save(next, 'branches', 'Editable');
      const complete = sourcePayload(editable);
      assert.equal(complete.relations.filter((r) => r.kind === 'sourceWire').length, 2);
      assert.ok(!JSON.stringify(complete).includes('Unconfirmed'));
      const play = await page(await save(next, 'preview', 'Presentation'));
      for (const [btn, name] of [
        ['Yes', 'Print'],
        ['No', 'Revise'],
      ]) {
        await play.locator('.pr-play').getByRole('button', { name: btn, exact: true }).click();
        await play.locator('.pr-play').getByText(name, { exact: true }).waitFor();
        await play.locator('.pr-play').getByRole('button', { name: 'Restart', exact: true }).click();
      }
    },
  );
}
test('named branches preserve composition, reject long labels, keep text across direction changes and undo once', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openBranch(p);
  const f = quickLabel(p);
  await f.fill('中文');
  await f.evaluate((el) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })),
  );
  assert.ok(await f.evaluate((el) => el === document.activeElement));
  await f.fill('😀'.repeat(26));
  await p.getByRole('alert').filter({ hasText: '25 characters' }).waitFor();
  await stepMenu(p).getByRole('menuitem', { name: 'Ellipse', exact: true }).click();
  assert.equal(await p.locator('[data-shape]').count(), 1);
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await f.fill('同意  送印');
  await f.press('Enter');
  await p.keyboard.press('Shift+ArrowDown');
  assert.equal(await p.locator('[data-quick-label]').textContent(), '同意 送印');
  await p.keyboard.press('o');
  await editContent(p).press('Enter');
  assert.equal(await p.locator('[data-wire-label]').textContent(), '同意 送印');
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  assert.equal(await p.locator('[data-shape]').count(), 1);
  await p.keyboard.press('Control+Shift+z');
  await p.locator('[data-wire-label]').filter({ hasText: '同意 送印' }).waitFor();
});
test('named branches on a short touch screen stay clear of the view toolbar and connect sticky notes only on request', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'step.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        title: 'Steps',
        shapes: [
          {
            id: 'start',
            kind: 'note',
            x: 0,
            y: 0,
            width: 142,
            height: 110,
            angle: 0,
            fill: '#ffdc88',
            ink: '#102339',
            size: 18,
            text: 'Proof',
            z: 1,
          },
        ],
      }),
    ),
  });
  const seed = card(p, 'start');
  await seed.waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await seed.tap();
  await action(p, 'Quick create').tap();
  const m = stepMenu(p),
    input = quickLabel(p);
  await input.tap();
  await input.fill('Approved');
  await p.locator('[data-quick-label]').waitFor();
  const rect = await p.locator('[data-next-shape]').boundingBox();
  const zoom = await p.getByRole('toolbar', { name: 'View controls' }).boundingBox();
  assert.ok(rect.y + rect.height <= zoom.y, JSON.stringify({ rect, zoom }));
  const small = await m.evaluate((el) =>
    [...el.querySelectorAll('button')]
      .filter((btn) => btn.offsetWidth < 44 || btn.offsetHeight < 44)
      .map((btn) => btn.title),
  );
  assert.deepEqual(small, []);
  await m.getByRole('menuitem', { name: 'Sticky note', exact: true }).tap();
  await editContent(p).press('Enter');
  assert.equal(await p.locator('[data-kind=note]').count(), 2);
  assert.equal(await p.locator('[data-wire-label]').textContent(), 'Approved');
});
test(
  'named branches reject a peer deleting the original wire and keep the pending label private',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openBranch(owner);
    await labelBranch(owner, 'Approve', 'r');
    await editContent(owner).fill('Print');
    await editContent(owner).press('Enter');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.locator('[data-kind=rect]').filter({ hasText: 'Print' }).click();
    await a.keyboard.press('Control+Alt+Enter');
    await quickLabel(a).fill('Draft only');
    await a.locator('[data-quick-label]').waitFor();
    assert.equal(await b.getByText('Draft only').count(), 0);
    await b.locator('[data-wire-label]').click();
    await b.keyboard.press('Delete');
    await a.locator('[data-wire]').waitFor({ state: 'detached' });
    await quickLabel(a).press('Enter');
    await a.keyboard.press('o');
    await a.getByText('The incoming connection changed. Choose the branch again.').waitFor();
    for (const p of [a, b]) {
      assert.equal(await p.locator('[data-shape]').count(), 2);
      assert.equal(await p.locator('[data-wire]').count(), 0);
    }
  },
);

const labelDialog = (p) => p.getByRole('dialog', { name: 'Arrange labels' });
const captionAt = (p, id) => p.locator('[data-wire-label="' + id + '"]');
const labelPoint = (locator) =>
  locator.evaluate((n) => [Number(n.getAttribute('x')), Number(n.getAttribute('y'))]);
async function openMuseum(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/museum-arrivals.foldot');
  await captionAt(p, 'orange').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' arrange labels separates crossing captions, preserves routes and reopens an editable file offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openMuseum(p);
      const pos = () => Promise.all(['blue', 'orange'].map((id) => labelPoint(captionAt(p, id))));
      const paths = () =>
        p.locator('[data-wire]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d')));
      const before = await pos(),
        curves = await paths();
      assert.ok(Math.abs(before[0][1] - before[1][1]) < 0.001);
      const press = (k) => p.keyboard.press(k);
      await press('Alt+Shift+y');
      const d = labelDialog(p),
        btn = (name) => previewAction(d, name);
      await d.getByText('2 of 2 to move').waitFor();
      const picture = async () =>
        d.getByRole('img').evaluate(async (img) => {
          await img.decode();
          return img.src;
        });
      const proposed = await picture();
      await btn('Before').click();
      assert.notEqual(await picture(), proposed);
      await btn('After').click();
      assert.equal(await picture(), proposed);
      await btn('Show full flow').click();
      assert.notEqual(await picture(), proposed);
      await btn('Start').click();
      assert.ok((await d.getByRole('group', { name: 'Position changes' }).innerText()).includes('25%'));
      await press('Escape');
      await d.waitFor({ state: 'hidden' });
      assert.deepEqual(await pos(), before);
      await press('Alt+Shift+y');
      await btn('Apply positions').click();
      await d.waitFor({ state: 'hidden' });
      const after = await pos();
      assert.ok(Math.abs(after[0][1] - after[1][1]) > 28);
      assert.deepEqual(await paths(), curves);
      await press('Control+z');
      assert.deepEqual(await pos(), before);
      await press('Control+Shift+z');
      assert.deepEqual(await pos(), after);
      const offline = await save(p, 'museum', 'Editable');
      const original = JSON.parse(readFileSync('examples/museum-arrivals.foldot', 'utf8'));
      const graph = sourcePayload(offline);
      for (const id of ['blue', 'orange']) {
        const item = graph.entities.find((e) => e.id === 'shape:' + id);
        assert.ok(item.properties.labelPercent > 5 && item.properties.labelPercent < 50);
        delete item.properties.labelPercent;
      }
      assert.deepEqual(graph, original);
      const q = await page(offline);
      for (const [i, id] of ['blue', 'orange'].entries())
        assert.deepEqual(await labelPoint(captionAt(q, id)), after[i]);
      const pending = q.waitForEvent('download', { timeout: 15000 });
      await click(q, 'Export');
      await click(q, 'Export SVG');
      const svg = readFileSync(await (await pending).path(), 'utf8');
      for (const path of curves) assert.ok(svg.includes('d="' + path + '"'));
      for (const [x, y] of after) assert.ok(svg.includes('x="' + x + '" y="' + y + '"'));
    },
  );
}
test('arrange labels on touch keeps selection scope, respects custom positions and returns focus to the toolbar', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openMuseum(p);
  const orange = captionAt(p, 'orange'),
    blue = captionAt(p, 'blue'),
    before = await labelPoint(blue);
  await orange.tap();
  const open = action(p, 'Arrange labels');
  await open.tap();
  const d = labelDialog(p),
    btn = (name) => previewAction(d, name);
  await d.getByText('1 of 1 to move').waitFor();
  assert.equal(await btn('Selection').getAttribute('aria-pressed'), 'true');
  await btn('This page').tap();
  await d.getByText('2 of 2 to move').waitFor();
  await btn('Selection').tap();
  await btn('End').tap();
  await btn('Apply positions').tap();
  await d.waitFor({ state: 'hidden' });
  assert.deepEqual(await labelPoint(blue), before);
  const placed = await labelPoint(orange);
  assert.ok(placed[0] > before[0]);
  await open.tap();
  await btn('Start').tap();
  assert.ok(await btn('Apply positions').isDisabled());
  await d.getByLabel('Include positioned labels').tap();
  assert.ok(await btn('Apply positions').isEnabled());
  await btn('Cancel').tap();
  await d.waitFor({ state: 'hidden' });
  assert.ok(await open.evaluate((el) => el === document.activeElement));
  assert.deepEqual(await labelPoint(orange), placed);
  await open.tap();
  await btn('Start').tap();
  await d.getByLabel('Include positioned labels').tap();
  await btn('Apply positions').tap();
  await d.waitFor({ state: 'hidden' });
  assert.ok((await labelPoint(orange))[0] < before[0]);
});
test(
  'arrange labels keeps previews private and refreshes after a peer edit without losing it on undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      host = await page();
    await openMuseum(host);
    await click(host, 'Share');
    const url = await host.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const peer = captionAt(b, 'blue'),
      before = await labelPoint(peer);
    await a.keyboard.press('Alt+Shift+y');
    const d = labelDialog(a);
    await d.getByText('2 of 2 to move').waitFor();
    assert.deepEqual(await labelPoint(peer), before);
    await card(b, 'school').dblclick();
    await editContent(b).fill('Classes');
    await editContent(b).press('Enter');
    await d.getByRole('alert').filter({ hasText: 'The board changed' }).waitFor();
    await previewAction(d, 'Refresh preview').click();
    await previewAction(d, 'Apply positions').click();
    await b.waitForFunction(
      (x) => Number(document.querySelector('[data-wire-label=blue]').getAttribute('x')) !== x,
      before[0],
    );
    await a.keyboard.press('Control+z');
    await b.waitForFunction(
      (x) => Number(document.querySelector('[data-wire-label=blue]').getAttribute('x')) === x,
      before[0],
    );
    assert.equal(await card(b, 'school').innerText(), 'Classes');
  },
);

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' arrange labels includes long captions in fit view, SVG and PNG without changing their text',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 70000 },
    async (t) => {
      const { page } = await setup(t, engine);
      const p = await page(undefined, true);
      const caption = 'Use the accessible entrance on the east side';
      const a = {
        kind: 'ellipse',
        id: 'a',
        text: 'Meet',
        fill: '#7DE8D2',
        ink: '#102339',
        size: 18,
        x: 50,
        y: 0,
        width: 92,
        height: 72,
        angle: 0,
        z: 1,
      };
      const wire = {
        ...a,
        id: 'entry',
        kind: 'wire',
        text: caption,
        from: 'a',
        to: 'b',
        width: 1,
        height: 1,
        z: 3,
      };
      const board = {
        version: 1,
        title: 'Arrival',
        grid: 'plain',
        shapes: [a, { ...a, id: 'b', y: 330, z: 2, text: 'Venue' }, wire],
      };
      await p.locator('input[accept*=".foldot,"]').setInputFiles({
        name: 'museum.foldot',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(board)),
      });
      const label = captionAt(p, 'entry');
      await label.waitFor();
      await p.evaluate(() => document.fonts.ready);
      await p.locator('.pr-root').focus();
      await p.keyboard.press('Shift+1');
      assert.ok(
        await label.evaluate((el) => {
          const b = el.getBoundingClientRect();
          return b.left >= 12 && b.right <= innerWidth - 12;
        }),
      );
      const exported = async (name) => {
        await action(p, 'Export').tap();
        const [download] = await Promise.all([
          p.waitForEvent('download', { timeout: 15000 }),
          action(p, name).tap(),
        ]);
        const bytes = readFileSync(await download.path());
        await p.keyboard.press('Escape');
        return bytes;
      };
      const svg = (await exported('Export SVG')).toString('utf8');
      assert.ok(svg.includes('>' + caption + '</text>'));
      const [left, top, width, height] = svg
        .match(/viewBox="([^"]+)"/)[1]
        .split(' ')
        .map(Number);
      assert.ok(left < 0 && width > 300 && left + width > 250);
      const pixels = await exported('Export PNG');
      const rendered = await p.evaluate(
        async ({ encoded, captionY }) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + encoded;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image, 0, 0);
          const row = ctx.getImageData(0, Math.round(image.height * captionY), image.width, 1).data;
          const ink = [];
          for (let i = 0; i < row.length; i += 4) if (row[i + 3]) ink.push(i / 4);
          return [ink[0], ink.at(-1), image.width];
        },
        { encoded: pixels.toString('base64'), captionY: ((await labelPoint(label))[1] - top) / height },
      );
      assert.ok(
        rendered[0] > 0 && rendered[1] < rendered[2] - 1 && rendered[1] - rendered[0] > rendered[2] * 0.5,
        JSON.stringify(rendered),
      );
    },
  );
}

test('arrange labels warns when the gap cannot fit a single caption and leaves the graph intact', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  const board = JSON.parse(readFileSync('examples/museum-arrivals.foldot', 'utf8'));
  for (const e of board.entities) {
    if (e.type === 'rect' && e.properties.x > 500) e.properties.x = 283;
    if (e.type === 'wire') e.properties.text = 'No space for this long branch label';
  }
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'short.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(board)),
    });
  await captionAt(p, 'blue').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('Alt+Shift+y');
  const d = labelDialog(p);
  await d.getByText(/still overlap/).waitFor();
  assert.ok(await previewAction(d, 'Apply positions').isDisabled());
  await previewAction(d, 'Cancel').click();
  assert.deepEqual(sourcePayload(await save(p, 'unchanged', 'Editable')), board);
});

const alignReference = (p) => p.getByLabel('Align to', { exact: true });
const alignPoints = (p) =>
  p
    .locator('.pr-stage [data-shape]')
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((n) => [n.dataset.shape, [parseFloat(n.style.left), parseFloat(n.style.top)]]),
      ),
    );
async function studioSelection(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/align-key.foldot');
  await card(p, 'b').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await p.keyboard.press('Control+a');
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' key alignment keeps the reference fixed, changes only coordinates and survives an editable handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 70000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await studioSelection(p);
      const key = (s) => p.keyboard.press(s),
        ref = alignReference(p);
      const before = await alignPoints(p);
      await key('Alt+Shift+v');
      await ref.waitFor();
      assert.equal(await ref.inputValue(), 'selection');
      await card(p, 'b').click();
      assert.equal(await ref.inputValue(), 'key:b');
      assert.equal(await p.locator('[data-align-key]').count(), 1);
      assert.deepEqual(await alignPoints(p), before);
      await key('Alt+v');
      const aligned = { a: [0, 113], b: [310, 87], c: [665, 119] };
      assert.deepEqual(await alignPoints(p), aligned);
      await key('Control+z');
      assert.deepEqual(await alignPoints(p), before);
      await key('Control+Shift+z');
      assert.deepEqual(await alignPoints(p), aligned);
      await click(p, 'Finish aligning');
      assert.equal(await p.locator('[data-align-key]').count(), 0);
      const file = await save(p, 'aligned', 'Editable');
      const data = sourcePayload(file),
        expected = JSON.parse(readFileSync('examples/align-key.foldot', 'utf8'));
      for (const id of ['a', 'c'])
        expected.entities.find((s) => s.id === 'shape:' + id).properties.y = aligned[id][1];
      assert.deepEqual(data, expected);
      const next = await page(file);
      await card(next, 'a').waitFor();
      assert.deepEqual(await alignPoints(next), aligned);
      assert.equal(await next.locator('[data-wire]').count(), 2);
      await next.locator('.pr-root').focus();
      await next.keyboard.press('v');
      await next.keyboard.press('Control+a');
      await next.keyboard.press('Alt+Shift+v');
      assert.equal(await alignReference(next).inputValue(), 'selection');
      await next.keyboard.press('Escape');
      await alignReference(next).waitFor({ state: 'hidden' });
      await next.keyboard.press('Alt+w');
      assert.deepEqual(await alignPoints(next), { a: [0, 87], b: [310, 87], c: [665, 87] });
    },
  );
}
test('key alignment on a short phone and landscape leaves all six controls clear and keeps the original zoom', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await studioSelection(p);
  const stage = p.locator('.pr-world');
  const transform = () => stage.evaluate((n) => n.style.transform);
  const view = await transform();
  await action(p, 'Alignment tools').tap();
  const bar = p.getByRole('group', { name: 'Alignment', exact: true });
  await bar.waitFor();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(
      (w) => document.querySelector('.pr-align-dock')?.hasAttribute('data-side') === w > 680,
      width,
    );
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const issue = await bar.evaluate((el) =>
      [...el.querySelectorAll('button,select')]
        .filter((node) => {
          const rect = node.getBoundingClientRect();
          return (
            node.offsetWidth < 44 ||
            node.offsetHeight < 44 ||
            rect.left < 0 ||
            rect.right > innerWidth ||
            rect.top < 0 ||
            rect.bottom > innerHeight ||
            !node.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
          );
        })
        .map((n) => n.getAttribute('aria-label')),
    );
    assert.deepEqual(issue, []);
    assert.equal(await bar.getByRole('button').count(), 7);
    const rect = await bar.boundingBox();
    for (const id of ['a', 'b', 'c']) {
      const item = await card(p, id).boundingBox();
      assert.ok(
        rect.y + rect.height <= item.y || item.x + item.width <= rect.x,
        JSON.stringify({ item, rect }),
      );
    }
  }
  await alignReference(p).selectOption('key:b');
  await action(p, 'Align vertical centers').tap();
  assert.deepEqual(await alignPoints(p), { a: [0, 113], b: [310, 87], c: [665, 119] });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForFunction(() => !document.querySelector('.pr-align-dock')?.hasAttribute('data-side'));
  await action(p, 'Finish aligning').tap();
  await bar.waitFor({ state: 'hidden' });
  assert.equal((await transform()).split(' ')[0], view.split(' ')[0]);
});
test('key alignment to a parent frame moves a selection together and aligns one child from the keyboard', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const frame = {
    id: 'frame',
    kind: 'frame',
    width: 710,
    height: 470,
    x: 120,
    y: 95,
    angle: 0,
    fill: '#ffffff',
    text: 'Poster',
    ink: '#122339',
    size: 18,
    z: 1,
  };
  const first = {
    ...frame,
    id: 'one',
    kind: 'rect',
    parent: frame.id,
    x: 120,
    y: 60,
    width: 136,
    height: 90,
    text: 'One',
    fill: '#A6E8CA',
    z: 2,
  };
  const other = { ...first, id: 'two', x: 322, y: 207, width: 108, height: 56, text: 'Two', z: 3 };
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'poster.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Poster', shapes: [frame, first, other] })),
    });
  await card(p, 'two').waitFor();
  const press = (k) => p.keyboard.press(k);
  await p.locator('.pr-root').focus();
  await press('v');
  await press('Shift+1');
  await card(p, 'one').click();
  await press('Alt+h');
  assert.deepEqual((await alignPoints(p)).one, [407, 155]);
  await press('Control+z');
  await card(p, 'two').click({ modifiers: ['Shift'] });
  await click(p, 'Alignment tools');
  await alignReference(p).selectOption('parent');
  await click(p, 'Align bottom');
  assert.deepEqual(await alignPoints(p), { frame: [120, 95], one: [240, 362], two: [442, 509] });
  await press('Control+z');
  assert.deepEqual(await alignPoints(p), { frame: [120, 95], one: [240, 155], two: [442, 302] });
});
test(
  'key alignment keeps the choice private, respects a peer label and closes on a remote lock',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await studioSelection(owner);
    await owner.keyboard.press('Escape');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.keyboard.press('Control+a');
    await a.keyboard.press('Alt+Shift+v');
    await card(a, 'b').click();
    assert.equal(await alignReference(a).inputValue(), 'key:b');
    assert.equal(await b.locator('[data-align-key]').count(), 0);
    await card(b, 'b').dblclick();
    await editContent(b).fill('Reviewed');
    await editContent(b).press('Enter');
    await text(a, 'Reviewed').waitFor();
    await a.keyboard.press('Alt+v');
    await b.waitForFunction(() => document.querySelector('[data-shape=a]').style.top === '113px');
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=a]').style.top === '0px');
    assert.equal(await card(b, 'b').innerText(), 'Reviewed');
    await card(b, 'b').click();
    await click(b, 'Lock');
    await alignReference(a).waitFor({ state: 'hidden' });
    assert.equal(await a.locator('[data-align-key]').count(), 0);
    assert.deepEqual(await alignPoints(a), await alignPoints(b));
  },
);

const sizePanel = (p) => p.getByRole('dialog', { name: 'Match size' });
const sizeBoxes = (p) =>
  p
    .locator('.pr-stage [data-shape]')
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((n) => [
          n.dataset.shape,
          ['left', 'top', 'width', 'height'].map((k) => parseFloat(n.style[k])),
        ]),
      ),
    );
async function openSizeBoard(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/match-size.foldot');
  await card(p, 'draft').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await p.keyboard.press('Control+a');
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' match size borrows the alignment key and preserves gaps and connectors across undo and an offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page(),
        press = (k) => p.keyboard.press(k);
      await openSizeBoard(p);
      const before = await sizeBoxes(p);
      await press('Alt+Shift+v');
      await alignReference(p).waitFor();
      await card(p, 'proof').click();
      assert.equal(await alignReference(p).inputValue(), 'key:proof');
      await press('Alt+Shift+q');
      const d = sizePanel(p),
        btn = (name) => previewAction(d, name),
        ref = d.getByLabel('Match to');
      await d.waitFor();
      assert.ok(await ref.evaluate((n) => n === document.activeElement));
      assert.equal(await ref.inputValue(), 'key:proof');
      assert.ok(await d.getByLabel('Keep gaps').isChecked());
      assert.equal(await d.getByLabel('Width', { exact: true }).inputValue(), '296');
      const picture = () =>
        d.getByRole('img').evaluate(async (img) => {
          await img.decode();
          return img.src;
        });
      const proposed = await picture();
      await btn('Before').click();
      assert.notEqual(await picture(), proposed);
      await btn('After').click();
      assert.equal(await picture(), proposed);
      assert.deepEqual(await sizeBoxes(p), before);
      await btn('Apply sizes').click();
      await d.waitFor({ state: 'hidden' });
      const expected = { draft: [-20, 157, 296, 182], proof: before.proof, press: [804, 157, 296, 182] };
      assert.deepEqual(await sizeBoxes(p), expected);
      assert.equal(await alignReference(p).inputValue(), 'key:proof');
      await press('Control+z');
      assert.deepEqual(await sizeBoxes(p), before);
      await press('Control+Shift+z');
      assert.deepEqual(await sizeBoxes(p), expected);
      await press('Escape');
      await press('Escape');
      const file = await save(p, 'same-size', 'Editable');
      const graph = sourcePayload(file),
        orig = JSON.parse(readFileSync('examples/match-size.foldot', 'utf8'));
      assert.deepEqual(graph.relations, orig.relations);
      for (const e of orig.entities.filter((e) => e.type === 'rect')) {
        const [x, y, width, height] = expected[e.id.slice(6)];
        Object.assign(e.properties, { x, y, width, height });
      }
      assert.deepEqual(graph, orig);
      const q = await page(file);
      await card(q, 'press').waitFor();
      assert.deepEqual(await sizeBoxes(q), expected);
      assert.equal(await q.locator('[data-wire]').count(), 2);
      await click(q, 'Export');
      const [dl] = await Promise.all([
        q.waitForEvent('download', { timeout: 15000 }),
        click(q, 'Export SVG'),
      ]);
      const svg = readFileSync(await dl.path(), 'utf8');
      for (const text of ['Draft', 'Proof', 'Print', 'Check', 'Approve']) assert.ok(svg.includes(text));
    },
  );
}
test('match size accepts exact fields, validates bad input, warns before overlap, and cancels without writing', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openSizeBoard(p);
  const before = await sizeBoxes(p);
  const d = sizePanel(p),
    btn = (name) => previewAction(d, name),
    width = d.getByLabel('Width', { exact: true });
  await click(p, 'Match size');
  await width.fill('0');
  await d.getByRole('alert').waitFor();
  assert.ok(await btn('Apply sizes').isDisabled());
  await width.fill('490');
  await width.press('Shift+ArrowUp');
  assert.equal(await width.inputValue(), '500');
  assert.equal(await d.getByLabel('Match to').inputValue(), 'custom');
  await d.getByLabel('Keep gaps').uncheck();
  await d.getByText('This size creates a new overlap.').waitFor();
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'hidden' });
  assert.deepEqual(await sizeBoxes(p), before);
  assert.ok(await action(p, 'Match size').evaluate((el) => document.activeElement === el));
  await click(p, 'Match size');
  await btn('Width').click();
  await width.fill('200.5');
  await d.getByLabel('Keep gaps').uncheck();
  await width.press('Enter');
  await d.waitFor({ state: 'hidden' });
  const updated = await sizeBoxes(p);
  for (const [id, [x, y, w, h]] of Object.entries(before)) {
    assert.deepEqual(updated[id], [x + (w - 200.5) / 2, y, 200.5, h]);
  }
});
test('match size on narrow touch screens shows a proportional preview and preserves the key object', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openSizeBoard(p);
  await action(p, 'Match size').tap();
  const d = sizePanel(p);
  await d.getByLabel('Match to').selectOption('key:proof');
  await previewAction(d, 'Width').tap();
  await d.getByLabel('Keep proportions').tap();
  assert.ok(await d.getByLabel('Keep proportions').isChecked());
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const geometry = await d.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const body = el.querySelector('.pr-step-body');
      const small = [
        ...el.querySelectorAll('button,select,input[type=number],label:has(input[type=checkbox])'),
      ]
        .filter((c) => c.offsetWidth < 44 || c.offsetHeight < 44)
        .map((c) => c.getAttribute('aria-label') || c.innerText);
      return [rect.x, rect.y, rect.right, rect.bottom, body.scrollWidth - body.clientWidth, small];
    });
    assert.ok(
      geometry[0] >= 0 &&
        geometry[1] >= 0 &&
        geometry[2] <= width &&
        geometry[3] <= height &&
        geometry[4] <= 0,
      JSON.stringify(geometry),
    );
    assert.deepEqual(geometry[5], []);
  }
  await previewAction(d, 'Apply sizes').tap();
  await d.waitFor({ state: 'hidden' });
  const sizes = await sizeBoxes(p);
  assert.deepEqual(sizes.proof, [392, 157, 296, 182]);
  assert.equal(sizes.draft[2], 296);
  assert.ok(Math.abs(sizes.draft[3] - (124 * 296) / 216) < 0.01);
  assert.ok(Math.abs(sizes.press[3] - (144 * 296) / 196) < 0.01);
});
test(
  'match size keeps the preview private, rejects stale proposals and undoes only local changes',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openSizeBoard(owner);
    await owner.keyboard.press('Escape');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await sizeBoxes(b);
    await a.keyboard.press('Control+a');
    await a.keyboard.press('Alt+Shift+q');
    const d = sizePanel(a);
    await d.getByLabel('Match to').selectOption('key:proof');
    await d.getByRole('img').evaluate((img) => img.decode());
    assert.deepEqual(await sizeBoxes(b), before);
    await card(b, 'proof').dblclick();
    await editContent(b).fill('Signed off');
    await editContent(b).press('Enter');
    await d.getByRole('alert').filter({ hasText: 'The board changed' }).waitFor();
    assert.deepEqual(await sizeBoxes(b), before);
    await previewAction(d, 'Refresh preview').click();
    await previewAction(d, 'Apply sizes').click();
    await b.waitForFunction(() => document.querySelector('[data-shape=draft]').style.width === '296px');
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=draft]').style.width === '216px');
    assert.equal(await card(b, 'proof').innerText(), 'Signed off');
    assert.deepEqual(await sizeBoxes(b), before);
  },
);

async function harborLayers(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/harbor-signals.foldot');
  await card(p, 'morning-dot0').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await p.keyboard.press('Alt+o');
  await p.getByLabel('Search layers').fill('ellipse');
}
const namePanel = (p) => p.getByRole('dialog', { name: 'Rename layers' });
const nameRow = (p, id) => p.locator('[data-layer-key="' + id + '"]');
async function renameSignals(p) {
  const search = p.getByLabel('Search layers');
  await search.press('Alt+Shift+x');
  const d = namePanel(p);
  await d.getByLabel('Name pattern').fill('Private motion {nn}');
  await d.getByText('0 → 0 matches').waitFor();
  await d.getByLabel('Restart per frame').check();
  await d.getByText('0 → 3 matches').waitFor();
  await previewAction(d, 'Apply names').click();
  await d.waitFor({ state: 'hidden' });
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' rename layers numbers search results per frame and animates without leaking names into offline playback',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await harborLayers(p);
      await renameSignals(p);
      const q = p.getByLabel('Search layers');
      await q.fill('Private motion');
      assert.equal(await p.locator('.pr-layer-name').count(), 8);
      for (const id of ['morning', 'evening'])
        for (let i = 0; i < 3; i++)
          assert.equal(await nameRow(p, id + '-dot' + i).innerText(), 'Private motion 0' + (i + 1));
      await q.press('Escape');
      await p.keyboard.press('Control+z');
      const original = JSON.parse(readFileSync('examples/harbor-signals.foldot', 'utf8'));
      assert.deepEqual(sourcePayload(await save(p, 'before-renaming', 'Editable')), original);
      await p.keyboard.press('Control+Shift+z');
      const source = await save(p, 'author-labels', 'Editable');
      const graph = sourcePayload(source);
      for (const item of original.entities.filter((e) => e.type === 'ellipse'))
        item.properties.name = 'Private motion 0' + (Number(item.id.at(-1)) + 1);
      assert.deepEqual(graph, original);
      const edit = await page(source);
      await card(edit, 'morning-dot0').waitFor();
      const show = await save(edit, 'author-play', 'Presentation');
      const payload = JSON.parse(readFileSync(show, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(payload), /Private motion|morning-dot|evening-dot/);
      assert.equal(Object.keys(payload.layerKeys).length, 6);
      assert.equal(new Set(Object.values(payload.layerKeys)).size, 3);
      const player = await page(show);
      await player.emulateMedia({ reducedMotion: 'no-preference' });
      await freezePlayback(player);
      const dots = player.locator('[data-active-screen] .pr-ellipse');
      const before = await dots.first().boundingBox();
      await player.getByRole('button', { name: /See evening/ }).click();
      // Unmatched titles and buttons must never render on top of one another.
      const opacity = (side) =>
        player
          .locator('[' + side + '] :is(.pr-text,.pr-button)')
          .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
      await animateTime(player, 210);
      assert.deepEqual(await opacity('data-active-screen'), [0, 0, 0]);
      assert.ok((await opacity('data-leaving')).every((v) => v > 0));
      await animateTime(player, 640);
      assert.deepEqual(await opacity('data-leaving'), [0, 0, 0]);
      assert.ok((await opacity('data-active-screen')).every((v) => v > 0));
      await animateTime(player, 425);
      assert.deepEqual(
        await dots.evaluateAll((ns) =>
          ns.map((n) => n.getAnimations().map((a) => a.effect.getTiming().duration)),
        ),
        [[850], [850], [850]],
      );
      const mid = await dots.first().boundingBox();
      await finishMotion(player);
      const end = await dots.first().boundingBox();
      assert.ok(before.width > mid.width && mid.width > end.width);
      await player.getByRole('button', { name: /Back to morning/ }).click();
      await finishMotion(player);
      await player.getByRole('button', { name: /See evening/ }).waitFor();
    },
  );
}
test('rename layers flags lost matches, supports literal replacement and guards empty, long and composing drafts', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await harborLayers(p);
  await renameSignals(p);
  const q = p.getByLabel('Search layers');
  await q.fill('Private motion');
  await click(p, 'Rename matches (6)');
  const d = namePanel(p),
    pattern = d.getByLabel('Name pattern');
  await pattern.fill('x'.repeat(161));
  await d.getByRole('alert').waitFor();
  assert.ok(await previewAction(d, 'Apply names').isDisabled());
  await pattern.fill('Shared');
  await d.getByText(/You will lose 3 existing animation matches/).waitFor();
  await previewAction(d, 'Rename anyway').waitFor();
  await pattern.evaluate((el) =>
    el.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, bubbles: true }),
    ),
  );
  assert.equal(await d.count(), 1);
  await previewAction(d, 'Replace').click();
  await d.getByLabel('Find in layer names').fill('Private motion');
  await d.getByLabel('Replace with').fill('Sign $&');
  await d.getByText('3 → 3 matches').waitFor();
  await previewAction(d, 'Apply names').click();
  await q.fill('Sign $&');
  assert.equal(await nameRow(p, 'morning-dot0').innerText(), 'Sign $& 01');
  await q.press('Escape');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Alt+o');
  await p.getByLabel('Search layers').fill('Private motion');
  assert.equal(await nameRow(p, 'morning-dot0').innerText(), 'Private motion 01');
});
test('rename layers on touch selects exact rows, skips contextual parents and cancels without changing the selection', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await harborLayers(p);
  await action(p, 'Select layers').tap();
  await action(p, 'Select all').tap();
  assert.equal(await p.locator('[data-layer-key][aria-pressed=true]').count(), 6);
  assert.equal(await nameRow(p, 'morning').getAttribute('aria-pressed'), 'false');
  await nameRow(p, 'morning-dot1').tap();
  await action(p, 'Rename selected (5)').tap();
  const d = namePanel(p);
  await d.getByLabel('Name pattern').fill('Dot {nn}');
  await d.getByLabel('Start at').fill('7');
  await d.getByLabel('Reverse order').check();
  await d.getByText('Dot 07').waitFor();
  await previewAction(d, 'Cancel').tap();
  assert.equal(await p.locator('[data-layer-key][aria-pressed=true]').count(), 5);
  assert.equal(await nameRow(p, 'morning-dot1').innerText(), 'ellipse');
  assert.equal(await action(p, 'Deselect all').count(), 0);
  await action(p, 'Select layers').tap();
  await nameRow(p, 'morning-dot1')
    .locator('..')
    .getByRole('button', { name: /Layer actions for/ })
    .tap();
  await nameRow(p, 'morning-dot1')
    .locator('..')
    .getByRole('button', { name: /Rename layer/ })
    .tap();
  const edit = p.getByLabel('Layer name', { exact: true });
  await edit.fill('New dot');
  await edit.press('Enter');
  assert.equal(await nameRow(p, 'morning-dot1').innerText(), 'New dot');
});
test(
  'rename layers keeps a preview private and refreshes after a peer rename before one shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await harborLayers(owner);
    await owner.keyboard.press('Escape');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('Alt+o');
      await p.getByLabel('Search layers').fill('ellipse');
    }
    await click(a, 'Rename matches (6)');
    const d = namePanel(a);
    await d.getByLabel('Name pattern').fill('Review · {name} {nn}');
    assert.equal(await nameRow(b, 'morning-dot0').innerText(), 'ellipse');
    await nameRow(b, 'morning-dot0')
      .locator('..')
      .getByRole('button', { name: /Rename layer/ })
      .click();
    const field = b.getByLabel('Layer name', { exact: true });
    await field.fill('Edited');
    await field.press('Enter');
    await d.getByRole('alert').filter({ hasText: 'The board changed' }).waitFor();
    await previewAction(d, 'Refresh preview').click();
    await d.getByText('Review · Edited 01', { exact: true }).waitFor();
    await previewAction(d, 'Apply names').click();
    await nameRow(b, 'morning-dot0').filter({ hasText: 'Review · Edited 01' }).waitFor();
    await a.keyboard.press('Escape');
    await a.keyboard.press('Control+z');
    await nameRow(b, 'morning-dot0')
      .filter({ hasText: /^Edited$/ })
      .waitFor();
    assert.equal(await nameRow(b, 'evening-dot2').innerText(), 'ellipse');
  },
);
test('rename layers extends and shrinks a filtered keyboard range across frames and limits select all to matches', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await harborLayers(p);
  const search = p.getByLabel('Search layers'),
    keys = p.locator('[data-layer-key][aria-pressed=true]');
  await search.press('ArrowDown');
  const key = (x) => p.keyboard.press(x);
  await key('Shift+ArrowDown');
  assert.equal(await keys.count(), 2);
  await key('Shift+ArrowDown');
  await key('Shift+ArrowDown');
  assert.equal(await keys.count(), 4);
  assert.equal(await nameRow(p, 'morning').getAttribute('aria-pressed'), 'false');
  await key('Shift+ArrowUp');
  assert.equal(await keys.count(), 3);
  await key('Control+a');
  assert.equal(await keys.count(), 6);
  await key('Alt+Shift+x');
  const d = namePanel(p);
  await d.getByText('6 of 6 to rename').waitFor();
  await d.getByLabel('Name pattern').press('Escape');
  assert.ok(await action(p, 'Rename selected (6)').evaluate((n) => n === document.activeElement));
  await key('Escape');
  assert.equal(await search.count(), 0);
  await key('Alt+Shift+x');
  await namePanel(p).waitFor();
  await namePanel(p).getByText('6 of 6 to rename').waitFor();
});

async function loadGallery(p, file = 'examples/gallery-check.foldot') {
  await p.locator('input[accept*=".foldot,"]').setInputFiles(file);
  await card(p, 'check').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const galleryKind = (p, kind) => p.locator('[data-shape=check][data-kind=' + kind + ']');
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' convert sticky notes to a decision and back after creating four linked screens offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await loadGallery(p);
      const original = JSON.parse(readFileSync('examples/gallery-check.foldot', 'utf8'));
      const menu = changePicker(p),
        decision = menu.getByRole('menuitem', { name: 'Diamond' });
      await card(p, 'check').click();
      const wires = await reviewWires(p);
      await p.keyboard.press('Alt+Shift+s');
      await menu.waitFor();
      assert.equal(
        await menu.getByRole('menuitem', { name: 'Sticky note' }).getAttribute('aria-current'),
        'true',
      );
      await decision.hover();
      await galleryKind(p, 'diamond').waitFor();
      const preview = await reviewWires(p);
      await p.keyboard.press('Escape');
      await galleryKind(p, 'note').waitFor();
      assert.deepEqual(await reviewWires(p), wires);
      await selectTool(p, 'Change shape');
      await p.keyboard.press('d');
      await galleryKind(p, 'diamond').waitFor();
      assert.deepEqual(await reviewWires(p), preview);
      await p.keyboard.press('Escape');
      const changed = sourcePayload(await save(p, 'switch', 'Editable'));
      const expected = structuredClone(original);
      const note = expected.entities.find((i) => i.id === 'shape:check');
      note.type = 'diamond';
      note.properties.fitText = true;
      assert.deepEqual(changed, expected);
      await p.keyboard.press('Control+z');
      await galleryKind(p, 'note').waitFor();
      assert.deepEqual(sourcePayload(await save(p, 'switch-undo', 'Editable')), original);
      await p.keyboard.press('Control+Shift+z');
      await galleryKind(p, 'diamond').waitFor();
      await card(p, 'hang').click();
      await p.keyboard.press('Alt+Shift+p');
      const plan = p.getByRole('dialog', { name: 'Prototype from flow' });
      await plan.getByText('4 connected steps · 4 new screens').waitFor();
      await previewAction(plan, 'Create screens').click();
      await p.locator('.pr-stage .pr-frame').nth(3).waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const file = await save(p, 'gallery', 'Editable'),
        screens = sourcePayload(file);
      assert.equal(screens.relations.filter((r) => r.kind === 'sourceNote').length, 4);
      assert.equal(screens.relations.filter((r) => r.kind === 'sourceWire').length, 3);
      const q = await page(file);
      await galleryKind(q, 'diamond').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await card(q, 'check').click();
      await q.keyboard.press('Alt+Shift+s');
      await q.keyboard.press('n');
      await galleryKind(q, 'note').waitFor();
      await q.keyboard.press('Escape');
      const copy = sourcePayload(await save(q, 'returned', 'Editable'));
      const back = structuredClone(screens);
      const index = back.entities.findIndex((e) => e.id === 'shape:check');
      back.entities[index] = original.entities.find((e) => e.id === 'shape:check');
      assert.deepEqual(copy, back);
      const show = await save(q, 'show', 'Presentation');
      const slides = JSON.parse(readFileSync(show, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(slides), /Check the center line|sourceWire|sourceNote|shape:check/);
      const viewer = await page(show);
      for (const [choice, title] of [
        ['Yes', 'Open doors'],
        ['No', 'Adjust'],
      ]) {
        await link(viewer, /^Check$/);
        await link(viewer, new RegExp('^' + choice + '$'));
        await viewer.locator('.pr-play').getByText(title, { exact: true }).waitFor();
        await link(viewer, /^Restart$/);
      }
    },
  );
test('convert sticky notes on touch keeps a small selection and its links clear of the menu, then restores the view', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await loadGallery(p);
  const check = card(p, 'check'),
    menu = changePicker(p);
  const before = await check.boundingBox();
  await check.tap();
  await selectTool(p, 'Change shape', true);
  await menu.waitFor();
  const clear = async () => {
    const panel = await menu.boundingBox();
    for (const id of ['hang', 'check', 'open', 'adjust']) {
      const box = await card(p, id).boundingBox();
      assert.ok(
        box.x + box.width <= panel.x ||
          box.x >= panel.x + panel.width ||
          box.y + box.height <= panel.y ||
          box.y >= panel.y + panel.height,
        JSON.stringify({ id, box, panel }),
      );
    }
  };
  await clear();
  await p.keyboard.press('Escape');
  assert.deepEqual(await check.boundingBox(), before);
  await selectTool(p, 'Change shape', true);
  await p.setViewportSize({ width: 844, height: 390 });
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await clear();
  await menu.getByRole('menuitem', { name: 'Diamond' }).tap();
  await galleryKind(p, 'diamond').waitFor();
  await selectTool(p, 'Change shape', true);
  await menu.getByRole('menuitem', { name: 'Sticky note' }).tap();
  await galleryKind(p, 'note').waitFor();
  assert.equal((await reviewWires(p)).length, 3);
});
test('convert sticky notes in a mixed selection as one edit and refuse shapes that would drop a variable', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await loadGallery(p);
  await card(p, 'check').click();
  await p.keyboard.press('Alt+Shift+s');
  await p.keyboard.press('d');
  await galleryKind(p, 'diamond').waitFor();
  await card(p, 'hang').click({ modifiers: ['Shift'] });
  await p.keyboard.press('Alt+Shift+s');
  const menu = changePicker(p);
  await menu.waitFor();
  assert.equal(await menu.locator('[aria-current=true]').count(), 0);
  await p.keyboard.press('o');
  await galleryKind(p, 'ellipse').waitFor();
  assert.equal(await card(p, 'hang').getAttribute('data-kind'), 'ellipse');
  await p.keyboard.press('Control+z');
  await galleryKind(p, 'diamond').waitFor();
  assert.equal(await card(p, 'hang').getAttribute('data-kind'), 'note');
  const shape = {
    kind: 'note',
    x: 0,
    y: 0,
    width: 172,
    height: 172,
    angle: 0,
    fill: '#fff0ad',
    ink: '#102339',
    size: 20,
    z: 1,
    text: 'Count {{value}}',
    id: 'bound',
    displayVariable: 'count',
  };
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'counter.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          version: 1,
          title: 'Counter',
          variables: [{ id: 'count', name: 'Visitors', initial: 5 }],
          shapes: [shape],
        }),
      ),
    });
  await card(p, 'bound').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await card(p, 'bound').click();
  await p.keyboard.press('Alt+Shift+s');
  await menu.waitFor();
  await menu.getByText(/Only these shapes/).waitFor();
  assert.equal(await menu.getByRole('menuitem', { name: 'Diamond' }).count(), 0);
  await p.keyboard.press('d');
  await menu.waitFor();
  await p.keyboard.press('r');
  await menu.waitFor({ state: 'hidden' });
  await p.keyboard.press('Escape');
  const graph = sourcePayload(await save(p, 'counter', 'Editable'));
  assert.equal(graph.entities.find((e) => e.id === 'shape:bound').type, 'rect');
  assert.ok(graph.relations.some((r) => r.kind === 'displayVariable' && r.from === 'shape:bound'));
});
test(
  'convert sticky notes synchronizes a single confirmed change and undo after a collaborator revises the text',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await loadGallery(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'check').click();
    await selectTool(a, 'Change shape');
    const menu = changePicker(a);
    await menu.getByRole('menuitem', { name: 'Diamond' }).hover();
    await galleryKind(a, 'diamond').waitFor();
    await galleryKind(b, 'note').waitFor();
    await card(b, 'check').dblclick();
    const edit = b.getByLabel('Edit content', { exact: true });
    await edit.fill('Level now?');
    await edit.press('Enter');
    await menu.waitFor({ state: 'hidden' });
    await galleryKind(a, 'note').filter({ hasText: 'Level now?' }).waitFor();
    await a.keyboard.press('Alt+Shift+s');
    await a.keyboard.press('d');
    await galleryKind(b, 'diamond').waitFor();
    await a.keyboard.press('Control+z');
    await galleryKind(b, 'note').filter({ hasText: 'Level now?' }).waitFor();
    assert.equal((await reviewWires(b)).length, 3);
  },
);

async function blankForBulk(p) {
  await click(p, 'Board menu');
  await click(p, 'New board');
  await p.waitForURL(/#local=/);
  await p.waitForFunction(
    () =>
      document.querySelector('input[aria-label="Board name"]')?.value === 'Untitled' &&
      !document.querySelector('[data-shape]'),
  );
  await p.locator('.pr-root').focus();
}
const bulkDialog = (p) => p.getByRole('dialog', { name: 'Bulk create', exact: true });
const bulkExample = readFileSync('examples/bulk-create.txt', 'utf8').trim();
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' bulk create turns a list into a named decision, opens the prototype preview and replays both branches after an offline edit',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await blankForBulk(p);
      const keys = (k) => p.keyboard.press(k),
        d = bulkDialog(p),
        field = d.getByLabel('Card text');
      await keys('Alt+Shift+z');
      await field.waitFor();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await previewAction(d, 'Try a decision').click();
      assert.equal(await field.inputValue(), bulkExample);
      await d.getByText('4 cards · 4 connectors').waitFor();
      const img = d.getByRole('img', { name: 'Proposed cards' });
      await img.evaluate((el) => el.decode());
      const svg = decodeURIComponent(await img.getAttribute('src'));
      assert.match(svg, /Delivery/);
      assert.equal(await p.locator('[data-wire],[data-shape]').count(), 0);
      await previewAction(d, 'Expand preview').click();
      await previewAction(d, '100%').click();
      await keys('Escape');
      assert.ok(await previewAction(d, 'Expand preview').evaluate((n) => n === document.activeElement));
      await d.getByLabel('Preview prototype next').check();
      await keys('Control+Enter');
      const create = p.getByRole('dialog', { name: 'Prototype from flow' });
      await create.getByText('4 connected steps · 4 new screens').waitFor();
      await previewAction(create, 'Create screens').click();
      await p.locator('.pr-stage .pr-frame').nth(3).waitFor();
      await keys('Escape');
      await keys('Shift+1');
      const file = await save(p, 'bulk', 'Editable'),
        original = sourcePayload(file);
      assert.equal(
        original.entities.filter((s) => s.type === 'wire' && s.properties.routing === 'curve').length,
        4,
      );
      assert.equal(original.entities.filter((s) => s.type === 'diamond').length, 1);
      assert.equal(original.relations.filter((r) => r.kind === 'sourceWire').length, 4);
      assert.equal(original.relations.filter((r) => r.kind === 'sourceNote').length, 4);
      const item = original.entities.find((s) => s.type === 'note' && s.properties.text === 'Choose a store');
      const q = await page(file);
      await card(q, item.id.slice(6)).waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await card(q, item.id.slice(6)).dblclick();
      const edit = q.getByLabel('Edit content', { exact: true });
      await edit.fill('Choose a store and time');
      await edit.press('Enter');
      await q.keyboard.press('Shift+f');
      const update = q.getByRole('dialog', { name: 'Update from flow' });
      await previewAction(update, 'Apply changes').click();
      await update.waitFor({ state: 'hidden' });
      await q.keyboard.press('Escape');
      const copy = sourcePayload(await save(q, 'copy', 'Editable'));
      assert.deepEqual(copy.relations, original.relations);
      assert.equal(copy.entities.find((s) => s.id === item.id).properties.text, 'Choose a store and time');
      const show = await save(q, 'viewer', 'Presentation');
      const payload = JSON.parse(readFileSync(show, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(payload), /sourceNote|sourceWire|Pickup \|/);
      const player = await page(show);
      for (const [label, title] of [
        ['Pickup', 'Choose a store and time'],
        ['Delivery', 'Enter address'],
      ]) {
        await link(player, new RegExp('^' + label + '$'));
        await player.locator('.pr-play').getByText(title, { exact: true }).waitFor();
        await link(player, /^Confirm order$/);
        await link(player, /^Restart$/);
      }
    },
  );
test('bulk create on touch handles a spreadsheet and invalid columns, cancels locally and undoes the whole batch', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await blankForBulk(p);
  const note = p.locator('[data-flyout=note]').first(),
    d = bulkDialog(p),
    field = d.getByLabel('Card text');
  await note.tap();
  await action(p, 'Bulk create').tap();
  assert.ok(await previewAction(d, 'Create cards').isDisabled());
  await field.fill('a'.repeat(257));
  await d.getByRole('alert').waitFor();
  await field.fill('1. 雾\t2. 风\n3. 晴\t4. 雪');
  await d.getByLabel('Split by').selectOption('cells');
  await d.getByLabel('Remove bullets and numbering').check();
  await d.getByLabel('Columns').fill('0');
  await d.getByRole('alert').waitFor();
  assert.ok(await previewAction(d, 'Create cards').isDisabled());
  await d.getByLabel('Columns').fill('2');
  await d.getByText('4 cards', { exact: true }).waitFor();
  await previewAction(d, 'Cancel').tap();
  assert.equal(await p.locator('[data-shape]').count(), 0);
  assert.ok(await note.evaluate((n) => n === document.activeElement));
  await p.locator('.pr-root').focus();
  await p.keyboard.press('Alt+Shift+z');
  await field.fill('1. 雾\t2. 风\n3. 晴\t4. 雪');
  await d.getByLabel('Split by').selectOption('cells');
  await d.getByLabel('Remove bullets and numbering').check();
  await d.getByLabel('Card type').selectOption('ellipse');
  await d.getByRole('button', { name: 'Use #bad6ff' }).tap();
  await previewAction(d, 'Create cards').tap();
  await p.locator('[data-kind=ellipse]').nth(3).waitFor();
  await p.keyboard.press('Escape');
  const graph = sourcePayload(await save(p, 'cells', 'Editable'));
  assert.deepEqual(
    graph.entities
      .filter((s) => s.type === 'ellipse' && s.properties.fill === '#bad6ff')
      .map((s) => s.properties.text),
    ['雾', '风', '晴', '雪'],
  );
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-shape]').count(), 0);
  await p.keyboard.press('Control+Shift+z');
  assert.equal(await p.locator('[data-kind=ellipse]').count(), 4);
});
test('bulk create respects IME, literal pipes and multiline paragraphs from Quick actions', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await blankForBulk(p);
  await p.keyboard.press('Control+k');
  const q = p.getByLabel('Find tools and actions');
  await q.fill('Bulk create');
  await q.press('Enter');
  const d = bulkDialog(p),
    field = d.getByLabel('Card text');
  await field.fill('第一段\n下一行\n\nA | B\n\n最后');
  await d.getByLabel('Split by').selectOption('paragraphs');
  await d.getByLabel('Layout', { exact: true }).selectOption('chain');
  await d.getByLabel('Columns').fill('2');
  await previewAction(d, 'Elbow').click();
  await field.evaluate((el) =>
    el.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, key: 'Enter', ctrlKey: true, isComposing: true }),
    ),
  );
  await d.getByText('3 cards · 2 connectors').waitFor();
  assert.equal(await p.locator('[data-shape]').count(), 0);
  await previewAction(d, 'Create flow').click();
  await d.waitFor({ state: 'hidden' });
  await p.keyboard.press('Escape');
  const graph = sourcePayload(await save(p, 'paragraphs', 'Editable'));
  assert.deepEqual(
    graph.entities.filter((s) => s.type === 'note').map((s) => s.properties.text),
    ['第一段\n下一行', 'A | B', '最后'],
  );
  assert.equal(graph.entities.filter((s) => s.type === 'wire' && s.properties.routing === 'elbow').length, 2);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-shape],[data-wire]').count(), 0);
});
test(
  'bulk create keeps the draft private and refreshes after a remote change before one shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await loadGallery(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.keyboard.press('Alt+Shift+z');
    const d = bulkDialog(a);
    await previewAction(d, 'Try a decision').click();
    await d.getByText(/Placed to the right/).waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 3);
    await card(b, 'check').dblclick();
    const edit = b.getByLabel('Edit content', { exact: true });
    await edit.fill('New label');
    await edit.press('Enter');
    await d.getByRole('alert').filter({ hasText: 'The board changed' }).waitFor();
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await d.getByLabel('Card text').inputValue(), bulkExample);
    await previewAction(d, 'Create flow').click();
    await b.locator('[data-wire]').nth(6).waitFor({ state: 'attached' });
    // New cards are placed beyond the occupied region. Verify the full document
    // before fitting the receiver's viewport to include the new cards.
    const graph = sourcePayload(await save(b, 'from-room', 'Editable'));
    assert.equal(graph.entities.filter((e) => e.type === 'note' || e.type === 'diamond').length, 8);
    assert.equal(graph.entities.filter((e) => e.type === 'wire').length, 7);
    await b.locator('.pr-root').focus();
    await b.keyboard.press('Shift+1');
    assert.equal(await b.locator('[data-shape]').count(), 8);
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire]').nth(3).waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-shape]').count(), 4);
    assert.equal(await card(b, 'check').innerText(), 'New label');
    const after = sourcePayload(await save(b, 'after-undo', 'Editable'));
    const expected = JSON.parse(readFileSync('examples/gallery-check.foldot', 'utf8'));
    expected.entities.find((e) => e.id === 'shape:check').properties.text = 'New label';
    assert.deepEqual(after, expected);
  },
);
test('bulk create previews every entry in a merge and keeps separate buttons for the common destination', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await blankForBulk(p);
  await p.keyboard.press('Alt+Shift+z');
  const panel = bulkDialog(p);
  await panel.getByLabel('Card text').fill('Email | Receipt\nPrint | Paper order\nComplete');
  await panel.getByLabel('Layout', { exact: true }).selectOption('merge');
  await panel.getByLabel('Use label | title').check();
  await panel.getByLabel('Preview all entries next').check();
  await previewAction(panel, 'Create flow').click();
  const preview = p.getByRole('dialog', { name: 'Use frame design' });
  await previewAction(preview, 'Create screens').click();
  await p.locator('.pr-stage .pr-frame').nth(2).waitFor();
  await p.keyboard.press('Escape');
  const graph = sourcePayload(await save(p, 'multi-start', 'Editable'));
  const steps = graph.relations.filter((r) => r.kind === 'sourceNote');
  assert.equal(steps.length, 3);
  const target = graph.entities.find((s) => s.type === 'note' && s.properties.text === 'Complete');
  const end = steps.find((r) => r.target === target.id).from;
  const choices = graph.entities.filter(
    (s) => s.type === 'button' && ['Email', 'Print'].includes(s.properties.text),
  );
  assert.equal(choices.length, 2);
  for (const choice of choices)
    assert.ok(graph.relations.some((r) => r.from === choice.id && r.kind === 'to' && r.target === end));
  assert.equal(graph.relations.filter((r) => r.kind === 'sourceWire').length, 2);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.pr-stage .pr-frame').count(), 0);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-shape],[data-wire]').count(), 0);
});

async function loadPosters(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/print-guides.foldot');
  await card(p, 'day-title').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await p.evaluate(() => document.fonts.ready);
}
const rulerPanel = (p) => p.getByRole('dialog', { name: 'Manage guides' });
const rulerMark = (p, name) => p.locator('.pr-rulers').getByRole('button', { name, exact: true });
async function addPageGuide(p, axis, value) {
  const d = rulerPanel(p);
  await d.getByLabel('Direction').selectOption(axis);
  const field = d.getByLabel('Guide position');
  await field.fill(String(value));
  await field.press('Enter');
  await d
    .getByRole('button', {
      name: (axis === 'x' ? 'Vertical' : 'Horizontal') + ' ' + value,
      exact: true,
    })
    .waitFor();
}
async function rulerDrag(p, x, y, a, b) {
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(a, b, { steps: 8 });
  await p.locator('[data-guide-draft]').waitFor();
  await p.mouse.up();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' page guides drag from rulers, snap a title, undo and reopen without overlay or metadata in presentation',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 95000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await loadPosters(p);
      const original = JSON.parse(readFileSync('examples/print-guides.foldot', 'utf8'));
      const key = (k) => p.keyboard.press(k);
      await key('Shift+r');
      const rail = p.locator('.pr-ruler-y .pr-ruler-strip');
      await rail.waitFor();
      const frame = await card(p, 'day').boundingBox();
      const z = frame.width / 432;
      const title = card(p, 'day-title');
      const before = await title.boundingBox();
      const left = frame.x + 40 * z;
      await rulerDrag(p, 12, 350, left + 2, 350);
      const marker = rulerMark(p, 'Vertical guide at 40');
      await marker.waitFor();
      const center = before.x + before.width / 2,
        mid = before.y + before.height / 2;
      await p.mouse.move(center, mid);
      await p.mouse.down();
      await p.mouse.move(center - 24 * z + 3, mid, { steps: 7 });
      await p.mouse.up();
      const moved = await title.boundingBox();
      assert.ok(Math.abs(moved.x - left) < 0.1, JSON.stringify({ left, moved }));
      await key('Control+z');
      assert.deepEqual(await title.boundingBox(), before);
      await key('Control+Shift+z');
      await key('Escape');
      await key('Shift+r');
      await rail.waitFor({ state: 'hidden' });
      const editable = await save(p, 'guided-posters', 'Editable');
      const graph = sourcePayload(editable);
      const sheet = graph.entities.find((s) => s.type === 'page');
      assert.equal(sheet.properties.guides.length, 1);
      const guide = sheet.properties.guides[0];
      assert.equal(guide.axis, 'x');
      assert.equal(guide.position, 40);
      const expected = structuredClone(original);
      expected.entities.find((s) => s.id === 'shape:day-title').properties.x = 40;
      expected.entities.find((s) => s.type === 'page').properties.guides = [guide];
      assert.deepEqual(graph, expected);
      const q = await page(editable);
      await card(q, 'day-title').waitFor();
      assert.equal(await q.locator('.pr-rulers').count(), 0);
      await q.locator('.pr-root').focus();
      await q.keyboard.press('Shift+1');
      await q.keyboard.press('Shift+r');
      await rulerMark(q, 'Vertical guide at 40').waitFor();
      const player = await save(q, 'poster-show', 'Presentation');
      const payload = JSON.parse(readFileSync(player, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(payload), /guides/);
      assert.ok(!JSON.stringify(payload).includes(guide.id));
      const show = await page(player);
      await link(show, /^Evening$/);
      await link(show, /^Matinee$/);
      assert.equal(await show.locator('.pr-rulers').count(), 0);
    },
  );
test('page guides support negative decimals, keyboard nudge, lock, cancel and clear only unlocked lines', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await loadPosters(p);
  await p.keyboard.press('Shift+Semicolon');
  const d = rulerPanel(p);
  await addPageGuide(p, 'x', -36.5);
  await addPageGuide(p, 'y', 236);
  const locked = d.getByRole('button', { name: 'Lock Horizontal guide at 236' });
  await locked.click();
  assert.ok(await d.getByRole('button', { name: 'Remove Horizontal guide at 236' }).isDisabled());
  await previewAction(d, 'Done').click();
  const line = rulerMark(p, 'Vertical guide at -36.5');
  await line.focus();
  await line.press('Shift+ArrowRight');
  await rulerMark(p, 'Vertical guide at -26.5').press('ArrowLeft');
  await rulerMark(p, 'Vertical guide at -27.5').waitFor();
  await p.locator('.pr-ruler-corner').click();
  await previewAction(d, 'Clear unlocked').click();
  await previewAction(d, 'Cancel').click();
  assert.equal(await d.locator('.pr-guide-row').count(), 2);
  await previewAction(d, 'Clear unlocked').click();
  await previewAction(d, 'Remove unlocked').click();
  assert.equal(await d.locator('.pr-guide-row').count(), 1);
  await previewAction(d, 'Done').click();
  await p.keyboard.press('Control+z');
  const restored = sourcePayload(await save(p, 'two', 'Editable')).entities.find((e) => e.type === 'page')
    .properties.guides;
  assert.deepEqual(
    restored.map((g) => g.position).sort((a, b) => a - b),
    [-27.5, 236],
  );
  assert.ok(restored.find((g) => g.axis === 'y').locked);
});
test('page guides on touch use selection edges and centers and undo just the last batch', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await loadPosters(p);
  await card(p, 'day-title').tap();
  await action(p, 'Zoom and navigation').tap();
  await action(p, 'Manage guides').tap();
  const d = rulerPanel(p);
  await previewAction(d, 'Edges').tap();
  assert.equal(await d.locator('.pr-guide-row').count(), 4);
  await previewAction(d, 'Centers').tap();
  assert.equal(await d.locator('.pr-guide-row').count(), 6);
  await p.setViewportSize({ width: 844, height: 390 });
  await previewAction(d, 'Done').tap();
  assert.equal(await p.locator('[data-ruler-guide]').count(), 6);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-ruler-guide]').count(), 4);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-ruler-guide]').count(), 0);
});
test(
  'page guides keep drags local, refuse a stale move and propagate undo after a peer adds a line',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await loadPosters(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      await p.keyboard.press('Shift+r');
      await p.locator('.pr-ruler-corner').waitFor();
    }
    await a.mouse.move(12, 280);
    await a.mouse.down();
    await a.mouse.move(300, 280, { steps: 5 });
    await a.locator('[data-guide-draft]').waitFor();
    assert.equal(await b.locator('[data-ruler-guide]').count(), 0);
    await b.locator('.pr-ruler-corner').click();
    await addPageGuide(b, 'y', 275);
    await previewAction(rulerPanel(b), 'Done').click();
    await rulerMark(a, 'Horizontal guide at 275').waitFor();
    await a.mouse.up();
    assert.equal(await a.locator('[data-ruler-guide]').count(), 1);
    await a.locator('.pr-ruler-corner').click();
    await addPageGuide(a, 'x', 88);
    await previewAction(rulerPanel(a), 'Done').click();
    await rulerMark(b, 'Vertical guide at 88').waitFor();
    await a.keyboard.press('Control+z');
    await rulerMark(b, 'Vertical guide at 88').waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-ruler-guide]').count(), 1);
    await rulerMark(b, 'Horizontal guide at 275').waitFor();
  },
);
test('page guides snap a resize edge precisely, toggle independently and leave artwork untouched on clear', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await loadPosters(p);
  await p.keyboard.press('Shift+Semicolon');
  const d = rulerPanel(p);
  await addPageGuide(p, 'x', 406);
  await previewAction(d, 'Done').click();
  const frame = await card(p, 'day').boundingBox(),
    z = frame.width / 432;
  const item = card(p, 'day-title');
  const stretch = async () => {
    await item.click();
    const rect = await p.locator('[data-resize=e]').first().boundingBox();
    const a = rect.x + rect.width / 2,
      b = rect.y + rect.height / 2;
    await p.mouse.move(a, b);
    await p.mouse.down();
    await p.mouse.move(a + 27 * z - 3, b, { steps: 6 });
    await p.mouse.up();
    await p.keyboard.press('Escape');
    return (await item.boundingBox()).width / z;
  };
  const w = await stretch();
  assert.ok(Math.abs(w - 342) < 0.05, String(w));
  await p.keyboard.press('Control+z');
  await p.locator('.pr-ruler-corner').click();
  await d.getByLabel('Snap to guides').uncheck();
  await previewAction(d, 'Done').click();
  const free = await stretch();
  assert.ok(free < 341 && free > 330, String(free));
  await p.keyboard.press('Control+z');
  await p.locator('.pr-ruler-corner').click();
  await previewAction(d, 'Clear unlocked').click();
  await previewAction(d, 'Remove unlocked').click();
  await previewAction(d, 'Done').click();
  assert.deepEqual(
    sourcePayload(await save(p, 'clear', 'Editable')),
    JSON.parse(readFileSync('examples/print-guides.foldot', 'utf8')),
  );
});
test('page guides can be copied, dragged by the line, cancelled and returned to a ruler without moving nearby objects', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await loadPosters(p);
  await p.keyboard.press('Shift+Semicolon');
  const d = rulerPanel(p);
  await addPageGuide(p, 'x', 474);
  await previewAction(d, 'Done').click();
  const frame = await card(p, 'day').boundingBox();
  const x = frame.x + (474 * frame.width) / 432,
    y = frame.y + 105;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 22, y, { steps: 5 });
  await p.locator('[data-guide-draft]').waitFor();
  await p.keyboard.press('Escape');
  await p.mouse.up();
  await rulerMark(p, 'Vertical guide at 474').waitFor();
  await p.keyboard.down('Alt');
  await rulerDrag(p, x, y, x + 120, y);
  await p.keyboard.up('Alt');
  assert.equal(await p.locator('[data-ruler-guide]').count(), 2);
  await rulerDrag(p, x, y, x - 96, y);
  await rulerMark(p, 'Vertical guide at 474').waitFor({ state: 'detached' });
  const first = await p.locator('[data-guide]').first().boundingBox();
  await rulerDrag(p, first.x + first.width / 2, first.y + first.height / 2, 8, 12);
  assert.equal(await p.locator('[data-ruler-guide]').count(), 1);
  assert.deepEqual(await card(p, 'day').boundingBox(), frame);
});

async function openCoast(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/coast-grid.foldot');
  await card(p, 'cover-title').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const gridPanel = (p) => p.getByRole('dialog', { name: 'Layout grids', exact: true });
const gridOverlay = (p, id) => p.locator('[data-grid-frame="' + id + '"]');
async function chooseCoast(p, id = 'cover', extend = false) {
  const frame = await card(p, id).boundingBox();
  if (extend) await p.keyboard.down('Shift');
  try {
    await p.mouse.click(
      frame.x + frame.width * (id === 'cover' ? 0.28 : 0.5),
      frame.y + frame.height * (id === 'cover' ? 0.22 : 0.78),
    );
  } finally {
    if (extend) await p.keyboard.up('Shift');
  }
}
for (const e of [chromium, webkit, firefox])
  test(
    e.name() + ' layout grids adapt across two widths without altering the prototype or offline artwork',
    { skip: e !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, e),
        p = await page();
      await openCoast(p);
      const original = JSON.parse(readFileSync('examples/coast-grid.foldot', 'utf8'));
      const d = gridPanel(p),
        press = (k) => p.keyboard.press(k);
      await chooseCoast(p);
      await chooseCoast(p, 'route', true);
      await press('Alt+g');
      await d.getByText('132 px per column').waitFor();
      assert.equal(await gridOverlay(p, 'cover').count(), 0);
      await d.getByLabel('Preview frame').selectOption('route');
      await d.getByText('60 px per column').waitFor();
      await previewAction(d, 'Add grid').click();
      await d.getByText('88 px per row').waitFor();
      await d.getByLabel('Grid color').fill('#e46e51');
      await previewAction(d, 'Apply grids').click();
      await d.waitFor({ state: 'hidden' });
      for (const id of ['cover', 'route']) assert.equal(await gridOverlay(p, id).locator('rect').count(), 8);
      assert.equal(await gridOverlay(p, 'cover').locator('rect').first().getAttribute('width'), '132');
      assert.equal(await gridOverlay(p, 'route').locator('rect').first().getAttribute('width'), '60');
      await press('Escape');
      await press('Shift+Quote');
      await gridOverlay(p, 'cover').waitFor({ state: 'hidden' });
      await press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'without-grid', 'Editable')), original);
      await press('Control+Shift+z');
      const edit = await save(p, 'gridded', 'Editable');
      const after = sourcePayload(edit),
        expected = structuredClone(original);
      for (const frame of expected.entities.filter((e) => e.type === 'frame')) {
        frame.properties.layoutGrids = [
          {
            kind: 'columns',
            alignment: 'stretch',
            count: 4,
            margin: 24,
            gutter: 16,
            color: '#2865DF',
            opacity: 0.12,
          },
          {
            kind: 'rows',
            alignment: 'stretch',
            count: 4,
            margin: 24,
            gutter: 16,
            color: '#e46e51',
            opacity: 0.12,
          },
        ];
      }
      assert.deepEqual(after, expected);
      const q = await page(edit);
      await gridOverlay(q, 'route').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      const show = await save(q, 'coast-play', 'Presentation');
      const payload = JSON.parse(readFileSync(show, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(payload), /layoutGrids|2865DF|e46e51/);
      const player = await page(show);
      await link(player, /^Explore the trail$/);
      await link(player, /^Back to cover$/);
      assert.equal(await player.locator('[data-grid-frame]').count(), 0);
      await chooseCoast(q);
      await q.keyboard.press('Alt+g');
      const modal = gridPanel(q);
      assert.ok(await previewAction(modal, 'Apply grids').isDisabled());
      await previewAction(modal, 'Remove grid').click();
      await previewAction(modal, 'Remove grid').click();
      await previewAction(modal, 'Clear grids').click();
      await gridOverlay(q, 'cover').waitFor({ state: 'detached' });
      await gridOverlay(q, 'route').waitFor();
      const copy = sourcePayload(await save(q, 'coast-copy', 'Editable'));
      delete expected.entities.find((e) => e.id === 'shape:cover').properties.layoutGrids;
      assert.deepEqual(copy, expected);
    },
  );
test('layout grids keep touch controls reachable, protect invalid dimensions, and let a single layer hide independently', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openCoast(p);
  const frame = await card(p, 'cover').boundingBox();
  await p.touchscreen.tap(frame.x + frame.width * 0.28, frame.y + frame.height * 0.22);
  await action(p, 'Layout grids').tap();
  const d = gridPanel(p),
    apply = previewAction(d, 'Apply grids');
  await d.getByLabel('Count').fill('0');
  await d.getByRole('alert').waitFor();
  assert.ok(await apply.isDisabled());
  await d.getByLabel('Count').fill('4');
  await d.getByLabel('Margin').fill('300');
  await d.getByText(/leave no room/).waitFor();
  assert.ok(await apply.isDisabled());
  await d.getByLabel('Margin').fill('24');
  await previewAction(d, 'Duplicate grid').tap();
  await d.getByLabel('Grid type').selectOption('square');
  await d.getByLabel('Size', { exact: true }).fill('8');
  await previewAction(d, 'Hide grid').tap();
  await p.setViewportSize({ width: 844, height: 390 });
  await previewAction(d, 'Show grid').waitFor();
  assert.deepEqual(
    await d.evaluate((el) =>
      [...el.querySelectorAll('button,select,input:not([type=checkbox]),label:has(input[type=checkbox])')]
        .filter((n) => n.offsetWidth < 44 || n.offsetHeight < 44)
        .map((n) => n.title || n.innerText),
    ),
    [],
  );
  await apply.tap();
  assert.equal(await gridOverlay(p, 'cover').locator('pattern').count(), 0);
  assert.equal(await gridOverlay(p, 'cover').locator('rect').count(), 4);
  await p.keyboard.press('Alt+g');
  await d.getByLabel('Grid layer').selectOption('1');
  await previewAction(d, 'Show grid').tap();
  await apply.tap();
  assert.equal(await gridOverlay(p, 'cover').locator('pattern').count(), 1);
});
test('layout grids prioritize the left margin over a nearby title center and align two axes in one drag', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await openCoast(p);
  await chooseCoast(p);
  await p.keyboard.press('Alt+g');
  const d = gridPanel(p);
  await previewAction(d, 'Add grid').click();
  await previewAction(d, 'Apply grids').click();
  await p.keyboard.press('Escape');
  const f = await card(p, 'cover').boundingBox(),
    tbox = await card(p, 'cover-title').boundingBox();
  const z = f.width / 624,
    x = tbox.x + tbox.width / 2,
    y = tbox.y + tbox.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x - 24 * z + 2, y - 4 * z + 1, { steps: 7 });
  await p.mouse.up();
  await p.keyboard.press('Escape');
  const saved = sourcePayload(await save(p, 'align', 'Editable'));
  const title = saved.entities.find((s) => s.id === 'shape:cover-title').properties;
  assert.deepEqual([title.x, title.y], [24, 128]);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await card(p, 'cover-title').boundingBox(), tbox);
});
test('layout grids snap a child and its resize edge to fixed columns while hiding the overlay releases the child', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openCoast(p);
  await chooseCoast(p);
  await click(p, 'Layout grids');
  const d = gridPanel(p);
  await d.getByLabel('Grid alignment').selectOption('start');
  await d.getByLabel('Count').fill('2');
  await d.getByLabel('Offset').fill('84');
  await d.getByLabel('Width', { exact: true }).fill('240');
  await previewAction(d, 'Apply grids').click();
  await p.keyboard.press('Escape');
  const title = card(p, 'cover-title'),
    f = await card(p, 'cover').boundingBox(),
    z = f.width / 624;
  const shift = async (pixels) => {
    const t = await title.boundingBox(),
      x = t.x + t.width / 2,
      y = t.y + t.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 36 * z + pixels, y, { steps: 6 });
    await p.mouse.up();
    return ((await title.boundingBox()).x - f.x) / z;
  };
  // The right edge of this 260-unit title lands on the second
  // column at 340 before the left edge reaches the first at 84.
  const nearest = await shift(-3);
  assert.ok(Math.abs(nearest - 80) < 0.1, String(nearest));
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Escape');
  const snapped = await shift(3);
  assert.ok(Math.abs(snapped - 84) < 0.1, String(snapped));
  await p.keyboard.press('Escape');
  await title.click();
  const grip = await p.locator('[data-resize=e]').first().boundingBox();
  await p.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await p.mouse.down();
  await p.mouse.move(grip.x + grip.width / 2 - 20 * z + 2, grip.y + grip.height / 2, { steps: 5 });
  await p.mouse.up();
  assert.ok(Math.abs((await title.boundingBox()).width / z - 240) < 0.1);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+Quote');
  await gridOverlay(p, 'cover').waitFor({ state: 'hidden' });
  const free = await shift(-3);
  assert.ok(free < 83 && free > 78, String(free));
});
test(
  'layout grids refresh after a collaborator changes the same frame and undo only the later change',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openCoast(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      await chooseCoast(p);
      await p.keyboard.press('Alt+g');
      await gridPanel(p).waitFor();
    }
    await gridPanel(a).getByLabel('Count').fill('6');
    assert.equal(await gridOverlay(b, 'cover').count(), 0);
    await gridPanel(b).getByLabel('Count').fill('8');
    await previewAction(gridPanel(b), 'Apply grids').click();
    await gridPanel(a)
      .getByText(/Grid settings changed/)
      .waitFor();
    await previewAction(gridPanel(a), 'Reload grids').click();
    assert.equal(await gridPanel(a).getByLabel('Count').inputValue(), '8');
    await gridPanel(a).getByLabel('Count').fill('5');
    await previewAction(gridPanel(a), 'Apply grids').click();
    await gridOverlay(b, 'cover').locator('rect').nth(5).waitFor({ state: 'detached' });
    assert.equal(await gridOverlay(b, 'cover').locator('rect').count(), 5);
    await a.keyboard.press('Control+z');
    await gridOverlay(b, 'cover').locator('rect').nth(7).waitFor();
    assert.equal(await gridOverlay(b, 'cover').locator('rect').count(), 8);
  },
);

async function weekend(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/weekend-escapes.foldot');
  await p.waitForFunction(
    () => document.querySelector('[aria-label="Board name"]')?.value === 'Weekend escapes',
  );
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await card(p, 'coast-book').waitFor();
}
const similarDialog = (p) => p.getByRole('dialog', { name: 'Select similar' });
const selectedIds = (p) =>
  p.locator('.pr-picked[data-shape]').evaluateAll((nodes) => nodes.map((el) => el.dataset.shape).sort());
for (const engine of [chromium, firefox, webkit])
  test(
    engine.name() +
      ' select similar filters across nested frames, keeps selection local and undoes one batch offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await weekend(p);
      const initial = await save(p, 'weekend-before', 'Editable');
      const ref = card(p, 'coast-book');
      await ref.click();
      await p.keyboard.press('Control+Alt+a');
      const d = similarDialog(p);
      const choose = (name) => d.getByRole('button', { name, exact: true }).click();
      const count = async (expected) => d.getByRole('status').filter({ hasText: expected }).waitFor();
      await count('6 of 6 selected');
      const scope = d.getByRole('button', { name: 'Page', exact: true });
      assert.ok(await scope.evaluate((el) => el === document.activeElement));
      await choose('Type');
      await count('Choose a property');
      assert.ok(await d.getByRole('button', { name: 'Select', exact: true }).isDisabled());
      await choose('Type');
      await choose('Fill');
      await count('4 of 4 selected');
      await choose('Size');
      await count('3 of 3 selected');
      await choose('Frame');
      await count('2 of 2 selected');
      await choose('Siblings');
      await count('1 of 1 selected');
      await choose('Page');
      await choose('Clear');
      await count('0 of 3 selected');
      await p.keyboard.press('Control+Enter');
      assert.ok(await d.isVisible());
      await choose('All');
      await d.getByLabel(/Add cruise/).uncheck();
      await count('2 of 3 selected');
      await d.getByLabel('Zoom to fit').check();
      if (engine === chromium) await shot(p, 'similar-filter');
      await p.keyboard.press('Control+Enter');
      await d.waitFor({ state: 'detached' });
      assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
      assert.deepEqual(await selectedIds(p), ['coast-book', 'valley-book']);
      const file = await save(p, 'weekend-after', 'Editable');
      const graph = (file) =>
        JSON.parse(
          Buffer.from(
            readFileSync(file, 'utf8').match(/id="board">([^<]+)<\/script>/)[1],
            'base64',
          ).toString(),
        );
      assert.deepEqual(graph(file), graph(initial));
      const copy = await page(file);
      assert.deepEqual(await selectedIds(copy), []);
      await copy.keyboard.press('v');
      await card(copy, 'coast-book').click();
      await click(copy, 'Select similar');
      await similarDialog(copy).getByRole('button', { name: 'Fill', exact: true }).click();
      await similarDialog(copy).getByRole('button', { name: 'Size', exact: true }).click();
      await similarDialog(copy)
        .getByLabel(/Add cruise/)
        .uncheck();
      await similarDialog(copy).getByRole('button', { name: 'Select', exact: true }).click();
      assert.deepEqual(await selectedIds(copy), ['coast-book', 'valley-book']);
      await copy.keyboard.press('Delete');
      for (const id of ['coast-book', 'valley-book']) assert.equal(await card(copy, id).count(), 0);
      for (const id of ['extras-book', 'coast-map', 'valley-share']) await card(copy, id).waitFor();
      await copy.keyboard.press('Control+z');
      for (const id of ['coast-book', 'valley-book']) await card(copy, id).waitFor();
      assert.ok(await action(copy, 'Undo').isDisabled());
    },
  );

test('select similar cancels from touch, context menu and Quick actions and protects typing', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await weekend(p);
  const ref = card(p, 'coast-book'),
    d = similarDialog(p);
  await ref.click({ button: 'right' });
  await p.getByRole('menuitem', { name: /Select similar/ }).click();
  await d.waitFor();
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'detached' });
  assert.deepEqual(await selectedIds(p), ['coast-book']);
  assert.ok(await action(p, 'Select similar').evaluate((el) => el === document.activeElement));
  await p.locator('.pr-root').focus();
  await p.keyboard.press('Control+k');
  await p.keyboard.type('Select similar');
  await p.keyboard.press('Enter');
  await d.waitFor();
  await click(p, 'Close selection preview');
  await ref.dblclick();
  const field = editContent(p);
  await field.fill('星期六');
  await field.press('Control+Alt+a');
  assert.equal(await d.count(), 0);
  assert.equal(await field.inputValue(), '星期六');
  const q = await page(undefined, true);
  await weekend(q);
  await card(q, 'coast-book').tap();
  await action(q, 'Select similar').tap();
  const modal = similarDialog(q);
  await modal.getByRole('button', { name: 'Fill', exact: true }).tap();
  assert.ok(
    await modal
      .locator('button,label')
      .evaluateAll((els) => els.every((el) => el.offsetHeight >= 44 && el.offsetWidth >= 44)),
  );
  await modal.getByRole('button', { name: 'Cancel' }).tap();
  assert.deepEqual(await selectedIds(q), ['coast-book']);
});

test(
  'select similar requires a fresh preview after a peer lock and blocks an unavailable reference',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await weekend(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'coast-book').click();
    await a.keyboard.press('Control+Alt+a');
    const d = similarDialog(a);
    await d.getByLabel(/Add cruise/).uncheck();
    assert.equal(await similarDialog(b).count(), 0);
    await card(b, 'valley-book').click();
    await click(b, 'Lock');
    await d.getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    await d.getByRole('button', { name: 'Refresh' }).click();
    await d.getByText('4 of 5 selected').waitFor();
    assert.equal(await d.getByLabel(/Join waitlist/).count(), 0);
    assert.equal(await d.getByLabel(/Add cruise/).isChecked(), false);
    await card(b, 'coast-book').click();
    await click(b, 'Lock');
    await d.getByRole('button', { name: 'Refresh' }).click();
    await d.getByRole('alert').filter({ hasText: 'reference layer' }).waitFor();
    assert.ok(await d.getByRole('button', { name: 'Select', exact: true }).isDisabled());
    await a.keyboard.press('Control+Enter');
    assert.ok(await d.isVisible());
    await a.keyboard.press('Escape');
    await d.waitFor({ state: 'detached' });
  },
);

test('select similar can restyle a quick create chain across kinds without losing its connectors', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  const shape = {
    kind: 'rect',
    id: 'step',
    x: 40,
    y: 120,
    width: 156,
    height: 156,
    radius: 12,
    text: 'Step',
    z: 1,
    angle: 0,
    fill: '#176AC4',
    ink: '#ffffff',
    size: 22,
  };
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'Chain.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Quick create', grid: 'dots', shapes: [shape] })),
  });
  const ref = card(p, 'step');
  await ref.waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await ref.click();
  await p.keyboard.press('Control+Enter');
  await editContent(p).fill('by');
  await startHandle(p, 'right').click();
  await stepMenu(p).getByRole('menuitem', { name: 'Ellipse', exact: true }).click();
  const field = editContent(p);
  assert.equal(await field.inputValue(), '');
  assert.ok(await field.evaluate((el) => el === document.activeElement));
  const end = await p.locator('[data-kind=ellipse]').boundingBox();
  assert.equal(end.width, end.height);
  await shot(p, 'quick-create-chain');
  await field.fill('step');
  await field.press('Enter');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await ref.click();
  await p.keyboard.press('Control+Alt+a');
  const d = similarDialog(p);
  await d.getByRole('button', { name: 'Fill', exact: true }).click();
  await d.getByRole('button', { name: 'Type', exact: true }).click();
  await d.getByText('3 of 3 selected').waitFor();
  await d.getByRole('button', { name: 'Select', exact: true }).click();
  assert.equal((await selectedIds(p)).length, 3);
  const fills = () =>
    p.locator('[data-shape]').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
  const before = await fills();
  await click(p, 'Color');
  await click(p, 'Color #5346df');
  assert.deepEqual(await fills(), Array(3).fill('rgb(83, 70, 223)'));
  assert.equal(await p.locator('[data-wire]').count(), 2);
  await shot(p, 'quick-create-recolored');
  await click(p, 'Undo');
  assert.deepEqual(await fills(), before);
  await p.keyboard.press('Control+k');
  const find = p.getByLabel('Find tools and actions');
  await find.fill('Edit selected dimensions');
  await find.press('Enter');
  const width = sizeField(p, 'Width');
  assert.ok(await width.evaluate((el) => document.activeElement === el));
  await width.press('Tab');
  await p.keyboard.press('Tab');
  await p.keyboard.press('Space');
  assert.equal(await action(p, 'Keep proportions').getAttribute('aria-pressed'), 'true');
  await width.fill('184');
  await width.press('Enter');
  assert.equal(await sizeField(p, 'Height').inputValue(), '184');
  const steps = await p.locator('[data-shape]').evaluateAll((nodes) =>
    nodes.map((el) => [el.dataset.kind, el.offsetLeft, el.offsetWidth, el.offsetHeight]),
  );
  assert.deepEqual(steps, [
    ['rect', 40, 184, 184],
    ['rect', 304, 184, 184],
    ['ellipse', 568, 184, 184],
  ]);
  await shot(p, 'quick-create-sized');
  await p.keyboard.press('Control+z');
  assert.equal(await width.inputValue(), '156');
  assert.equal(await p.locator('[data-wire]').count(), 2);
});

test('select similar pages long names, protects IME and finds an offscreen layer at 200% zoom', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  const shapes = Array.from({ length: 82 }, (_, i) => ({
    id: 'item-' + i,
    kind: 'rect',
    name: i === 81 ? '预订入口 / ' + 'Summer itinerary · '.repeat(7) : 'Other ' + i,
    x: 185 * (i % 10),
    y: 185 * Math.floor(i / 10),
    width: 156,
    height: 156,
    radius: 12,
    text: 'Step',
    z: i + 1,
    angle: 0,
    fill: '#176AC4',
    ink: '#ffffff',
    size: 22,
  }));
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Long.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Long labels', shapes })),
    });
  const ref = card(p, 'item-81');
  await ref.waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await ref.click();
  await click(p, 'Zoom and navigation');
  const zoom = p.getByLabel('Zoom percentage');
  await zoom.fill('200');
  await zoom.press('Enter');
  await p.getByText('200%', { exact: true }).waitFor();
  const root = p.locator('.pr-root');
  await root.focus();
  await root.dispatchEvent('keydown', {
    key: 'a',
    code: 'KeyA',
    altKey: true,
    ctrlKey: true,
    isComposing: true,
    bubbles: true,
  });
  const d = similarDialog(p);
  assert.equal(await d.count(), 0);
  await p.keyboard.press('Control+Alt+a');
  await d.getByText('82 of 82 selected').waitFor();
  const list = d.getByRole('group', { name: 'Matching layers' });
  const rows = list.getByRole('checkbox');
  assert.equal(await rows.count(), 40);
  assert.match(await list.locator('label').first().innerText(), /Reference/);
  for (const count of [80, 82]) {
    await d.getByRole('button', { name: 'Show more' }).click();
    assert.equal(await rows.count(), count);
  }
  assert.equal(await list.evaluate((el) => el.scrollWidth - el.clientWidth), 0);
  await d.getByRole('button', { name: 'Clear', exact: true }).click();
  await rows.last().check();
  await d.getByLabel('Zoom to fit').check();
  await d.getByRole('button', { name: 'Select', exact: true }).click();
  await card(p, 'item-80').waitFor();
  assert.deepEqual(await selectedIds(p), ['item-80']);
});

for (const engine of [chromium, firefox, webkit])
  test(
    engine.name() + ' quick create turns without covering the earlier steps or moving the saved view',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 70000 },
    async (t) => {
      const { page } = await setup(t, engine);
      const p = await page();
      await p.setViewportSize({ width: 1280, height: 812 });
      const shapes = ['Idea', 'Prototype', 'Handoff'].map((text, i) => ({
        kind: i === 2 ? 'ellipse' : 'rect',
        id: 'card-' + i,
        text,
        x: 40 + i * 236,
        y: 120,
        width: 156,
        height: 156,
        angle: 0,
        z: i + 1,
        fill: '#176AC4',
        ink: '#ffffff',
        size: 21,
      }));
      await p.locator('input[accept*=".foldot,"]').setInputFiles({
        name: 'Turn.foldot',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Turn', grid: 'dots', shapes })),
      });
      await card(p, 'card-2').waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      const cards = p.locator('[data-shape]');
      const bounds = () => cards.evaluateAll((items) => items.map((el) => el.getBoundingClientRect().toJSON()));
      for (const [index, direction] of [[2, 'Down'], [0, 'Up']]) {
        await card(p, 'card-' + index).click();
        const before = await bounds();
        await p.keyboard.press('Control+Shift+Enter');
        const menu = stepMenu(p);
        await menu.waitFor();
        await p.keyboard.press('Shift+Arrow' + direction);
        await menu.getByRole('menuitem', { name: 'Diamond' }).hover();
        const preview = p.locator('.pr-quick-preview.pr-diamond');
        await preview.waitFor();
        const box = await menu.boundingBox();
        for (const item of [...(await bounds()), await preview.boundingBox()]) {
          assert.ok(
            item.x + item.width <= box.x ||
              box.x + box.width <= item.x ||
              item.y + item.height <= box.y ||
              box.y + box.height <= item.y,
          );
          assert.ok(item.x >= 0 && item.x + item.width <= 1280);
        }
        if (engine === chromium) await shot(p, 'quick-turn-' + direction);
        await p.keyboard.press('Escape');
        await menu.waitFor({ state: 'detached' });
        assert.deepEqual(await bounds(), before);
        assert.equal(await p.locator('[data-wire]').count(), 0);
        await p.keyboard.press('Escape');
      }
    },
  );

async function openFieldExample(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/ridge-layout.foldot');
  await card(p, 'copy-22').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const resetFont = (p) => p.getByRole('button', { name: /^Font size .*Reset to design$/ });
const resetOpacity = 'Reset opacity to design';
const fieldValues = (p) =>
  card(p, 'copy-22').evaluate((el) => [
    el.innerText,
    el.style.fontSize,
    el.style.opacity,
    el.style.left,
    el.style.width,
  ]);
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' selective appearance reset keeps local layout, follows future edits and reopens offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openFieldExample(p);
      await inspectRidge(p, card(p, 'copy-22'));
      await setRidgeNumber(p, 'Opacity %', 85);
      const reset = resetFont(p);
      await reset.waitFor();
      const before = await fieldValues(p);
      assert.equal(before[1], '26px');
      assert.equal(before[2], '0.85');
      assert.equal(await reset.locator('small').innerText(), '26 → 32');
      await reset.press('Enter');
      await reset.waitFor({ state: 'detached' });
      assert.equal(await editContent(p).count(), 0);
      assert.ok(
        await p
          .getByRole('button', { name: /^Opacity .*Reset to design$/ })
          .evaluate((el) => el === document.activeElement),
      );
      const after = [...before];
      after[1] = '32px';
      assert.deepEqual(await fieldValues(p), after);
      await p.keyboard.press('Control+z');
      assert.deepEqual(await fieldValues(p), before);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await fieldValues(p), after);
      await click(p, 'Go to design');
      await card(p, 'title').waitFor();
      await setRidgeNumber(p, 'Font size', 30);
      await p.getByLabel('Go to linked screen').selectOption({ index: 2 });
      await action(p, 'Go to design').waitFor();
      await ridgeOverview(p);
      after[1] = '30px';
      assert.deepEqual(await fieldValues(p), after);
      const copy = await page(await save(p, 'reset-field', 'Editable'));
      await copy.keyboard.press('Shift+1');
      assert.deepEqual(await fieldValues(copy), after);
      await card(copy, 'copy-22').click();
      await copy.keyboard.press('Control+k');
      await copy.keyboard.type(resetOpacity);
      await copy.getByRole('option', { name: resetOpacity }).waitFor();
      await copy.keyboard.press('Enter');
      await action(copy, 'Properties').click();
      assert.equal(await copy.getByRole('group', { name: 'Local appearance changes' }).count(), 0);
      await action(copy, 'Reset X to design').waitFor();
      await ridgeOverview(copy);
      await click(copy, 'Undo');
      assert.deepEqual(await fieldValues(copy), after);
      const file = await save(copy, 'field-review', 'Presentation');
      const data = JSON.parse(readFileSync(file, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(data.graph), /instanceOf|overrides|layoutLink|storySlot/);
    },
  );
test('selective appearance reset targets stay reachable on a narrow touchscreen', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openFieldExample(p);
  await card(p, 'copy-22').tap();
  await action(p, 'Properties').tap();
  const button = resetFont(p);
  const box = await button.boundingBox();
  assert.ok(box.height >= 44 && box.width >= 44);
  await button.tap();
  assert.equal((await fieldValues(p))[1], '32px');
  assert.equal(await button.count(), 0);
  assert.ok(await action(p, 'Go to design').evaluate((el) => el === document.activeElement));
  await action(p, 'Reset X to design').tap();
  assert.equal((await fieldValues(p))[3], '472px');
});
test(
  'selective appearance reset follows a live design update and respects a peer lock',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const host = await page();
    await openFieldExample(host);
    await click(host, 'Share');
    const url = await host.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      await inspectRidge(p, card(p, 'copy-22'));
    }
    await click(b, 'Go to design');
    await card(b, 'title').waitFor();
    await setRidgeNumber(b, 'Font size', 28);
    await resetFont(a).getByText('26 → 28', { exact: true }).waitFor();
    await resetFont(a).click();
    assert.equal((await fieldValues(a))[1], '28px');
    await setRidgeNumber(b, 'Font size', 30);
    await a.waitForFunction(() => document.querySelector('[data-shape=copy-22]')?.style.fontSize === '30px');
    await a.keyboard.press('Control+z');
    assert.equal((await fieldValues(a))[1], '26px');
    await b.getByLabel('Go to linked screen').selectOption({ index: 2 });
    await action(b, 'Go to design').waitFor();
    await ridgeOverview(b);
    await card(b, 'copy-22').click();
    await click(b, 'Lock');
    await resetFont(a).waitFor({ state: 'detached' });
    assert.equal((await fieldValues(a))[1], '26px');
  },
);

const compareDialog = (p) => p.getByRole('dialog', { name: 'Compare screen styles' });
const screenSizes = (p) =>
  p.evaluate(() =>
    [12, 22, 32].map((i) => document.querySelector('[data-shape=copy-' + i + ']')?.style.fontSize),
  );
async function openStyleScreens(p) {
  const graph = JSON.parse(readFileSync('examples/ridge-layout.foldot', 'utf8'));
  for (const [id, patch] of [
    ['copy-12', { size: 23, ink: '#97435C' }],
    ['copy-22', { opacity: 0.85 }],
    ['copy-32', { size: 25 }],
    ['copy-43', { fill: '#843F59' }],
  ]) {
    const item = graph.entities.find((s) => s.id === 'shape:' + id).properties;
    Object.assign(item, patch);
    item.overrides.push(...Object.keys(patch));
    if (id === 'copy-32') item.locked = true;
  }
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Style.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
  await card(p, 'copy-22').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' compare screen styles previews across frames and preserves locked layers, layout and offline links',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 95000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openStyleScreens(p);
      const before = await fieldValues(p);
      await card(p, 'copy-22').click();
      await p.keyboard.press('Control+Alt+l');
      const d = compareDialog(p);
      const filter = d.getByLabel('Filter by property');
      await filter.waitFor();
      assert.ok(await d.getByLabel('Filter by screen').evaluate((el) => el === document.activeElement));
      assert.ok(await action(p, 'Reset styles').isDisabled());
      await filter.selectOption('size');
      const locked = d.getByRole('checkbox', { name: /Locked/ });
      assert.ok(await locked.isDisabled());
      const preview = d.getByRole('img', { name: 'After reset · Screen 02' });
      const image = await preview.getAttribute('src');
      await click(p, 'Select matches (2)');
      await d.getByText('2 selected · 2 screens').waitFor();
      assert.notEqual(await preview.getAttribute('src'), image);
      assert.equal(await locked.isChecked(), false);
      assert.deepEqual(await screenSizes(p), ['23px', '26px', '25px']);
      await filter.selectOption('opacity');
      await d.getByText(/2 outside filter/).waitFor();
      await click(p, 'Selected only');
      assert.equal(await d.getByRole('checkbox').count(), 2);
      await click(p, 'Back to matches');
      assert.equal(await d.getByRole('checkbox').count(), 1);
      await click(p, 'Clear all');
      await p.keyboard.press('Control+Enter');
      assert.ok(await d.isVisible());
      await filter.selectOption('size');
      await click(p, 'Select matches (2)');
      await p.keyboard.press('Control+Enter');
      await d.waitFor({ state: 'detached' });
      const sizes = ['32px', '32px', '25px'];
      assert.deepEqual(await screenSizes(p), sizes);
      assert.deepEqual(
        await fieldValues(p),
        before.map((value, i) => (i === 1 ? '32px' : value)),
      );
      await p.keyboard.press('Control+z');
      assert.deepEqual(await screenSizes(p), ['23px', '26px', '25px']);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await screenSizes(p), sizes);
      const q = await page(await save(p, 'style-checked', 'Editable'));
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      assert.deepEqual(await screenSizes(q), sizes);
      await inspectRidge(q, card(q, 'copy-22'));
      await click(q, 'Go to design');
      await card(q, 'title').waitFor();
      await setRidgeNumber(q, 'Font size', 29);
      await click(q, 'Compare screen styles');
      const review = compareDialog(q);
      await review.getByLabel('Filter by property').selectOption('size');
      assert.equal(await review.getByRole('checkbox').count(), 1);
      assert.ok(await action(q, 'Select matches (0)').isDisabled());
      await q.keyboard.press('Escape');
      assert.ok(await action(q, 'Compare screen styles').evaluate((el) => el === document.activeElement));
      await q.getByLabel('Go to linked screen').selectOption({ index: 2 });
      await action(q, 'Go to design').waitFor();
      await ridgeOverview(q);
      assert.deepEqual(await screenSizes(q), ['29px', '29px', '25px']);
      const result = await save(q, 'style-show', 'Presentation');
      const data = JSON.parse(readFileSync(result, 'utf8').match(/id="slides">([^<]+)<\/script>/)[1]);
      assert.doesNotMatch(JSON.stringify(data.graph), /overrides|layoutLink|instanceOf|storySlot/);
    },
  );
test('compare screen styles on touch restores focus, handles empty filters and cancels from Quick actions', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openStyleScreens(p);
  await card(p, 'copy-22').tap();
  await action(p, 'Properties').tap();
  await action(p, 'Compare screen styles').tap();
  const d = compareDialog(p);
  await d.getByLabel('Filter by screen').selectOption('copy-3');
  await d.getByLabel('Filter by property').selectOption('size');
  await d.getByText('No local styles match these filters.').waitFor();
  await d.getByLabel('Filter by property').selectOption('fill');
  assert.ok(
    await d
      .locator('button,select,label')
      .evaluateAll((nodes) => nodes.every((el) => el.offsetHeight >= 44 && el.offsetWidth >= 44)),
  );
  await d.getByRole('checkbox').tap();
  await action(p, 'Cancel').tap();
  assert.ok(await action(p, 'Compare screen styles').evaluate((el) => el === document.activeElement));
  await action(p, 'Close properties').tap();
  await p.keyboard.press('Control+k');
  await p.keyboard.type('Compare screen styles');
  await p.keyboard.press('Enter');
  await d.waitFor();
  assert.ok(await action(p, 'Reset styles').isDisabled());
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  assert.deepEqual(await screenSizes(p), ['23px', '26px', '25px']);
});
test(
  'compare screen styles keeps previews private and rejects a stale selection after a peer lock',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await openStyleScreens(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'copy-22').click();
    await a.keyboard.press('Control+Alt+l');
    const d = compareDialog(a);
    await d.getByLabel('Filter by property').selectOption('size');
    await click(a, 'Select matches (2)');
    assert.equal(await compareDialog(b).count(), 0);
    assert.deepEqual(await screenSizes(b), ['23px', '26px', '25px']);
    await card(b, 'copy-12').click();
    await click(b, 'Lock');
    await d.getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    assert.equal(await action(a, 'Reset styles').count(), 0);
    await click(a, 'Refresh preview');
    assert.ok(await action(a, 'Reset styles').isDisabled());
    await d.getByLabel('Filter by property').selectOption('size');
    await click(a, 'Select matches (1)');
    await click(a, 'Reset styles');
    await b.waitForFunction(() => document.querySelector('[data-shape=copy-22]')?.style.fontSize === '32px');
    assert.deepEqual(await screenSizes(b), ['23px', '32px', '25px']);
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=copy-22]')?.style.fontSize === '26px');
    assert.deepEqual(await screenSizes(b), ['23px', '26px', '25px']);
  },
);

async function printCopy(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/print-copy.foldot');
  await card(p, 'intro').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
async function findProof(p) {
  await p.keyboard.press('Control+f');
  const panel = p.locator('.pr-find');
  await panel.getByLabel('Find text').fill('proof');
  await panel.getByText('6 matches', { exact: true }).waitFor();
  await click(p, 'Whole words');
  await panel.getByText('5 matches', { exact: true }).waitFor();
  await panel.getByLabel('Replacement').fill('sample');
  return panel;
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' checked replacements edit one formatted occurrence and a connector then undo together offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await printCopy(p);
      const panel = await findProof(p);
      const items = panel.getByRole('checkbox');
      assert.equal(await items.count(), 4);
      await items.nth(1).check();
      await items.nth(3).check();
      const query = panel.getByLabel('Find text');
      await query.press('Enter');
      await panel.getByText('1 of 5', { exact: true }).waitFor();
      await query.press('Shift+Enter');
      await panel.getByText('5 of 5', { exact: true }).waitFor();
      await click(p, 'Previous match');
      await panel.getByText('4 of 5', { exact: true }).waitFor();
      await p.getByLabel('Connector label', { exact: true }).waitFor();
      await action(p, 'Replace checked (2)').waitFor();
      await query.press('Control+Enter');
      await panel.getByText('Updated objects: 2').waitFor();
      await click(p, 'Close search');
      assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      assert.equal(await card(p, 'intro').innerText(), 'Check proof, then sample the final cover.');
      assert.equal(await card(p, 'draft').innerText(), 'Prepare proof');
      assert.equal(await p.locator('[data-wire-label=route]').textContent(), 'sample approved');
      const file = await save(p, 'checked', 'Editable');
      const graph = JSON.parse(
        Buffer.from(readFileSync(file, 'utf8').match(/id="board">([^<]+)<\/script>/)[1], 'base64').toString(),
      );
      const props = (id) => graph.entities.find((e) => e.id === 'shape:' + id).properties;
      assert.deepEqual(props('intro').marks, [
        { format: 'bold', start: 6, end: 11 },
        { format: 'italic', start: 18, end: 24 },
      ]);
      assert.equal(props('archive').text, 'Archive  /  Signed proof');
      assert.equal(props('route').text, 'sample approved');
      await p.keyboard.press('Control+z');
      assert.equal(await card(p, 'intro').innerText(), 'Check proof, then proof the final cover.');
      assert.equal(await p.locator('[data-wire-label=route]').textContent(), 'Proof approved');
      const q = await page(file);
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await q.keyboard.press('Control+f');
      await q.getByLabel('Find text').fill('sample');
      await q.getByText('2 matches', { exact: true }).waitFor();
      await q.getByLabel('Replacement').fill('draft');
      await click(q, 'Replace all');
      await q.getByText('Updated objects: 2').waitFor();
      await click(q, 'Close search');
      const revised = await page(await save(q, 'revised'));
      assert.equal(await card(revised, 'intro').innerText(), 'Check proof, then draft the final cover.');
      assert.equal(await revised.locator('[data-wire-label=route]').textContent(), 'draft approved');
    },
  );
test('checked replacements respect a selected frame, keep touch navigation reachable and protect IME', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await printCopy(p);
  await card(p, 'press').tap({ position: { x: 6, y: 8 } });
  await p.keyboard.press('Control+f');
  const panel = p.locator('.pr-find'),
    query = panel.getByLabel('Find text');
  await query.fill('proof');
  await click(p, 'Selection');
  await panel.getByText('5 matches', { exact: true }).waitFor();
  const check = panel.getByRole('checkbox').nth(1);
  await check.locator('..').tap();
  await query.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, bubbles: true });
  assert.equal(await p.getByRole('button', { name: /Show search results/ }).count(), 0);
  await action(p, 'Next match').tap();
  await p.getByRole('button', { name: /Show search results/ }).waitFor();
  await action(p, 'Next match').tap();
  await p.getByRole('button', { name: /Show search results/ }).tap();
  assert.equal(await check.isChecked(), true);
  assert.equal(await action(p, 'Selection').getAttribute('aria-pressed'), 'true');
  assert.ok(
    await panel
      .locator('button,label')
      .evaluateAll((els) => els.every((el) => el.offsetWidth >= 44 && el.offsetHeight >= 44)),
  );
  await query.press('Escape');
  assert.equal(await panel.count(), 0);
  assert.equal(await card(p, 'intro').innerText(), 'Check proof, then proof the final cover.');
});
test(
  'checked replacements discard stale picks after a peer edit and synchronize a fresh batch',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await printCopy(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const panel = await findProof(a);
    await panel.getByRole('checkbox').nth(2).check();
    await card(b, 'draft').dblclick();
    await editContent(b).fill('Prepare final');
    await editContent(b).press('Enter');
    await panel.getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    assert.equal(await action(a, 'Replace all').count(), 0);
    await click(a, 'Review latest');
    await panel.getByText('4 matches', { exact: true }).waitFor();
    await panel.getByRole('checkbox').first().check();
    await click(a, 'Replace checked (1)');
    await b.locator('[data-shape=intro]').filter({ hasText: 'Check sample' }).waitFor();
    await click(a, 'Close search');
    await a.keyboard.press('Control+z');
    await b.locator('[data-shape=intro]').filter({ hasText: 'Check proof' }).waitFor();
    assert.equal(await card(b, 'draft').innerText(), 'Prepare final');
  },
);

test('checked replacements keep 61 picks across pages and undo only the checked occurrences', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  const graph = JSON.parse(readFileSync('examples/print-copy.foldot', 'utf8'));
  const first = graph.entities.find((e) => e.id === 'shape:title');
  const repeated = Array(60).fill('ink').join(' ');
  first.properties.text = repeated;
  graph.entities.push(
    { id: 'page:next', type: 'page', properties: { name: 'Next', position: 1 } },
    { ...first, id: 'shape:next', properties: { ...first.properties, text: 'ink & ink', z: 9 } },
  );
  graph.relations.push({ from: 'shape:next', kind: 'page', target: 'page:next' });
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'Proof.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(graph)),
  });
  await card(p, 'title').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('Control+f');
  const panel = p.locator('.pr-find');
  const query = panel.getByLabel('Find text');
  await query.fill('ink');
  await panel.getByText('60 matches', { exact: true }).waitFor();
  await click(p, 'All pages');
  await panel.getByText('62 matches', { exact: true }).waitFor();
  await panel.getByLabel('Replacement').fill('oil');
  const boxes = panel.getByRole('checkbox');
  assert.equal(await boxes.count(), 60);
  for (const box of await boxes.all()) await box.check();
  await click(p, 'Next results');
  assert.equal(await boxes.count(), 2);
  await boxes.last().check();
  await click(p, 'Previous results');
  assert.equal(await panel.locator('input:checked').count(), 60);
  await query.press('Shift+Enter');
  await panel.getByText('62 of 62', { exact: true }).waitFor();
  await card(p, 'next').waitFor();
  assert.ok(await boxes.last().isChecked());
  await query.press('Enter');
  await panel.getByText('1 of 62', { exact: true }).waitFor();
  const bounds = await card(p, 'title').boundingBox();
  assert.ok(bounds.x + bounds.width < (await panel.boundingBox()).x);
  await click(p, 'Replace checked (61)');
  await panel.getByText('Updated objects: 2').waitFor();
  await query.press('Escape');
  const snapshot = async (name) => {
    const file = await save(p, name, 'Editable');
    const data = readFileSync(file, 'utf8').match(/id="board">([^<]+)<\/script>/)[1];
    const items = JSON.parse(Buffer.from(data, 'base64').toString()).entities;
    return ['title', 'next'].map((id) => items.find((e) => e.id === 'shape:' + id).properties.text);
  };
  assert.deepEqual(await snapshot('batch'), [repeated.replaceAll('ink', 'oil'), 'ink & oil']);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await snapshot('undo'), [repeated, 'ink & ink']);
});

test('checked replacements leave a tall landscape result clear of search and formatting controls', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await p.setViewportSize({ width: 844, height: 390 });
  await printCopy(p);
  await p.keyboard.press('Control+f');
  const query = p.getByLabel('Find text');
  await query.fill('proofreader');
  await query.press('Enter');
  const bar = p.getByRole('button', { name: /Show search results/ });
  await bar.waitFor();
  const bounds = await p.locator('.pr-find').boundingBox();
  const note = await card(p, 'check').boundingBox();
  assert.ok(note.y > bounds.y + bounds.height, JSON.stringify({ bounds, note }));
  assert.equal(await p.locator('.pr-options:visible').count(), 0);
  await bar.tap();
  await p.keyboard.press('Control+f');
  assert.ok(
    await query.evaluate((el) => el === document.activeElement && el.selectionEnd === el.value.length),
  );
  await query.press('Escape');
});

test('quick create keeps the next port reachable after keyboard repeats at the viewport edge', async (t) => {
  const { page } = await setup(t);
  for (const [width, height, touch] of [
    [1360, 840, false],
    [390, 844, true],
    [844, 390, true],
  ]) {
    const p = await page(undefined, touch);
    await p.setViewportSize({ width, height });
    await repeatSample(p);
    await card(p, 'seed').click();
    const field = editContent(p);
    for (let i = 0; i < 4; i++) {
      await p.keyboard.press('Control+Enter');
      await field.fill('Step ' + (i + 2));
    }
    const port = startHandle(p, 'right');
    const rect = await port.boundingBox();
    assert.ok(rect.width >= (touch ? 43.99 : 23.99));
    assert.ok(rect.x + rect.width <= width - 11, JSON.stringify({ width, rect }));
    assert.ok(
      await port.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el;
      }),
    );
    assert.equal(await p.locator('[data-wire]').count(), 4);
    await shot(p, 'repeat-port-' + width);
    if (touch) {
      await port.tap();
      await text(p, 'Step 5').waitFor();
      await p.keyboard.press('Escape');
    } else {
      await port.click();
      await stepMenu(p).getByRole('menuitem', { name: 'Ellipse', exact: true }).click();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await field.fill('Done');
      await field.press('Enter');
      assert.equal(await p.locator('[data-wire]').count(), 5);
      await text(p, 'Done').waitFor();
    }
    await p.close();
  }
});

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' quick create keeps earlier steps readable while editing a horizontal flow in landscape',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page(undefined, true);
      await p.setViewportSize({ width: 844, height: 390 });
      await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/quick-chain.foldot');
      const end = card(p, 'last');
      await end.waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      const original = await end.boundingBox();
      await end.dblclick();
      const field = editContent(p);
      await field.fill('Final');
      const clear = async (page) => {
        const bar = page.getByRole('toolbar', { name: 'Selection' });
        await bar.waitFor();
        const overlaps = await bar.evaluate((el) => {
          const a = el.getBoundingClientRect();
          return [
            ...document.querySelectorAll(
              '[data-shape], [data-port], .pr-top, .pr-tools, .pr-zoom, .pr-actions',
            ),
          ]
            .filter((node) => {
              const b = node.getBoundingClientRect();
              return (
                b.width &&
                b.height &&
                b.left < a.right &&
                b.right > a.left &&
                b.top < a.bottom &&
                b.bottom > a.top
              );
            })
            .map(
              (node) =>
                node.getAttribute('data-shape') ??
                node.getAttribute('data-port') ??
                node.getAttribute('class'),
            );
        });
        assert.deepEqual(overlaps, []);
        const box = await bar.boundingBox();
        assert.ok(box.x >= 8 && box.x + box.width <= 836 && box.height >= 44 && box.width >= 200);
        assert.ok(await editContent(page).evaluate((el) => el === document.activeElement));
      };
      await clear(p);
      assert.deepEqual(await end.boundingBox(), original);
      if (engine === chromium) await shot(p, 'landscape-chain');
      await field.press('Control+Enter');
      await field.fill('Sent');
      await clear(p);
      assert.equal(await p.locator('[data-wire]').count(), 3);
      await field.press('Enter');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const copy = await page(await save(p, 'landscape', 'Editable'), true);
      await copy.setViewportSize({ width: 844, height: 390 });
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-kind=ellipse]').filter({ hasText: 'Sent' }).dblclick();
      await editContent(copy).waitFor();
      await clear(copy);
      await editContent(copy).fill('Delivered');
      await editContent(copy).press('Enter');
      await text(copy, 'Delivered').waitFor();
      await copy.keyboard.press('Control+z');
      await text(copy, 'Sent').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 3);
    },
  );

async function quickChain(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/quick-chain.foldot');
  await card(p, 'last').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const findStep = (p) => p.getByRole('combobox', { name: 'Find existing step' });
const existingPanel = (p) => p.getByRole('group', { name: 'Connect to existing step' });
async function returnToStep(p, label = 'Try again') {
  await card(p, 'last').click();
  await p.keyboard.press('Control+Shift+Enter');
  await quickLabel(p).fill(label);
  await quickLabel(p).press('Enter');
  await p.keyboard.press('e');
  await findStep(p).fill('step');
  await p.locator('[data-link-target=step]').waitFor();
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' quick link returns from a typed label to an existing step, undo and offline replay',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await quickChain(p);
      const before = await card(p, 'last').boundingBox();
      await returnToStep(p);
      const search = findStep(p);
      assert.ok(await search.evaluate((el) => document.activeElement === el));
      await search.dispatchEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        isComposing: true,
        bubbles: true,
      });
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await search.fill('missing');
      await existingPanel(p).getByText('No matching steps').waitFor();
      assert.ok(await existingPanel(p).getByRole('button', { name: 'Connect', exact: true }).isDisabled());
      await search.press('Escape');
      await stepMenu(p).waitFor();
      assert.equal(await quickLabel(p).inputValue(), 'Try again');
      await p.keyboard.press('Escape');
      assert.deepEqual(await card(p, 'last').boundingBox(), before);
      await card(p, 'last').dblclick();
      await editContent(p).fill('Review');
      await editContent(p).press('Control+Shift+Enter');
      await quickLabel(p).fill('Try again');
      await click(p, 'Use existing');
      assert.equal(await p.locator('.pr-quick-preview').count(), 0);
      await search.press('ArrowDown');
      await p.locator('[data-link-target=by]').waitFor();
      await search.press('ArrowUp');
      await p.locator('[data-link-target=step]').waitFor();
      const path = await p.locator('[data-quick-path]').getAttribute('d');
      const first = await p.locator('[data-wire=first-link]').getAttribute('d');
      assert.equal(await p.locator('[data-shape]').count(), 3);
      await search.press('Enter');
      await existingPanel(p).waitFor({ state: 'hidden' });
      assert.equal(await p.locator('[data-wire]').count(), 3);
      assert.equal(await p.locator('[data-wire]').last().getAttribute('d'), path);
      assert.equal(await p.locator('[data-wire=first-link]').getAttribute('d'), first);
      assert.equal(await p.locator('.pr-picked').getAttribute('data-shape'), 'step');
      await p.keyboard.press('Control+z');
      assert.equal(await p.locator('[data-wire]').count(), 2);
      assert.equal(await card(p, 'last').innerText(), 'Review');
      await p.keyboard.press('Control+Shift+z');
      await p.keyboard.press('Escape');
      const file = await save(p, 'return', 'Editable');
      const graph = sourcePayload(file);
      const edge = graph.entities.find((e) => e.properties.text === 'Try again');
      assert.equal(edge.type, 'wire');
      assert.equal(edge.properties.routing, 'curve');
      assert.equal(edge.properties.fromPort, 'right');
      assert.ok(edge.properties.autoRoute);
      assert.deepEqual(
        graph.relations
          .filter((r) => r.from === edge.id && r.kind !== 'page')
          .map((r) => [r.kind, r.target])
          .sort(),
        [
          ['from', 'shape:last'],
          ['to', 'shape:step'],
        ],
      );
      const copy = await page(file);
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'last').click();
      await copy.keyboard.press('Control+Shift+Enter');
      await click(copy, 'Use existing');
      await findStep(copy).fill('Step');
      await existingPanel(copy).getByRole('alert').waitFor();
      assert.ok(await existingPanel(copy).getByRole('button', { name: 'Connect', exact: true }).isDisabled());
      await quickLabel(copy).fill('Another round');
      await quickLabel(copy).press('Enter');
      await findStep(copy).press('Enter');
      assert.equal(await copy.locator('[data-wire]').count(), 4);
      const again = await page(await save(copy, 'parallel-return'));
      await again.locator('[data-wire-label]').filter({ hasText: 'Another round' }).waitFor();
      assert.equal(await again.locator('[data-shape]').count(), 3);
      assert.equal(await again.locator('[data-wire]').count(), 4);
    },
  );

test('quick link on touch searches a large page and keeps its selected target clear at 200% zoom', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  const graph = JSON.parse(readFileSync('examples/quick-chain.foldot', 'utf8'));
  const model = graph.entities.find((e) => e.id === 'shape:by');
  for (let i = 0; i < 82; i++) {
    const id = 'shape:proof-' + i;
    graph.entities.push({
      ...model,
      id,
      properties: { ...model.properties, text: 'Proof', name: '图层 ' + i, x: 900 + 210 * i, z: i + 6 },
    });
    graph.relations.push({ from: id, kind: 'page', target: 'page:first' });
  }
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'proofs.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
  await card(p, 'last').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Control+f');
  await p.getByLabel('Find text').fill('step');
  await p.locator('.pr-result').last().tap();
  await action(p, 'Close search').tap();
  await click(p, 'Zoom and navigation');
  const zoom = p.getByLabel('Zoom percentage');
  await zoom.fill('200');
  await zoom.press('Enter');
  await p.getByText('200%', { exact: true }).waitFor();
  await action(p, 'Quick create').tap();
  await action(p, 'Use existing').tap();
  const search = findStep(p),
    d = existingPanel(p);
  await search.fill('Proof');
  const options = d.getByRole('listbox').getByRole('option');
  assert.equal(await options.count(), 40);
  for (const [width, height] of [[320, 568], [640, 406], [844, 390], [390, 844]]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(() => {
      const panel = document.querySelector('[data-quick-link]');
      const target = document.querySelector('[data-link-target]');
      if (!target || !panel || panel.scrollHeight > panel.clientHeight + 1) return false;
      const bounds = panel.getBoundingClientRect();
      const card = target.getBoundingClientRect();
      if (card.left < 0 || card.top < 0 || card.right > innerWidth || card.bottom > innerHeight)
        return false;
      const overlaps = (b) =>
        b.right > bounds.left && b.left < bounds.right && b.bottom > bounds.top && b.top < bounds.bottom;
      const bars = [...document.querySelectorAll('.pr-top,.pr-actions,.pr-zoom,.pr-tools')];
      return !overlaps(card) && bars.every((bar) =>
        getComputedStyle(bar).visibility === 'hidden' || !overlaps(bar.getBoundingClientRect()));
    });
    await quickLabel(p).fill('x'.repeat(26));
    await d.getByRole('alert').waitFor();
    assert.ok(await d.getByRole('button', { name: 'Connect', exact: true }).isDisabled());
    await quickLabel(p).fill('');
    await quickLabel(p).press('Enter');
    await p.locator('[data-link-target]').waitFor();
  }
  await search.press('ArrowUp');
  await p.locator('[data-link-target=proof-81]').waitFor();
  assert.equal(await options.count(), 2);
  await d.getByRole('button', { name: 'Previous' }).tap();
  assert.equal(await options.count(), 40);
  await search.fill('图层 81');
  assert.equal(await options.count(), 1);
  await options.tap();
  assert.ok(
    await d
      .locator('input,button,select,[role=option]')
      .evaluateAll((nodes) => nodes.every((el) => el.offsetHeight >= 44 && el.offsetWidth >= 44)),
  );
  await d.getByRole('button', { name: 'Back' }).tap();
  await p.keyboard.press('Escape');
  await p.getByText('200%', { exact: true }).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 2);
});

test(
  'quick link keeps the draft local and refreshes a peer revision before a shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await quickChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await returnToStep(a);
    await existingPanel(a).getByLabel('End side').selectOption('bottom');
    await existingPanel(a).getByLabel('Connector path').selectOption('elbow');
    assert.equal(await b.locator('[data-quick-path],[data-link-target]').count(), 0);
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await card(b, 'step').dblclick();
    await editContent(b).fill('Brief');
    await editContent(b).press('Enter');
    const d = existingPanel(a);
    await d.getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    assert.equal(await a.locator('[data-quick-path]').count(), 0);
    await d.getByRole('button', { name: 'Refresh' }).click();
    await findStep(a).fill('Brief');
    assert.equal(await d.getByLabel('End side').inputValue(), 'bottom');
    assert.equal(await d.getByLabel('Connector path').inputValue(), 'elbow');
    const expected = await a.locator('[data-quick-path]').getAttribute('d');
    await findStep(a).press('Enter');
    await b.locator('[data-wire-label]').filter({ hasText: 'Try again' }).waitFor();
    assert.equal(await b.locator('[data-wire]').last().getAttribute('d'), expected);
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire-label]').filter({ hasText: 'Try again' }).waitFor({ state: 'hidden' });
    assert.equal(await b.locator('[data-wire]').count(), 2);
    assert.equal(await card(b, 'step').innerText(), 'Brief');
  },
);

test('quick link closes a cycle offline and plays the return as a prototype button', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/return-flow.foldot');
  await card(p, 'last').waitFor();
  const start = await save(p, 'cycle-start', 'Editable');
  const editor = await page(start);
  await editor.keyboard.press('v');
  await editor.keyboard.press('Shift+1');
  await card(editor, 'last').dblclick();
  await editContent(editor).press('Control+Shift+Enter');
  await editor.keyboard.press('Shift+ArrowDown');
  await quickLabel(editor).fill('Revise');
  await quickLabel(editor).press('Enter');
  await editor.keyboard.press('e');
  const query = findStep(editor);
  await query.fill('Brief');
  await existingPanel(editor).getByLabel('End side').selectOption('bottom');
  await editor.locator('[data-link-target=step]').waitFor();
  await query.press('Enter');
  await editor.keyboard.press('Escape');
  const flow = await save(editor, 'cycle');
  const changed = sourcePayload(flow);
  const edge = changed.entities.find((e) => e.type === 'wire' && e.properties.text === 'Revise');
  assert.equal(edge.properties.fromPort, 'bottom');
  assert.equal(edge.properties.toPort, 'bottom');
  const links = changed.relations.filter((r) => r.from === edge.id);
  assert.equal(links.find((r) => r.kind === 'from').target, 'shape:last');
  assert.equal(links.find((r) => r.kind === 'to').target, 'shape:step');
  changed.entities = changed.entities.filter((e) => e !== edge);
  changed.relations = changed.relations.filter((r) => r.from !== edge.id);
  assert.deepEqual(changed, sourcePayload(start));
  const next = await page(flow);
  await next.keyboard.press('v');
  await next.keyboard.press('Shift+1');
  await card(next, 'step').click();
  await next.keyboard.press('Alt+Shift+p');
  const plan = next.getByRole('dialog', { name: 'Prototype from flow' });
  await previewAction(plan, 'Create screens').click();
  await next.locator('.pr-stage .pr-frame').nth(2).waitFor();
  await next.keyboard.press('Escape');
  const demo = await save(next, 'cycle-player', 'Presentation');
  assert.doesNotMatch(readFileSync(demo, 'utf8'), /id="board"|Foldot board menu|<script[^>]+src=/);
  const player = await page(demo);
  for (const name of ['Proof', 'Review', 'Revise', 'Proof'])
    await player.locator('.pr-play').getByRole('button', { name, exact: true }).click();
  assert.equal(await player.locator('.pr-stage,.pr-top,.pr-tools').count(), 0);
});

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' quick link keeps the destination readable and commits the previewed sides and path',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await quickChain(p);
      await returnToStep(p);
      const panel = existingPanel(p);
      const start = panel.getByLabel('Start side'),
        end = panel.getByLabel('End side'),
        path = panel.getByLabel('Connector path');
      const preview = p.locator('[data-quick-path]');
      const target = p.locator('[data-link-target=step]');
      const hit = await card(p, 'step').boundingBox();
      const ring = await target.locator('.pr-selection-ring').boundingBox();
      assert.ok(Math.abs(hit.width + 8 - ring.width) < 0.2);
      const center = () =>
        p.screenshot({
          animations: 'disabled',
          clip: {
            x: hit.x + hit.width / 4,
            y: hit.y + hit.height / 3,
            width: hit.width / 2,
            height: hit.height / 3,
          },
        });
      const pixels = await center();
      await target.evaluate((el) => {
        el.style.visibility = 'hidden';
      });
      assert.ok(pixels.equals(await center()), 'The destination highlight must not paint over the label');
      await target.evaluate((el) => {
        el.style.removeProperty('visibility');
      });
      assert.equal(await start.inputValue(), 'right');
      assert.equal(await end.inputValue(), '');
      assert.equal(await path.inputValue(), 'curve');
      await start.selectOption('bottom');
      await end.selectOption('bottom');
      const paths = new Set();
      for (const value of ['straight', 'curve', 'elbow']) {
        await path.selectOption(value);
        paths.add(await preview.getAttribute('d'));
      }
      assert.equal(paths.size, 3);
      const search = findStep(p);
      for (const [key, expected] of [['1', 'straight'], ['2', 'curve'], ['3', 'elbow']]) {
        await search.press('Alt+' + key);
        assert.equal(await path.inputValue(), expected);
        assert.equal(await search.inputValue(), 'step');
      }
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await findStep(p).fill('by');
      await p.locator('[data-link-target=by]').waitFor();
      await findStep(p).fill('step');
      await target.waitFor();
      assert.equal(await end.inputValue(), 'bottom');
      const expected = await preview.getAttribute('d');
      await path.press('Control+Enter');
      await panel.waitFor({ state: 'hidden' });
      assert.equal(await p.locator('[data-wire]').count(), 3);
      const line = p.locator('[data-wire]').last();
      assert.equal(await line.getAttribute('d'), expected);
      const id = await line.getAttribute('data-wire');
      await p.keyboard.press('Escape');
      const file = await save(p, 'sides', 'Editable');
      const edge = sourcePayload(file).entities.find((e) => e.id === 'shape:' + id).properties;
      assert.deepEqual(
        [edge.fromPort, edge.toPort, edge.routing, edge.text],
        ['bottom', 'bottom', 'elbow', 'Try again'],
      );
      await p.keyboard.press('Control+z');
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await p.keyboard.press('Control+Shift+z');
      assert.equal(await line.getAttribute('d'), expected);
      const copy = await page(file);
      assert.equal(await wireD(copy, id), expected);
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'step').click();
      await copy.keyboard.press('Control+Shift+Enter');
      await copy.keyboard.press('e');
      const picker = existingPanel(copy);
      assert.equal(await picker.getByLabel('End side').inputValue(), '');
      // The return elbow is now the only incoming connector on the first step.
      // Inherit its appearance, without reusing either of the bottom pins.
      assert.equal(await picker.getByLabel('Start side').inputValue(), 'right');
      assert.equal(await picker.getByLabel('Connector path').inputValue(), 'elbow');
      await findStep(copy).press('Alt+0');
      assert.equal(await picker.getByLabel('Connector path').inputValue(), 'curve');
      await findStep(copy).press('Alt+8');
      assert.equal(await picker.getByLabel('Connector path').inputValue(), 'elbow');
      assert.equal(await picker.getByLabel('Start side').inputValue(), 'right');
      assert.equal(await picker.getByLabel('End side').inputValue(), '');
      await findStep(copy).press('Escape');
      await copy.keyboard.press('Escape');
      assert.equal(await copy.locator('[data-wire]').count(), 3);
    },
  );
}

test('quick link highlights a rotated destination over paper or photos at 200% without inheriting its paint', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  const source = await p
    .locator('.pr-image img')
    .first()
    .evaluate(async (img) => {
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 300;
      c.height = 220;
      c.getContext('2d').drawImage(img, 0, 0, 300, 220);
      return c.toDataURL('image/jpeg');
    });
  const base = {
    x: 0,
    y: 0,
    width: 320,
    height: 240,
    angle: 0,
    kind: 'rect',
    size: 20,
    ink: '#ffffff',
    fill: '#ffffff',
    text: '',
    locked: true,
  };
  const shapes = [
    { ...base, id: 'paper', z: 1 },
    { ...base, id: 'night', z: 2, x: 330, fill: '#102339' },
    { ...base, id: 'photo', z: 3, x: 660, kind: 'image', source },
    ...['light', 'dark', 'image'].map((id, i) => ({
      ...base,
      x: 85 + i * 330,
      y: 80,
      width: 150,
      height: 80,
      angle: 0.2,
      id,
      z: 4 + i,
      locked: false,
      fill: '#23466B',
      opacity: 0.8,
      text: id,
    })),
    {
      ...base,
      id: 'origin',
      x: 420,
      y: 270,
      width: 140,
      height: 64,
      z: 7,
      kind: 'ellipse',
      locked: false,
      fill: '#007668',
      text: 'Review',
    },
  ];
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Backing.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ version: 1, title: 'Backing', paper: '#ffffff', grid: 'plain', shapes }),
      ),
    });
  await card(p, 'origin').waitFor();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  await card(p, 'origin').click();
  await click(p, 'Zoom and navigation');
  const z = p.getByLabel('Zoom percentage');
  await z.fill('200');
  await z.press('Enter');
  await p.keyboard.press('Control+Shift+Enter');
  await p.keyboard.press('e');
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.locator('.pr-root[data-foldot-theme=' + scheme + ']').waitFor();
    for (const tone of ['light', 'dark', 'image']) {
      await findStep(p).fill(tone);
      const target = p.locator('[data-link-target=' + tone + ']');
      await target.waitFor();
      assert.equal(await target.getAttribute('data-underlay'), tone);
      const visual = await target.evaluate((el) => [
        getComputedStyle(el).backgroundColor,
        getComputedStyle(el).opacity,
        getComputedStyle(el.querySelector('.pr-ring-halo')).display,
        el.style.transform,
      ]);
      assert.equal(visual[0], 'rgba(0, 0, 0, 0)');
      assert.equal(visual[1], '1');
      assert.equal(visual[2] === 'none', tone !== 'image');
      assert.equal(visual[3], await card(p, tone).evaluate((el) => el.style.transform));
      const a = await target.boundingBox(),
        b = await card(p, tone).boundingBox();
      assert.deepEqual(a, b);
      if (tone === 'image') await shot(p, 'target-photo-' + scheme);
    }
  }
  await findStep(p).press('Escape');
  await p.keyboard.press('Escape');
  await p.getByText('200%', { exact: true }).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 0);
});

const quickPathField = (p) => p.locator('[data-next-shape]').getByLabel('Connector path', { exact: true });
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' quick create previews the chosen path and continues it until selection changes',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page(),
        press = (key) => p.keyboard.press(key);
      await quickChain(p);
      await card(p, 'step').click();
      await press('Control+Shift+Enter');
      const field = quickPathField(p),
        label = quickLabel(p);
      const preview = () => p.locator('[data-quick-path]').getAttribute('d');
      assert.equal(await field.inputValue(), 'curve');
      await press('l');
      await label.fill('Review');
      await label.dispatchEvent('keydown', {
        code: 'Digit1',
        altKey: true,
        isComposing: true,
        bubbles: true,
      });
      assert.equal(await field.inputValue(), 'curve');
      await label.press('Alt+1');
      assert.equal(await field.inputValue(), 'straight');
      assert.equal(await label.inputValue(), 'Review');
      const direct = await preview();
      await label.press('Enter');
      await press('Alt+3');
      assert.equal(await field.inputValue(), 'elbow');
      assert.notEqual(await preview(), direct);
      await press('Shift+ArrowDown');
      await press('Shift+ArrowRight');
      assert.equal(await field.inputValue(), 'elbow');
      await press('e');
      await findStep(p).waitFor();
      assert.equal(await field.inputValue(), 'elbow');
      await findStep(p).press('Alt+2');
      await findStep(p).press('Escape');
      assert.equal(await field.inputValue(), 'curve');
      await field.selectOption('elbow');
      await stepMenu(p).getByRole('menuitem', { name: 'Diamond' }).focus();
      const approved = await preview();
      assert.equal(await p.locator('[data-wire]').count(), 2);
      if (engine === chromium) await shot(p, 'quick-path');
      await press('Enter');
      const editor = editContent(p);
      await editor.waitFor();
      assert.equal(await p.locator('[data-wire]').last().getAttribute('d'), approved);
      await editor.fill('Inspect');
      await editor.press('Control+Enter');
      await editor.fill('Keep');
      await editor.press('Control+Shift+Enter');
      assert.equal(await field.inputValue(), 'elbow');
      await press('Alt+1');
      await press('Escape');
      await press('Control+Shift+Enter');
      assert.equal(await field.inputValue(), 'elbow');
      await press('Escape');
      await press('Escape');
      await press('Shift+1');
      await card(p, 'step').click();
      await press('Control+Shift+Enter');
      assert.equal(await field.inputValue(), 'curve');
      await field.press('Escape');
      await stepMenu(p).waitFor({ state: 'hidden' });
      await press('Escape');
      const file = await save(p, 'quick-path', 'Editable');
      const routes = (file) =>
        sourcePayload(file)
          .entities.filter((e) => e.type === 'wire')
          .map((e) => e.properties.routing)
          .sort();
      assert.deepEqual(routes(file), ['curve', 'curve', 'elbow', 'elbow']);
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-kind=diamond]').filter({ hasText: 'Inspect' }).click();
      await copy.keyboard.press('Control+Alt+Enter');
      assert.equal(await quickPathField(copy).inputValue(), 'elbow');
      await quickLabel(copy).fill('Return');
      await quickLabel(copy).press('Enter');
      await copy.keyboard.press('Alt+1');
      await copy.keyboard.press('o');
      await editContent(copy).press('Enter');
      await copy.keyboard.press('Escape');
      assert.equal(await copy.locator('[data-wire]').count(), 5);
      await copy.keyboard.press('Control+z');
      assert.equal(await copy.locator('[data-wire]').count(), 4);
      await copy.keyboard.press('Control+Shift+z');
      const again = await save(copy, 'repeat-branch');
      assert.deepEqual(routes(again), ['curve', 'curve', 'elbow', 'elbow', 'straight']);
    },
  );

test('quick create selects an elbow on a free drop and saves the approved route', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await oneStep(p);
  await dragTo(p, startHandle(p, 'right'), [668, 548]);
  await quickPathField(p).selectOption('elbow');
  const choice = stepMenu(p).getByRole('menuitem', { name: 'Ellipse' });
  await choice.focus();
  const d = await p.locator('[data-quick-path]').getAttribute('d');
  await choice.click();
  assert.equal(await p.locator('[data-wire]').getAttribute('d'), d);
  await editContent(p).press('Control+Shift+Enter');
  assert.equal(await quickPathField(p).inputValue(), 'elbow');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  const file = await save(p, 'free-elbow', 'Editable');
  assert.equal(sourcePayload(file).entities.find((e) => e.type === 'wire').properties.routing, 'elbow');
});

test(
  'quick create shares only the confirmed elbow and undoes it with the card',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await quickChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'step').click();
    await a.keyboard.press('Control+Shift+Enter');
    await quickLabel(a).fill('Review');
    await quickLabel(a).press('Enter');
    await a.keyboard.press('Alt+3');
    const shape = stepMenu(a).getByRole('menuitem', { name: 'Diamond' });
    await shape.focus();
    const approved = await a.locator('[data-quick-path]').getAttribute('d');
    assert.equal(await b.locator('[data-quick-path],.pr-quick-preview').count(), 0);
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await shape.click();
    await editContent(a).press('Enter');
    await b.locator('[data-wire-label]').filter({ hasText: 'Review' }).waitFor();
    assert.equal(await b.locator('[data-wire]').last().getAttribute('d'), approved);
    await a.keyboard.press('Escape');
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=diamond]').waitFor({ state: 'detached' });
    assert.equal(await b.locator('[data-wire]').count(), 2);
    assert.equal(await b.locator('[data-shape]').count(), 3);
  },
);

test('quick create keeps path controls and caption readable on a small touch screen', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await quickChain(p);
  await card(p, 'step').tap();
  await action(p, 'Quick create').tap();
  const field = quickPathField(p);
  await field.selectOption('elbow');
  await quickLabel(p).fill('Review');
  const label = p.locator('[data-quick-label]');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(() => {
      const el = document.querySelector('[data-quick-label]');
      const r = document.querySelector('[data-next-shape]').getBoundingClientRect();
      return (
        el &&
        parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a >= 11.99 &&
        r.x >= 0 &&
        r.y >= 0 &&
        r.right <= innerWidth &&
        r.bottom <= innerHeight
      );
    });
    assert.equal(await label.textContent(), 'Review');
    const box = await field.boundingBox();
    assert.ok(box.height >= 44 && box.width >= 44);
    assert.equal(await field.inputValue(), 'elbow');
  }
  await stepMenu(p).getByRole('menuitem', { name: 'Diamond' }).tap();
  await editContent(p).press('Enter');
  assert.equal(await p.locator('[data-wire]').count(), 3);
});

test('quick create keeps an automatic destination visible and restores the view on cancel', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [640, 406]]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await quickChain(p);
    const source = card(p, 'step');
    await source.tap();
    const original = await source.boundingBox();
    await p.keyboard.press('Alt+Shift+n');
    const route = quickPathField(p);
    await route.selectOption('straight');
    await p.waitForFunction(() => {
      const draft = document.querySelector('.pr-quick-preview');
      if (!draft) return false;
      const picker = document.querySelector('[data-drop-picker]').getBoundingClientRect();
      return [draft, document.querySelector('[data-shape=step]')].every((node) => {
        const r = node.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
          (r.right <= picker.left || r.left >= picker.right || r.top >= picker.bottom || r.bottom <= picker.top);
      });
    });
    assert.ok((await route.boundingBox()).width >= 88);
    await route.press('Escape');
    await stepMenu(p).waitFor({ state: 'hidden' });
    assert.deepEqual(await source.boundingBox(), original);
    assert.equal(await p.locator('[data-wire]').count(), 2);
    await p.close();
  }
});

const quickPattern = (p) => p.locator('[data-next-shape]').getByLabel('Line pattern', { exact: true });
const patternPaint = (line, committed = false) =>
  line.evaluate((node, saved) => {
    const path = saved ? node.previousElementSibling : node;
    const attr = (key) => path.getAttribute(key);
    return {
      d: attr('d'),
      dash: attr('stroke-dasharray'),
      offset: attr('stroke-dashoffset'),
      length: attr('pathLength'),
      width: attr('stroke-width'),
    };
  }, committed);

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' quick create combines six line patterns with paths and repeats only the committed choice',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 80000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      const press = (key) => p.keyboard.press(key);
      await quickChain(p);
      await card(p, 'step').click();
      await press('Control+Shift+Enter');
      const field = quickPattern(p),
        line = p.locator('[data-quick-path]');
      assert.equal(await field.inputValue(), 'solid');
      await press('l');
      await quickLabel(p).fill('Check');
      await quickLabel(p).dispatchEvent('keydown', {
        code: 'Digit4',
        altKey: true,
        isComposing: true,
        bubbles: true,
      });
      assert.equal(await field.inputValue(), 'solid');
      const patterns = new Set();
      for (const style of ['dotted', 'short-dash', 'dashed', 'long-dash', 'dash-dot', 'solid']) {
        await press('Alt+4');
        assert.equal(await field.inputValue(), style);
        const paint = await patternPaint(line);
        patterns.add(paint.dash);
        assert.equal(paint.dash === null, style === 'solid');
        if (paint.dash) {
          const period = paint.dash
            .split(' ')
            .map(Number)
            .reduce((a, b) => a + b);
          assert.ok(Math.abs(paint.length / period - Math.round(paint.length / period)) < 1e-6);
          assert.ok(Number(paint.offset) > 0);
        }
      }
      assert.equal(patterns.size, 6);
      await quickLabel(p).press('Enter');
      await field.selectOption('dash-dot');
      await stepMenu(p).getByRole('menuitem', { name: 'Diamond' }).focus();
      await press('Alt+3');
      await press('Shift+ArrowDown');
      await press('Shift+ArrowRight');
      assert.equal(await field.inputValue(), 'dash-dot');
      assert.equal(await quickPathField(p).inputValue(), 'elbow');
      assert.equal(await quickLabel(p).inputValue(), 'Check');
      await press('e');
      await findStep(p).waitFor();
      assert.equal(await field.inputValue(), 'dash-dot');
      await findStep(p).press('Escape');
      const approved = await patternPaint(line);
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await press('Enter');
      const editor = editContent(p);
      await editor.waitFor();
      assert.deepEqual(await patternPaint(p.locator('[data-wire]').last(), true), approved);
      await editor.fill('Inspect');
      await editor.press('Control+Shift+Enter');
      assert.equal(await field.inputValue(), 'dash-dot');
      await field.selectOption('dotted');
      await field.press('Escape');
      await press('Control+Enter');
      await editor.fill('Sign off');
      await editor.press('Enter');
      await press('Escape');
      await press('Shift+1');
      await card(p, 'last').click();
      await press('Control+Shift+Enter');
      assert.equal(await field.inputValue(), 'solid');
      await press('Escape');
      await press('Escape');
      const file = await save(p, 'quick-pattern', 'Editable');
      const styles = (file) =>
        sourcePayload(file)
          .entities.filter((e) => e.type === 'wire')
          .map((e) => (e.properties.dash ?? 'solid') + '/' + e.properties.routing)
          .sort();
      assert.deepEqual(styles(file), ['dash-dot/elbow', 'dash-dot/elbow', 'solid/curve', 'solid/curve']);
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-kind=diamond]').filter({ hasText: 'Inspect' }).click();
      await copy.keyboard.press('Control+Alt+Enter');
      assert.equal(await quickPattern(copy).inputValue(), 'dash-dot');
      await quickPattern(copy).selectOption('long-dash');
      await stepMenu(copy).getByRole('menuitem', { name: 'Ellipse' }).click();
      await editContent(copy).press('Enter');
      await copy.keyboard.press('Escape');
      await copy.keyboard.press('Control+z');
      assert.equal(await copy.locator('[data-wire]').count(), 4);
      await copy.keyboard.press('Control+Shift+z');
      const second = await save(copy, 'new-pattern');
      assert.deepEqual(styles(second), [
        'dash-dot/elbow',
        'dash-dot/elbow',
        'long-dash/elbow',
        'solid/curve',
        'solid/curve',
      ]);
    },
  );
}

test(
  'quick link line pattern stays local until a peer sees the confirmed return and its undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await quickChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await returnToStep(a);
    await findStep(a).press('Alt+4');
    const field = quickPattern(a);
    assert.equal(await field.inputValue(), 'dotted');
    await existingPanel(a).getByLabel('Start side').selectOption('bottom');
    await existingPanel(a).getByLabel('End side').selectOption('bottom');
    await quickPathField(a).selectOption('elbow');
    await field.selectOption('long-dash');
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await card(b, 'step').dblclick();
    await editContent(b).fill('Opening');
    await editContent(b).press('Enter');
    const panel = existingPanel(a);
    await panel.getByRole('button', { name: 'Refresh' }).click();
    await findStep(a).fill('Opening');
    assert.equal(await field.inputValue(), 'long-dash');
    const approved = await patternPaint(a.locator('[data-quick-path]'));
    assert.ok(approved.dash);
    await field.press('Control+Enter');
    await b.locator('[data-wire-label]').filter({ hasText: 'Try again' }).waitFor();
    const received = await patternPaint(b.locator('[data-wire]').last(), true);
    assert.equal(received.d, approved.d);
    const units = (p) => p.dash.split(' ').map((n) => Math.round(n / p.width));
    assert.deepEqual(units(received), [8, 4]);
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire-label]').filter({ hasText: 'Try again' }).waitFor({ state: 'hidden' });
    assert.equal(await b.locator('[data-wire]').count(), 2);
    assert.equal(await card(b, 'step').innerText(), 'Opening');
  },
);

test('quick create line pattern on a free drop remains reachable on a touch screen', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openSignal(p);
  await p.keyboard.press('l');
  await p.touchscreen.tap(...(await edgeLocation(p, 'synth', 0.995, 0.22)));
  await p.touchscreen.tap(302, 628);
  const select = quickPattern(p);
  const r = await select.boundingBox();
  assert.ok(r.width >= 44 && r.height >= 44);
  await select.selectOption('short-dash');
  await quickPathField(p).selectOption('straight');
  await stepMenu(p).getByRole('menuitem', { name: 'Sticky note' }).tap();
  await editContent(p).press('Enter');
  await p.keyboard.press('Escape');
  const paint = await patternPaint(p.locator('[data-wire]').last(), true);
  assert.deepEqual(
    paint.dash.split(' ').map((n) => Number(n) / paint.width),
    [2, 2.5],
  );
});

test('quick create line pattern stays visible when a repeated port snaps to a destination', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await quickChain(p);
  await card(p, 'step').click();
  await p.keyboard.press('Control+Shift+Enter');
  await p.keyboard.press('Shift+ArrowDown');
  await quickPattern(p).selectOption('dashed');
  await stepMenu(p).getByRole('menuitem', { name: 'Rectangle' }).click();
  await editContent(p).press('Enter');
  const point = await edgeOf(p, 'by', 'bottom');
  await dragTo(p, startHandle(p, 'right'), point, false);
  const draft = p.locator('[data-connection-preview]');
  await draft.waitFor();
  await p.waitForFunction(([x, y]) => {
    const line = document.querySelector('[data-connection-preview]');
    if (!line) return false;
    const end = line.getPointAtLength(line.getTotalLength()).matrixTransform(line.getScreenCTM());
    return Math.hypot(end.x - x, end.y - y) < 1.5;
  }, point);
  const paint = await patternPaint(draft);
  assert.deepEqual(
    paint.dash.split(' ').map((n) => Math.round(n / paint.width)),
    [4, 3],
  );
  await p.mouse.up();
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('[data-wire]').count(), 4);
  const saved = await patternPaint(p.locator('[data-wire]').last(), true);
  assert.equal(saved.d, paint.d);
  assert.deepEqual(
    saved.dash.split(' ').map((n) => Math.round(n / saved.width)),
    [4, 3],
  );
});

const quickPin = (p, end) => p.locator('[data-link-pin=' + end + ']');
async function preciseReturn(p) {
  await quickChain(p);
  await returnToStep(p);
  const d = existingPanel(p);
  await d.getByLabel('Start side').selectOption('bottom');
  await d.getByLabel('End side').selectOption('bottom');
  await quickPattern(p).selectOption('dash-dot');
}
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' quick link drags both ends, cancels a draft and preserves precise points offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await preciseReturn(p);
      const d = existingPanel(p),
        start = d.getByLabel('Start side'),
        end = d.getByLabel('End side');
      const path = p.locator('[data-quick-path]');
      const initial = await path.getAttribute('d');
      const before = await card(p, 'step').boundingBox();
      const target = await edgeLocation(p, 'step', 0.28, 1);
      await dragTo(p, quickPin(p, 'toPort'), target, false);
      await p.waitForFunction(() => document.querySelector('[aria-label="End side"]').value === 'point');
      assert.deepEqual(await card(p, 'step').boundingBox(), before);
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.equal(await path.getAttribute('d'), initial);
      assert.equal(await end.inputValue(), 'bottom');
      await dragTo(p, quickPin(p, 'toPort'), target);
      assert.equal(await end.inputValue(), 'point');
      const point = await edgeLocation(p, 'last', 0.8, 0.9);
      await dragTo(p, quickPin(p, 'fromPort'), point);
      assert.equal(await start.inputValue(), 'point');
      assert.equal(await findStep(p).inputValue(), 'step');
      assert.equal(await quickLabel(p).inputValue(), 'Try again');
      assert.equal(await p.locator('[data-wire]').count(), 2);
      const preview = await path.getAttribute('d');
      await end.selectOption('custom');
      const x = p.getByLabel('End X percent');
      assert.ok(Math.abs(Number(await x.inputValue()) - 28) < 1);
      await x.fill('75');
      await x.press('Escape');
      assert.equal(await path.getAttribute('d'), preview);
      assert.ok(await end.evaluate((el) => document.activeElement === el));
      await end.press('Control+Enter');
      const wire = p.locator('[data-wire]').last();
      assert.equal(await wire.getAttribute('d'), preview);
      await p.keyboard.press('Control+z');
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await p.keyboard.press('Control+Shift+z');
      await p.keyboard.press('Escape');
      const file = await save(p, 'precise-positions', 'Editable');
      const edge = sourcePayload(file).entities.find(
        (e) => e.type === 'wire' && e.properties.text === 'Try again',
      );
      const { fromPort, toPort, dash } = edge.properties;
      assert.equal(dash, 'dash-dot');
      assert.ok(Math.abs(toPort.u - 0.28) < 0.01 && toPort.v === 1);
      assert.ok(Math.abs(fromPort.u - 0.8) < 0.01 && Math.abs(fromPort.v - 0.9) < 0.01);
      const copy = await page(file);
      const id = edge.id.slice('shape:'.length);
      assert.equal(await wireD(copy, id), preview);
      assert.equal(await copy.locator('[data-link-pin],[data-quick-path]').count(), 0);
      const again = sourcePayload(await save(copy, 'precise-copy'));
      assert.deepEqual(
        again.entities.find((e) => e.id === edge.id),
        edge,
      );
    },
  );
}

test('quick link edits percentages without closing search or covering phone controls', async (t) => {
  const { page } = await setup(t);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [640, 406],
  ]) {
    const p = await page(undefined, true);
    await p.setViewportSize({ width, height });
    await preciseReturn(p);
    const pin = quickPin(p, 'toPort'),
      d = p.locator('[data-quick-link]');
    const hit = await pin.boundingBox();
    assert.ok(hit.width >= 44 && hit.height >= 44);
    await pin.tap();
    const field = p.getByLabel('End X percent');
    await field.fill('105');
    await d.getByRole('alert').waitFor();
    const set = d.getByRole('button', { name: 'Set point' });
    assert.ok(await set.isDisabled());
    await field.fill('26.5');
    await field.dispatchEvent('keydown', { code: 'Enter', key: 'Enter', isComposing: true, bubbles: true });
    assert.ok(await set.isVisible());
    await set.tap();
    const rect = await d.boundingBox();
    assert.ok(
      rect.y + rect.height <= height && rect.x >= 0 && rect.x + rect.width <= width,
      JSON.stringify(rect),
    );
    const zoom = p.locator('.pr-zoom');
    if (await zoom.isVisible()) {
      const bar = await zoom.boundingBox();
      assert.ok(rect.y + rect.height <= bar.y || rect.x + rect.width <= bar.x || rect.x >= bar.x + bar.width);
    }
    await findStep(p).press('Alt+5');
    await p.getByLabel('Start X percent').fill('80');
    await p.getByLabel('Start Y percent').fill('90');
    await set.tap();
    await findStep(p).press('Alt+6');
    assert.equal(await field.inputValue(), '26.5');
    await field.press('Enter');
    await existingPanel(p).getByRole('button', { name: 'Connect', exact: true }).tap();
    assert.equal(await p.locator('[data-wire]').count(), 3);
    await p.close();
  }
});

test(
  'quick link rejects a stale point draft and keeps the peer edit on shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await quickChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await returnToStep(a);
    await existingPanel(a).getByLabel('End side').selectOption('bottom');
    await findStep(a).press('Alt+6');
    await a.getByLabel('End X percent').fill('35');
    assert.equal(await b.locator('[data-link-pin],[data-quick-path]').count(), 0);
    await card(b, 'step').dblclick();
    await editContent(b).fill('Changed');
    await editContent(b).press('Enter');
    await existingPanel(a).getByRole('button', { name: 'Refresh' }).click();
    await findStep(a).fill('Changed');
    assert.equal(await existingPanel(a).getByLabel('End side').inputValue(), 'bottom');
    await findStep(a).press('Alt+6');
    await a.getByLabel('End X percent').fill('42');
    await a.getByLabel('End X percent').press('Enter');
    const approved = await a.locator('[data-quick-path]').getAttribute('d');
    await findStep(a).press('Enter');
    await b.locator('[data-wire-label]').filter({ hasText: 'Try again' }).waitFor();
    assert.equal(await b.locator('[data-wire]').last().getAttribute('d'), approved);
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire-label]').filter({ hasText: 'Try again' }).waitFor({ state: 'hidden' });
    assert.equal(await card(b, 'step').innerText(), 'Changed');
  },
);

async function openDesks(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/visitor-desks.foldot');
  await card(p, 'desk').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}

async function swapDesks(p) {
  await card(p, 'desk').click();
  await p.keyboard.press('Alt+Shift+t');
  const choices = choicesPanel(p);
  await choices.waitFor();
  const target = choices.getByLabel('Choice destination');
  await target.selectOption('west');
  await choices.getByRole('list', { name: 'Outgoing choices' }).getByRole('button').nth(1).click();
  await target.selectOption('east');
  await p.keyboard.press('Control+Enter');
  await flowReview(p).waitFor();
}

const deskRoutes = (data) =>
  data.relations
    .filter((r) => r.kind === 'sourceWire')
    .map((r) => {
      const dest = data.relations.find((d) => d.from === r.from && d.kind === 'to').target;
      const target = data.relations.find((s) => s.from === dest && s.kind === 'sourceNote').target;
      return [r.from, r.target, target];
    });

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' redirected choices retain painted buttons and source identity through delayed review, undo and offline playback',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openDesks(p);
      await swapDesks(p);
      const d = flowReview(p);
      await d.getByText('2 changes', { exact: true }).waitFor();
      assert.deepEqual(
        await d
          .locator('dd')
          .evaluateAll((items) =>
            items.map((el) => [el.querySelector('strong').textContent, el.querySelector('span').textContent]),
          ),
        [
          ['Guest', 'Screen 02 · East desk'],
          ['Guest', 'Screen 03 · West desk'],
          ['Member', 'Screen 03 · West desk'],
          ['Member', 'Screen 02 · East desk'],
        ],
      );
      await p.keyboard.press('Escape');
      await d.waitFor({ state: 'detached' });
      await p.keyboard.press('Escape');
      const pending = await save(p, 'redirect-pending', 'Editable');
      const original = sourcePayload(pending);
      assert.deepEqual(deskRoutes(original), [
        ['shape:layer-7', 'shape:visitor', 'shape:east'],
        ['shape:layer-8', 'shape:member', 'shape:west'],
      ]);
      const copy = await page(pending);
      await card(copy, 'desk').waitFor();
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'desk').click();
      await copy.keyboard.press('Shift+f');
      const preview = flowReview(copy);
      await preview.getByText('2 changes', { exact: true }).waitFor();
      await previewAction(preview, 'Apply changes').click();
      await preview.waitFor({ state: 'detached' });
      await copy.keyboard.press('Escape');
      const updated = sourcePayload(await save(copy, 'destinations'));
      assert.deepEqual(original.entities, updated.entities);
      assert.deepEqual(deskRoutes(updated), [
        ['shape:layer-7', 'shape:visitor', 'shape:west'],
        ['shape:layer-8', 'shape:member', 'shape:east'],
      ]);
      await copy.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(copy, 'desks-undo')), original);
      await copy.keyboard.press('Control+Shift+z');
      assert.deepEqual(sourcePayload(await save(copy, 'desks-redo')), updated);
      await copy.keyboard.press('Shift+1');
      await card(copy, 'desk').click();
      await copy.keyboard.press('Shift+f');
      await preview.getByText('No changes to apply', { exact: true }).waitFor();
      await copy.keyboard.press('Escape');
      await preview.waitFor({ state: 'detached' });
      await copy.keyboard.press('Escape');
      const playback = await save(copy, 'desks-play', 'Presentation');
      const slides = readFileSync(playback, 'utf8').split('id="slides">')[1].split('</script>')[0];
      assert.doesNotMatch(slides, /sourceNote|sourceWire|storySlot/);
      const player = await page(playback);
      for (const [name, screen] of [
        ['Guest', 'West desk'],
        ['Member', 'East desk'],
      ]) {
        await link(player, name);
        await slideText(player, screen).waitFor();
        await link(player, /^Restart$/);
      }
    },
  );

test(
  'redirected choices reject a stale preview and restore both destinations on shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await openDesks(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await swapDesks(a);
    await card(b, 'west').dblclick();
    await editContent(b).fill('West reception');
    await editContent(b).press('Enter');
    const d = flowReview(a);
    await previewAction(d, 'Refresh preview').click();
    await previewAction(d, 'Apply changes').click();
    await d.waitFor({ state: 'detached' });
    await card(b, 'layer-3').waitFor();
    await b.locator('[data-kind=text]').filter({ hasText: 'West reception' }).waitFor();
    await b.keyboard.press('Escape');
    const after = sourcePayload(await save(b, 'desks-peer', 'Editable'));
    assert.deepEqual(
      deskRoutes(after).map((r) => r[2]),
      ['shape:west', 'shape:east'],
    );
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=text]').filter({ hasText: 'West desk' }).waitFor();
    const undone = sourcePayload(await save(b, 'desks-peer-undo', 'Editable'));
    assert.deepEqual(
      deskRoutes(undone).map((r) => r[2]),
      ['shape:east', 'shape:west'],
    );
    assert.equal(await card(b, 'west').innerText(), 'West reception');
  },
);

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' selective review applies only one redirect and passes the rest to an offline editor',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openDesks(p);
      await swapDesks(p);
      const review = flowReview(p);
      const all = review.getByRole('checkbox', { name: 'Select all changes' });
      const guest = review.getByRole('checkbox', { name: /Navigation.*Guest/ });
      const member = review.getByRole('checkbox', { name: /Navigation.*Member/ });
      await all.press('Space');
      assert.ok(await previewAction(review, 'Apply changes').isDisabled());
      await guest.press('Space');
      await review.getByText('1 of 2 selected', { exact: true }).waitFor();
      assert.equal(await member.isChecked(), false);
      assert.ok(await all.evaluate((el) => el.indeterminate));
      assert.equal(await review.getByText('Later', { exact: true }).count(), 1);
      await guest.dispatchEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        ctrlKey: true,
        isComposing: true,
        bubbles: true,
      });
      assert.ok(await review.isVisible());
      await guest.press('Control+Enter');
      await review.waitFor({ state: 'detached' });
      await p.keyboard.press('Escape');
      const partial = await save(p, 'guest-only', 'Editable');
      const data = sourcePayload(partial);
      assert.deepEqual(
        deskRoutes(data).map((r) => r[2]),
        ['shape:west', 'shape:west'],
      );
      await p.keyboard.press('Control+z');
      assert.deepEqual(
        deskRoutes(sourcePayload(await save(p, 'undo-guest', 'Editable'))).map((r) => r[2]),
        ['shape:east', 'shape:west'],
      );
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(sourcePayload(await save(p, 'redo-guest', 'Editable')), data);
      const copy = await page(partial);
      await card(copy, 'desk').waitFor();
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'desk').click();
      await copy.keyboard.press('Shift+f');
      const next = flowReview(copy);
      await next.getByText('1 change', { exact: true }).waitFor();
      assert.equal(await next.locator('dl').count(), 1);
      assert.match(await next.locator('dl').innerText(), /Member/);
      await previewAction(next, 'Apply changes').click();
      await next.waitFor({ state: 'detached' });
      await copy.keyboard.press('Escape');
      const done = sourcePayload(await save(copy, 'finish-both'));
      assert.deepEqual(done.entities, data.entities);
      assert.deepEqual(
        deskRoutes(done).map((r) => r[2]),
        ['shape:west', 'shape:east'],
      );
      const player = await page(await save(copy, 'selected-play', 'Presentation'));
      for (const [name, screen] of [
        ['Guest', 'West desk'],
        ['Member', 'East desk'],
      ]) {
        await link(player, name);
        await slideText(player, screen).waitFor();
        await link(player, /^Restart$/);
      }
    },
  );
}

test(
  'selective review keeps new peer changes unchecked after refresh and shared undo preserves their edit',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await openDesks(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const before = await wireD(b, 'visitor');
    await swapDesks(a);
    await b.waitForFunction(
      (path) => document.querySelector('[data-wire=visitor]')?.getAttribute('d') !== path,
      before,
    );
    const d = flowReview(a);
    await d.getByRole('checkbox', { name: /Navigation.*Member/ }).uncheck();
    await card(b, 'west').dblclick();
    await editContent(b).fill('West reception');
    await editContent(b).press('Enter');
    await previewAction(d, 'Refresh preview').click();
    await d.getByText('1 of 3 selected', { exact: true }).waitFor();
    assert.ok(!(await d.getByRole('checkbox', { name: /Title.*West reception/ }).isChecked()));
    assert.ok(!(await d.getByRole('checkbox', { name: /Navigation.*Member/ }).isChecked()));
    // Open the peer's preview before applying. Wait for the actual revision
    // notification instead of sampling the refresh button during sync.
    await b.keyboard.press('Escape');
    await b.keyboard.press('Shift+1');
    await card(b, 'desk').click();
    await b.keyboard.press('Shift+f');
    const current = flowReview(b);
    await current.getByText('3 changes', { exact: true }).waitFor();
    await previewAction(d, 'Apply changes').click();
    await d.waitFor({ state: 'detached' });
    await previewAction(current, 'Refresh preview').click();
    await current.getByText('2 changes', { exact: true }).waitFor();
    await current.getByRole('checkbox', { name: /Navigation.*Member/ }).waitFor();
    await current.getByRole('checkbox', { name: /Title.*West reception/ }).waitFor();
    await b.keyboard.press('Escape');
    await current.waitFor({ state: 'detached' });
    await b.keyboard.press('Escape');
    assert.deepEqual(
      deskRoutes(sourcePayload(await save(b, 'partial-peer', 'Editable'))).map((r) => r[2]),
      ['shape:west', 'shape:west'],
    );
    await a.keyboard.press('Control+z');
    await a.keyboard.press('Escape');
    assert.deepEqual(
      deskRoutes(sourcePayload(await save(a, 'partial-peer-undo', 'Editable'))).map((r) => r[2]),
      ['shape:east', 'shape:west'],
    );
    assert.equal(await card(a, 'west').innerText(), 'West reception');
  },
);

async function openHouse(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/open-house.foldot');
  await card(p, 'desk').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}

async function reviewHouse(p) {
  await card(p, 'desk').click();
  await p.keyboard.press('Shift+f');
  const d = flowReview(p);
  await d.waitFor();
  return d;
}

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' filtered prototype review applies just one title, keeps hidden choices and hands off seven changes',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openHouse(p);
      const original = sourcePayload(await save(p, 'open-house', 'Editable'));
      const d = await reviewHouse(p);
      await d.getByText('8 changes', { exact: true }).waitFor();
      const press = (key) => p.keyboard.press(key);
      const find = d.getByRole('searchbox', { name: 'Find prototype changes' });
      await press('Control+f');
      assert.ok(await find.evaluate((el) => document.activeElement === el));
      await find.fill('missing');
      await d.getByText('No matching changes', { exact: true }).waitFor();
      const apply = previewAction(d, 'Apply shown');
      assert.ok(await apply.isDisabled());
      await press('Control+Enter');
      assert.ok(await d.isVisible());
      await press('Escape');
      await d.getByText('8 changes', { exact: true }).waitFor();
      const field = d.getByLabel('Filter by change type');
      await field.selectOption('Title');
      const all = d.getByLabel('Select matching changes');
      await all.uncheck();
      await d.getByText('0 of 3 selected', { exact: true }).waitFor();
      await previewAction(d, 'Show all').click();
      await d.getByText('5 of 8 selected', { exact: true }).waitFor();
      await d.getByLabel('Filter by screen').selectOption('layer-2');
      await field.selectOption('Title');
      await find.fill('Ｅast desk reception');
      assert.equal(await d.locator('li').count(), 1);
      await d.getByRole('checkbox', { name: /Title.*East reception/ }).check();
      await find.dispatchEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        ctrlKey: true,
        isComposing: true,
        bubbles: true,
      });
      assert.ok(await d.isVisible());
      await find.press('Control+Enter');
      await d.waitFor({ state: 'detached' });
      await press('Escape');
      const file = await save(p, 'title-only', 'Editable'),
        data = sourcePayload(file);
      const changed = data.entities.filter(
        (e, i) => JSON.stringify(e) !== JSON.stringify(original.entities[i]),
      );
      assert.deepEqual(
        changed.map((e) => e.id),
        ['shape:layer-11'],
      );
      assert.deepEqual(data.relations, original.relations);
      await press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'before-title', 'Editable')), original);
      await press('Control+Shift+z');
      assert.deepEqual(sourcePayload(await save(p, 'after-title', 'Editable')), data);
      const q = await page(file);
      await card(q, 'desk').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      const next = await reviewHouse(q);
      await next.getByText('7 changes', { exact: true }).waitFor();
      assert.equal(await next.getByRole('searchbox').inputValue(), '');
      await previewAction(next, 'Apply changes').click();
      await next.waitFor({ state: 'detached' });
      await q.keyboard.press('Escape');
      const play = await page(await save(q, 'open-house-play', 'Presentation'));
      for (const [name, screen] of [
        ['Visitor pass', 'East reception'],
        ['Member pass', 'West reception'],
      ]) {
        await link(play, name);
        await slideText(play, screen).waitFor();
        await link(play, /^Restart$/);
      }
    },
  );

test(
  'filtered prototype review waits for the peer refresh and confines shared undo to one screen',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t),
      owner = await page();
    await openHouse(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const d = await reviewHouse(a);
    await d.getByLabel('Filter by screen').selectOption('layer-2');
    await d.getByLabel('Filter by change type').selectOption('Title');
    await d.getByRole('searchbox').fill('East');
    await card(b, 'west').dblclick();
    await editContent(b).fill('New West');
    await editContent(b).press('Enter');
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await d.getByRole('searchbox').inputValue(), 'East');
    assert.equal(await d.getByLabel('Filter by screen').inputValue(), 'layer-2');
    await previewAction(d, 'Apply shown').click();
    await d.waitFor({ state: 'detached' });
    await card(b, 'layer-11').filter({ hasText: 'East reception' }).waitFor();
    assert.equal(await card(b, 'layer-15').innerText(), 'West desk');
    await a.keyboard.press('Control+z');
    await card(b, 'layer-11').filter({ hasText: 'East desk' }).waitFor();
    assert.equal(await card(b, 'west').innerText(), 'New West');
  },
);
const dimensions = (p) => p.getByRole('group', { name: 'Size per object' });
const sizeField = (p, label) => dimensions(p).getByLabel(label, { exact: true });
const sameWidth = {
  draft: [60, 186, 240, 124],
  proof: [416, 157, 240, 182],
  press: [772, 176, 240, 144],
};

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' selected dimensions edit each step in place and hand off both connectors offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openSizeBoard(p);
      const before = await sizeBoxes(p);
      await p.keyboard.press('Alt+q');
      const width = sizeField(p, 'Width'),
        height = sizeField(p, 'Height');
      await width.waitFor();
      assert.ok(await width.evaluate((el) => document.activeElement === el));
      assert.equal(await width.getAttribute('placeholder'), 'Mixed');
      assert.equal(await width.inputValue(), '');
      await width.fill('215.25');
      await width.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, bubbles: true });
      assert.equal(await width.inputValue(), '215.25');
      assert.deepEqual(await sizeBoxes(p), before);
      await width.press('Escape');
      assert.equal(await width.inputValue(), '');
      await width.fill('0');
      await width.press('Enter');
      await dimensions(p).getByRole('alert').filter({ hasText: 'positive' }).waitFor();
      assert.deepEqual(await sizeBoxes(p), before);
      await width.fill('240');
      await width.press('Tab');
      assert.ok(await height.evaluate((el) => document.activeElement === el));
      assert.deepEqual(await sizeBoxes(p), sameWidth);
      assert.equal(await width.inputValue(), '240');
      assert.equal(await height.inputValue(), '');
      await height.fill('120,5');
      await height.press('Shift+ArrowUp');
      await height.press('ArrowDown');
      await height.press('Enter');
      assert.equal(await height.inputValue(), '129.5');
      for (const [id, [left, top, w, h]] of Object.entries(await sizeBoxes(p))) {
        assert.deepEqual([left, top, w, h], [sameWidth[id][0], 183.25, 240, 129.5]);
      }
      await p.keyboard.press('Control+z');
      assert.deepEqual(await sizeBoxes(p), sameWidth);
      await p.keyboard.press('Control+z');
      assert.deepEqual(await sizeBoxes(p), before);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await sizeBoxes(p), sameWidth);
      if (await dimensions(p).isVisible()) await click(p, 'Close properties');
      const file = await save(p, 'same-width', 'Editable');
      const orig = JSON.parse(readFileSync('examples/match-size.foldot', 'utf8'));
      for (const e of orig.entities.filter((e) => e.type === 'rect')) {
        const [x, y, width, height] = sameWidth[e.id.slice(6)];
        Object.assign(e.properties, { x, y, width, height });
      }
      assert.deepEqual(sourcePayload(file), orig);
      const q = await page(file);
      await card(q, 'draft').waitFor();
      assert.deepEqual(await sizeBoxes(q), sameWidth);
      await q.locator('.pr-root').focus();
      for (const key of ['v', 'Control+a', 'Alt+q', 'Tab']) await q.keyboard.press(key);
      await sizeField(q, 'Height').fill('136');
      await sizeField(q, 'Height').press('Enter');
      await click(q, 'Close properties');
      const copy = await page(await save(q, 'same-height'));
      await card(copy, 'press').waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 2);
      assert.deepEqual(
        Object.values(await sizeBoxes(copy)).map((box) => box.slice(2)),
        Array(3).fill([240, 136]),
      );
    },
  );
}

test('selected dimensions keep individual proportions and restore the canvas after touch editing', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openSizeBoard(p);
  const original = await card(p, 'draft').boundingBox();
  await action(p, 'Properties').tap();
  const link = action(p, 'Keep proportions');
  await link.tap();
  assert.equal(await link.getAttribute('aria-pressed'), 'true');
  const field = sizeField(p, 'Width');
  await field.tap();
  await field.fill('270');
  await field.press('Enter');
  const boxes = await sizeBoxes(p);
  assert.equal(boxes.draft[3], 155);
  assert.ok(Math.abs(boxes.press[3] - (144 * 270) / 196) < 0.01);
  assert.ok(Math.abs(boxes.proof[3] - (182 * 270) / 296) < 0.01);
  for (const el of [link, field, sizeField(p, 'Height')]) {
    const rect = await el.boundingBox();
    assert.ok(rect.height >= 44 && rect.width >= 44);
  }
  await checkPhoneInspector(p);
  await action(p, 'Close properties').tap();
  await action(p, 'Undo').tap();
  assert.equal((await sizeBoxes(p)).draft[2], 216);
  assert.deepEqual(await card(p, 'draft').boundingBox(), original);
});

test(
  'selected dimensions reject a stale draft and undo keeps peer edits',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await openSizeBoard(owner);
    await owner.keyboard.press('Escape');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.keyboard.press('Control+a');
    await a.keyboard.press('Alt+q');
    const width = sizeField(a, 'Width');
    await width.fill('240');
    const before = await sizeBoxes(b);
    await card(b, 'proof').dblclick();
    await editContent(b).fill('Peer title');
    await editContent(b).press('Enter');
    await card(a, 'proof').getByText('Peer title', { exact: true }).waitFor();
    await width.press('Enter');
    await dimensions(a).getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    assert.deepEqual(await sizeBoxes(a), before);
    assert.deepEqual(await sizeBoxes(b), before);
    await width.fill('240');
    await width.press('Enter');
    await b.waitForFunction(() => document.querySelector('[data-shape=press]').style.width === '240px');
    assert.deepEqual(await sizeBoxes(b), sameWidth);
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=press]').style.width === '196px');
    assert.equal(await card(b, 'proof').innerText(), 'Peer title');
    assert.deepEqual(await sizeBoxes(b), before);
  },
);

test('selected dimensions keep the toolbar clear at short and intermediate widths', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openSizeBoard(p);
  await action(p, 'Properties').tap();
  for (const [width, height] of [
    [640, 406],
    [844, 390],
    [940, 700],
    [1280, 812],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(
      ([w, h]) => {
        const root = document.querySelector('.pr-root');
        const panel = root.querySelector('.pr-inspector').getBoundingClientRect();
        if (w < 1000) {
          return root.clientWidth === w && root.clientHeight === h &&
            root.querySelector('.pr-canvas-pane').inert && panel.width === w && panel.height === h;
        }
        return (
          root.clientWidth === w &&
          root.clientHeight === h &&
          [...root.querySelectorAll('.pr-options, .pr-zoom, [data-shape]')].every((el) => {
            const box = el.getBoundingClientRect();
            return !box.width || box.right <= panel.x || box.bottom <= panel.y || box.top >= panel.bottom;
          })
        );
      },
      [width, height],
    );
    assert.ok(await sizeField(p, 'Width').isVisible());
  }
});

const widerSteps = {
  draft: [60, 186, 232, 124],
  proof: [408, 157, 312, 182],
  press: [836, 176, 212, 144],
};

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' relative sizing adjusts a mixed row from the keyboard and scales it offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openSizeBoard(p);
      const before = await sizeBoxes(p);
      await p.keyboard.press('Alt+q');
      const width = sizeField(p, 'Width');
      await width.press('Shift+ArrowUp');
      await width.press('ArrowDown');
      assert.equal(await width.inputValue(), '+9');
      await width.press('Escape');
      assert.equal(await width.inputValue(), '');
      for (const bad of ['-196', '-101%', '/0', '1e3', '+0x1', '++4', '*2%', '-2+8']) {
        await width.fill(bad);
        await width.press('Enter');
        await dimensions(p).getByRole('alert').waitFor();
        assert.deepEqual(await sizeBoxes(p), before);
      }
      await width.fill('+16');
      await width.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, bubbles: true });
      assert.deepEqual(await sizeBoxes(p), before);
      await width.press('Tab');
      assert.deepEqual(await sizeBoxes(p), widerSteps);
      assert.equal(await width.inputValue(), '');
      await sizeField(p, 'Height').press('Escape');
      await p.keyboard.press('Control+z');
      assert.deepEqual(await sizeBoxes(p), before);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await sizeBoxes(p), widerSteps);
      const file = await save(p, 'wider', 'Editable');
      const data = sourcePayload(file);
      const orig = JSON.parse(readFileSync('examples/match-size.foldot', 'utf8'));
      for (const e of orig.entities.filter((e) => e.type === 'rect')) {
        const [x, y, width, height] = widerSteps[e.id.slice(6)];
        Object.assign(e.properties, { x, y, width, height });
      }
      assert.deepEqual(data, orig);
      const q = await page(file);
      await card(q, 'draft').waitFor();
      await q.locator('.pr-root').focus();
      for (const key of ['v', 'Control+a', 'Alt+Shift+q']) await q.keyboard.press(key);
      const d = sizePanel(q),
        apply = previewAction(d, 'Apply sizes');
      await d.getByLabel('Match to').selectOption('scale');
      const scale = d.getByLabel('Scale percentage');
      assert.equal(await scale.inputValue(), '100');
      assert.ok(await apply.isDisabled());
      await scale.fill('115');
      await scale.press('Shift+ArrowUp');
      assert.equal(await scale.inputValue(), '125');
      const preview = () =>
        d.getByRole('img').evaluate(async (img) => {
          await img.decode();
          return img.src;
        });
      const after = await preview();
      await previewAction(d, 'Before').click();
      assert.notEqual(await preview(), after);
      await previewAction(d, 'After').click();
      assert.equal(await preview(), after);
      assert.deepEqual(await sizeBoxes(q), widerSteps);
      await apply.click();
      await d.waitFor({ state: 'detached' });
      const scaled = {
        draft: [60, 170.5, 290, 155],
        proof: [466, 134.25, 390, 227.5],
        press: [972, 158, 265, 180],
      };
      assert.deepEqual(await sizeBoxes(q), scaled);
      const copy = await save(q, 'scaled');
      assert.deepEqual(sourcePayload(copy).relations, data.relations);
      const r = await page(copy);
      await card(r, 'press').waitFor();
      assert.deepEqual(await sizeBoxes(r), scaled);
      assert.equal(await r.locator('[data-wire]').count(), 2);
    },
  );
}

test('relative sizing accepts decimal increments, ratios and percentages without changing the other axis', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await openSizeBoard(p);
  const before = await sizeBoxes(p);
  await p.keyboard.press('Alt+q');
  const height = sizeField(p, 'Height');
  for (const [input, expected] of [
    ['−8,5', 115.5],
    ['+10%', 136.4],
    ['-25%', 93],
    ['125%', 155],
    ['*1.5', 186],
    ['/2', 62],
    ['×2', 248],
    ['÷2', 62],
  ]) {
    await height.fill(input);
    await height.press('Enter');
    const boxes = await sizeBoxes(p);
    assert.equal(boxes.draft[3], expected);
    for (const id of Object.keys(before)) assert.equal(boxes[id][2], before[id][2]);
    await p.keyboard.press('Control+z');
    assert.deepEqual(await sizeBoxes(p), before);
    if (!(await height.isVisible())) await p.keyboard.press('Alt+q');
  }
});

test('relative sizing on touch previews both axes, refuses an oversized subtraction and respects proportions', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openSizeBoard(p);
  const before = await sizeBoxes(p);
  await action(p, 'Match size').tap();
  const d = sizePanel(p),
    source = d.getByLabel('Match to'),
    amount = d.getByLabel('Amount per object');
  await source.selectOption('subtract');
  await amount.fill('124');
  const apply = previewAction(d, 'Apply sizes');
  assert.ok(await apply.isDisabled());
  await d.getByRole('alert').filter({ hasText: 'positive' }).waitFor();
  await amount.fill('12');
  assert.ok(await apply.isEnabled());
  await source.selectOption('add');
  assert.equal(await amount.inputValue(), '0');
  await amount.fill('16');
  await previewAction(d, 'Width').tap();
  await d.getByLabel('Keep proportions').check();
  await d.getByLabel('Keep gaps').uncheck();
  assert.deepEqual(await sizeBoxes(p), before);
  await apply.tap();
  await d.waitFor({ state: 'detached' });
  const boxes = await sizeBoxes(p);
  for (const [id, [x, y, w, h]] of Object.entries(before)) {
    const [left, top, width, height] = boxes[id];
    assert.equal(width, w + 16);
    assert.equal(left, x - 8);
    assert.ok(Math.abs(height - (width * h) / w) < 0.01);
    assert.ok(Math.abs(top + height / 2 - y - h / 2) < 0.01);
  }
  await p.keyboard.press('Control+z');
  assert.deepEqual(await sizeBoxes(p), before);
});

test(
  'relative sizing refreshes a changed peer width before applying and undo restores the new baseline',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await openSizeBoard(owner);
    await owner.keyboard.press('Escape');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      for (const key of ['v', 'Shift+1']) await p.keyboard.press(key);
    }
    await a.keyboard.press('Control+a');
    await a.keyboard.press('Alt+Shift+q');
    const d = sizePanel(a);
    await d.getByLabel('Match to').selectOption('add');
    await previewAction(d, 'Width').click();
    await d.getByLabel('Amount per object').fill('16');
    assert.equal((await sizeBoxes(b)).draft[2], 216);
    await card(b, 'draft').click();
    await click(b, 'Properties');
    const width = b.getByLabel('Width', { exact: true });
    await width.fill('208');
    await width.press('Enter');
    await d.getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    const latest = await sizeBoxes(b);
    assert.deepEqual(latest.draft, [60, 186, 208, 124]);
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await d.getByLabel('Amount per object').inputValue(), '16');
    await previewAction(d, 'Apply sizes').click();
    await b.waitForFunction(() => document.querySelector('[data-shape=draft]').style.width === '224px');
    assert.deepEqual((await sizeBoxes(b)).proof, widerSteps.proof);
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=draft]').style.width === '208px');
    assert.deepEqual(await sizeBoxes(b), latest);
  },
);

async function openCurveStudy(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/curve-study.foldot');
  await card(p, 'curve').waitFor();
  await p.locator('.pr-root').focus();
  for (const key of ['v', 'Shift+1', 'Control+a']) await p.keyboard.press(key);
}
const curvePaths = (p) =>
  card(p, 'curve')
    .locator('path')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d')));
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' object dimensions resize Bézier artwork, hit path and editable copies in sync',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 80000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openCurveStudy(p);
      const original = 'M 0 120 C 80 120 160 0 240 0';
      const resized = 'M 0 120 C 140 120 280 0 420 0';
      assert.deepEqual(await curvePaths(p), [original, original]);
      await p.keyboard.press('Alt+q');
      const w = p.getByRole('spinbutton', { name: 'Width', exact: true });
      const singleHeight = p.getByRole('spinbutton', { name: 'Height', exact: true });
      await w.waitFor();
      assert.ok(await w.evaluate((el) => document.activeElement === el));
      assert.equal(await w.getAttribute('aria-valuenow'), '240');
      assert.equal(await singleHeight.getAttribute('aria-valuenow'), '120');
      await w.press('Shift+ArrowUp');
      assert.equal(await w.getAttribute('aria-valuenow'), '250');
      await w.press('Escape');
      assert.equal(await w.getAttribute('aria-valuenow'), '240');
      await w.fill('+16');
      assert.equal(await w.getAttribute('aria-valuenow'), '256');
      await w.fill('175%');
      assert.equal(await w.getAttribute('aria-valuenow'), '420');
      assert.equal(await w.getAttribute('aria-valuetext'), 'Width → 420 px');
      assert.equal(await singleHeight.getAttribute('aria-valuenow'), '120');
      await w.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, isComposing: true });
      assert.deepEqual(await curvePaths(p), [original, original]);
      await w.press('Enter');
      assert.equal(await w.getAttribute('aria-valuenow'), '420');
      assert.equal(await w.getAttribute('aria-valuetext'), null);
      assert.deepEqual(await curvePaths(p), [resized, resized]);
      assert.deepEqual((await sizeBoxes(p)).curve, [110, 140, 420, 120]);
      await p.keyboard.press('Control+z');
      assert.deepEqual(await curvePaths(p), [original, original]);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await curvePaths(p), [resized, resized]);
      if (await dimensions(p).isVisible()) await click(p, 'Close properties');
      const file = await save(p, 'curve', 'Editable');
      const orig = JSON.parse(readFileSync('examples/curve-study.foldot', 'utf8'));
      const item = orig.entities.find((e) => e.id === 'shape:curve');
      item.properties.width = 420;
      item.properties.points = [
        [0, 120, 0, 0, 140, 0],
        [420, 0, -140, 0, 0, 0],
      ];
      assert.deepEqual(sourcePayload(file), orig);
      const q = await page(file);
      await card(q, 'curve').waitFor();
      await q.locator('.pr-root').focus();
      for (const k of ['v', 'Shift+1', 'Control+a', 'Control+k']) await q.keyboard.press(k);
      const query = q.getByLabel('Find tools and actions');
      await query.fill('Edit selected dimensions');
      await query.press('Enter');
      await click(q, 'Keep proportions');
      const h = sizeField(q, 'Height');
      await h.fill('/2');
      assert.equal(await h.getAttribute('aria-valuenow'), '60');
      assert.equal(await h.getAttribute('aria-valuetext'), '210 × 60 px');
      await dimensions(q).getByText('210 × 60 px', { exact: true }).waitFor();
      assert.deepEqual((await sizeBoxes(q)).curve, [110, 140, 420, 120]);
      await h.press('Enter');
      assert.deepEqual((await sizeBoxes(q)).curve, [110, 140, 210, 60]);
      const small = 'M 0 60 C 70 60 140 0 210 0';
      assert.deepEqual(await curvePaths(q), [small, small]);
      await click(q, 'Close properties');
      const copy = await page(await save(q, 'curve-copy'));
      await card(copy, 'curve').waitFor();
      assert.deepEqual(await curvePaths(copy), [small, small]);
      await click(copy, 'Export');
      const [download] = await Promise.all([copy.waitForEvent('download'), click(copy, 'Export SVG')]);
      const svg = readFileSync(await download.path(), 'utf8');
      assert.ok(svg.includes(small));
      assert.ok(!svg.includes(original));
    },
  );
}

test('object dimensions keep a single path beside the desktop inspector and use full height on touch', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openCurveStudy(p);
  await action(p, 'Properties').tap();
  const field = sizeField(p, 'Width');
  await action(p, 'Keep proportions').tap();
  await field.fill('+120');
  await field.press('Enter');
  assert.deepEqual((await sizeBoxes(p)).curve, [110, 140, 360, 180]);
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [640, 406],
    [844, 390],
    [1280, 812],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(
      ([w, h]) => {
        const root = document.querySelector('.pr-root');
        const panel = root.querySelector('.pr-inspector').getBoundingClientRect();
        if (w < 1000) {
          return root.clientWidth === w && root.clientHeight === h &&
            root.querySelector('.pr-canvas-pane').inert && panel.width === w && panel.height === h;
        }
        const box = root.querySelector('[data-shape=curve]').getBoundingClientRect();
        return (
          root.clientWidth === w &&
          root.clientHeight === h &&
          box.x >= 0 &&
          box.y >= 0 &&
          box.right <= w &&
          box.bottom <= h &&
          (box.right <= panel.x || box.bottom <= panel.y)
        );
      },
      [width, height],
    );
    const turn = await p.locator('[data-shape=curve] [data-turn]').boundingBox();
    if (width >= 1000) assert.ok(turn.y >= 64, JSON.stringify(turn));
    else assert.equal(await card(p, 'curve').isVisible(), false);
    for (const el of [field, sizeField(p, 'Height'), action(p, 'Keep proportions')]) {
      const r = await el.boundingBox();
      assert.ok(r.width >= 44 && r.height >= 44);
    }
  }
  await action(p, 'Close properties').tap();
  await p.keyboard.press('Control+z');
  assert.deepEqual((await sizeBoxes(p)).curve, [110, 140, 240, 120]);
});

test(
  'object dimensions reject a stale input and one undo keeps the peer curve and control points',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await openCurveStudy(owner);
    await owner.keyboard.press('Escape');
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      for (const k of ['v', 'Shift+1', 'Control+a', 'Alt+q']) await p.keyboard.press(k);
    }
    const w = sizeField(a, 'Width'),
      h = sizeField(b, 'Height');
    await click(a, 'Resize origin');
    await a
      .getByRole('group', { name: 'Fixed point' })
      .getByRole('button', { name: 'Right', exact: true })
      .click();
    await w.fill('420');
    await h.fill('180');
    await h.press('Enter');
    const reaches = (p, axis, n) =>
      p.waitForFunction(
        ([k, value]) => document.querySelector('[data-shape=curve]').style[k] === value,
        [axis, n + 'px'],
      );
    await reaches(a, 'height', 180);
    await w.press('Enter');
    await dimensions(a).getByRole('alert').filter({ hasText: 'board changed' }).waitFor();
    const peer = 'M 0 180 C 80 180 160 0 240 0';
    assert.deepEqual(await curvePaths(a), [peer, peer]);
    await w.fill('420');
    await w.press('Enter');
    await reaches(b, 'width', 420);
    assert.deepEqual((await sizeBoxes(b)).curve, [-70, 140, 420, 180]);
    const next = 'M 0 180 C 140 180 280 0 420 0';
    assert.deepEqual(await curvePaths(b), [next, next]);
    await a.keyboard.press('Control+z');
    await reaches(b, 'width', 240);
    assert.deepEqual((await sizeBoxes(b)).curve, [110, 140, 240, 180]);
    assert.deepEqual(await curvePaths(b), [peer, peer]);
  },
);

test(
  'object dimensions keep an independent draft through a peer move and still undo only local changes',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await quickChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(), b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'step').click();
    await a.keyboard.press('Alt+q');
    const width = sizeField(a, 'Width');
    await width.fill('+40');
    await card(b, 'last').click();
    await b.keyboard.press('Shift+ArrowDown');
    const reaches = (p, id, field, value) =>
      p.waitForFunction(
        ([id, key, n]) => document.querySelector('[data-shape=' + id + ']').style[key] === n + 'px',
        [id, field, value],
      );
    await reaches(a, 'last', 'top', 130);
    assert.equal(await width.inputValue(), '+40');
    assert.equal(await width.getAttribute('aria-valuenow'), '196');
    await width.press('Enter');
    await reaches(b, 'step', 'width', 196);
    await a.keyboard.press('Control+z');
    await reaches(b, 'step', 'width', 156);
    assert.deepEqual((await sizeBoxes(b)).last, [512, 130, 156, 156]);
    assert.equal(await b.locator('[data-wire]').count(), 2);
  },
);

test('object dimensions lock a new image ratio by default and allow an independent height', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await openCurveStudy(p);
  await p.keyboard.press('Escape');
  const data = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 120;
    const g = c.getContext('2d');
    g.fillStyle = '#477287';
    g.fillRect(0, 0, 240, 120);
    return c.toDataURL().split(',')[1];
  });
  await p
    .locator('input[accept^="image/"]')
    .setInputFiles({ name: 'Sample.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  const photo = p.locator('.pr-stage .pr-image');
  await photo.waitFor();
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  await photo.click();
  await click(p, 'Properties');
  const w = sizeField(p, 'Width'),
    h = sizeField(p, 'Height'),
    link = action(p, 'Keep proportions');
  assert.equal(await link.getAttribute('aria-pressed'), 'true');
  const before = [Number(await w.inputValue()), Number(await h.inputValue())];
  await w.fill('320');
  await w.press('Enter');
  assert.equal(await h.inputValue(), '160');
  await link.click();
  await h.fill('130');
  await h.press('Enter');
  assert.equal(await w.inputValue(), '320');
  assert.equal(await h.inputValue(), '130');
  await p.keyboard.press('Control+z');
  assert.equal(await h.inputValue(), '160');
  await p.keyboard.press('Control+z');
  assert.deepEqual([Number(await w.inputValue()), Number(await h.inputValue())], before);
});

for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' resize origin fixes a point, restores focus and resets on offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 80000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openCurveStudy(p);
      await p.keyboard.press('Alt+q');
      const origin = action(p, 'Resize origin');
      const selected = () => p.evaluate(() => document.activeElement.getAttribute('aria-label'));
      await origin.press('Enter');
      assert.equal(await selected(), 'Top left');
      await p.keyboard.press('End');
      assert.equal(await selected(), 'Bottom right');
      await p.keyboard.press('Escape');
      assert.equal(await selected(), 'Resize origin');
      assert.equal(await origin.getAttribute('aria-expanded'), 'false');
      await origin.press('Enter');
      await p.keyboard.press('ArrowRight');
      await p.keyboard.press('ArrowDown');
      assert.equal(await selected(), 'Center');
      await p.keyboard.press('Enter');
      assert.equal(await selected(), 'Resize origin');
      await dimensions(p).getByText('Fixed point · Center').waitFor();
      assert.deepEqual((await sizeBoxes(p)).curve, [110, 140, 240, 120]);
      await click(p, 'Keep proportions');
      const w = sizeField(p, 'Width');
      await w.fill('175%');
      await w.press('Enter');
      assert.deepEqual((await sizeBoxes(p)).curve, [20, 95, 420, 210]);
      await p.keyboard.press('Control+z');
      assert.deepEqual((await sizeBoxes(p)).curve, [110, 140, 240, 120]);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual((await sizeBoxes(p)).curve, [20, 95, 420, 210]);
      await click(p, 'Close properties');
      const file = await save(p, 'anchored', 'Editable');
      const expected = JSON.parse(readFileSync('examples/curve-study.foldot', 'utf8'));
      Object.assign(expected.entities.find((e) => e.id === 'shape:curve').properties, {
        x: 20,
        y: 95,
        width: 420,
        height: 210,
        points: [
          [0, 210, 0, 0, 140, 0],
          [420, 0, -140, 0, 0, 0],
        ],
      });
      assert.deepEqual(sourcePayload(file), expected);
      const q = await page(file);
      await card(q, 'curve').waitFor();
      await q.locator('.pr-root').focus();
      for (const key of ['v', 'Shift+1', 'Control+a', 'Alt+q']) await q.keyboard.press(key);
      await click(q, 'Resize origin');
      assert.equal(await action(q, 'Keep X and Y').getAttribute('aria-pressed'), 'true');
      const grid = q.getByRole('group', { name: 'Fixed point' });
      await grid.getByRole('button', { name: 'Bottom right' }).click();
      const h = sizeField(q, 'Height');
      await h.fill('-60');
      await h.press('Enter');
      assert.deepEqual((await sizeBoxes(q)).curve, [20, 155, 420, 150]);
      await click(q, 'Resize origin');
      await click(q, 'Keep X and Y');
      await h.fill('80');
      await h.press('Enter');
      assert.deepEqual((await sizeBoxes(q)).curve, [20, 155, 420, 80]);
    },
  );
}

test('resize origin clears narrow sheets and returns to visible touch inputs', async (t) => {
  const { page } = await setup(t);
  const p = await page(undefined, true);
  await openCurveStudy(p);
  await action(p, 'Properties').tap();
  const check = async (root, count) => {
    const controls = await root.locator('button, input').evaluateAll((nodes) =>
      nodes.map((el) => {
        const r = el.getBoundingClientRect();
        const panel = el.closest('.pr-inspector').getBoundingClientRect();
        return (
          r.width >= 44 &&
          r.height >= 44 &&
          r.y >= panel.y &&
          r.bottom <= panel.bottom &&
          el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        );
      }),
    );
    assert.deepEqual(controls, Array(count).fill(true));
  };
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [568, 320],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction((w) => document.querySelector('.pr-root').clientWidth === w, width);
    await action(p, 'Resize origin').tap();
    const grid = p.getByRole('group', { name: 'Fixed point' });
    await grid.waitFor();
    await check(grid, 9);
    await grid.getByRole('button', { name: 'Top right' }).tap();
    await check(dimensions(p), 4);
    const turn = await card(p, 'curve').locator('[data-turn]').boundingBox();
    if (width >= 1000) assert.ok(turn.y >= 64, JSON.stringify(turn));
    else assert.equal(await card(p, 'curve').isVisible(), false);
  }
  const w = sizeField(p, 'Width');
  await w.fill('360');
  await w.press('Enter');
  assert.deepEqual((await sizeBoxes(p)).curve, [-10, 140, 360, 120]);
});

test('resize origin on a Quick create step preserves both Bézier routes and their offline relations', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/quick-chain.foldot');
  await card(p, 'step').waitFor();
  await p.locator('.pr-root').focus();
  for (const key of ['v', 'Shift+1']) await p.keyboard.press(key);
  const paths = () => p.locator('[data-wire]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('d')));
  const before = await paths();
  assert.equal(before.length, 2);
  assert.ok(before.every((path) => path.includes('C')));
  await card(p, 'step').click();
  await p.keyboard.press('Alt+q');
  await click(p, 'Resize origin');
  await p
    .getByRole('group', { name: 'Fixed point' })
    .getByRole('button', { name: 'Right', exact: true })
    .click();
  await click(p, 'Keep proportions');
  const width = sizeField(p, 'Width');
  await width.fill('+40');
  await width.press('Enter');
  assert.deepEqual((await sizeBoxes(p)).step, [0, 100, 196, 196]);
  assert.deepEqual(await paths(), before);
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const graph = JSON.parse(readFileSync('examples/quick-chain.foldot', 'utf8'));
  const file = await save(p, 'anchored-step', 'Editable');
  const result = sourcePayload(file);
  Object.assign(graph.entities.find((e) => e.id === 'shape:step').properties, {
    width: 196,
    height: 196,
    x: 0,
    y: 100,
  });
  assert.deepEqual(result, graph);
  await p.keyboard.press('Control+z');
  assert.deepEqual((await sizeBoxes(p)).step, [40, 120, 156, 156]);
  assert.deepEqual(await paths(), before);
});

const continueStep = (p) => action(p, 'Add next connected shape');
const chooseStep = (p) => action(p, 'Choose next shape');
const nextBranch = (p) => action(p, 'Add sibling branch');
const writingLayout = (p) =>
  p.evaluate(() => {
    const label = document.querySelector('[aria-label="Edit content"]');
    const bar = document.querySelector('.pr-options');
    const input = label.getBoundingClientRect(),
      rect = bar.getBoundingClientRect();
    const targets = [...bar.querySelectorAll('[aria-keyshortcuts]')];
    const usable = targets.every((n) => {
      const box = n.getBoundingClientRect();
      return (
        box.width >= 44 &&
        box.height >= 44 &&
        n.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      );
    });
    const clear =
      input.top >= rect.bottom ||
      input.bottom <= rect.top ||
      input.left >= rect.right ||
      input.right <= rect.left;
    const visible =
      input.left >= 0 && input.right <= innerWidth && input.top >= 0 && input.bottom <= innerHeight;
    return { active: document.activeElement === label, visible, clear, usable, actions: targets.length };
  });
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() + ' continue from a label by touch, change direction and add a sibling offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 80000 },
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page(undefined, true);
      await quickChain(p);
      await card(p, 'last').dblclick();
      const field = editContent(p);
      await field.fill('Check');
      await field.evaluate((n) => n.setSelectionRange(2, 4));
      const initial = await card(p, 'last').getAttribute('style');
      for (const [width, height] of [
        [390, 844],
        [844, 390],
        [320, 568],
        [568, 320],
        [681, 480],
        [640, 406],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await p.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))),
            ),
        );
        const m = await writingLayout(p);
        assert.deepEqual(
          m,
          { active: true, visible: true, clear: true, usable: true, actions: 3 },
          width + ' ' + JSON.stringify(m),
        );
        assert.equal(await field.inputValue(), 'Check');
        assert.deepEqual(await field.evaluate((n) => [n.selectionStart, n.selectionEnd]), [2, 4]);
        assert.equal(await card(p, 'last').getAttribute('style'), initial);
      }
      await field.fill('Check');
      await chooseStep(p).tap();
      const menu = stepMenu(p);
      await menu.waitFor();
      await menu.getByRole('menuitemradio', { name: 'Create to bottom' }).tap();
      await quickPathField(p).selectOption('elbow');
      await menu.getByRole('menuitem', { name: 'Diamond', exact: true }).tap();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await field.fill('Ready?');
      await continueStep(p).tap();
      assert.equal(await field.inputValue(), '');
      await field.fill('Print');
      await nextBranch(p).tap();
      await menu.waitFor();
      assert.equal(await quickPathField(p).inputValue(), 'elbow');
      await quickLabel(p).fill('No');
      await menu.getByRole('menuitem', { name: 'Ellipse', exact: true }).tap();
      await field.fill('Revise');
      await field.press('Enter');
      await p.keyboard.press('Escape');
      await p.setViewportSize({ width: 1280, height: 820 });
      await p.keyboard.press('Shift+1');
      const file = await save(p, 'continued', 'Editable');
      const graph = sourcePayload(file);
      const find = (name) => graph.entities.find((n) => n.properties.text === name);
      const decision = find('Ready?'),
        yes = find('Print'),
        no = find('Revise');
      assert.equal(yes.type, 'diamond');
      assert.equal(decision.type, 'diamond');
      assert.equal(no.type, 'ellipse');
      assert.equal(decision.properties.x, yes.properties.x);
      assert.ok(decision.properties.y < yes.properties.y);
      const outgoing = graph.relations
        .filter((r) => r.kind === 'from' && r.target === decision.id)
        .map((r) => r.from);
      assert.equal(outgoing.length, 2);
      const edges = graph.entities.filter((n) => n.type === 'wire');
      assert.equal(edges.length, 5);
      assert.equal(edges.filter((n) => n.properties.routing === 'elbow').length, 3);
      assert.ok(outgoing.includes(find('No').id));
      const q = await page(file);
      await q.locator('.pr-root').focus();
      for (const key of ['v', 'Shift+1']) await q.keyboard.press(key);
      await q.locator('[data-kind=ellipse]').filter({ hasText: 'Revise' }).dblclick();
      await editContent(q).fill('Edit');
      await continueStep(q).click();
      await editContent(q).press('Enter');
      await q.keyboard.press('Escape');
      await q.keyboard.press('Shift+1');
      assert.equal(await q.locator('[data-wire]').count(), 6);
      await q.keyboard.press('Control+z');
      await text(q, 'Edit').waitFor();
      const copy = sourcePayload(await save(q, 'continued-again'));
      no.properties.text = 'Edit';
      assert.deepEqual(copy, graph);
    },
  );
}

test('continue from a label leaves IME text and canceled clicks alone, and keeps sticky notes independent', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await oneStep(p);
  await p.keyboard.press('Enter');
  const input = editContent(p);
  await input.fill('校稿');
  await input.dispatchEvent('compositionstart', { bubbles: true });
  await continueStep(p).click();
  await chooseStep(p).click();
  assert.equal(await stepMenu(p).count(), 0);
  assert.ok(await input.evaluate((el) => document.activeElement === el));
  assert.equal(await input.inputValue(), '校稿');
  await input.dispatchEvent('compositionend', { bubbles: true });
  await continueStep(p).hover();
  await p.mouse.down();
  await p.mouse.move(100, 500);
  await p.mouse.up();
  assert.ok(await input.evaluate((el) => document.activeElement === el));
  await chooseStep(p).click();
  await stepMenu(p).waitFor();
  await p.keyboard.press('Escape');
  await text(p, '校稿').waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await p.keyboard.press('Escape');
  await p.keyboard.press('n');
  await p.mouse.click(800, 360);
  await input.fill('Idea');
  await action(p, 'Add next sticky note').click();
  assert.equal(await input.inputValue(), '');
  assert.equal(await nextBranch(p).count(), 0);
  await input.fill('Question');
  await input.press('Enter');
  await p.keyboard.press('Escape');
  const graph = sourcePayload(await save(p, 'notes-in-a-row', 'Editable'));
  assert.deepEqual(
    graph.entities.filter((n) => n.type === 'note').map((n) => n.properties.text),
    ['Idea', 'Question'],
  );
  assert.equal(graph.entities.filter((n) => n.type === 'wire').length, 0);
});

test(
  'continue from a label rejects a conflicting draft and syncs only confirmed choices',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page } = await setup(t);
    const owner = await page();
    await oneStep(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      await p.locator('[data-kind=rect]').dblclick();
    }
    await editContent(a).fill('My draft');
    await editContent(b).fill('Changed remotely');
    await editContent(b).press('Enter');
    await b.keyboard.press('Escape');
    await b.keyboard.press('r');
    await b.mouse.click(1100, 630);
    await a.locator('[data-kind=rect]').nth(1).waitFor();
    await continueStep(a).click();
    await a.getByLabel('Your draft').waitFor();
    assert.equal(await a.getByLabel('Your draft').inputValue(), 'My draft');
    assert.equal(await a.locator('[data-wire]').count(), 0);
    await click(a, 'Close draft');
    await a.locator('[data-kind=rect]').filter({ hasText: 'Changed remotely' }).dblclick();
    await editContent(a).fill('Resolved');
    await chooseStep(a).click();
    await stepMenu(a).waitFor();
    await text(b, 'Resolved').waitFor();
    assert.equal(await b.locator('.pr-quick-preview,[data-wire]').count(), 0);
    await a.keyboard.press('o');
    await b.locator('[data-kind=ellipse]').waitFor();
    await editContent(a).press('Enter');
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=ellipse]').waitFor({ state: 'detached' });
    await text(b, 'Resolved').waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 0);
  },
);

const extendDialog = (p) => p.getByRole('dialog', { name: 'Extend flow', exact: true });
async function startExtension(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/named-branches.foldot');
  await card(p, 'review').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' extend flow starts a named prototype at the selected shape and keeps both choices after an offline edit',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await startExtension(p);
      await card(p, 'review').click();
      await p.keyboard.press('Alt+Shift+j');
      const d = extendDialog(p),
        field = d.getByLabel('New steps');
      await field.waitFor();
      assert.ok(await field.evaluate((el) => el === document.activeElement));
      await previewAction(d, 'Try branches').click();
      await d.getByText('3 new cards · 4 connectors').waitFor();
      const img = d.getByRole('img', { name: 'Proposed cards' });
      await img.evaluate((el) => el.decode());
      assert.match(decodeURIComponent(await img.getAttribute('src')), /Ready\?/);
      assert.equal(await p.locator('[data-shape]').count(), 1);
      await d.getByLabel('Preview prototype next').check();
      await p.keyboard.press('Control+Enter');
      await flowPreview(p).getByText('4 connected steps · 4 new screens').waitFor();
      await previewAction(flowPreview(p), 'Create screens').click();
      await p.locator('.pr-stage .pr-frame').nth(3).waitFor();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const file = await save(p, 'extended', 'Editable'),
        original = sourcePayload(file);
      const expected = JSON.parse(readFileSync('examples/named-branches.foldot', 'utf8'));
      assert.deepEqual(
        original.entities.find((e) => e.id === 'shape:review'),
        expected.entities.find((e) => e.id === 'shape:review'),
      );
      for (const kind of ['sourceNote', 'sourceWire'])
        assert.equal(original.relations.filter((r) => r.kind === kind).length, 4);
      assert.equal(
        original.relations.filter((r) => r.kind === 'from' && r.target === 'shape:review').length,
        2,
      );
      const proof = original.entities.find((e) => e.type === 'rect' && e.properties.text === 'Print proof');
      assert.equal(proof.properties.fill, '#245FC6');
      const q = await page(file),
        item = card(q, proof.id.slice(6));
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await item.dblclick();
      const edit = q.getByLabel('Edit content', { exact: true });
      await edit.fill('Print a second proof');
      await edit.press('Enter');
      await q.keyboard.press('Shift+f');
      const update = q.getByRole('dialog', { name: 'Update from flow' });
      await previewAction(update, 'Apply changes').click();
      await update.waitFor({ state: 'hidden' });
      await q.keyboard.press('Escape');
      const copy = sourcePayload(await save(q, 'copy', 'Editable'));
      assert.deepEqual(copy.relations, original.relations);
      assert.equal(copy.entities.find((s) => s.id === proof.id).properties.text, 'Print a second proof');
      const show = await save(q, 'show', 'Presentation');
      const html = readFileSync(show, 'utf8');
      assert.doesNotMatch(html, /id="board"|Foldot board menu/);
      assert.doesNotMatch(html.match(/id="slides">([^<]+)<\/script>/)[1], /sourceWire|sourceNote|Yes \|/);
      const player = await page(show);
      for (const [label, title] of [
        ['Yes', 'Print a second proof'],
        ['No', 'Revise draft'],
      ]) {
        await link(player, new RegExp('^' + label + '$'));
        await player.locator('.pr-play').getByText(title, { exact: true }).waitFor();
        await link(player, /^Final review$/);
        await link(player, /^Restart$/);
      }
    },
  );
test('extend flow on touch keeps the draft through rotation, changes only new steps and supports a single undo', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await startExtension(p);
  await card(p, 'review').tap();
  const trigger = action(p, 'Extend flow'),
    d = extendDialog(p),
    field = d.getByLabel('New steps');
  await trigger.tap();
  assert.ok(await previewAction(d, 'Add steps').isDisabled());
  await field.fill('审'.repeat(257));
  await d.getByRole('alert').waitFor();
  await previewAction(d, 'Cancel').tap();
  await d.waitFor({ state: 'hidden' });
  assert.ok(await trigger.evaluate((el) => el === document.activeElement));
  await trigger.tap();
  await field.fill('送审\n复核\n签字');
  await d.getByLabel('Wrap after').fill('2');
  await previewAction(d, 'Extend up').tap();
  await p.setViewportSize({ width: 844, height: 390 });
  assert.equal(await field.inputValue(), '送审\n复核\n签字');
  assert.equal(await previewAction(d, 'Extend up').getAttribute('aria-pressed'), 'true');
  await d.getByLabel('Card type').selectOption('ellipse');
  await d.getByLabel('Match source colors').uncheck();
  await previewAction(d, 'Use #bad6ff').tap();
  await previewAction(d, 'Elbow').tap();
  await previewAction(d, 'Add steps').tap();
  await d.waitFor({ state: 'hidden' });
  await p.keyboard.press('Escape');
  const graph = sourcePayload(await save(p, 'sheet', 'Editable'));
  const added = graph.entities.filter((e) => e.type === 'ellipse').map((e) => e.properties);
  assert.deepEqual(
    added.map((s) => s.text),
    ['送审', '复核', '签字'],
  );
  assert.ok(added.every((s) => s.fill === '#bad6ff'));
  const [a, b, c] = added;
  assert.ok(a.y < 0 && b.y < a.y && c.y === b.y && c.x > b.x);
  assert.equal(graph.entities.filter((e) => e.type === 'wire' && e.properties.routing === 'elbow').length, 3);
  await p.keyboard.press('Control+z');
  assert.deepEqual(
    sourcePayload(await save(p, 'undo', 'Editable')),
    JSON.parse(readFileSync('examples/named-branches.foldot', 'utf8')),
  );
  await p.keyboard.press('Control+Shift+z');
  assert.deepEqual(sourcePayload(await save(p, 'redo', 'Editable')), graph);
});
test('extend flow uses the context menu and Quick actions, ignores composition and requires an unlocked source', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await startExtension(p);
  const source = card(p, 'review'),
    d = extendDialog(p);
  await source.click({ button: 'right' });
  await p.getByRole('menuitem', { name: 'Extend flow', exact: true }).click();
  await d.waitFor();
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'hidden' });
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('Extend flow');
  await search.press('Enter');
  const field = d.getByLabel('New steps');
  await field.fill('已确认 | 排版\n退回 | 修改');
  await d.getByLabel('Layout', { exact: true }).selectOption('branch');
  await d.getByLabel('Use label | title').check();
  await previewAction(d, 'Extend left').click();
  await field.focus();
  await field.evaluate((el) =>
    el.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, key: 'Enter', ctrlKey: true, isComposing: true }),
    ),
  );
  await d.getByText('2 new cards · 2 connectors').waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await field.press('Control+Enter');
  await d.waitFor({ state: 'hidden' });
  assert.equal(await p.locator('[data-wire]').count(), 2);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Shift+1');
  await source.click();
  await click(p, 'Lock');
  await p.keyboard.press('Alt+Shift+j');
  assert.equal(await d.count(), 0);
  assert.equal(await p.locator('[data-extend-flow]').count(), 0);
});
test(
  'extend flow pauses on a peer lock and preserves their new title through refresh and undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await startExtension(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      await card(p, 'review').click();
    }
    await click(a, 'Extend flow');
    const d = extendDialog(a),
      field = d.getByLabel('New steps');
    await field.fill('Check\nSend');
    await d.getByText('2 new cards · 2 connectors').waitFor();
    await click(b, 'Lock');
    await previewAction(d, 'Refresh preview').click();
    assert.ok(await previewAction(d, 'Add steps').isDisabled());
    assert.equal(await b.locator('[data-shape]').count(), 1);
    await click(b, 'Unlock');
    await card(b, 'review').dblclick();
    const edit = b.getByLabel('Edit content', { exact: true });
    await edit.fill('Reviewed?');
    await edit.press('Enter');
    await card(a, 'review').filter({ hasText: 'Reviewed?' }).waitFor();
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await field.inputValue(), 'Check\nSend');
    await d.getByText('Reviewed?', { exact: true }).waitFor();
    const before = sourcePayload(await save(b, 'before-extension', 'Editable'));
    await previewAction(d, 'Add steps').click();
    await b.locator('[data-wire]').nth(1).waitFor({ state: 'attached' });
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire]').first().waitFor({ state: 'detached' });
    const after = sourcePayload(await save(b, 'peer', 'Editable'));
    assert.equal(before.entities.find((e) => e.id === 'shape:review').properties.text, 'Reviewed?');
    assert.deepEqual(after, before);
  },
);
test('extend flow in Help and long connector labels stay legible in each direction', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await startExtension(p);
  await click(p, 'Help');
  await click(p, 'Keyboard shortcuts');
  const help = p.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await help.getByLabel('Search shortcuts').fill('Extend flow');
  await help.getByText('Extend flow from a note or shape', { exact: true }).waitFor();
  await p.keyboard.press('Escape');
  await help.waitFor({ state: 'hidden' });
  const d = extendDialog(p),
    field = d.getByLabel('New steps');
  for (const direction of ['right', 'left', 'up', 'down']) {
    await card(p, 'review').click();
    await p.keyboard.press('Alt+Shift+j');
    await previewAction(d, 'Try branches').click();
    await field.fill(
      'Confirmed by the director | Print proof\n请交给产品负责人及项目经理重新确认 | Revise draft\nFinal review',
    );
    await previewAction(d, 'Extend ' + direction).click();
    await previewAction(d, 'Add steps').click();
    await d.waitFor({ state: 'hidden' });
    await p.keyboard.press('Escape');
    const labels = p.locator('[data-wire-label]');
    await labels.nth(1).waitFor();
    const overlaps = await labels.evaluateAll((nodes) => {
      const rect = (n) => n.getBoundingClientRect();
      const cards = [...document.querySelectorAll('[data-shape]')].map(rect);
      const captions = nodes.map(rect);
      return captions.some((a, i) =>
        [...captions.slice(i + 1), ...cards].some(
          (b) => b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top,
        ),
      );
    });
    assert.equal(overlaps, false, direction);
    await p.keyboard.press('Control+z');
    await p.keyboard.press('Shift+1');
  }
});

const newLineField = (d, name) => d.getByLabel(name, { exact: true });
async function openStyledChain(p) {
  const graph = JSON.parse(readFileSync('examples/quick-chain.foldot', 'utf8'));
  Object.assign(graph.entities.find((e) => e.id === 'shape:second-link').properties, {
    routing: 'elbow',
    dash: 'dash-dot',
    weight: 4,
    stroke: '#007668',
    startTip: 'circle',
    endTip: 'triangle',
  });
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Review.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(graph)),
    });
  await card(p, 'last').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  return graph;
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' flow line style inherits the incoming wire, previews all patterns and survives an offline handoff',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      const graph = await openStyledChain(p);
      await card(p, 'last').click();
      await p.keyboard.press('Alt+Shift+j');
      const d = extendDialog(p),
        field = d.getByLabel('New steps'),
        pattern = newLineField(d, 'Line pattern');
      await field.fill('Review\nPublish');
      assert.equal(await pattern.inputValue(), 'dash-dot');
      assert.equal(await previewAction(d, 'Elbow').getAttribute('aria-pressed'), 'true');
      await field.dispatchEvent('keydown', {
        bubbles: true,
        isComposing: true,
        altKey: true,
        code: 'Digit4',
      });
      assert.equal(await pattern.inputValue(), 'dash-dot');
      const styles = new Set();
      for (const name of ['solid', 'dotted', 'short-dash', 'dashed', 'long-dash', 'dash-dot']) {
        await field.press('Alt+4');
        assert.equal(await pattern.inputValue(), name);
        const svg = decodeURIComponent(
          await d.getByRole('img', { name: 'Proposed cards' }).getAttribute('src'),
        );
        assert.match(svg, /#007668/);
        assert.match(svg, /marker-start/);
        assert.match(svg, /marker-end/);
        styles.add(svg.match(/stroke-dasharray="([^"]+)"/)?.[1]);
      }
      assert.equal(styles.size, 6);
      await previewAction(d, 'Line style').click();
      const start = newLineField(d, 'Start tip'),
        end = newLineField(d, 'End tip');
      assert.equal(await start.inputValue(), 'circle');
      assert.equal(await end.inputValue(), 'triangle');
      await previewAction(d, 'Swap tips').click();
      assert.equal(await end.inputValue(), 'circle');
      await previewAction(d, 'Reset line style').click();
      assert.equal(await start.inputValue(), 'none');
      assert.equal(await pattern.inputValue(), 'solid');
      await previewAction(d, 'Match incoming line').click();
      assert.equal(await newLineField(d, 'Line weight').inputValue(), '4');
      assert.equal(await newLineField(d, 'Line color').inputValue(), '#007668');
      await field.press('Alt+1');
      assert.equal(await previewAction(d, 'Straight').getAttribute('aria-pressed'), 'true');
      await field.press('Alt+2');
      assert.equal(await previewAction(d, 'Bézier curve').getAttribute('aria-pressed'), 'true');
      await field.press('Alt+3');
      await previewAction(d, 'Extend down').click();
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await field.press('Control+Enter');
      await d.waitFor({ state: 'hidden' });
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const file = await save(p, 'styled-flow', 'Editable'),
        data = sourcePayload(file);
      for (const item of graph.entities)
        assert.deepEqual(
          data.entities.find((e) => e.id === item.id),
          item,
        );
      const links = data.entities.filter((e) => e.type === 'wire').map((e) => e.properties);
      assert.equal(links.length, 4);
      for (const w of links.slice(2)) {
        for (const key of ['routing', 'dash', 'weight', 'stroke', 'startTip', 'endTip'])
          assert.equal(w[key], links[1][key]);
        assert.equal(w.fromPort, undefined);
      }
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'original', 'Editable')), graph);
      const copy = await page(file);
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-kind=ellipse]').filter({ hasText: 'Publish' }).click();
      await copy.keyboard.press('Alt+Shift+j');
      const next = extendDialog(copy);
      assert.equal(await newLineField(next, 'Line pattern').inputValue(), 'dash-dot');
      await next.getByLabel('New steps').fill('Archive');
      await previewAction(next, 'Line style').click();
      await newLineField(next, 'Start tip').selectOption('diamond');
      await newLineField(next, 'End tip').selectOption('arrow');
      await newLineField(next, 'Line weight').selectOption('3');
      await newLineField(next, 'Line color').fill('#dc4249');
      await previewAction(next, 'Add steps').click();
      await next.waitFor({ state: 'hidden' });
      await copy.keyboard.press('Escape');
      const saved = sourcePayload(await save(copy, 'offline-copy', 'Editable'));
      const wires = saved.entities.filter((e) => e.type === 'wire').map((e) => e.properties);
      assert.deepEqual(wires.slice(0, 4), links);
      const last = wires.at(-1);
      assert.deepEqual(
        [last.startTip, last.endTip, last.stroke, last.weight, last.dash, last.routing],
        ['diamond', 'arrow', '#dc4249', 3, 'dash-dot', 'elbow'],
      );
    },
  );
test('flow line style on touch customizes new branches and leaves the reused connectors intact', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openPrintBranches(p);
  const d = await branchPlan(p, 'branch');
  await newLineField(d, 'Line pattern').selectOption('short-dash');
  await previewAction(d, 'Line style').tap();
  await newLineField(d, 'End tip').selectOption('bar');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    assert.ok(
      await d.evaluate((el) =>
        [...el.querySelectorAll('button,select,input[type=color]')].every(
          (n) => n.offsetWidth >= 44 && n.offsetHeight >= 44,
        ),
      ),
    );
    assert.ok(await d.locator('.pr-step-body').evaluate((el) => el.scrollWidth === el.clientWidth));
  }
  await previewAction(d, 'Connect').tap();
  await branchPlan(p);
  await d.getByText('2 already linked').waitFor();
  await newLineField(d, 'Line pattern').selectOption('dotted');
  await previewAction(d, 'Line style').tap();
  await newLineField(d, 'Start tip').selectOption('circle');
  await previewAction(d, 'Connect').tap();
  await p.keyboard.press('Escape');
  const data = sourcePayload(await save(p, 'mixed', 'Editable'));
  const wires = data.entities.filter((e) => e.type === 'wire').map((e) => e.properties);
  assert.equal(wires.filter((w) => w.dash === 'short-dash' && w.endTip === 'bar').length, 3);
  assert.equal(wires.filter((w) => w.dash === 'dotted' && w.startTip === 'circle').length, 2);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('[data-wire]').count(), 3);
});
test('flow line style in bulk create is private until confirmation and does not affect a grid', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await blankForBulk(p);
  await p.keyboard.press('Alt+Shift+z');
  const d = bulkDialog(p),
    field = d.getByLabel('Card text');
  await field.fill('Draft\nCheck\nSend');
  await field.press('Alt+4');
  assert.equal(await newLineField(d, 'Line pattern').count(), 0);
  await d.getByLabel('Layout', { exact: true }).selectOption('chain');
  assert.equal(await newLineField(d, 'Line pattern').inputValue(), 'solid');
  await field.press('Alt+4');
  await previewAction(d, 'Line style').click();
  await newLineField(d, 'End tip').selectOption('diamond');
  await d.getByLabel('Layout', { exact: true }).selectOption('row');
  assert.equal(await newLineField(d, 'Line pattern').count(), 0);
  await previewAction(d, 'Create cards').click();
  await p.keyboard.press('Escape');
  const saved = sourcePayload(await save(p, 'plain', 'Editable'));
  const cards = saved.entities.filter((e) => e.type === 'note');
  assert.equal(cards.length, 3);
  assert.ok(cards.every((e) => !e.properties.endTip && !e.properties.dash));
  assert.equal(saved.entities.filter((e) => e.type === 'wire').length, 0);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Alt+Shift+z');
  await previewAction(d, 'Try a decision').click();
  await field.press('Alt+3');
  await newLineField(d, 'Line pattern').selectOption('long-dash');
  await previewAction(d, 'Line style').click();
  await newLineField(d, 'End tip').selectOption('diamond');
  await previewAction(d, 'Create flow').click();
  await p.keyboard.press('Escape');
  const links = sourcePayload(await save(p, 'decision', 'Editable')).entities.filter(
    (e) => e.type === 'wire',
  );
  assert.equal(links.length, 4);
  assert.ok(
    links.every(
      ({ properties: w }) => w.dash === 'long-dash' && w.endTip === 'diamond' && w.routing === 'elbow',
    ),
  );
});
test(
  'flow line style refreshes an incoming peer edit while keeping the manual override and one shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await openStyledChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'last').click();
    await click(a, 'Extend flow');
    const d = extendDialog(a);
    await d.getByLabel('New steps').fill('Order\nInspect');
    await newLineField(d, 'Line pattern').selectOption('dotted');
    await previewAction(d, 'Line style').click();
    assert.equal(await b.locator('[data-wire]').count(), 2);
    // A straight run of an elbow has no bend field or CSS height.
    const point = await b.locator('[data-wire="second-link"]').evaluate((path) => {
      const mid = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
      return { x: mid.x, y: mid.y };
    });
    await b.mouse.click(point.x, point.y);
    await click(b, 'Line style');
    await click(b, 'Line weight 8');
    await b.keyboard.press('Escape');
    await previewAction(d, 'Refresh preview').waitFor();
    assert.ok(await newLineField(d, 'Line pattern').isDisabled());
    await previewAction(d, 'Refresh preview').click();
    assert.equal(await newLineField(d, 'Line pattern').inputValue(), 'dotted');
    assert.equal(await newLineField(d, 'Line weight').inputValue(), '8');
    const before = sourcePayload(await save(b, 'reweighted', 'Editable'));
    await previewAction(d, 'Add steps').click();
    await b.locator('[data-wire]').nth(3).waitFor({ state: 'attached' });
    const after = sourcePayload(await save(b, 'received', 'Editable'));
    assert.equal(
      after.entities.filter(
        (e) => e.type === 'wire' && e.properties.dash === 'dotted' && e.properties.weight === 8,
      ).length,
      2,
    );
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire]').nth(2).waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'undone', 'Editable')), before);
  },
);

test('flow line style help prioritizes topic keywords over incidental text and restores keyboard focus', async (t) => {
  const { page } = await setup(t);
  const p = await page();
  await quickChain(p);
  await p.keyboard.press('/');
  const help = p.getByRole('dialog', { name: 'Help Center' });
  const search = help.getByLabel('Search Help Center');
  for (const [term, title] of [
    ['extend flow', 'Capture ideas on sticky notes'],
    ['match incoming line', 'Draw and style connectors'],
    ['BÉZIER', 'Draw and style connectors'],
    ['line pattern', 'Draw and style connectors'],
  ]) {
    await search.fill(term);
    await search.press('Enter');
    await help.getByRole('heading', { name: title }).waitFor();
    await click(p, 'Help Center');
    assert.ok((await p.locator(':focus').innerText()).includes(title));
    assert.equal(await search.inputValue(), term);
  }
});

const styleChain = async (p) => {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/line-style.foldot');
  await card(p, 'last').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
};
const styleOfWire = async (element, saved = false) =>
  element.evaluate((node, saved) => {
    const line = saved ? node.previousElementSibling : node;
    const tip = (key) => {
      const id = line.getAttribute(key)?.slice(5, -1);
      const path = id && document.getElementById(id)?.querySelector('path');
      return path && [path.getAttribute('d'), path.getAttribute('stroke'), path.getAttribute('fill')];
    };
    const attr = (name) => line.getAttribute(name);
    return {
      d: attr('d'),
      color: attr('stroke'),
      width: attr('stroke-width'),
      pattern: attr('stroke-dasharray'),
      offset: attr('stroke-dashoffset'),
      length: attr('pathLength'),
      start: tip('marker-start'),
      end: tip('marker-end'),
    };
  }, saved);
const styledEdges = (data) => data.entities.filter((e) => e.type === 'wire').map((e) => e.properties);
const lineValues = ({ routing, stroke, dash, weight, startTip, endTip }) => ({
  routing,
  stroke,
  dash,
  weight,
  startTip,
  endTip,
});
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' quick style matches the inbound paint, preserves the preview and repeats after going offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await styleChain(p);
      const wires = p.locator('[data-wire]'),
        preview = p.locator('[data-quick-path]'),
        press = (k) => p.keyboard.press(k);
      await card(p, 'last').click();
      const old = await styleOfWire(wires.last(), true);
      await press('Control+Shift+Enter');
      await press('Shift+ArrowDown');
      const menu = stepMenu(p),
        rect = menu.getByRole('menuitem', { name: 'Rectangle', exact: true });
      await rect.focus();
      assert.equal(await quickPathField(p).inputValue(), 'elbow');
      assert.equal(await quickPattern(p).inputValue(), 'dash-dot');
      const proposed = await styleOfWire(preview);
      for (const key of ['color', 'width', 'pattern', 'start', 'end'])
        assert.deepEqual(proposed[key], old[key], key);
      await press('l');
      await quickLabel(p).fill('Next');
      await quickLabel(p).dispatchEvent('keydown', {
        bubbles: true,
        isComposing: true,
        altKey: true,
        code: 'Digit0',
      });
      assert.equal(await quickPattern(p).inputValue(), 'dash-dot');
      await press('Alt+9');
      const swap = await styleOfWire(preview);
      assert.deepEqual(swap.start, old.end);
      assert.deepEqual(swap.end, old.start);
      await press('Alt+0');
      assert.equal(await quickPathField(p).inputValue(), 'curve');
      assert.equal(await quickPattern(p).inputValue(), 'solid');
      assert.equal((await styleOfWire(preview)).start, undefined);
      await press('Alt+8');
      assert.equal(await quickLabel(p).inputValue(), 'Next');
      await quickLabel(p).press('Enter');
      await rect.focus();
      const approved = await styleOfWire(preview);
      assert.equal(await wires.count(), 2);
      await rect.press('Enter');
      const edit = editContent(p);
      await edit.waitFor();
      assert.deepEqual(await styleOfWire(wires.last(), true), approved);
      await edit.fill('Review');
      await edit.press('Control+Enter');
      await edit.fill('Ship');
      await edit.press('Enter');
      await press('Escape');
      await press('Shift+1');
      const file = await save(p, 'styled', 'Editable'),
        original = sourcePayload(file);
      const saved = styledEdges(original);
      assert.equal(saved.length, 4);
      for (const edge of saved.slice(2)) assert.deepEqual(lineValues(edge), lineValues(saved[1]));
      assert.deepEqual(
        saved.slice(2).map((w) => [w.fromPort, w.toPort, w.text]),
        [
          ['bottom', undefined, 'Next'],
          ['bottom', undefined, ''],
        ],
      );
      const copy = await page(file);
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await copy.locator('[data-kind=rect]').filter({ hasText: 'Ship' }).click();
      await copy.keyboard.press('Control+Alt+Enter');
      assert.equal(await quickPattern(copy).inputValue(), 'dash-dot');
      await quickPattern(copy).selectOption('swap');
      await stepMenu(copy).getByRole('menuitem', { name: 'Diamond', exact: true }).click();
      await editContent(copy).press('Enter');
      await copy.keyboard.press('Escape');
      const updated = sourcePayload(await save(copy, 'sibling', 'Editable'));
      const after = styledEdges(updated);
      assert.deepEqual(after.slice(0, 4), saved);
      assert.deepEqual(lineValues(after[4]), {
        ...lineValues(saved[1]),
        startTip: 'triangle',
        endTip: 'circle',
      });
      assert.equal(after[3].fromPort, 'bottom');
      assert.equal(typeof after[4].fromPort, 'object');
      assert.equal(after[4].fromPort.v, 1);
      assert.ok(Math.abs(after[4].fromPort.u - 0.5) > 0.15);
      const child = updated.entities.find((e) => e.type === 'wire' && e.properties.startTip === 'triangle');
      const parent = updated.entities.find((e) => e.type === 'rect' && e.properties.text === 'Review');
      assert.ok(
        updated.relations.some((r) => r.kind === 'from' && r.from === child.id && r.target === parent.id),
      );
      await copy.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(copy, 'after-undo', 'Editable')), original);
    },
  );
test('quick style keeps manual anchors in the destination picker and clears them on return to shapes', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await styleChain(p);
  await returnToStep(p);
  const d = existingPanel(p);
  await d.getByLabel('Start side').selectOption('bottom');
  await d.getByLabel('End side').selectOption('bottom');
  await quickPattern(p).selectOption('reset');
  assert.equal(await quickPattern(p).inputValue(), 'solid');
  await quickPattern(p).selectOption('match');
  for (const side of ['Start side', 'End side'])
    assert.equal(await d.getByLabel(side).inputValue(), 'bottom');
  assert.equal(await quickLabel(p).inputValue(), 'Try again');
  await findStep(p).press('Escape');
  const rect = stepMenu(p).getByRole('menuitem', { name: 'Rectangle', exact: true });
  await rect.focus();
  const approved = await styleOfWire(p.locator('[data-quick-path]'));
  await rect.press('Enter');
  await editContent(p).waitFor();
  assert.deepEqual(await styleOfWire(p.locator('[data-wire]').last(), true), approved);
  await editContent(p).press('Enter');
  await p.keyboard.press('Escape');
  const links = styledEdges(sourcePayload(await save(p, 'new-card', 'Editable')));
  assert.equal(links[2].fromPort, 'right');
  assert.equal(links[2].toPort, undefined);
  assert.deepEqual(lineValues(links[2]), lineValues(links[1]));
});
test('quick style touch controls keep the current path and tips at phone widths and apply a return wire', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await styleChain(p);
  await card(p, 'last').tap();
  await action(p, 'Quick create').tap();
  const select = quickPattern(p),
    preview = p.locator('[data-quick-path]');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    // Let ResizeObserver update the picker before measuring the rotated viewport.
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await select.selectOption('reset');
    assert.equal(await select.inputValue(), 'solid');
    await select.selectOption('match');
    assert.equal(await select.inputValue(), 'dash-dot');
    const box = await select.boundingBox();
    assert.ok(
      box.width >= 44 &&
        box.height >= 44 &&
        box.x >= 0 &&
        box.x + box.width <= width &&
        box.y >= 0 &&
        box.y + box.height <= height,
    );
  }
  await stepMenu(p).getByRole('menuitem', { name: 'Use existing' }).tap();
  await findStep(p).fill('step');
  await p.locator('[data-link-target=step]').waitFor();
  await quickLabel(p).fill('Return');
  await existingPanel(p).getByLabel('Start side').selectOption('bottom');
  await existingPanel(p).getByLabel('End side').selectOption('bottom');
  await select.selectOption('swap');
  const draft = await styleOfWire(preview);
  assert.equal(draft.color, '#007668');
  await previewAction(existingPanel(p), 'Connect').tap();
  await p.keyboard.press('Escape');
  const saved = styledEdges(sourcePayload(await save(p, 'return', 'Editable')));
  assert.equal(saved.length, 3);
  assert.deepEqual(lineValues(saved[2]), { ...lineValues(saved[1]), startTip: 'triangle', endTip: 'circle' });
  assert.deepEqual([saved[2].fromPort, saved[2].toPort, saved[2].text], ['bottom', 'bottom', 'Return']);
});
test(
  'quick style shares only the approved wire and follows peer changes on the next step',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await styleChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'last').click();
    await a.keyboard.press('Control+Shift+Enter');
    await a.keyboard.press('Alt+9');
    assert.equal(await b.locator('[data-quick-path]').count(), 0);
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await a.keyboard.press('Escape');
    const pt = await b.locator('[data-wire=second-link]').evaluate((path) => {
      const mid = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
      return [mid.x, mid.y];
    });
    await b.mouse.click(...pt);
    await click(b, 'Line style');
    await click(b, 'Line color #dc4249');
    await b.keyboard.press('Escape');
    await b.keyboard.press('Escape');
    await a.waitForFunction(
      () =>
        document.querySelector('[data-wire=second-link]')?.previousElementSibling.getAttribute('stroke') ===
        '#dc4249',
    );
    const before = sourcePayload(await save(b, 'recolored', 'Editable'));
    await a.keyboard.press('Control+Shift+Enter');
    const rect = stepMenu(a).getByRole('menuitem', { name: 'Rectangle', exact: true });
    await rect.focus();
    const draft = await styleOfWire(a.locator('[data-quick-path]'));
    assert.equal(draft.color, '#dc4249');
    await rect.press('Enter');
    await editContent(a).press('Enter');
    await b.locator('[data-wire]').nth(2).waitFor({ state: 'attached' });
    const links = styledEdges(sourcePayload(await save(b, 'received', 'Editable')));
    assert.deepEqual(lineValues(links[2]), lineValues(links[1]));
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire]').nth(2).waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'peer', 'Editable')), before);
  },
);

const movePanel = (p) => p.getByRole('group', { name: 'Selection position', exact: true });
const moveField = (p, axis) => movePanel(p).getByRole('spinbutton', { name: axis, exact: true });
const chainPosition = async (p) =>
  card(p, 'step').evaluate((el) => [parseFloat(el.style.left), parseFloat(el.style.top)]);
const openMove = async (p) => {
  await quickChain(p);
  await p.keyboard.press('Control+a');
  await p.keyboard.press('Alt+x');
  await moveField(p, 'X').waitFor();
};
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' selection position moves a whole flow by its center and offsets an offline copy in one undo',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 75000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openMove(p);
      const g = movePanel(p),
        x = moveField(p, 'X'),
        y = moveField(p, 'Y');
      assert.ok(await x.evaluate((el) => el === document.activeElement));
      assert.equal(await x.inputValue(), '40');
      assert.equal(await y.inputValue(), '120');
      const anchor = action(g, 'Position reference');
      await anchor.click();
      const grid = g.getByRole('group', { name: 'Reference point' });
      await grid.waitFor();
      await p.keyboard.press('ArrowRight');
      await p.keyboard.press('ArrowDown');
      assert.ok(await action(grid, 'Center').evaluate((el) => el === document.activeElement));
      await p.keyboard.press('Enter');
      assert.ok(await anchor.evaluate((el) => el === document.activeElement));
      assert.equal(await x.inputValue(), '354');
      assert.equal(await y.inputValue(), '198');
      await x.fill('400');
      await x.press('Tab');
      await y.fill('245,5');
      await y.dispatchEvent('keydown', { code: 'Enter', key: 'Enter', isComposing: true, bubbles: true });
      assert.deepEqual(await chainPosition(p), [40, 120]);
      await g.getByText('Move by X 46 · Y 47.5').waitFor();
      await y.press('Enter');
      assert.deepEqual(await chainPosition(p), [86, 167.5]);
      await p.keyboard.press('Control+z');
      assert.deepEqual(await chainPosition(p), [40, 120]);
      await p.keyboard.press('Control+Shift+z');
      assert.deepEqual(await chainPosition(p), [86, 167.5]);
      await click(p, 'Close properties');
      await p.keyboard.press('Escape');
      const edited = await save(p, 'center', 'Editable');
      const expected = JSON.parse(readFileSync('examples/quick-chain.foldot', 'utf8'));
      const shift = (dx, dy) => {
        for (const e of expected.entities.filter((e) => ['rect', 'ellipse'].includes(e.type))) {
          e.properties.x += dx;
          e.properties.y += dy;
        }
      };
      shift(46, 47.5);
      assert.deepEqual(sourcePayload(edited), expected);
      const q = await page(edited);
      await card(q, 'last').waitFor();
      await q.locator('.pr-root').focus();
      for (const k of ['v', 'Shift+1', 'Control+a', 'Alt+x']) await q.keyboard.press(k);
      const panel = movePanel(q);
      await panel.getByText('Page · Top left').waitFor();
      await action(panel, 'Move by').click();
      await moveField(q, 'X').fill('-12.5');
      await moveField(q, 'Y').fill('20');
      await moveField(q, 'Y').press('Shift+ArrowUp');
      await action(panel, 'Move').click();
      assert.deepEqual(await chainPosition(q), [73.5, 197.5]);
      await click(q, 'Close properties');
      await q.keyboard.press('Escape');
      shift(-12.5, 30);
      const copy = await save(q, 'next', 'Editable');
      assert.deepEqual(sourcePayload(copy), expected);
      const final = await page(copy);
      await card(final, 'step').waitFor();
      assert.equal(await final.locator('[data-wire]').count(), 2);
      assert.deepEqual(await chainPosition(final), [73.5, 197.5]);
    },
  );
test('selection position from Quick actions handles invalid, out-of-range and signed coordinates with cancellation', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await quickChain(p);
  await p.keyboard.press('Control+a');
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('Move selection');
  await search.press('Enter');
  const g = movePanel(p),
    x = moveField(p, 'X'),
    y = moveField(p, 'Y');
  await x.waitFor();
  await x.fill('3.5e6');
  assert.equal(await x.getAttribute('aria-invalid'), 'true');
  assert.ok(await action(g, 'Move').isDisabled());
  await y.fill('900');
  await y.press('Enter');
  assert.deepEqual(await chainPosition(p), [40, 120]);
  await y.press('Escape');
  assert.equal(await x.inputValue(), '40');
  await x.fill('99999999');
  await x.press('Enter');
  await g.getByRole('alert').filter({ hasText: 'board limits' }).waitFor();
  assert.deepEqual(await chainPosition(p), [40, 120]);
  await action(g, 'Cancel').click();
  await x.fill('−44.25');
  await x.press('ArrowDown');
  await x.press('Enter');
  assert.deepEqual(await chainPosition(p), [-45.25, 120]);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await chainPosition(p), [40, 120]);
  await click(p, 'Close properties');
  await p.keyboard.press('F1');
  const help = p.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await help.getByLabel('Search shortcuts').fill('Move selection');
  await help.getByText('Move selection', { exact: true }).waitFor();
});
test('selection position keeps all reference points usable on touch and survives rotation with a draft', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 320, height: 568 });
  await openMove(p);
  const g = movePanel(p);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await action(g, 'Position reference').tap();
    const grid = g.getByRole('group', { name: 'Reference point' });
    await grid.waitFor();
    assert.ok(
      await grid.evaluate((g) =>
        [...g.querySelectorAll('button')].every((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.width >= 44 &&
            r.height >= 44 &&
            n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }),
      ),
      width + 'px',
    );
    await action(grid, 'Bottom right').tap();
    assert.equal(await moveField(p, 'X').inputValue(), '668');
    assert.equal(await moveField(p, 'Y').inputValue(), '276');
  }
  await moveField(p, 'X').fill('600');
  await p.setViewportSize({ width: 320, height: 568 });
  await moveField(p, 'Y').fill('260');
  await action(g, 'Move').tap();
  assert.deepEqual(await chainPosition(p), [-28, 104]);
  await action(p, 'Close properties').tap();
  await action(p, 'More tools').tap();
  await action(p, 'Undo').tap();
  assert.deepEqual(await chainPosition(p), [40, 120]);
});
test(
  'selection position refreshes a peer move and keeps a concurrent rename through one shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await quickChain(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await a.keyboard.press('Control+a');
    await a.keyboard.press('Alt+x');
    const g = movePanel(a);
    await action(g, 'Move by').click();
    await moveField(a, 'X').fill('24');
    await moveField(a, 'Y').fill('-40');
    assert.deepEqual(await chainPosition(b), [40, 120]);
    await card(b, 'step').click();
    await b.keyboard.press('Shift+ArrowRight');
    await action(g, 'Refresh').waitFor();
    await moveField(a, 'X').press('Enter');
    assert.deepEqual(await chainPosition(a), [50, 120]);
    assert.equal(await moveField(a, 'Y').inputValue(), '-40');
    await card(b, 'last').dblclick();
    await editContent(b).fill('Finish');
    await editContent(b).press('Enter');
    await card(a, 'last').filter({ hasText: 'Finish' }).waitFor();
    const before = sourcePayload(await save(b, 'moved', 'Editable'));
    await action(g, 'Move').click();
    await b.waitForFunction(() => document.querySelector('[data-shape=step]').style.left === '74px');
    assert.deepEqual(await chainPosition(b), [74, 80]);
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=step]').style.left === '50px');
    assert.deepEqual(sourcePayload(await save(b, 'undone', 'Editable')), before);
  },
);

async function posterSelection(p) {
  await card(p, 'day-title').click();
  await card(p, 'night-title').click({ modifiers: ['Shift'] });
  await p.keyboard.press('Alt+x');
  await movePanel(p).waitFor();
  assert.equal(await p.locator('.pr-position').count(), 1);
  assert.equal(await p.locator('.pr-selection-size').count(), 0);
}
const posterRow = (p, name) => movePanel(p).getByRole('button', { name: new RegExp(name) });
const posterData = () => JSON.parse(readFileSync('examples/print-guides.foldot', 'utf8'));
const localLayer = (data, id) => data.entities.find((e) => e.id === 'shape:' + id).properties;
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' frame position matches poster margins, keeps both interactions and moves the offline copy',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await loadPosters(p);
      await posterSelection(p);
      const panel = movePanel(p),
        x = moveField(p, 'X'),
        y = moveField(p, 'Y');
      assert.equal(await x.inputValue(), '64');
      await action(panel, 'Per frame').click();
      assert.equal(await x.inputValue(), '');
      assert.equal(await x.getAttribute('placeholder'), 'Mixed');
      assert.equal(await y.inputValue(), '345');
      await posterRow(p, 'Evening').focus();
      await p.keyboard.press('Enter');
      assert.equal(await x.inputValue(), '40');
      await panel.getByText('1 layer will move').waitFor();
      assert.equal(await card(p, 'day-title').evaluate((n) => n.offsetLeft), 64);
      await x.press('Enter');
      assert.equal(await card(p, 'day-title').evaluate((n) => n.offsetLeft), 40);
      await p.keyboard.press('Control+z');
      assert.equal(await card(p, 'day-title').evaluate((n) => n.offsetLeft), 64);
      await p.keyboard.press('Control+Shift+z');
      await click(p, 'Close properties');
      await p.keyboard.press('Escape');
      const file = await save(p, 'matched', 'Editable');
      const expected = posterData();
      localLayer(expected, 'day-title').x = 40;
      assert.deepEqual(sourcePayload(file), expected);
      const q = await page(file);
      await card(q, 'night-title').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await posterSelection(q);
      await action(movePanel(q), 'Move by').click();
      await moveField(q, 'X').fill('8.25');
      await moveField(q, 'Y').fill('-10');
      await action(movePanel(q), 'Move').click();
      await click(q, 'Close properties');
      await q.keyboard.press('Escape');
      for (const id of ['day-title', 'night-title'])
        Object.assign(localLayer(expected, id), { x: 48.25, y: 335 });
      assert.deepEqual(sourcePayload(await save(q, 'shifted', 'Editable')), expected);
      const player = await page(await save(q, 'posters', 'Presentation'));
      await link(player, /^Evening$/);
      await player.locator('.pr-play').getByText('Nightfall', { exact: true }).waitFor();
      await link(player, /^Matinee$/);
      await player.locator('.pr-play').getByText('Daylight', { exact: true }).waitFor();
    },
  );
test('frame position compares local coordinates on touch and warns before moving out of frames', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await loadPosters(p);
  await posterSelection(p);
  const g = movePanel(p);
  await action(g, 'Per frame').tap();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(
      await g.evaluate((g) =>
        [...g.querySelectorAll('button,input')]
          .filter((n) => n.offsetWidth)
          .every((n) => n.offsetHeight >= 44 && n.offsetWidth >= 44),
      ),
    );
    await posterRow(p, 'Evening').tap();
    assert.equal(await moveField(p, 'X').inputValue(), '40');
    await action(g, 'Cancel').tap();
  }
  await action(g, 'Position reference').tap();
  await action(g.getByRole('group', { name: 'Reference point' }), 'Bottom right').tap();
  await moveField(p, 'X').fill('460');
  await g.getByText('Outside 2 frames').waitFor();
  await moveField(p, 'X').press('Escape');
  assert.equal(await moveField(p, 'X').inputValue(), '');
  await moveField(p, 'Y').fill('410');
  await action(g, 'Move').tap();
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const expected = posterData();
  for (const id of ['day-title', 'night-title']) localLayer(expected, id).y = 338;
  assert.deepEqual(sourcePayload(await save(p, 'matched-bottom', 'Editable')), expected);
});
test('frame position moves a mixed page selection as one block and resets the inspector when membership changes', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await loadPosters(p);
  await posterSelection(p);
  const g = movePanel(p);
  await moveField(p, 'X').fill('54');
  await moveField(p, 'Y').fill('330');
  await action(g, 'Move').click();
  await click(p, 'Close properties');
  await p.keyboard.press('Escape');
  const original = posterData();
  localLayer(original, 'day-title').x = 54;
  localLayer(original, 'night-title').x = 30;
  for (const id of ['day-title', 'night-title']) localLayer(original, id).y = 330;
  assert.deepEqual(sourcePayload(await save(p, 'page', 'Editable')), original);
  await p.keyboard.press('Control+z');
  await posterSelection(p);
  await action(g, 'Per frame').click();
  await moveField(p, 'X').fill('30');
  await card(p, 'night-title').click({ modifiers: ['Shift'] });
  await g.waitFor({ state: 'detached' });
  await card(p, 'night-title').click({ modifiers: ['Shift'] });
  await p.keyboard.press('Alt+x');
  await g.waitFor();
  assert.equal(await p.locator('.pr-position').count(), 1);
  assert.equal(await moveField(p, 'X').inputValue(), '64');
  assert.equal(await action(g, 'Move to').getAttribute('aria-pressed'), 'true');
});
test(
  'frame position keeps a local draft private and preserves peer frame motion on shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await loadPosters(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await posterSelection(a);
    const g = movePanel(a);
    await action(g, 'Per frame').click();
    await moveField(a, 'X').fill('48');
    assert.equal(await card(b, 'day-title').evaluate((n) => n.offsetLeft), 64);
    await card(b, 'night').click({ position: { x: 8, y: 80 } });
    await b.keyboard.press('Shift+ArrowRight');
    await action(g, 'Refresh').waitFor();
    assert.ok(await posterRow(a, 'Evening').isDisabled());
    await action(g, 'Refresh').click();
    assert.equal(await moveField(a, 'X').inputValue(), '48');
    const before = sourcePayload(await save(b, 'peer', 'Editable'));
    assert.equal(localLayer(before, 'night').x, 526);
    await action(g, 'Move').click();
    await b.waitForFunction(() => document.querySelector('[data-shape=day-title]').offsetLeft === 48);
    const after = sourcePayload(await save(b, 'shared', 'Editable'));
    for (const id of ['day-title', 'night-title']) assert.equal(localLayer(after, id).x, 48);
    assert.deepEqual(after.relations, before.relations);
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=day-title]').offsetLeft === 64);
    assert.deepEqual(sourcePayload(await save(b, 'undone', 'Editable')), before);
  },
);

const framePicker = (p) => p.getByRole('dialog', { name: 'Move to frame', exact: true });
const frameParent = (data, id) => data.relations.find((r) => r.kind === 'parent' && r.from === 'shape:' + id);
const frameXY = (p, id) => card(p, id).evaluate((el) => [el.offsetLeft, el.offsetTop]);
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' move to frame previews placement, undoes once, extracts offline and plays both links',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await loadPosters(p);
      const orb = 'day-orb',
        d = framePicker(p),
        search = d.getByLabel('Find a frame'),
        mode = d.getByLabel('Placement', { exact: true });
      await card(p, orb).click();
      await p.keyboard.press('Alt+m');
      await search.waitFor();
      assert.ok(await search.evaluate((el) => el === document.activeElement));
      await d.getByText('X 169 · Y 227').waitFor();
      await search.press('ArrowDown');
      await d.getByText(/remove the frame assignment/).waitFor();
      await search.press('ArrowUp');
      await search.fill('missing');
      await d.getByText('No matching frames.').waitFor();
      assert.ok(await action(d, 'Move').isDisabled());
      await search.fill('eve');
      await mode.selectOption('space');
      await d.getByRole('alert').filter({ hasText: 'No clear space found' }).waitFor();
      await d.getByRole('img', { name: 'Current destination' }).evaluate((img) => img.decode());
      assert.ok(await action(d, 'Move').isDisabled());
      await mode.selectOption('canvas');
      await d.getByText(/Extends outside/).waitFor();
      await mode.selectOption('local');
      await d.getByText('X 295 · Y 84').waitFor();
      await mode.selectOption('custom');
      const x = d.getByLabel('X', { exact: true }),
        y = d.getByLabel('Y', { exact: true });
      assert.equal(await x.inputValue(), '295');
      await x.fill('1e-');
      assert.equal(await x.getAttribute('aria-invalid'), 'true');
      assert.ok(await action(d, 'Move').isDisabled());
      await x.fill('285');
      await y.fill('72');
      await d.getByText(/Overlaps existing/).waitFor();
      await y.evaluate((el) =>
        el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter', isComposing: true })),
      );
      await d.getByRole('img', { name: 'Proposed placement' }).waitFor();
      assert.deepEqual(await frameXY(p, orb), [295, 84]);
      await y.press('Enter');
      await d.waitFor({ state: 'hidden' });
      assert.deepEqual(await frameXY(p, orb), [801, 72]);
      await p.keyboard.press('Control+z');
      assert.deepEqual(await frameXY(p, orb), [295, 84]);
      await p.keyboard.press('Control+Shift+z');
      const file = await save(p, 'placed', 'Editable'),
        expected = posterData();
      frameParent(expected, orb).target = 'shape:night';
      Object.assign(localLayer(expected, orb), { x: 285, y: 72 });
      assert.deepEqual(sourcePayload(file), expected);
      const q = await page(file);
      await card(q, orb).waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await card(q, orb).click();
      await q.keyboard.press('Alt+m');
      const field = framePicker(q).getByLabel('Find a frame');
      await field.fill('Page');
      await field.press('Enter');
      await framePicker(q).waitFor({ state: 'hidden' });
      assert.deepEqual(await frameXY(q, orb), [801, 72]);
      const rel = frameParent(expected, orb);
      expected.relations = expected.relations.filter((r) => r !== rel);
      localLayer(expected, orb).x = 801;
      assert.deepEqual(sourcePayload(await save(q, 'extracted', 'Editable')), expected);
      const player = await page(await save(q, 'playing', 'Presentation'));
      await link(player, /^Evening$/);
      await player.locator('.pr-play').getByText('Nightfall', { exact: true }).waitFor();
      await link(player, /^Matinee$/);
      await player.locator('.pr-play').getByText('Daylight', { exact: true }).waitFor();
    },
  );
test('move to frame uses Quick actions and context menu, finds space and restores a cancelled draft', async (t) => {
  const { page, save } = await setup(t),
    p = await page(),
    d = framePicker(p);
  await loadPosters(p);
  const id = 'day-program',
    label = card(p, id);
  await label.click({ button: 'right' });
  await p.getByRole('menuitem', { name: 'Move to frame', exact: true }).click();
  await d.waitFor();
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'hidden' });
  assert.deepEqual(sourcePayload(await save(p, 'original', 'Editable')), posterData());
  await label.click();
  await p.keyboard.press('Control+k');
  const search = p.getByLabel('Find tools and actions');
  await search.fill('Move to frame');
  await search.press('Enter');
  await d.getByLabel('Placement', { exact: true }).selectOption('space');
  await d.getByText('X 40 · Y 313').waitFor();
  await d.getByText('Text color matches the frame fill.', { exact: true }).waitFor();
  await click(d, 'Move');
  assert.deepEqual(await frameXY(p, id), [556, 313]);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), posterData());
});
test('move to frame restores Properties focus and keeps touch controls reachable after rotation', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await loadPosters(p);
  await card(p, 'day-orb').tap();
  await action(p, 'Properties').tap();
  const open = action(p, 'Move to frame'),
    d = framePicker(p);
  await open.tap();
  await action(d, 'Cancel').tap();
  assert.ok(await open.evaluate((el) => el === document.activeElement));
  await open.tap();
  await d.getByLabel('Placement', { exact: true }).selectOption('custom');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(
      await d.evaluate((el) => {
        const body = el.querySelector('.pr-step-body');
        return (
          body.scrollWidth <= body.clientWidth &&
          [...el.querySelectorAll('button,input,select')]
            .filter((n) => n.offsetWidth)
            .every((n) => n.offsetWidth >= 44 && n.offsetHeight >= 44)
        );
      }),
    );
    const x = d.getByLabel('X', { exact: true });
    await x.tap();
    await x.fill('85');
  }
  await action(d, 'Move').tap();
  assert.deepEqual(await frameXY(p, 'day-orb'), [601, 227]);
});
test(
  'move to frame pauses for a peer move and a lock without silently falling back to Page',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await loadPosters(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue(),
      a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    const orb = 'day-orb',
      d = framePicker(a);
    await card(a, orb).click();
    await a.keyboard.press('Alt+m');
    await d.getByLabel('Placement', { exact: true }).selectOption('local');
    assert.deepEqual(await frameXY(b, orb), [295, 84]);
    await card(b, 'night').click({ position: { x: 8, y: 80 } });
    await b.keyboard.press('Shift+ArrowRight');
    await click(d, 'Refresh');
    await d.getByText('X 295 · Y 84').waitFor();
    const before = sourcePayload(await save(b, 'peer', 'Editable'));
    await click(d, 'Move');
    await b.waitForFunction(() => document.querySelector('[data-shape=day-orb]').offsetLeft === 821);
    const after = sourcePayload(await save(b, 'placed', 'Editable'));
    assert.equal(frameParent(after, orb).target, 'shape:night');
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=day-orb]').offsetLeft === 295);
    assert.deepEqual(sourcePayload(await save(b, 'undo', 'Editable')), before);
    await a.keyboard.press('Escape');
    await a.keyboard.press('Shift+1');
    await card(a, orb).click();
    await a.keyboard.press('Alt+m');
    await d.getByRole('img', { name: 'Proposed placement' }).waitFor();
    await card(b, 'night').click({ position: { x: 8, y: 80 } });
    await click(b, 'Lock');
    await click(d, 'Refresh');
    await d.getByText('Choose another destination.').waitFor();
    assert.ok(await action(d, 'Move').isDisabled());
    await d.getByLabel('Find a frame').press('Enter');
    await d.waitFor();
    await click(d, 'Cancel');
    assert.equal(
      frameParent(sourcePayload(await save(a, 'still-here', 'Editable')), orb).target,
      'shape:day',
    );
  },
);

for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' quick create moves a connected row into a frame and keeps polygon shapes visible while typing offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      const first = {
        kind: 'rect',
        id: 'step',
        x: 40,
        y: 100,
        width: 156,
        height: 156,
        radius: 12,
        text: 'Step',
        z: 2,
        angle: 0,
        fill: '#176AC4',
        ink: '#ffffff',
        size: 22,
      };
      const stage = {
        kind: 'frame',
        id: 'stage',
        x: 20,
        y: 354,
        width: 1180,
        height: 420,
        text: 'Storyboard · ' + '演示稿 '.repeat(12) + 'Release',
        fill: '#ffffff',
        ink: '#102339',
        z: 1,
        angle: 0,
        size: 20,
      };
      await p
        .locator('input[accept*=".foldot,"]')
        .setInputFiles({
          name: 'Flow.foldot',
          mimeType: 'application/json',
          buffer: Buffer.from(
            JSON.stringify({ version: 1, title: 'Storyboard', grid: 'dots', shapes: [stage, first] }),
          ),
        });
      async function fit(page) {
        await card(page, 'step').waitFor();
        await page.locator('.pr-root').focus();
        await page.keyboard.press('v');
        await page.keyboard.press('Shift+1');
      }
      async function choose(page, kind) {
        await click(page, 'Choose next shape');
        await page
          .getByRole('menu', { name: 'Connect to new shape' })
          .getByRole('menuitem', { name: kind, exact: true })
          .click();
      }
      await fit(p);
      await card(p, 'step').dblclick();
      await click(p, 'Add next connected shape');
      await editContent(p).fill('by');
      await choose(p, 'Ellipse');
      await editContent(p).fill('step');
      await editContent(p).press('Enter');
      await p.keyboard.press('Escape');
      const before = sourcePayload(await save(p, 'chain', 'Editable'));
      const ids = before.entities
        .filter((e) => ['rect', 'ellipse'].includes(e.type))
        .map((e) => e.id.slice(6));
      assert.equal(ids.length, 3);
      await fit(p);
      for (const id of ids) await card(p, id).click({ modifiers: id === ids[0] ? [] : ['Shift'] });
      await p.keyboard.press('Alt+m');
      const d = framePicker(p);
      await d.getByLabel('Find a frame').fill('演示稿');
      await d.getByText('3 layers').waitFor();
      await d.getByLabel('Placement', { exact: true }).selectOption('space');
      await d.getByText('X 276 · Y 132').waitFor();
      await click(d, 'Move');
      await d.waitFor({ state: 'hidden' });
      const file = await save(p, 'in-frame', 'Editable'),
        moved = sourcePayload(file);
      const wires = (g) => g.entities.filter((e) => e.type === 'wire');
      for (const id of ids) assert.equal(frameParent(moved, id)?.target, 'shape:stage');
      assert.deepEqual(
        moved.relations.filter((r) => r.kind !== 'parent'),
        before.relations,
      );
      assert.deepEqual(wires(moved), wires(before));
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      const q = await page(file);
      await fit(q);
      await card(q, ids.at(-1)).dblclick();
      await choose(q, 'Diamond');
      const input = editContent(q),
        diamond = q.locator('[data-kind=diamond]');
      await input.fill('Done?');
      const body = diamond.locator('polygon');
      assert.ok(await body.isVisible());
      assert.equal((await body.getAttribute('fill')).toLowerCase(), first.fill.toLowerCase());
      assert.ok(
        await input.evaluate(
          (el) =>
            el === document.activeElement && getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)',
        ),
      );
      assert.equal(await diamond.locator('span,.pr-fitted-text').count(), 0);
      await input.press('Enter');
      await q.keyboard.press('Escape');
      const updated = sourcePayload(await save(q, 'continued', 'Editable'));
      assert.equal(wires(updated).length, 3);
      assert.equal(
        updated.relations.filter((r) => r.kind === 'parent' && r.target === 'shape:stage').length,
        4,
      );
      assert.equal(updated.entities.find((e) => e.type === 'diamond').properties.text, 'Done?');
      for (const r of moved.relations)
        assert.ok(updated.relations.some((n) => JSON.stringify(n) === JSON.stringify(r)));
    },
  );

const growthDialog = (p) => p.getByRole('dialog', { name: 'Continue the flow' });
const growthStart = (parent = 'stage') => ({
  id: 'order',
  kind: 'diamond',
  x: 210,
  y: 74,
  width: 140,
  height: 140,
  angle: 0,
  size: 20,
  text: 'Ready?',
  z: 2,
  parent,
  ink: '#ffffff',
  fill: '#176ac4',
});
const growthStage = {
  id: 'stage',
  kind: 'frame',
  x: 30,
  y: 60,
  width: 390,
  height: 288,
  angle: 0,
  size: 18,
  text: 'Review',
  z: 1,
  ink: '#102339',
  fill: '#ffffff',
};
async function openGrowth(p, shapes = [growthStage, growthStart()]) {
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Review.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Review', grid: 'dots', shapes })),
    });
  await card(p, 'order').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const stageWidth = (p) => card(p, 'stage').evaluate((el) => el.offsetWidth);
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' quick create frame expansion confirms one step, preserves the original and continues offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 85000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await openGrowth(p);
      const before = sourcePayload(await save(p, 'before', 'Editable'));
      await card(p, 'order').click();
      await p.keyboard.press('Control+Shift+Enter');
      await p.getByLabel('New connector label').fill('Yes');
      await p.getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
      const d = growthDialog(p);
      await d.getByText('390 × 288 → 594 × 288').waitFor();
      await d.getByRole('img').evaluate((img) => img.decode());
      assert.equal(await stageWidth(p), 390);
      assert.equal(await p.locator('[data-wire]').count(), 0);
      await click(d, 'Place on page');
      await d.getByRole('img', { name: 'New step on the page' }).waitFor();
      await click(d, 'Expand frame');
      await d.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true });
      await d.waitFor();
      await p.keyboard.press('Control+Enter');
      await editContent(p).waitFor();
      assert.ok(await editContent(p).evaluate((el) => el === document.activeElement));
      assert.equal(await stageWidth(p), 594);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      await p.keyboard.press('Control+Shift+z');
      assert.equal(await stageWidth(p), 594);
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const next = p.locator('[data-kind=rect]');
      await next.dblclick();
      await editContent(p).fill('Dispatch');
      await editContent(p).press('Enter');
      const file = await save(p, 'expanded', 'Editable'),
        g = sourcePayload(file);
      assert.equal(g.relations.filter((r) => r.kind === 'parent' && r.target === 'shape:stage').length, 2);
      assert.equal(g.entities.find((e) => e.type === 'wire').properties.text, 'Yes');
      assert.deepEqual(localLayer(g, 'order'), localLayer(before, 'order'));
      const q = await page(file);
      await card(q, 'order').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await q.locator('[data-kind=rect]').dblclick();
      await editContent(q).press('Control+Enter');
      await growthDialog(q).waitFor();
      await q.keyboard.press('Enter');
      await editContent(q).fill('Received');
      await editContent(q).press('Enter');
      const copy = sourcePayload(await save(q, 'sixth', 'Editable'));
      assert.equal(localLayer(copy, 'stage').width, 814);
      assert.equal(copy.entities.filter((e) => e.type === 'wire').length, 2);
      assert.equal(copy.relations.filter((r) => r.kind === 'parent' && r.target === 'shape:stage').length, 3);
      const player = await page(await save(q, 'playing', 'Presentation'));
      for (const title of ['Ready?', 'Dispatch', 'Received'])
        await player.locator('.pr-play').getByText(title, { exact: true }).waitFor();
      assert.equal(await player.locator('.pr-stage,.pr-tools').count(), 0);
    },
  );
test('quick create frame expansion on touch preserves page placement, cancellation and focus across rotation', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true),
    d = growthDialog(p);
  await openGrowth(p);
  await card(p, 'order').tap();
  await action(p, 'Quick create').tap();
  await p.getByRole('menuitem', { name: 'Ellipse', exact: true }).tap();
  await d.waitFor();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(
      await d.evaluate((el) =>
        [...el.querySelectorAll('button')].every((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.width >= 44 &&
            r.height >= 44 &&
            b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }),
      ),
    );
  }
  await action(d, 'Cancel').tap();
  assert.equal(await stageWidth(p), 390);
  assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
  await action(p, 'Quick create').tap();
  await p.getByRole('menuitem', { name: 'Ellipse', exact: true }).tap();
  await action(d, 'Place on page').tap();
  await action(d, 'Add to page').tap();
  await editContent(p).fill('Later');
  await editContent(p).press('Enter');
  const g = sourcePayload(await save(p, 'on-page', 'Editable')),
    item = g.entities.find((e) => e.properties.text === 'Later');
  assert.equal(localLayer(g, 'stage').width, 390);
  assert.ok(!g.relations.some((r) => r.kind === 'parent' && r.from === item.id));
  const player = await page(await save(p, 'page-play', 'Presentation'));
  await player.locator('.pr-play').getByText('Ready?', { exact: true }).waitFor();
  assert.equal(await player.getByText('Later', { exact: true }).count(), 0);
});
test('quick create frame expansion requires explicit approval for overlap and preserves adjacent artwork', async (t) => {
  const { page, save } = await setup(t),
    p = await page(),
    d = growthDialog(p);
  await openGrowth(p, [
    growthStage,
    growthStart(),
    { ...growthStage, id: 'second', z: 3, x: 536, text: 'Delivery' },
  ]);
  const before = sourcePayload(await save(p, 'before', 'Editable'));
  await card(p, 'order').click();
  await p.keyboard.press('Control+Enter');
  const consent = d.getByRole('checkbox', { name: 'Allow overlap with Delivery' });
  await consent.waitFor();
  assert.ok(await action(d, 'Expand and add').isDisabled());
  await p.keyboard.press('Control+Enter');
  await d.waitFor();
  await consent.check();
  await click(d, 'Place on page');
  await click(d, 'Expand frame');
  assert.ok(!(await consent.isChecked()));
  await consent.check();
  await click(d, 'Expand and add');
  await editContent(p).press('Escape');
  const after = sourcePayload(await save(p, 'approved', 'Editable'));
  assert.deepEqual(localLayer(after, 'second'), localLayer(before, 'second'));
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'restored', 'Editable')), before);
});
test(
  'quick create frame expansion rejects stale approvals and keeps a peer edit after shared undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await openGrowth(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue(),
      a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'order').click();
    await a.keyboard.press('Control+Shift+Enter');
    await a.getByLabel('New connector label').fill('Yes');
    await a.getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
    const d = growthDialog(a);
    await d.waitFor();
    assert.equal(await stageWidth(b), 390);
    assert.equal(await b.locator('[data-wire]').count(), 0);
    await card(b, 'order').click();
    await b.keyboard.press('Shift+ArrowRight');
    await click(d, 'Review again');
    assert.equal(await a.getByLabel('New connector label').inputValue(), 'Yes');
    await a.getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
    await d.getByText('390 × 288 → 604 × 288').waitFor();
    const before = sourcePayload(await save(b, 'peer', 'Editable'));
    await click(d, 'Expand and add');
    await editContent(a).press('Escape');
    await b.locator('[data-kind=rect]').waitFor();
    assert.equal(await stageWidth(b), 604);
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=rect]').waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'shared-undo', 'Editable')), before);
  },
);

const autoPosition = (p) => growthDialog(p).getByLabel('Position', { exact: true });
async function openAutoRow(p, override) {
  const example = JSON.parse(readFileSync('examples/order-review.foldot', 'utf8'));
  if (override) override(example);
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Orders.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(example)),
    });
  await card(p, 'check').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const layoutXY = (p, id) => card(p, id).evaluate((e) => [e.offsetLeft, e.offsetTop]);
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' quick create auto layout puts a step in the chosen slot and keeps the row editable and playable offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page(),
        d = growthDialog(p);
      await openAutoRow(p);
      const before = sourcePayload(await save(p, 'initial', 'Editable'));
      await card(p, 'check').click();
      await p.keyboard.press('Control+Shift+Enter');
      await p.getByLabel('New connector label').fill('Yes');
      await p.getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
      await d.getByRole('img', { name: 'Proposed auto layout' }).evaluate((img) => img.decode());
      await d.getByText('Step 3 of 4').waitFor();
      await d.getByText('672 × 168 → 896 × 168').waitFor();
      assert.equal(await stageWidth(p), 672);
      assert.deepEqual(await layoutXY(p, 'send'), [560, 172]);
      await autoPosition(p).selectOption('before');
      await d.getByText('Step 2 of 4').waitFor();
      await autoPosition(p).selectOption('end');
      await d.getByText('Step 4 of 4').waitFor();
      await autoPosition(p).selectOption('after');
      await d.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true });
      assert.equal(await p.locator('[data-wire]').count(), 0);
      await autoPosition(p).press('Control+Enter');
      await editContent(p).waitFor();
      assert.ok(await editContent(p).evaluate((el) => document.activeElement === el));
      await editContent(p).press('Escape');
      assert.equal(await stageWidth(p), 896);
      assert.deepEqual(await layoutXY(p, 'send'), [784, 172]);
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      await p.keyboard.press('Control+Shift+z');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const inserted = p.locator('[data-kind=rect]:not([data-shape=send],[data-shape=order])');
      await inserted.dblclick();
      await editContent(p).fill('Inspect');
      await editContent(p).press('Enter');
      const file = await save(p, 'row', 'Editable'),
        g = sourcePayload(file);
      const added = g.entities.find((e) => e.properties.text === 'Inspect');
      assert.equal(frameParent(g, added.id.slice(6)).target, 'shape:stage');
      assert.equal(g.entities.find((e) => e.type === 'wire').properties.text, 'Yes');
      assert.deepEqual(localLayer(g, 'send'), localLayer(before, 'send'));
      const q = await page(file);
      await card(q, 'check').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      await card(q, added.id.slice(6)).click();
      await q.keyboard.press('Control+Enter');
      await growthDialog(q).getByText('Step 4 of 5').waitFor();
      await q.keyboard.press('Enter');
      await editContent(q).fill('Pack');
      await editContent(q).press('Enter');
      const copy = sourcePayload(await save(q, 'copy', 'Editable'));
      assert.equal(localLayer(copy, 'stage').width, 1120);
      assert.equal(copy.relations.filter((r) => r.kind === 'parent' && r.target === 'shape:stage').length, 5);
      const player = await page(await save(q, 'show', 'Presentation'));
      for (const title of ['Order', 'Ready?', 'Inspect', 'Pack', 'Dispatch'])
        await player.locator('.pr-play').getByText(title, { exact: true }).waitFor();
      assert.equal(await player.locator('.pr-tools,.pr-stage').count(), 0);
    },
  );
test('quick create auto layout preserves touch position through rotation and leaves a locked neighbor in place', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true),
    d = growthDialog(p);
  await openAutoRow(p, (g) => {
    localLayer(g, 'send').locked = true;
  });
  await card(p, 'check').tap();
  await action(p, 'Quick create').tap();
  await p.getByRole('menuitem', { name: 'Ellipse', exact: true }).tap();
  await d.getByRole('alert').filter({ hasText: 'Unlock' }).waitFor();
  assert.ok(await d.locator('button[type=submit]').isDisabled());
  await autoPosition(p).selectOption('end');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await autoPosition(p).inputValue(), 'end');
    assert.ok(
      await d.evaluate((el) =>
        [...el.querySelectorAll('button,select')].every((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.width >= 44 &&
            r.height >= 44 &&
            b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }),
      ),
    );
  }
  await action(d, 'Expand and add').tap();
  await editContent(p).fill('Receipt');
  await editContent(p).press('Enter');
  assert.deepEqual(await layoutXY(p, 'send'), [560, 172]);
  const g = sourcePayload(await save(p, 'last', 'Editable'));
  assert.ok(localLayer(g, 'send').locked);
  assert.equal(g.entities.find((e) => e.properties.text === 'Receipt').properties.x, 704);
});
test('quick create auto layout wraps a grid, previews page placement and cancels a draft without edits', async (t) => {
  const { page, save } = await setup(t),
    p = await page(),
    d = growthDialog(p);
  await openAutoRow(p, (g) => Object.assign(localLayer(g, 'stage'), { layout: 'grid', rowGap: 24 }));
  const before = sourcePayload(await save(p, 'original', 'Editable'));
  await card(p, 'check').click();
  await p.keyboard.press('Alt+Shift+ArrowLeft');
  await p.getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
  await d.getByText('Step 2 of 4').waitFor();
  await d.getByText('672 × 168 → 672 × 296').waitFor();
  await click(d, 'Place on page');
  await d.getByRole('img', { name: 'New step on the page' }).waitFor();
  await d.getByRole('status').filter({ hasText: 'page layer' }).waitFor();
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'hidden' });
  assert.deepEqual(sourcePayload(await save(p, 'cancelled', 'Editable')), before);
  await card(p, 'check').click();
  await p.keyboard.press('Control+Enter');
  await autoPosition(p).selectOption('before');
  await click(d, 'Expand and add');
  await editContent(p).press('Escape');
  assert.deepEqual(await layoutXY(p, 'check'), [560, 172]);
  assert.deepEqual(await layoutXY(p, 'send'), [112, 300]);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'restored', 'Editable')), before);
});
test(
  'quick create auto layout pauses a stale preview and undoes the shared reflow without losing a peer label',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await openAutoRow(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue(),
      a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'check').click();
    await a.keyboard.press('Control+Enter');
    const d = growthDialog(a);
    await d.getByText('Step 3 of 4').waitFor();
    assert.equal(await stageWidth(b), 672);
    await card(b, 'send').dblclick();
    await editContent(b).fill('Ship');
    await editContent(b).press('Enter');
    await action(d, 'Review again').waitFor();
    assert.ok(await autoPosition(a).isDisabled());
    await click(d, 'Review again');
    await a.getByRole('menuitem', { name: 'Ellipse', exact: true }).click();
    const before = sourcePayload(await save(b, 'peer', 'Editable'));
    await click(d, 'Expand and add');
    await editContent(a).press('Escape');
    await b.locator('[data-kind=ellipse]').waitFor();
    assert.equal(await stageWidth(b), 896);
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=ellipse]').waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'undone', 'Editable')), before);
  },
);
test('quick create auto layout keeps long frame names inside the dialog and follows a Hug column with Fill children', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true),
    d = growthDialog(p);
  await openAutoRow(p, (g) => {
    Object.assign(localLayer(g, 'stage'), {
      layout: 'vertical',
      sizingY: 'hug',
      width: 260,
      height: 504,
      gap: 32,
      text: 'Order review · ' + '新订单审核与交接 '.repeat(8),
    });
    for (const id of ['order', 'check', 'send']) localLayer(g, id).sizingX = 'fill';
  });
  const before = sourcePayload(await save(p, 'column', 'Editable'));
  await card(p, 'check').tap();
  await action(p, 'Quick create').tap();
  await p.getByRole('menuitem', { name: 'Rectangle', exact: true }).tap();
  await d.getByText('Step 3 of 4').waitFor();
  await d.getByText('260 × 440 → 260 × 576').waitFor();
  for (const [width, height] of [
    [1360, 840],
    [844, 390],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(
      await d.evaluate((el) => {
        const body = el.querySelector('.pr-step-body');
        return (
          body.scrollWidth <= body.clientWidth &&
          [...el.querySelectorAll('button,select')].every((n) => {
            const r = n.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          })
        );
      }),
    );
  }
  await action(d, 'Add step').tap();
  await editContent(p).fill('质检');
  await editContent(p).press('Enter');
  const node = p.locator('[data-kind=rect]').filter({ hasText: '质检' });
  assert.deepEqual(await node.evaluate((n) => [n.offsetWidth, n.offsetTop]), [196, 444]);
  assert.equal(await card(p, 'stage').evaluate((n) => n.offsetHeight), 576);
  const after = sourcePayload(await save(p, 'filled', 'Editable'));
  assert.deepEqual(localLayer(after, 'stage'), localLayer(before, 'stage'));
  assert.equal(after.entities.find((e) => e.properties.text === '质检').properties.sizingX, 'fill');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'restored-column', 'Editable')), before);
});

test('stacked prototype return clears the source content in the editor, SVG and offline copy', async (t) => {
  const { page, save, dir } = await setup(t);
  const p = await page();
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/order-prototype.foldot');
  const restart = (q) => q.locator('path[marker-end][d^="M 136 1323 "]');
  await restart(p).waitFor({ state: 'attached' });
  const d = await restart(p).getAttribute('d');
  assert.match(d, / L 88 .* C .* 112 624$/);
  await click(p, 'Export');
  const [svg] = await Promise.all([p.waitForEvent('download'), click(p, 'Export SVG')]);
  const path = join(dir, 'orders.svg');
  await svg.saveAs(path);
  assert.ok(readFileSync(path, 'utf8').includes('d="' + d + '"'));
  await p.keyboard.press('Escape');
  const copy = await page(await save(p, 'orders', 'Editable'));
  assert.equal(await restart(copy).getAttribute('d'), d);
  const phone = await page(await save(copy, 'flow', 'Presentation'), true);
  for (const label of [/Ready/, /Inspect/, /Pack/, /Dispatch/, /Restart$/]) await link(phone, label);
  await phone.locator('.pr-play').getByRole('button', { name: /Ready/ }).waitFor();
  assert.equal(await phone.locator('.pr-stage,.pr-tools').count(), 0);
});

async function shippingBoard(p, update) {
  const data = JSON.parse(readFileSync('examples/shipping.foldot', 'utf8'));
  if (update) update(data);
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'Shipping.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await card(p, 'ship').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const checkAppend = async (p, count) => {
  const field = editContent(p);
  await field.waitFor();
  assert.equal(await growthDialog(p).count(), 0);
  assert.equal(await field.inputValue(), '');
  assert.ok(await field.evaluate((el) => el === document.activeElement));
  assert.equal(await p.locator('[data-wire]').count(), count);
};
for (const engine of [chromium, webkit, firefox]) {
  test(
    engine.name() +
      ' quick repeat appends while typing, keeps the route and goes straight into offline editing',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await shippingBoard(p);
      const before = sourcePayload(await save(p, 'original', 'Editable'));
      await card(p, 'ship').dblclick();
      const field = editContent(p);
      await field.dispatchEvent('compositionstart', { bubbles: true });
      await field.press('Control+Enter');
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await field.dispatchEvent('compositionend', { bubbles: true });
      await field.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, repeat: true });
      assert.equal(await p.locator('[data-wire]').count(), 2);
      await field.press('Control+Enter');
      await checkAppend(p, 3);
      assert.equal(await stageWidth(p), 896);
      await field.press('Escape');
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      await p.keyboard.press('Control+Shift+z');
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      const latest = p.locator('[data-kind=rect]').last();
      await latest.dblclick();
      await field.fill('Deliver');
      await field.press('Control+Enter');
      await checkAppend(p, 4);
      await field.fill('签收');
      await field.press('Enter');
      const file = await save(p, 'row', 'Editable'),
        graph = sourcePayload(file);
      assert.deepEqual(localLayer(graph, 'stage'), localLayer(before, 'stage'));
      assert.equal(
        graph.relations.filter((r) => r.kind === 'parent' && r.target === 'shape:stage').length,
        5,
      );
      for (const edge of graph.entities.filter((e) => e.type === 'wire')) {
        assert.equal(edge.properties.stroke.toLowerCase(), '#45649a');
        assert.equal(edge.properties.routing, 'curve');
      }
      const q = await page(file);
      await card(q, 'stage').waitFor();
      await q.locator('.pr-root').focus();
      await q.keyboard.press('v');
      await q.keyboard.press('Shift+1');
      const last = q.locator('[data-kind=rect]').filter({ hasText: '签收' });
      await last.click();
      await q.keyboard.press('Control+Enter');
      await checkAppend(q, 5);
      await editContent(q).fill('Close');
      await editContent(q).press('Enter');
      assert.equal(await stageWidth(q), 1344);
      const saved = await save(q, 'continued', 'Editable');
      const copy = await page(saved);
      await copy.locator('[data-kind=rect]').filter({ hasText: 'Close' }).waitFor();
      assert.equal(await copy.locator('[data-wire]').count(), 5);
      const play = await page(await save(copy, 'play', 'Presentation'));
      await play.locator('.pr-play').getByText('Close', { exact: true }).waitFor();
    },
  );
}
test('quick repeat appends down a touch column, keeps Fill and follows explicit placement', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await shippingBoard(p, (g) => {
    Object.assign(localLayer(g, 'stage'), {
      layout: 'vertical',
      width: 260,
      height: 440,
      gap: 32,
      sizingX: 'fixed',
    });
    for (const id of ['inspect', 'pack', 'ship']) localLayer(g, id).sizingX = 'fill';
  });
  await card(p, 'ship').dblclick();
  const angle = () =>
    continueStep(p)
      .locator('svg')
      .evaluate((el) => el.style.transform);
  assert.equal(await angle(), 'rotate(90deg)');
  await continueStep(p).tap();
  await checkAppend(p, 3);
  await editContent(p).fill('交付');
  await p.setViewportSize({ width: 320, height: 568 });
  await continueStep(p).tap();
  await checkAppend(p, 4);
  await editContent(p).fill('签收');
  const { active, visible, clear, usable } = await writingLayout(p);
  assert.ok(active && visible && clear && usable);
  await chooseStep(p).tap();
  await stepMenu(p).getByRole('menuitemradio', { name: 'Create to top' }).tap();
  await stepMenu(p).getByRole('menuitem', { name: 'Ellipse', exact: true }).tap();
  await growthDialog(p).getByText('Step 5 of 6').waitFor();
  await autoPosition(p).selectOption('end');
  await action(growthDialog(p), 'Add step').tap();
  assert.equal(await angle(), 'rotate(90deg)');
  await editContent(p).fill('Done');
  await continueStep(p).tap();
  await checkAppend(p, 6);
  await editContent(p).fill('Archive');
  await editContent(p).press('Enter');
  const graph = sourcePayload(await save(p, 'filled', 'Editable'));
  assert.equal(graph.entities.find((e) => e.properties.text === 'Archive').properties.sizingX, 'fill');
  assert.equal(graph.entities.filter((e) => e.type === 'ellipse').length, 2);
});
test('quick repeat appends inside a wrapping grid and keeps explicit preview and cancel available', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await shippingBoard(p, (g) => {
    Object.assign(localLayer(g, 'stage'), { layout: 'grid', rowGap: 32 });
    delete localLayer(g, 'stage').sizingX;
  });
  const original = sourcePayload(await save(p, 'initial', 'Editable'));
  await card(p, 'ship').click();
  await p.keyboard.press('Control+Shift+Enter');
  await stepMenu(p).getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
  await growthDialog(p).getByText('Step 4 of 4').waitFor();
  await p.keyboard.press('Escape');
  assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), original);
  await card(p, 'ship').click();
  await p.keyboard.press('Control+Enter');
  await checkAppend(p, 3);
  await editContent(p).fill('Receipt');
  await editContent(p).press('Enter');
  const box = await p
    .locator('[data-kind=rect]')
    .filter({ hasText: 'Receipt' })
    .evaluate((n) => [n.offsetLeft, n.offsetTop]);
  assert.deepEqual(box, [112, 308]);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), original);
});
test('quick repeat appends within a fixed frame and asks before resizing or covering another layer', async (t) => {
  const { page, save } = await setup(t);
  for (const obstacle of [false, true]) {
    const p = await page();
    await shippingBoard(p, (g) => {
      const f = localLayer(g, 'stage');
      delete f.sizingX;
      f.width = 896;
      if (obstacle) {
        const overlap = structuredClone(g.entities.find((e) => e.id === 'shape:inspect'));
        overlap.id = 'shape:other';
        Object.assign(overlap.properties, { x: 806, y: 180, width: 64, height: 64, text: 'Other', z: 15 });
        g.entities.push(overlap);
        g.relations.push({ from: overlap.id, kind: 'page', target: 'page:first' });
      }
    });
    await card(p, 'ship').click();
    await p.keyboard.press('Control+Enter');
    if (!obstacle) {
      await checkAppend(p, 3);
      await editContent(p).fill('Sign');
      await editContent(p).press('Control+Enter');
      await growthDialog(p).getByText('896 × 168 → 1120 × 168').waitFor();
    }
    await growthDialog(p).waitFor();
    assert.equal(await stageWidth(p), 896);
    await p.keyboard.press('Escape');
    const data = sourcePayload(await save(p, 'held-' + obstacle, 'Editable'));
    assert.equal(data.entities.filter((e) => e.type === 'wire').length, obstacle ? 2 : 3);
  }
});
test(
  'quick repeat appends during collaboration and shared undo keeps the peer label',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await shippingBoard(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(b, 'inspect').dblclick();
    await editContent(b).fill('Review');
    await editContent(b).press('Enter');
    await card(a, 'inspect').getByText('Review', { exact: true }).waitFor();
    const before = sourcePayload(await save(b, 'prior', 'Editable'));
    await card(a, 'ship').click();
    await a.keyboard.press('Control+Enter');
    await checkAppend(a, 3);
    await b.locator('[data-wire]').nth(2).waitFor({ state: 'attached' });
    assert.equal(await stageWidth(b), 896);
    await editContent(a).press('Escape');
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire]').nth(2).waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'after', 'Editable')), before);
  },
);

test('quick repeat appends independent sticky notes without adding a wire or changing the fixed frame', async (t) => {
  const { page, save } = await setup(t);
  const p = await page(undefined, true);
  await openAutoRow(p, (g) => {
    localLayer(g, 'stage').width = 1150;
    const note = g.entities.find((e) => e.id === 'shape:send');
    note.type = 'note';
    note.properties.fill = '#FFEC94';
    note.properties.ink = '#102339';
  });
  const before = sourcePayload(await save(p, 'original', 'Editable'));
  await card(p, 'send').dblclick();
  await action(p, 'Add next sticky note').tap();
  await checkAppend(p, 0);
  await editContent(p).fill('Status');
  await action(p, 'Add next sticky note').tap();
  await checkAppend(p, 0);
  await editContent(p).fill('Received');
  await editContent(p).press('Enter');
  // On a phone the selected note replaces the toolbar that contains Export.
  await p.keyboard.press('Escape');
  const after = sourcePayload(await save(p, 'notes', 'Editable'));
  const notes = after.entities.filter((e) => e.type === 'note');
  assert.deepEqual(
    notes.map((n) => n.properties.text),
    ['Dispatch', 'Status', 'Received'],
  );
  assert.deepEqual(localLayer(after, 'stage'), localLayer(before, 'stage'));
  assert.ok(notes.every((n) => frameParent(after, n.id.slice(6)).target === 'shape:stage'));
  assert.ok(!after.entities.some((e) => e.type === 'wire'));
});

const draftBox = (p) =>
  p.locator('.pr-quick-preview').evaluate((n) => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]);
const placementBoxes = (p) =>
  p
    .locator('[data-shape]')
    .evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((n) => [n.dataset.shape, [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]]),
      ),
    );
const placementLines = (p) =>
  p
    .locator('[data-wire]')
    .evaluateAll((paths) => Object.fromEntries(paths.map((n) => [n.dataset.wire, n.getAttribute('d')])));
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' quick create layout preview moves the existing row and attached lines locally, then matches offline placement',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      await shippingBoard(p);
      const before = sourcePayload(await save(p, 'start', 'Editable')),
        original = await placementBoxes(p),
        initialLines = await placementLines(p);
      await card(p, 'pack').click();
      await p.keyboard.press('Control+Shift+Enter');
      const ghost = p.locator('.pr-quick-preview'),
        slot = p.locator('.pr-layout-slot');
      await slot.getByText('After · Step 3 of 4').waitFor();
      assert.deepEqual(await draftBox(p), [560, 172, 160, 104]);
      assert.deepEqual((await placementBoxes(p)).ship, [784, 172, 160, 104]);
      assert.equal(await stageWidth(p), 896);
      assert.notDeepEqual(await placementLines(p), initialLines);
      await p.keyboard.press('Shift+ArrowLeft');
      await slot.getByText('Before · Step 2 of 4').waitFor();
      assert.deepEqual(await draftBox(p), [336, 172, 160, 104]);
      assert.deepEqual((await placementBoxes(p)).pack, [560, 172, 160, 104]);
      await p.keyboard.press('Escape');
      await ghost.waitFor({ state: 'detached' });
      assert.deepEqual(await placementBoxes(p), original);
      assert.deepEqual(await placementLines(p), initialLines);
      assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), before);
      await card(p, 'pack').click();
      await p.keyboard.press('Control+Shift+Enter');
      await quickLabel(p).fill('OK');
      await quickLabel(p).press('Enter');
      await p.keyboard.press('Shift+ArrowLeft');
      const pick = stepMenu(p).getByRole('menuitem', { name: 'Ellipse', exact: true });
      await pick.focus();
      await p.locator('.pr-quick-preview.pr-ellipse').waitFor();
      const active = await draftBox(p),
        placed = await placementBoxes(p),
        routes = await placementLines(p);
      const d = await p.locator('[data-quick-path]').getAttribute('d');
      await pick.press('Enter');
      await growthDialog(p).getByText('Step 2 of 4').waitFor();
      assert.deepEqual(await placementBoxes(p), original);
      await p.keyboard.press('Control+Enter');
      await editContent(p).waitFor();
      const boxes = await placementBoxes(p),
        wires = await placementLines(p);
      for (const [id, box] of Object.entries(placed)) assert.deepEqual(boxes[id], box);
      for (const [id, path] of Object.entries(routes)) assert.equal(wires[id], path);
      const added = Object.keys(boxes).find((id) => !original[id]);
      assert.deepEqual(boxes[added], active);
      assert.equal(Object.values(wires).filter((path) => path === d).length, 1);
      await editContent(p).fill('Verify');
      await editContent(p).press('Enter');
      await p.keyboard.press('Escape');
      const file = await save(p, 'accepted', 'Editable'),
        copy = await page(file);
      await card(copy, added).waitFor();
      assert.deepEqual(await placementBoxes(copy), boxes);
      assert.deepEqual(await placementLines(copy), wires);
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, added).click();
      await copy.keyboard.press('Control+Shift+Enter');
      await copy.locator('.pr-layout-slot').getByText('After · Step 3 of 5').waitFor();
      assert.equal(await stageWidth(copy), 1120);
      await copy.keyboard.press('Escape');
      assert.deepEqual(await placementBoxes(copy), boxes);
      await p.keyboard.press('Control+z');
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
    },
  );
test('quick create layout preview wraps on touch and stays usable on a short phone', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await openAutoRow(p, (g) => Object.assign(localLayer(g, 'stage'), { layout: 'grid', rowGap: 24 }));
  await card(p, 'check').tap();
  await action(p, 'Quick create').tap();
  await p.locator('.pr-layout-slot').getByText('After · Step 3 of 4').waitFor();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [568, 320],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
        ),
    );
    const metrics = await p.locator('[data-next-shape]').evaluate((el) => {
      const m = el.getBoundingClientRect();
      const inputs = [...el.querySelectorAll('button,input,select')].filter((n) => n.offsetWidth);
      const clear = [...document.querySelectorAll('.pr-quick-preview,.pr-picked')].every((n) => {
        const r = n.getBoundingClientRect();
        return (
          r.x >= 0 &&
          r.y >= 0 &&
          r.right <= innerWidth &&
          r.bottom <= innerHeight &&
          (r.right <= m.left || r.left >= m.right || r.bottom <= m.top || r.top >= m.bottom)
        );
      });
      return {
        clear,
        scroll: el.scrollHeight - el.clientHeight,
        touch: inputs.every((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.width >= 44 &&
            r.height >= 44 &&
            n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        }),
      };
    });
    assert.deepEqual(metrics, { clear: true, scroll: 0, touch: true });
  }
  assert.deepEqual(await draftBox(p), [560, 172, 160, 104]);
  assert.deepEqual(await layoutXY(p, 'send'), [112, 300]);
  await stepMenu(p).getByRole('menuitemradio', { name: 'Create to left' }).tap();
  assert.deepEqual(await draftBox(p), [336, 172, 160, 104]);
  await stepMenu(p).getByRole('menuitem', { name: 'Rectangle', exact: true }).tap();
  await growthDialog(p).getByText('Step 2 of 4').waitFor();
  await action(growthDialog(p), 'Expand and add').tap();
  await editContent(p).fill('OK');
  await editContent(p).press('Enter');
  assert.deepEqual(await layoutXY(p, 'send'), [112, 300]);
  assert.deepEqual(await layoutXY(p, 'check'), [560, 172]);
});
test('quick create layout preview keeps a vertical Fill slot and clears the scene for existing destinations', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await openAutoRow(p, (g) => {
    Object.assign(localLayer(g, 'stage'), {
      layout: 'vertical',
      width: 260,
      height: 440,
      gap: 32,
      sizingY: 'hug',
    });
    for (const id of ['order', 'check', 'send']) localLayer(g, id).sizingX = 'fill';
  });
  const original = await placementBoxes(p),
    before = sourcePayload(await save(p, 'before', 'Editable'));
  await card(p, 'check').click();
  await p.keyboard.press('Control+Shift+Enter');
  assert.deepEqual(await draftBox(p), [112, 444, 196, 104]);
  assert.deepEqual(await layoutXY(p, 'send'), [112, 580]);
  await p.keyboard.press('e');
  await existingPanel(p).waitFor();
  assert.equal(await p.locator('.pr-layout-slot,.pr-quick-preview').count(), 0);
  assert.deepEqual(await placementBoxes(p), original);
  await findStep(p).press('Escape');
  await p.locator('.pr-layout-slot').waitFor();
  assert.deepEqual(await draftBox(p), [112, 444, 196, 104]);
  await p.keyboard.press('Escape');
  assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), before);
});
test('quick create layout preview leaves sticky notes separate until the line is named', async (t) => {
  const { page } = await setup(t),
    p = await page();
  await openAutoRow(p, (g) => {
    g.entities.find((e) => e.id === 'shape:check').type = 'note';
  });
  await card(p, 'check').click();
  await p.keyboard.press('Control+Shift+Enter');
  await p.locator('.pr-quick-preview.pr-note').waitFor();
  assert.equal(await p.locator('[data-quick-path]').count(), 0);
  await quickLabel(p).fill('Next');
  await p.locator('[data-quick-path]').waitFor({ state: 'attached' });
  await quickLabel(p).fill('');
  assert.equal(await p.locator('[data-quick-path]').count(), 0);
  await stepMenu(p).getByRole('menuitem', { name: 'Sticky note', exact: true }).click();
  await click(growthDialog(p), 'Expand and add');
  await editContent(p).waitFor();
  assert.equal(await p.locator('[data-wire]').count(), 0);
  assert.equal(await p.locator('[data-kind=note]').count(), 2);
});
test(
  'quick create layout preview is private and switches to a blocked state on a peer lock',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await openAutoRow(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'check').click();
    await a.keyboard.press('Control+Shift+Enter');
    await a.locator('.pr-layout-slot').waitFor();
    assert.equal(await stageWidth(a), 896);
    assert.equal(await stageWidth(b), 672);
    assert.deepEqual(await layoutXY(b, 'send'), [560, 172]);
    assert.equal(await b.locator('.pr-quick-preview,[data-quick-path]').count(), 0);
    await card(b, 'send').click();
    await click(b, 'Lock');
    await a
      .locator('.pr-layout-slot')
      .getByText(/Position unavailable/)
      .waitFor();
    assert.equal(await a.locator('.pr-quick-preview,[data-quick-path]').count(), 0);
    assert.equal(await stageWidth(a), 672);
    const locked = sourcePayload(await save(b, 'locked', 'Editable'));
    await stepMenu(a).getByRole('menuitem', { name: 'Rectangle', exact: true }).click();
    await growthDialog(a).getByRole('alert').filter({ hasText: 'Unlock' }).waitFor();
    await autoPosition(a).selectOption('end');
    await click(growthDialog(a), 'Expand and add');
    await editContent(a).press('Escape');
    await b.locator('[data-wire]').waitFor({ state: 'attached' });
    assert.deepEqual(await layoutXY(b, 'send'), [560, 172]);
    await a.keyboard.press('Control+z');
    await b.locator('[data-wire]').waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'undo', 'Editable')), locked);
  },
);

const betweenMenu = (p) => insertDialog(p).getByLabel('Connection', { exact: true });
const betweenButton = (p) => action(p, 'Insert between steps');
const betweenApply = (p) => previewAction(insertDialog(p), 'Insert step');
const wireDestination = (graph, id) =>
  graph.relations.find((r) => r.kind === 'to' && r.from === 'shape:' + id)?.target;
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' insert between steps keeps a parallel choice and reviews only its inserted screen offline',
    { skip: engine !== chromium && !process.env.COMPAT, timeout: 90000 },
    async (t) => {
      const { page, save } = await setup(t, engine),
        p = await page();
      const before = await sourceExample(p);
      const buttonId = await sourceButton(p, 'Rush print').getAttribute('data-shape');
      await card(p, 'review').click();
      await p.keyboard.press('Alt+Shift+Enter');
      const d = insertDialog(p),
        connection = betweenMenu(p),
        name = d.getByLabel('Step name'),
        review = d.getByLabel('Review screens next');
      await d.waitFor();
      assert.ok(await connection.evaluate((el) => document.activeElement === el));
      assert.deepEqual(await connection.locator('option').evaluateAll((ns) => ns.map((n) => n.value)), [
        'approve',
        'rush',
        'return',
        'submit',
      ]);
      await connection.selectOption('rush');
      await review.check();
      assert.ok(await betweenApply(p).isDisabled());
      await name.fill('Check stock');
      await name.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true });
      await name.dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, repeat: true });
      assert.ok(await d.isVisible());
      await name.press('Control+Enter');
      const update = flowReview(p);
      await update.getByText('2 changes', { exact: true }).waitFor();
      assert.equal(await sourceButton(p, 'Rush print').getAttribute('data-shape'), buttonId);
      await previewAction(update, 'Cancel').click();
      await p.keyboard.press('Escape');
      const paused = sourcePayload(await save(p, 'pending', 'Editable'));
      const stock = paused.entities.find((e) => e.properties.text === 'Check stock');
      assert.ok(stock);
      assert.equal(wireDestination(paused, 'rush'), stock.id);
      assert.equal(wireDestination(paused, 'approve'), wireDestination(before, 'approve'));
      assert.equal(wireDestination(paused, buttonId), wireDestination(before, buttonId));
      assert.equal(localLayer(paused, 'rush').text, 'Rush print');
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      await p.keyboard.press('Shift+1');
      await card(p, 'review').click();
      await betweenButton(p).click();
      await connection.selectOption('rush');
      await name.fill('Check stock');
      await review.check();
      await betweenApply(p).click();
      await previewAction(update, 'Apply changes').click();
      await update.waitFor({ state: 'hidden' });
      await p.keyboard.press('Escape');
      await p.keyboard.press('Shift+1');
      assert.equal(await sourceButton(p, 'Rush print').getAttribute('data-shape'), buttonId);
      const edited = await save(p, 'changes', 'Editable');
      const graph = sourcePayload(edited);
      assert.equal(graph.entities.filter((e) => e.type === 'frame').length, 5);
      assert.equal(wireDestination(graph, 'approve'), wireDestination(before, 'approve'));
      assert.notEqual(wireDestination(graph, buttonId), wireDestination(before, buttonId));
      const copy = await page(edited);
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await sourceButton(copy, 'Rush print').click();
      await click(copy, 'Go to source connector');
      await copy.locator('[data-bend=rush]').waitFor({ state: 'attached' });
      await copy.keyboard.press('Escape');
      const player = await page(await save(copy, 'show', 'Presentation'), true);
      await link(player, /^Review$/);
      await link(player, /^Rush print$/);
      await player.locator('.pr-play').getByText('Check stock', { exact: true }).waitFor();
      await link(player, /^Send to print$/);
      await link(player, /^Restart$/);
      await link(player, /^Review$/);
      await link(player, /^Standard print$/);
      await link(player, /^Restart$/);
    },
  );
test('insert between steps preserves incoming direction, auto layout, shortcut access and cancellation', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await shippingBoard(p);
  const before = sourcePayload(await save(p, 'original', 'Editable'));
  await card(p, 'pack').click();
  await betweenButton(p).click();
  const d = insertDialog(p),
    conn = betweenMenu(p);
  assert.equal(await conn.inputValue(), 'edge-1');
  await conn.selectOption('edge-0');
  assert.match(await conn.locator('option:checked').innerText(), /From Inspect/);
  await d.getByLabel('Step name').fill('Check');
  await p.keyboard.press('Escape');
  await d.waitFor({ state: 'hidden' });
  assert.ok(await betweenButton(p).evaluate((n) => document.activeElement === n));
  assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), before);
  await p.keyboard.press('Control+k');
  const search = p.getByPlaceholder('Find tools and actions');
  await search.fill('Insert between steps');
  await search.press('Enter');
  await conn.selectOption('edge-0');
  await d.getByLabel('Step name').fill('Check');
  await betweenApply(p).click();
  await d.waitFor({ state: 'hidden' });
  const data = sourcePayload(await save(p, 'added', 'Editable'));
  const added = data.entities.find((e) => e.properties.text === 'Check');
  assert.equal(wireDestination(data, 'edge-0'), added.id);
  assert.equal(wireDestination(data, 'edge-1'), 'shape:ship');
  assert.equal(frameParent(data, added.id.slice(6)).target, 'shape:stage');
  assert.equal(await stageWidth(p), 896);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'restored', 'Editable')), before);
});
test('insert between steps stays reachable on a short touch screen and respects a rotated viewport', async (t) => {
  const { page } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 568, height: 320 });
  await sourceExample(p);
  await card(p, 'review').tap();
  await betweenButton(p).tap();
  const d = insertDialog(p);
  await betweenMenu(p).selectOption('rush');
  await d.getByLabel('Step name').fill('Check');
  for (const [width, height] of [
    [568, 320],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const m = await d.evaluate((el) => {
      const body = el.querySelector('.pr-step-body'),
        main = el.getBoundingClientRect();
      const targets = [...el.querySelectorAll('input:not([type=checkbox]),select,button,.pr-step-review')];
      return {
        overflow: body.scrollWidth - body.clientWidth,
        controls: targets
          .filter((n) => {
            const r = n.getBoundingClientRect();
            return (
              r.height < 44 ||
              r.width < 44 ||
              r.top < main.top ||
              r.bottom > main.bottom ||
              !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          })
          .map((n) => n.ariaLabel || n.innerText || n.type),
      };
    });
    assert.deepEqual(m, { overflow: 0, controls: [] }, width + ' ' + JSON.stringify(m));
    assert.equal(await betweenMenu(p).inputValue(), 'rush');
  }
  await betweenApply(p).tap();
  await d.waitFor({ state: 'hidden' });
  assert.equal(await p.locator('[data-wire]').count(), 6);
});
test(
  'insert between steps rejects a stale branch, preserves the draft and does not substitute another connector',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await shippingBoard(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'pack').click();
    await a.keyboard.press('Alt+Shift+Enter');
    const d = insertDialog(a),
      name = d.getByLabel('Step name');
    await name.fill('Review');
    assert.equal(await betweenMenu(a).inputValue(), 'edge-1');
    await card(b, 'ship').click();
    await b.keyboard.press('Delete');
    await previewAction(d, 'Refresh preview').click();
    assert.ok(await betweenApply(a).isDisabled());
    assert.equal(await betweenMenu(a).inputValue(), '');
    assert.equal(await name.inputValue(), 'Review');
    const prior = sourcePayload(await save(b, 'locked', 'Editable'));
    await betweenMenu(a).selectOption('edge-0');
    await betweenApply(a).click();
    await b.locator('[data-kind=rect]').filter({ hasText: 'Review' }).waitFor();
    await a.keyboard.press('Control+z');
    await b.locator('[data-kind=rect]').filter({ hasText: 'Review' }).waitFor({ state: 'detached' });
    assert.deepEqual(sourcePayload(await save(b, 'after', 'Editable')), prior);
  },
);

const removalDialog = (p) => p.getByRole('dialog', { name: 'Remove and reconnect' });
const bypass = (p) => action(removalDialog(p), 'Remove step');
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' remove and reconnect keeps the detached design and hands off the shorter prototype offline',
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/order-prototype.foldot');
      await card(p, 'rect-5').waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
      const before = sourcePayload(await save(p, 'original', 'Editable'));
      await card(p, 'rect-5').click();
      await p.keyboard.press('Shift+Backspace');
      const dialog = removalDialog(p);
      await dialog.getByText(/artwork stays/).waitFor();
      await bypass(p).click();
      await dialog.waitFor({ state: 'hidden' });
      await p.keyboard.press('Escape');
      const file = await save(p, 'short', 'Editable'),
        graph = sourcePayload(file);
      assert.equal(wireDestination(graph, 'wire-8'), 'shape:rect-6');
      assert.equal(wireDestination(graph, 'button-24'), 'shape:frame-15');
      assert.equal(localLayer(graph, 'button-24').text, 'Pack');
      assert.ok(
        graph.relations.some(
          (r) => r.from === 'shape:button-24' && r.kind === 'sourceWire' && r.target === 'shape:wire-8',
        ),
      );
      assert.ok(
        !graph.relations.some(
          (r) => r.from === 'shape:frame-14' && ['sourceNote', 'storyRoot'].includes(r.kind),
        ),
      );
      assert.deepEqual(localLayer(graph, 'frame-14'), localLayer(before, 'frame-14'));
      assert.ok(!graph.entities.some((e) => ['shape:rect-5', 'shape:wire-9'].includes(e.id)));
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      const copy = await page(file);
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'rect-6').click();
      await copy.keyboard.press('Shift+Delete');
      await bypass(copy).click();
      await removalDialog(copy).waitFor({ state: 'hidden' });
      await copy.keyboard.press('Escape');
      const second = sourcePayload(await save(copy, 'again', 'Editable'));
      assert.equal(wireDestination(second, 'wire-8'), 'shape:send');
      assert.equal(wireDestination(second, 'button-24'), 'shape:frame-16');
      const phone = await page(await save(copy, 'show', 'Presentation'), true);
      for (const label of [/Ready/, /Dispatch/, /Restart$/]) await link(phone, label);
      await phone.locator('.pr-play').getByRole('button', { name: /Ready/ }).waitFor();
      assert.equal(await phone.locator('.pr-stage,.pr-tools').count(), 0);
    },
  );
test('remove and reconnect preserves ordinary Delete and cancel, then reflows in one undo', async (t) => {
  const { page, save } = await setup(t),
    p = await page();
  await shippingBoard(p);
  const before = sourcePayload(await save(p, 'original', 'Editable'));
  const pack = card(p, 'pack'),
    dialog = removalDialog(p);
  await pack.click();
  await p.keyboard.press('Delete');
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await p.keyboard.press('Control+z');
  await pack.waitFor();
  await pack.click();
  const trigger = action(p, 'Remove and reconnect');
  await trigger.click();
  await dialog.waitFor();
  assert.ok(await action(dialog, 'Cancel').evaluate((n) => n === document.activeElement));
  await p.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await trigger.evaluate((n) => n === document.activeElement));
  assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), before);
  await p.keyboard.press('Control+k');
  const search = p.getByPlaceholder('Find tools and actions');
  await search.fill('Remove and reconnect');
  await search.press('Enter');
  await bypass(p).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await stageWidth(p), 448);
  const after = sourcePayload(await save(p, 'shorter', 'Editable'));
  assert.equal(wireDestination(after, 'edge-0'), 'shape:ship');
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'restored', 'Editable')), before);
});
test('remove and reconnect blocks conflicting labels, repeated keys and IME on a short touch screen', async (t) => {
  const { page, save } = await setup(t),
    p = await page(undefined, true);
  await p.setViewportSize({ width: 568, height: 320 });
  await shippingBoard(p, (g) => {
    for (const e of g.entities.filter((e) => e.type === 'wire'))
      e.properties.text = e.id.endsWith('0') ? 'Yes' : 'No';
  });
  const original = sourcePayload(await save(p, 'original', 'Editable'));
  await card(p, 'pack').tap();
  await p.locator('.pr-root').evaluate((el) => {
    el.focus();
    for (const flags of [{ isComposing: true }, { repeat: true }])
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, shiftKey: true, ...flags }),
      );
  });
  const dialog = removalDialog(p);
  assert.equal(await dialog.count(), 0);
  await action(p, 'Remove and reconnect').tap();
  await dialog
    .getByRole('alert')
    .filter({ hasText: /different labels/ })
    .waitFor();
  assert.ok(await bypass(p).isDisabled());
  await action(dialog, 'Cancel').tap();
  assert.deepEqual(sourcePayload(await save(p, 'same', 'Editable')), original);
});
test(
  'remove and reconnect pauses for a peer change, shares only on confirmation and undoes both wires',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t),
      owner = await page();
    await shippingBoard(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'pack').click();
    await a.keyboard.press('Shift+Delete');
    await bypass(a).waitFor();
    assert.equal(await b.locator('[data-wire]').count(), 2);
    await card(b, 'ship').dblclick();
    const field = editContent(b);
    await field.fill('Dispatch');
    await field.press('Enter');
    const dialog = removalDialog(a);
    await action(dialog, 'Refresh preview').click();
    await dialog.getByText('Dispatch', { exact: true }).waitFor();
    const prior = sourcePayload(await save(b, 'prior', 'Editable'));
    await bypass(a).click();
    await card(b, 'pack').waitFor({ state: 'detached' });
    const result = sourcePayload(await save(b, 'short', 'Editable'));
    assert.equal(wireDestination(result, 'edge-0'), 'shape:ship');
    assert.equal(localLayer(result, 'ship').text, 'Dispatch');
    await a.keyboard.press('Control+z');
    await card(b, 'pack').waitFor();
    assert.deepEqual(sourcePayload(await save(b, 'undo', 'Editable')), prior);
  },
);
test('remove and reconnect works from the context menu after quick creation while typing', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await oneStep(p);
  await p.keyboard.press('Control+Enter');
  const field = editContent(p);
  await field.fill('Review');
  await p.locator('[data-port="right"]').click();
  await stepMenu(p).getByRole('menuitem', { name: 'Ellipse', exact: true }).click();
  assert.ok(await field.evaluate((n) => n === document.activeElement));
  await field.fill('Send');
  await field.press('Enter');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+1');
  const before = sourcePayload(await save(p, 'chain', 'Editable'));
  const mid = p.locator('[data-kind=rect]').filter({ hasText: /^Review$/ });
  await mid.click({ button: 'right' });
  await p.locator('.pr-context button').filter({ hasText: 'Remove and reconnect' }).click();
  await bypass(p).click();
  await removalDialog(p).waitFor({ state: 'hidden' });
  const after = sourcePayload(await save(p, 'short', 'Editable'));
  const lines = after.entities.filter((e) => e.type === 'wire');
  assert.equal(lines.length, 1);
  assert.equal(wireDestination(after, lines[0].id.slice(6)), before.entities.find((e) => e.type === 'ellipse').id);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'restored', 'Editable')), before);
});

async function openMoveOrder(p) {
  await p.locator('input[accept*=".foldot,"]').setInputFiles('examples/order-prototype.foldot');
  await card(p, 'rect-5').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const routeDialog = (p) => p.getByRole('dialog', { name: 'Move step', exact: true });
const routeChoice = (p) => routeDialog(p).getByLabel('Destination connection');
const routeApply = (p) => action(routeDialog(p), 'Move step');
async function dragInspect(p) {
  const [from, a, c] = await Promise.all(['rect-5', 'rect-6', 'send'].map((id) => card(p, id).boundingBox()));
  await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await p.mouse.down();
  await p.mouse.move((a.x + a.width + c.x) / 2, a.y + a.height / 2, { steps: 12 });
  await p.locator('[data-step-drop="wire-11"]').waitFor({ state: 'attached' });
}
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() + ' move step rewires a drag, plays the new order and lets an offline editor move it back',
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openMoveOrder(p);
      const before = sourcePayload(await save(p, 'original', 'Editable'));
      await dragInspect(p);
      await p.mouse.up();
      assert.equal(await routeChoice(p).inputValue(), 'wire-11');
      await routeDialog(p)
        .getByText(/Three prototype buttons/)
        .waitFor();
      await routeApply(p).click();
      await routeDialog(p).waitFor({ state: 'hidden' });
      await p.keyboard.press('Escape');
      const file = await save(p, 'moved', 'Editable'),
        graph = sourcePayload(file);
      assert.deepEqual(graph.entities.map((e) => e.id).sort(), before.entities.map((e) => e.id).sort());
      for (const [id, to] of [
        ['wire-8', 'rect-6'],
        ['wire-11', 'rect-5'],
        ['wire-9', 'send'],
        ['button-24', 'frame-15'],
        ['button-32', 'frame-14'],
        ['button-28', 'frame-16'],
      ]) {
        assert.equal(wireDestination(graph, id), 'shape:' + to);
      }
      for (const id of ['frame-12', 'frame-13', 'frame-14', 'frame-15', 'frame-16'])
        assert.deepEqual(localLayer(graph, id), localLayer(before, id));
      assert.ok((await card(p, 'rect-6').boundingBox()).x < (await card(p, 'rect-5').boundingBox()).x);
      const player = await page(await save(p, 'show', 'Presentation'), true);
      for (const label of [/Ready/, /^Pack$/, /^Inspect$/, /^Dispatch$/, /Restart$/])
        await link(player, label);
      await player.locator('.pr-play').getByRole('button', { name: /Ready/ }).waitFor();
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
      const copy = await page(file);
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'rect-5').click();
      await copy.keyboard.press('Alt+Shift+e');
      await routeChoice(copy).selectOption('wire-8');
      await copy.keyboard.press('Control+Enter');
      await routeDialog(copy).waitFor({ state: 'hidden' });
      const back = sourcePayload(await save(copy, 'back', 'Editable'));
      for (const id of ['wire-8', 'wire-11', 'wire-9', 'button-24', 'button-32', 'button-28'])
        assert.equal(wireDestination(back, id), wireDestination(before, id));
    },
  );
test('move step keeps drag cancellation and Shift position-only reordering separate from routing', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await openMoveOrder(p);
  const before = sourcePayload(await save(p, 'before', 'Editable'));
  await dragInspect(p);
  await p.mouse.up();
  await routeDialog(p).waitFor();
  await p.keyboard.press('Escape');
  await routeDialog(p).waitFor({ state: 'hidden' });
  assert.ok(await action(p, 'Move step').evaluate((el) => el === document.activeElement));
  assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), before);
  await dragInspect(p);
  await p.keyboard.down('Shift');
  await p.locator('[data-step-drop]').waitFor({ state: 'detached' });
  await p.mouse.up();
  await p.keyboard.up('Shift');
  assert.equal(await routeDialog(p).count(), 0);
  const shifted = sourcePayload(await save(p, 'shift', 'Editable'));
  assert.equal(wireDestination(shifted, 'wire-8'), 'shape:rect-5');
  assert.equal(wireDestination(shifted, 'button-24'), 'shape:frame-14');
  assert.ok((await card(p, 'rect-6').boundingBox()).x < (await card(p, 'rect-5').boundingBox()).x);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
});
test('move step on touch keeps its destination across rotation and leaves a customized button alone', async (t) => {
  const { page, save } = await setup(t);
  const p = await page(undefined, true);
  await openMoveOrder(p);
  await card(p, 'rect-5').tap();
  await action(p, 'Move step').tap();
  await routeChoice(p).selectOption('wire-11');
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await routeChoice(p).inputValue(), 'wire-11');
    assert.deepEqual(
      await routeDialog(p).evaluate((el) =>
        [...el.querySelectorAll('button,select')]
          .filter((n) => {
            const r = n.getBoundingClientRect();
            return (
              r.width < 44 ||
              r.height < 44 ||
              !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          })
          .map((n) => n.ariaLabel || n.innerText),
      ),
      [],
    );
  }
  await routeApply(p).tap();
  await routeDialog(p).waitFor({ state: 'hidden' });
  const data = sourcePayload(await save(p, 'move', 'Editable'));
  assert.equal(wireDestination(data, 'wire-11'), 'shape:rect-5');
  const customized = JSON.parse(readFileSync('examples/order-prototype.foldot', 'utf8'));
  localLayer(customized, 'button-32').text = 'My own link';
  const q = await page();
  await q
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Custom.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(customized)),
    });
  await card(q, 'rect-5').waitFor();
  await q.locator('.pr-root').focus();
  await q.keyboard.press('v');
  await q.keyboard.press('Shift+1');
  await card(q, 'rect-5').click();
  await q.keyboard.press('Control+k');
  const search = q.getByPlaceholder('Find tools and actions');
  await search.fill('Move step');
  await search.press('Enter');
  await routeChoice(q).selectOption('wire-11');
  await routeDialog(q)
    .getByRole('alert')
    .filter({ hasText: /customized/ })
    .waitFor();
  assert.ok(await routeApply(q).isDisabled());
  await action(routeDialog(q), 'Cancel').click();
  assert.deepEqual(sourcePayload(await save(q, 'custom', 'Editable')), customized);
});
test(
  'move step refreshes a peer rename and undoes only the shared route change',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t);
    const owner = await page();
    await openMoveOrder(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'rect-5').click();
    await a.keyboard.press('Alt+Shift+e');
    await routeChoice(a).selectOption('wire-11');
    await card(b, 'send').dblclick();
    await editContent(b).fill('Deliver');
    await editContent(b).press('Enter');
    await action(routeDialog(a), 'Refresh preview').click();
    assert.equal(await routeChoice(a).inputValue(), 'wire-11');
    assert.match(await routeChoice(a).locator('option:checked').innerText(), /Deliver/);
    const prior = sourcePayload(await save(b, 'prior', 'Editable'));
    assert.equal(wireDestination(prior, 'wire-8'), 'shape:rect-5');
    await routeApply(a).click();
    await card(b, 'button-24').getByText('Pack', { exact: true }).waitFor();
    const moved = sourcePayload(await save(b, 'moved', 'Editable'));
    assert.equal(wireDestination(moved, 'wire-8'), 'shape:rect-6');
    assert.equal(localLayer(moved, 'button-28').text, 'Deliver');
    await a.keyboard.press('Control+z');
    await card(b, 'button-24').getByText('Inspect', { exact: true }).waitFor();
    assert.deepEqual(sourcePayload(await save(b, 'undo', 'Editable')), prior);
  },
);

test('move step keeps parallel labels and supports free placement from a context menu', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  const data = JSON.parse(readFileSync('examples/quick-chain.foldot', 'utf8'));
  function copy(id, source, properties) {
    const e = structuredClone(data.entities.find((v) => v.id === 'shape:' + source));
    e.id = 'shape:' + id;
    Object.assign(e.properties, properties);
    data.entities.push(e);
    data.relations.push({ from: e.id, kind: 'page', target: 'page:first' });
  }
  copy('prepare', 'step', { x: 40, y: 500, text: 'Prepare', z: 6 });
  copy('send', 'last', { x: 820, y: 500, text: 'Send', z: 7 });
  for (const [id, text, z] of [
    ['slow', 'Standard', 8],
    ['fast', 'Priority', 9],
  ]) {
    copy(id, 'first-link', { text, z });
    for (const [kind, target] of [
      ['from', 'prepare'],
      ['to', 'send'],
    ])
      data.relations.push({ from: 'shape:' + id, kind, target: 'shape:' + target });
  }
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Routes.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await card(p, 'by').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  const before = sourcePayload(await save(p, 'before', 'Editable'));
  await card(p, 'by').click({ button: 'right' });
  await p.locator('.pr-context button').filter({ hasText: 'Move step' }).click();
  const choices = routeChoice(p);
  await choices.selectOption('fast');
  assert.match(await choices.locator('option:checked').innerText(), /Priority/);
  const slider = routeDialog(p).getByRole('slider');
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(), '51');
  for (const flag of ['repeat', 'isComposing']) {
    await slider.evaluate(
      (el, flag) =>
        el.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, [flag]: true, bubbles: true }),
        ),
      flag,
    );
    assert.equal(await routeDialog(p).count(), 1);
  }
  await p.keyboard.press('Control+Enter');
  await routeDialog(p).waitFor({ state: 'hidden' });
  const after = sourcePayload(await save(p, 'after', 'Editable'));
  assert.equal(wireDestination(after, 'first-link'), 'shape:last');
  assert.equal(wireDestination(after, 'fast'), 'shape:by');
  assert.equal(wireDestination(after, 'slow'), 'shape:send');
  assert.equal(wireDestination(after, 'second-link'), 'shape:send');
  assert.equal(localLayer(after, 'fast').text, 'Priority');
  assert.ok(localLayer(after, 'by').x > 430);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), before);
});

async function openPrintRoutes(p, update) {
  const data = JSON.parse(readFileSync('examples/print-routes.foldot', 'utf8'));
  update?.(data);
  await p
    .locator('input[accept*=".foldot,"]')
    .setInputFiles({
      name: 'Routes.foldot',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await card(p, 'by').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
}
const keepPoints = (d) => d.getByRole('checkbox', { name: 'Keep manual points' });
for (const engine of [chromium, webkit, firefox])
  test(
    engine.name() +
      ' route points move onto the drawn curve and rejoin in an offline file with a single undo',
    async (t) => {
      const { page, save } = await setup(t, engine);
      const p = await page();
      await openPrintRoutes(p);
      const original = sourcePayload(await save(p, 'original', 'Editable'));
      const mid = card(p, 'by');
      await mid.click();
      await p.keyboard.press('Alt+Shift+e');
      const d = routeDialog(p),
        toggle = keepPoints(d);
      await d.getByText('4 manual points', { exact: true }).waitFor();
      assert.ok(await toggle.isChecked());
      assert.equal(await toggle.getAttribute('aria-keyshortcuts'), 'Space');
      assert.match(await toggle.getAttribute('title'), /Space/);
      const image = d.getByRole('img'),
        src = await image.getAttribute('src');
      await toggle.focus();
      await toggle.press('Space');
      assert.notEqual(await image.getAttribute('src'), src);
      await toggle.press('Space');
      assert.equal(await image.getAttribute('src'), src);
      await p.keyboard.press('Escape');
      await d.waitFor({ state: 'hidden' });
      assert.deepEqual(sourcePayload(await save(p, 'cancel', 'Editable')), original);
      const point = await p.locator('[data-wire="print-line"]').evaluate((el) => {
        const pt = el.getPointAtLength(el.getTotalLength() / 2).matrixTransform(el.getScreenCTM());
        return [pt.x, pt.y];
      });
      await p.mouse.move(...(await middleOf(mid)));
      await p.mouse.down();
      await p.mouse.move(...point, { steps: 10 });
      await p.locator('[data-step-drop="print-line"]').waitFor({ state: 'attached' });
      await p.mouse.up();
      await d.waitFor();
      assert.ok(await toggle.isChecked());
      await routeApply(p).click();
      await d.waitFor({ state: 'hidden' });
      await p.keyboard.press('Escape');
      const file = await save(p, 'moved', 'Editable'),
        saved = sourcePayload(file);
      assert.deepEqual(localLayer(saved, 'first-link').waypoints, [
        [-218, -88],
        [218, -88],
      ]);
      assert.equal(localLayer(saved, 'first-link').bend, undefined);
      assert.equal(localLayer(saved, 'print-line').waypoints.length, 1);
      assert.equal(localLayer(saved, 'second-link').waypoints.length, 1);
      assert.equal(localLayer(saved, 'print-line').text, 'Priority');
      assert.ok(localLayer(saved, 'by').y > 640);
      const copy = await page(file);
      for (const id of ['first-link', 'second-link', 'print-line'])
        assert.equal(await wireD(copy, id), await wireD(p, id));
      await copy.locator('.pr-root').focus();
      await copy.keyboard.press('v');
      await copy.keyboard.press('Shift+1');
      await card(copy, 'by').click();
      await copy.keyboard.press('Shift+Backspace');
      assert.ok(await keepPoints(removalDialog(copy)).isChecked());
      await bypass(copy).click();
      await removalDialog(copy).waitFor({ state: 'hidden' });
      const shorter = sourcePayload(await save(copy, 'removed', 'Editable'));
      assert.deepEqual(localLayer(shorter, 'print-line').waypoints, [
        [-210, 88],
        [210, 88],
      ]);
      assert.equal(wireDestination(shorter, 'print-line'), 'shape:print');
      await copy.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(copy, 'undo', 'Editable')), saved);
      await p.keyboard.press('Control+z');
      assert.deepEqual(sourcePayload(await save(p, 'orig', 'Editable')), original);
    },
  );
test('route points warn about a covered stop and reset only the reviewed lines on touch', async (t) => {
  const { page, save } = await setup(t);
  const p = await page(undefined, true);
  await openPrintRoutes(p, (g) => {
    localLayer(g, 'print-line').waypoints = [
      [-210, 0],
      [0, 0],
      [210, 0],
    ];
  });
  const prior = sourcePayload(await save(p, 'before', 'Editable'));
  await card(p, 'by').tap();
  await action(p, 'Move step').tap();
  const d = routeDialog(p);
  await d.getByText(/1 of 5 covered/).waitFor();
  await keepPoints(d).tap();
  await d.getByText(/Reset 5 manual points/).waitFor();
  await routeApply(p).tap();
  await d.waitFor({ state: 'hidden' });
  const reset = sourcePayload(await save(p, 'after', 'Editable'));
  for (const id of ['first-link', 'second-link', 'print-line']) {
    assert.equal(localLayer(reset, id).waypoints, undefined);
    assert.equal(localLayer(reset, id).bend, undefined);
  }
  assert.equal(localLayer(reset, 'print-line').text, 'Priority');
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), prior);
});
test('route points reject overflow and permit explicit reset without dropping other paths', async (t) => {
  const { page, save } = await setup(t);
  const p = await page();
  await openPrintRoutes(p, (g) => {
    localLayer(g, 'second-link').waypoints = Array.from({ length: 32 }, (_, i) => [i - 16, -80 + i]);
  });
  const prior = sourcePayload(await save(p, 'before', 'Editable'));
  await card(p, 'by').click();
  await p.keyboard.press('Shift+Delete');
  const d = removalDialog(p);
  await d
    .getByRole('alert')
    .filter({ hasText: /32 points/ })
    .waitFor();
  assert.ok(await bypass(p).isDisabled());
  await keepPoints(d).uncheck();
  await bypass(p).click();
  await d.waitFor({ state: 'hidden' });
  const after = sourcePayload(await save(p, 'after', 'Editable'));
  assert.deepEqual(localLayer(after, 'print-line'), localLayer(prior, 'print-line'));
  assert.equal(localLayer(after, 'first-link').waypoints, undefined);
  await p.keyboard.press('Control+z');
  assert.deepEqual(sourcePayload(await save(p, 'undo', 'Editable')), prior);
});
test(
  'route points refresh clears reset consent before a shared edit and keeps the peer label on undo',
  { skip: !process.env.SYNC },
  async (t) => {
    const { page, save } = await setup(t);
    const owner = await page();
    await openPrintRoutes(owner);
    await click(owner, 'Share');
    const url = await owner.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(),
      b = await page();
    for (const p of [a, b]) {
      await p.goto(url);
      await p.getByText('Live', { exact: true }).waitFor();
      await p.locator('.pr-root').focus();
      await p.keyboard.press('v');
      await p.keyboard.press('Shift+1');
    }
    await card(a, 'by').click();
    await a.keyboard.press('Alt+Shift+e');
    const d = routeDialog(a);
    await keepPoints(d).uncheck();
    await card(b, 'last').dblclick();
    await editContent(b).fill('Publish');
    await editContent(b).press('Enter');
    await action(d, 'Refresh preview').click();
    assert.ok(await keepPoints(d).isChecked());
    const before = sourcePayload(await save(b, 'before', 'Editable'));
    assert.equal(localLayer(before, 'first-link').bend, -88);
    await routeApply(a).click();
    await b.waitForFunction(() => document.querySelector('[data-shape=by]')?.offsetTop > 600);
    const after = sourcePayload(await save(b, 'after', 'Editable'));
    assert.equal(localLayer(after, 'first-link').waypoints.length, 2);
    await a.keyboard.press('Control+z');
    await b.waitForFunction(() => document.querySelector('[data-shape=by]')?.offsetTop === 204);
    assert.deepEqual(sourcePayload(await save(b, 'undo', 'Editable')), before);
  },
);

test('overlapping connectors open a chooser with labels and endpoints', async (t) => {
  const { page } = await setup(t),
    p = await page();
  const data = JSON.parse(readFileSync('examples/print-check.foldot', 'utf8'));
  const wire = data.entities.find((e) => e.id === 'shape:publish');
  assert.ok(wire);
  data.entities.push({ ...structuredClone(wire), id: 'shape:publish-copy', properties: { ...wire.properties, z: 11, text: 'Alternative' } });
  data.relations.push(
    { from: 'shape:publish-copy', kind: 'page', target: 'page:first' },
    { from: 'shape:publish-copy', kind: 'from', target: 'shape:layout' },
    { from: 'shape:publish-copy', kind: 'to', target: 'shape:press' },
  );
  await p.locator('input[accept*=".foldot,"]').setInputFiles({
    name: 'Overlapping.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await card(p, 'layout').waitFor();
  await p.locator('.pr-root').focus();
  await p.keyboard.press('v');
  await p.keyboard.press('Shift+1');
  const point = await p.locator('[data-wire="publish"]').evaluate((path) => {
    const p = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
    return [p.x, p.y];
  });
  await p.mouse.click(...point);
  const menu = p.getByRole('menu', { name: 'Canvas actions' });
  await menu.getByText('Choose a connector', { exact: true }).waitFor();
  await menu.getByRole('menuitem').first().waitFor();
  await menu.getByRole('menuitem', { name: /Alternative.*Layout → Print/ }).waitFor();
  await menu.getByRole('menuitem', { name: /Alternative.*Layout → Print/ }).click();
  await menu.waitFor({ state: 'detached' });
  await p.getByRole('toolbar', { name: 'Connector' }).waitFor();
});
