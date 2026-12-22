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
