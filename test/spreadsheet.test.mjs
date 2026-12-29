import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { action } from './actions.mjs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
const app = process.env.APP || 'http://127.0.0.1:4100/';
const press = (p, name) => action(p, name).click();
const shot = async (p, name) => {
  if (process.env.SHOTS)
    await p.screenshot({ path: join(process.env.SHOTS, name + '.png'), animations: 'disabled' });
};
async function setup(t, engine = chromium) {
  const b = await engine.launch(),
    errors = [];
  t.after(async () => {
    await b.close();
    assert.deepEqual(errors, []);
  });
  return async (url = app) => {
    const p = await b.newPage({ viewport: { width: 1360, height: 840 } });
    p.setDefaultTimeout(9200);
    p.on('pageerror', (err) => errors.push(err.message));
    if (url.startsWith('file:')) {
      await p.route(/^https?:/, (r) => {
        errors.push('network');
        return r.abort();
      });
      p.on('websocket', () => errors.push('socket'));
    }
    // Cold browser startup and first paint may outlast an ordinary UI action.
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.locator('.pr-stage').waitFor({ timeout: 20000 });
    if (url === app) {
      await press(p, 'Board menu');
      await press(p, 'New board');
      await p.waitForURL(/#local=/);
      await p.getByText('Saved', { exact: true }).waitFor();
    }
    return p;
  };
}
async function load(p, file) {
  await press(p, 'Board menu');
  const pending = p.waitForEvent('filechooser');
  await press(p, 'Insert CSV or TSV');
  await (await pending).setFiles(file);
}
async function drop(p, files) {
  await p.locator('.pr-stage').evaluate((el, files) => {
    const dataTransfer = new DataTransfer();
    for (const [name, text] of files) dataTransfer.items.add(new File([text], name, { type: 'text/plain' }));
    el.dispatchEvent(
      new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer, clientX: 560, clientY: 360 }),
    );
  }, files);
}
async function clickExport(p, target) {
  const pending = p.waitForEvent('download');
  await press(p, 'Export');
  await press(p, 'Editable HTML');
  await (await pending).saveAs(target);
}
async function download(p, type) {
  const pending = p.waitForEvent('download');
  if (type !== 'Download CSV') await press(p, 'Export');
  await press(p, type);
  const path = await (await pending).path();
  if (type !== 'Download CSV') await p.keyboard.press('Escape');
  return path;
}
for (const engine of [chromium, firefox, webkit]) {
  test(
    engine.name() + ' imports CSV to an editable table, undoes, exports SVG and hands off offline',
    { skip: engine !== chromium && !process.env.COMPAT },
    async (t) => {
      const page = await setup(t, engine),
        p = await page();
      await load(p, 'examples/field-day.csv');
      const table = p.locator('.pr-table');
      await table.getByText('陶艺体验').waitFor();
      assert.deepEqual(await table.locator('.pr-cells b').allTextContents(), [
        'Session',
        'Space',
        'Host',
        'Seats',
      ]);
      assert.equal(await table.locator('.pr-cells span').count(), 24);
      if (engine === chromium) await shot(p, 'table-import');
      await press(p, 'Undo');
      await table.waitFor({ state: 'detached' });
      await press(p, 'Redo');
      await table.waitFor();
      const double = async (label) => {
        const box = await table.getByText(label, { exact: true }).boundingBox();
        await p.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
      };
      await double('王悦');
      const field = p.getByLabel('Edit content');
      assert.equal(await field.inputValue(), '王悦');
      await field.fill('王然');
      await field.press('Enter');
      await table.getByText('王然').waitFor();
      await double('Host');
      const dialog = p.getByRole('dialog', { name: 'Table view' });
      const header = dialog.getByLabel('Column 3', { exact: true });
      await header.fill('Instructor');
      await header.press('Enter');
      if (engine === chromium) await shot(p, 'table-view');
      await press(p, 'Close table view');
      await table.getByText('Instructor').waitFor();
      await p.keyboard.press('Escape');
      const svg = readFileSync(await download(p, 'Export SVG'), 'utf8');
      assert.match(svg, /Instructor/);
      assert.match(svg, /王然/);
      assert.match(svg, /Paper, ink &amp; type/);
      const folder = mkdtempSync(join(tmpdir(), 'foldot-table-'));
      t.after(() => rmSync(folder, { recursive: true, force: true }));
      const html = join(folder, 'table.html');
      await clickExport(p, html);
      const q = await page(pathToFileURL(html).href);
      await q.locator('.pr-table').getByText('Instructor').waitFor();
      await q.locator('.pr-table').click();
      const csv = readFileSync(await download(q, 'Download CSV'), 'utf8');
      assert.match(csv, /^"Session","Space","Instructor","Seats"/);
      assert.match(csv, /"陶艺体验","Clay studio","王然","8"/);
      await drop(q, [['workshop.CSV', csv]]);
      await q.locator('.pr-table').nth(1).waitFor();
      assert.equal(await q.locator('.pr-table').getByText('王然').count(), 2);
    },
  );
}
test('drop TSV and quoted CSV with BOM, empty cells, line breaks and formula-like text', async (t) => {
  const page = await setup(t),
    p = await page();
  await drop(p, [
    ['export.CSV', '\uFEFFName,Title,Cost\r\n"Lee, Jo","Fold ""test""\nDay 1",=2+2\r\n张三,,42\r\n'],
  ]);
  const cells = p.locator('.pr-cells');
  await cells.first().waitFor();
  assert.deepEqual(await cells.locator('b').allTextContents(), ['Name', 'Title', 'Cost']);
  assert.deepEqual(await cells.locator('span').allTextContents(), [
    'Lee, Jo',
    'Fold "test"\nDay 1',
    '=2+2',
    '张三',
    '',
    '42',
  ]);
  const csv = readFileSync(await download(p, 'Download CSV'), 'utf8');
  assert.match(csv, /"'=2\+2"/);
  await drop(p, [['list.tsv', 'Column A\tB\n"one\ttwo"\t2\n3\t4']]);
  await cells.nth(1).waitFor();
  assert.equal(await cells.nth(1).locator('span').first().textContent(), 'one\ttwo');
});
test('bad files and multiple-document drops leave existing content unchanged', async (t) => {
  const page = await setup(t),
    p = await page();
  await load(p, 'examples/field-day.csv');
  await p.locator('.pr-table').waitFor();
  for (const [data, message] of [
    ['A,B', 'Include column names and at least one data row.'],
    ['First,Second\n"open,bad', 'Close the quoted cell before importing.'],
    ['Name\n"first"rest', 'Check the text after a closing quote.'],
    ['Title\n' + 'a\n'.repeat(1001), 'Use at most 1,000 data rows.'],
    ['Title\n' + ','.repeat(100), 'Use at most 100 columns.'],
    ['Header\n' + 'z'.repeat(10001), 'Use at most 10,000 characters per cell.'],
    ['Title\n\0', 'Save the table in UTF-8 before importing.'],
    ['a'.repeat(101) + '\n1', 'Use a single line of up to 100 characters per column name.'],
  ]) {
    await drop(p, [['invalid.csv', data]]);
    const error = p.getByText(message);
    await error.waitFor();
    assert.equal(await p.locator('.pr-table').count(), 1);
    await p.mouse.click(144, 133);
    await error.waitFor({ state: 'hidden' });
  }
  await drop(p, [
    ['one.csv', 'A\n1'],
    ['two.tsv', 'A\n2'],
  ]);
  await p.getByText('Drop one document at a time.').waitFor();
  assert.equal(await p.locator('.pr-table').count(), 1);
  await press(p, 'Undo');
  await p.locator('.pr-table').waitFor({ state: 'detached' });
});
test(
  'a shared table accepts separate cell edits and survives reload',
  { skip: !process.env.SYNC },
  async (t) => {
    const page = await setup(t),
      p = await page();
    await press(p, 'Share');
    const link = await p.getByLabel('Edit link', { exact: true }).inputValue();
    const a = await page(link),
      b = await page(link);
    for (const q of [a, b]) await q.getByText('Live', { exact: true }).waitFor();
    await load(a, 'examples/field-day.csv');
    for (const q of [a, b]) {
      await q.locator('.pr-table').click();
      await press(q, 'Focus table');
    }
    const edit = async (p, name, value) => {
      const field = p.getByLabel(name, { exact: true });
      await field.fill(value);
      await field.press('Enter');
    };
    await Promise.all([edit(a, 'Row 1 column 1', 'Welcome'), edit(b, 'Row 3 column 4', '9')]);
    await a.waitForFunction(() => document.querySelector('[aria-label="Row 3 column 4"]')?.value === '9');
    await b.waitForFunction(
      () => document.querySelector('[aria-label="Row 1 column 1"]')?.value === 'Welcome',
    );
    await b.reload();
    await b.locator('.pr-table').getByText('Welcome').waitFor();
    await b.locator('.pr-table').getByText('9', { exact: true }).waitFor();
    await b.locator('.pr-table').click();
    const csv = readFileSync(await download(b, 'Download CSV'), 'utf8');
    assert.match(csv, /"Welcome","Courtyard"/);
    assert.match(csv, /"王悦","9"/);
  },
);
