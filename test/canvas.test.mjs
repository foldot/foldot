import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
const engine = { chromium, firefox, webkit }[process.env.ENGINE || 'chromium'];
if (!engine) throw Error('Unknown browser engine');
const app = process.env.APP || 'http://127.0.0.1:4100/';
import { action as btn } from './actions.mjs';
async function fresh(t, options = {}) {
  const b = await engine.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 840 }, ...options });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => {
    await b.close();
    assert.deepEqual(errors, []);
  });
  p.setDefaultTimeout(5000);
  await p.goto(app);
  await btn(p, 'Board menu').click();
  await p.getByText('New board', { exact: true }).click();
  await p.waitForURL(/#local=/);
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  return p;
}
async function drag(p, x, y, u, v, button = 'left') {
  await p.mouse.move(x, y);
  await p.mouse.down({ button });
  await p.mouse.move(u, v, { steps: 10 });
  await p.mouse.up({ button });
}
const memo = async (p, x, y, text) => {
  await p.keyboard.press('Escape');
  await p.keyboard.press('n');
  await btn(p, 'Color #fff1a8').click();
  await p.mouse.click(x, y);
  const field = p.getByLabel('Edit content');
  await field.fill(text);
  await field.press('Enter');
};
async function geom(loc) {
  const r = await loc.boundingBox();
  return [r.x, r.y, r.width, r.height].map(Math.round);
}
test('hand clicks, 4px pan threshold, right drag, selection and pointer zoom', async (t) => {
  const p = await fresh(t);
  const selected = () => p.locator('.pr-picked').count();
  const mode = async (tool) => assert.equal(await p.locator('.pr-tool-' + tool).count(), 1);
  await mode('pan');
  await p.keyboard.press('r');
  await drag(p, 490, 320, 830, 520);
  const rect = p.locator('.pr-rect');
  await mode('select');
  assert.equal(await selected(), 1);
  assert.deepEqual(await geom(rect), [490, 320, 340, 200]);
  await p.keyboard.press('h');
  await p.mouse.click(550, 360);
  await mode('pan');
  assert.equal(await selected(), 1);
  await drag(p, 590, 390, 592, 390);
  assert.deepEqual(await geom(rect), [490, 320, 340, 200]);
  await drag(p, 582, 390, 632, 420);
  assert.deepEqual(await geom(rect), [540, 350, 340, 200]);
  assert.equal(await selected(), 1);
  await p.mouse.click(950, 620);
  assert.equal(await selected(), 0);
  await p.mouse.dblclick(620, 395);
  await p.getByLabel('Edit content').waitFor();
  await mode('select');
  await p.keyboard.press('Escape');
  assert.equal(await selected(), 0);
  await drag(p, 930, 595, 970, 645, 'right');
  assert.equal(await p.getByRole('menu').count(), 0);
  assert.deepEqual(await geom(rect), [580, 400, 340, 200]);
  await p.mouse.click(677, 455, { button: 'right' });
  await btn(p, 'Add sticky note').waitFor();
  await p.keyboard.press('Escape');
  await p.mouse.move(930, 580);
  await p.mouse.wheel(0, -120);
  await p.getByText('115%', { exact: true }).waitFor();
  assert.deepEqual(await geom(rect), [528, 373, 391, 230]);
  await p.keyboard.press('Control+0');
  assert.deepEqual(await geom(rect), [547, 379, 340, 200]);
});
test('unfilled shape hit targets differ between hand and selection tools', async (t) => {
  const p = await fresh(t);
  await p.keyboard.press('r');
  await drag(p, 490, 320, 830, 520);
  await p.mouse.click(900, 600);
  await drag(p, 615, 400, 694, 427);
  assert.equal(await p.locator('.pr-picked').count(), 0);
  assert.deepEqual(await geom(p.locator('.pr-rect')), [490, 320, 340, 200]);
  await p.keyboard.press('h');
  await p.mouse.click(620, 415);
  assert.equal(await p.locator('.pr-picked').count(), 1);
});
test('stickies respect cursor center, palette, font and resize controls', async (t) => {
  const p = await fresh(t);
  await memo(p, 390, 350, 'Hello');
  const item = p.locator('.pr-note');
  assert.deepEqual(await geom(item), [294, 254, 192, 192]);
  await btn(p, 'More selection tools').click();
  await btn(p, 'Increase font size').click();
  assert.equal(await item.evaluate((el) => el.style.fontSize), '26px');
  await p.getByLabel('Sticky size').selectOption('S');
  assert.deepEqual((await geom(item)).slice(2), [128, 128]);
  await btn(p, 'Color').click();
  await btn(p, 'Color #abefe5').click();
  assert.equal(await item.evaluate((e) => e.style.backgroundColor), 'rgb(171, 239, 229)');
  await item.dblclick();
  await p.getByLabel('Edit content').fill('中文输入法');
  await p.keyboard.press('Enter');
  await item.getByText('中文输入法').waitFor();
  await p.keyboard.press('q');
  await p.keyboard.type('uick');
  await p.keyboard.press('Enter');
  assert.equal(await item.innerText(), 'quick');
});
test('move and undo groups with arrow keys, lock, duplicate and delete', async (t) => {
  const p = await fresh(t);
  await memo(p, 300, 340, 'A');
  await memo(p, 640, 340, 'B');
  await p.keyboard.press('Control+a');
  await p.keyboard.press('Control+g');
  await p.mouse.click(1010, 690);
  await p.mouse.click(300, 340);
  assert.equal(await p.locator('.pr-picked').count(), 2);
  const a = p.locator('.pr-note').first();
  const origin = await geom(a);
  await p.keyboard.press('Shift+ArrowRight');
  assert.equal((await geom(a))[0], origin[0] + 10);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await geom(a), origin);
  await p.keyboard.press('Control+Shift+l');
  await p.keyboard.press('Delete');
  assert.equal(await p.locator('.pr-note').count(), 2);
  await drag(p, 300, 340, 340, 320);
  assert.deepEqual(await geom(a), origin);
  await btn(p, 'Unlock').click();
  await p.keyboard.press('Control+d');
  assert.equal(await p.locator('.pr-note').count(), 4);
  await p.keyboard.press('Backspace');
  assert.equal(await p.locator('.pr-note').count(), 2);
});
test('context menu stays inside the viewport and snap is reversible', async (t) => {
  const p = await fresh(t);
  await p.mouse.click(1358, 838, { button: 'right' });
  const [x, y, w, h] = await geom(p.getByRole('menu'));
  assert.ok(x >= 0 && y >= 0 && x + w <= 1360 && y + h <= 840);
  await btn(p, 'Add sticky note').click();
  await p.getByLabel('Edit content').fill('Here');
  await p.keyboard.press('Enter');
  await btn(p, 'Zoom and navigation').click();
  await p.locator('summary').click();
  await btn(p, 'Dot grid').click();
  await btn(p, 'Snap to grid').click();
  assert.match(await p.locator('.pr-stage').evaluate((el) => el.style.backgroundImage), /radial-gradient/);
  await p.keyboard.press('Escape');
  await p.mouse.click(860, 410);
  await p.keyboard.press('m');
  await p.getByRole('img', { name: 'Board minimap' }).waitFor();
  await btn(p, 'Close minimap').click();
  await btn(p, 'Zoom in').click();
  assert.equal(await btn(p, 'Actual size').innerText(), '110%');
  await btn(p, 'Zoom out').click();
  assert.equal(await btn(p, 'Actual size').innerText(), '100%');
});
test('new page, rename, edits, reload and cross-page isolation', async (t) => {
  const p = await fresh(t);
  await memo(p, 400, 300, 'First');
  await btn(p, 'Pages').click();
  await btn(p, 'Add page').click();
  assert.equal(await p.locator('.pr-item').count(), 0);
  await btn(p, 'Pages').click();
  await btn(p, 'Rename Page 2').click();
  await p.getByLabel('Page name').fill('Drafts');
  await p.keyboard.press('Enter');
  await p.keyboard.press('Escape');
  await memo(p, 600, 300, 'Second');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await p.getByText('First', { exact: true }).waitFor();
  assert.equal(await p.getByText('Second', { exact: true }).count(), 0);
  await btn(p, 'Pages').click();
  await btn(p, 'Drafts').click();
  await p.getByText('Second', { exact: true }).waitFor();
  assert.equal(await p.getByText('First', { exact: true }).count(), 0);
});
test('frame presets, sticky stack peel and direct placement', async (t) => {
  const p = await fresh(t);
  await p.keyboard.press('f');
  await btn(p, '1:1').click();
  await p.mouse.click(760, 430);
  assert.deepEqual(await geom(p.locator('.pr-frame')), [460, 130, 600, 600]);
  await p.keyboard.press('n');
  await btn(p, 'Stack').click();
  await p.mouse.click(246, 350);
  const stack = p.locator('.pr-stack');
  await stack.waitFor();
  await drag(p, 246, 350, 635, 370);
  await p.getByLabel('Edit content').fill('Idea');
  await p.keyboard.press('Enter');
  assert.equal(await stack.count(), 1);
  assert.equal(await p.locator('.pr-note').count(), 1);
  await p.mouse.click(1150, 600);
  await drag(p, 526, 160, 601, 180);
  assert.equal((await geom(p.locator('.pr-note')))[0], 614);
});
test('pen, eraser and undo, laser leaves no document objects', async (t) => {
  const p = await fresh(t);
  await p.keyboard.press('p');
  await drag(p, 420, 310, 610, 500);
  assert.equal(await p.locator('.pr-path').count(), 1);
  await p.keyboard.press('e');
  await drag(p, 493, 383, 523, 413);
  assert.equal(await p.locator('.pr-path').count(), 0);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.pr-path').count(), 1);
  await btn(p, 'Laser pointer').click();
  await drag(p, 722, 224, 783, 520);
  await p.locator('.pr-wires polyline').waitFor({ state: 'hidden' });
  assert.equal(await p.locator('.pr-item').count(), 1);
});
test('shape chooser, resize, rotation, text editing and image upload', async (t) => {
  const p = await fresh(t);
  await btn(p, 'Shapes and lines').click();
  await p.getByRole('button', { name: /Diamond/ }).click();
  await drag(p, 430, 330, 680, 510);
  const el = p.locator('.pr-diamond');
  const [x, y] = await geom(el.locator('[data-resize=se]'));
  await drag(p, x + 4, y + 4, x + 54, y + 64);
  assert.deepEqual((await geom(el)).slice(2), [300, 240]);
  const [tx, ty] = await geom(el.locator('[data-turn]'));
  await drag(p, tx + 4, ty + 4, 780, 450);
  assert.match(await el.evaluate((e) => e.style.transform), /rotate\(1\.5/);
  await p.keyboard.press('Control+z');
  assert.match(await el.evaluate((e) => e.style.transform), /rotate\(0/);
  await p.locator('input[accept^="image/"]').setInputFiles('docs/board.png');
  await p.locator('.pr-image img').waitFor();
  assert.equal(await p.locator('.pr-image img').evaluate((el) => el.naturalWidth > 0), true);
});
test('batch notes, clipboard duplication and table paste', async (t) => {
  const p = await fresh(t);
  await p.mouse.click(100, 110);
  const paste = async (text) =>
    p.locator('.pr-root').evaluate((el, text) => {
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });
      event.clipboardData.setData('text/plain', text);
      el.dispatchEvent(event);
    }, text);
  await paste('One\nTwo\nThree');
  assert.equal(await p.locator('.pr-note').count(), 3);
  await btn(p, 'More selection tools').click();
  await btn(p, 'Duplicate').click();
  assert.equal(await p.locator('.pr-note').count(), 6);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.pr-note').count(), 3);
  await paste('Col A\tCol B\nOne\tTwo');
  assert.equal(await p.locator('.pr-table .pr-cells span').first().innerText(), 'Col A');
  await p.locator('.pr-table').click();
  await p.keyboard.press('Enter');
  await p.getByLabel('Edit content').fill('甲\t乙\n三\t四');
  await p.mouse.click(1170, 640);
  await p.locator('.pr-cells').getByText('乙').waitFor();
});
test(
  'multitouch pinch changes camera without drawing or committing a mark',
  { skip: engine !== chromium },
  async (t) => {
    const p = await fresh(t, { hasTouch: true, viewport: { width: 390, height: 844 } });
    const client = await p.context().newCDPSession(p);
    const points = (a, b) => [
      { x: a, y: 350, id: 1 },
      { x: b, y: 350, id: 2 },
    ];
    const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', points(136, 236));
    for (let i = 1; i <= 5; i++) await send('touchMove', points(136 - i * 10, 236 + i * 10));
    await send('touchEnd', []);
    await p.getByText('200%', { exact: true }).waitFor();
    assert.equal(await p.locator('.pr-item').count(), 0);
    assert.equal(await btn(p, 'Undo').isDisabled(), true);
  },
);
test('toolbars fit before ResizeObserver responds to a narrow container', async (t) => {
  const p = await fresh(t);
  // Change the embed and measure in one task, before React has a chance to
  // replace the desktop controls. Do not mask a collision by waiting a frame.
  const boxes = await p.locator('.pr-root').evaluate((root) => {
    const initial = root.style.width;
    const measurements = [320, 327, 328, 375, 376, 390, 480, 576, 577, 600, 680].map((width) => {
      root.style.width = width + 'px';
      const box = (selector) => root.querySelector(selector).getBoundingClientRect();
      const tools = root.querySelector('.pr-tools');
      return {
        width,
        gap: box('.pr-actions').left - box('.pr-top').right,
        extra: tools.scrollWidth - tools.clientWidth,
        count: [...tools.querySelectorAll('button')].filter((el) => el.offsetWidth > 0).length,
      };
    });
    root.style.width = initial;
    return measurements;
  });
  for (const sample of boxes)
    assert.ok(sample.gap >= 4 && sample.extra <= 1 && sample.count === 6, JSON.stringify(sample));
});
test('keyboard shortcut focus is local and brush controls stay in view at narrow widths', async (t) => {
  const p = await fresh(t);
  for (const width of [320, 390, 600, 680, 760, 960, 1360]) {
    await p.setViewportSize({ width, height: 780 });
    const left = await geom(p.locator('.pr-top')),
      right = await geom(p.locator('.pr-actions'));
    assert.ok(left[0] + left[2] <= right[0]);
    await btn(p, 'Sticky note (N)').click();
    const [x, y, w, h] = await geom(p.locator('.pr-fly-note'));
    assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= 780);
    await p.keyboard.press('Escape');
  }
  await p.getByLabel('Board name').fill('Board');
  await p.keyboard.type('nfr');
  assert.equal(await p.locator('.pr-fly').count(), 0);
});
test('bound connectors follow drag, free arrows and lines keep their geometry', async (t) => {
  const p = await fresh(t);
  await memo(p, 310, 320, 'Source');
  await memo(p, 890, 320, 'Target');
  await p.keyboard.press('Escape');
  await p.keyboard.press('l');
  await p.mouse.click(310, 320);
  await p.mouse.click(890, 320);
  const wire = p.locator('.pr-wires path[marker-end]');
  const original = await wire.getAttribute('d');
  await drag(p, 310, 320, 350, 380);
  assert.notEqual(await wire.getAttribute('d'), original);
  await p.keyboard.press('Control+z');
  assert.equal(await wire.getAttribute('d'), original);
  await p.keyboard.press('Escape');
  await p.keyboard.press('a');
  await drag(p, 660, 648, 442, 630);
  assert.deepEqual((await geom(p.locator('.pr-arrow'))).slice(2), [218, 18]);
  await btn(p, 'Shapes and lines').click();
  await btn(p, 'Line').click();
  await drag(p, 680, 635, 900, 740);
  assert.deepEqual((await geom(p.locator('.pr-line'))).slice(2), [220, 105]);
});
test(
  'two browsers share page names, notes and locks without moving the other viewport',
  { skip: !process.env.SYNC },
  async (t) => {
    const p = await fresh(t);
    await btn(p, 'Share').click();
    const url = await p.getByLabel('Edit link').inputValue();
    const b = await engine.launch();
    t.after(() => b.close());
    const other = await b.newPage({ viewport: { width: 1360, height: 840 } });
    other.setDefaultTimeout(7500);
    await other.goto(url);
    await other.getByText('Live', { exact: true }).waitFor();
    await p.getByText('Open shared copy').click();
    await p.getByText('Live', { exact: true }).waitFor();
    await btn(p, 'Pages').click();
    await btn(p, 'Add page').click();
    await memo(p, 570, 340, 'A shared note');
    await btn(p, 'More selection tools').click();
    await btn(p, 'Lock').click();
    await btn(other, 'Pages').click();
    await btn(other, 'Page 2').waitFor();
    assert.equal(await other.locator('.pr-item').count(), 0);
    await btn(other, 'Page 2').click();
    await other.locator('.pr-note[data-locked=true]').waitFor();
    await other.getByText('A shared note', { exact: true }).waitFor();
    await p.reload();
    await p.getByText('Live', { exact: true }).waitFor();
    await btn(p, 'Pages').click();
    await btn(p, 'Page 2').click();
    await p.locator('.pr-note[data-locked=true]').waitFor();
  },
);
test('frame from selection, keyboard duplication and containment', async (t) => {
  const p = await fresh(t);
  await memo(p, 430, 330, 'Left');
  await memo(p, 690, 330, 'Right');
  await p.keyboard.press('Control+a');
  await p.mouse.click(430, 330, { button: 'right' });
  await btn(p, 'Create frame').click();
  assert.equal(await p.locator('.pr-frame').count(), 1);
  await p.keyboard.press('Control+d');
  assert.equal(await p.locator('.pr-frame').count(), 2);
  assert.equal(await p.locator('.pr-note').count(), 4);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.pr-frame').count(), 1);
  assert.equal(await p.locator('.pr-note').count(), 2);
});
test('rapidly switching from a selected note to a shape shortcut cannot overwrite text', async (t) => {
  const p = await fresh(t);
  await memo(p, 410, 320, 'Keep me');
  for (let i = 0; i < 6; i++) {
    await p.mouse.click(408, 322);
    await p.keyboard.press('Escape');
    await p.keyboard.press('a');
    await p.locator('.pr-tool-arrow').waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.pr-note').innerText(), 'Keep me');
  }
});
test('clipboard cuts and pastes keep structured objects and keyboard undo', async (t) => {
  const p = await fresh(t);
  await memo(p, 450, 300, 'Cut and paste');
  await p.mouse.click(458, 307);
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  await p.keyboard.press(mod + '+x');
  await p.locator('.pr-note').waitFor({ state: 'detached' });
  await p.keyboard.press(mod + '+v');
  await p.locator('.pr-note').getByText('Cut and paste').waitFor();
  await p.keyboard.press(mod + '+z');
  assert.equal(await p.locator('.pr-note').count(), 0);
  await p.keyboard.press(mod + '+z');
  assert.equal(await p.locator('.pr-note').count(), 1);
});
test('duplicate offsets the note by 10 px and undo selects its source', async (t) => {
  const p = await fresh(t);
  await memo(p, 390, 350, 'Test');
  await p.keyboard.press('Control+d');
  assert.deepEqual(await geom(p.locator('.pr-note.pr-picked')), [304, 264, 192, 192]);
  await p.keyboard.press('Control+z');
  assert.deepEqual(await geom(p.locator('.pr-note.pr-picked')), [294, 254, 192, 192]);
  await p.keyboard.press('Control+Shift+z');
  assert.deepEqual(await geom(p.locator('.pr-note.pr-picked')), [304, 264, 192, 192]);
});
test('drag an arrow across its origin and reshape a pen stroke', async (t) => {
  const p = await fresh(t);
  await p.keyboard.press('a');
  await drag(p, 360, 270, 600, 400);
  await p.keyboard.press('Escape');
  await p.mouse.click(480, 335);
  const endpoint = p.locator('.pr-arrow [data-vertex="1"]');
  const box = await endpoint.boundingBox();
  const arrow = p.locator('.pr-arrow path').first();
  const path = await arrow.getAttribute('d');
  await drag(p, box.x + box.width / 2, box.y + box.height / 2, 240, 460);
  const changed = await arrow.getAttribute('d');
  assert.notEqual(changed, path);
  await btn(p, 'Undo').click();
  assert.equal(await arrow.getAttribute('d'), path);
  await btn(p, 'Redo').click();
  assert.equal(await arrow.getAttribute('d'), changed);
  await p.keyboard.press('Escape');
  await p.keyboard.press('p');
  await drag(p, 480, 310, 1020, 590);
  await p.keyboard.press('Escape');
  await p.mouse.dblclick(750, 450);
  const handles = p.locator('.pr-path [data-vertex]:not([data-split])');
  await handles.first().waitFor();
  const count = await handles.count();
  const split = p.locator('.pr-path [data-split]').nth(3);
  const b = await split.boundingBox();
  await drag(p, b.x + b.width / 2, b.y + b.height / 2, 690, 560);
  assert.equal(await handles.count(), count + 1);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/vertices.png' });
  await handles.nth(4).click({ modifiers: ['Alt'] });
  assert.equal(await handles.count(), count);
  await btn(p, 'Undo').click();
  const points = await p.locator('.pr-path polyline').getAttribute('points');
  assert.equal(points.split(' ').length, count + 1);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await p.locator('.pr-path polyline').getAttribute('points'), points);
});
test('rebind both ends of a connector and undo in single steps', async (t) => {
  const p = await fresh(t);
  for (const [x, y, label] of [
    [310, 300, 'From'],
    [900, 300, 'To'],
    [600, 600, 'Other'],
  ])
    await memo(p, x, y, label);
  await p.keyboard.press('Escape');
  await p.keyboard.press('l');
  await p.mouse.click(310, 300);
  await p.mouse.click(900, 300);
  const wire = p.locator('.pr-wires path[marker-end]');
  const path = () => wire.getAttribute('d');
  const original = await path();
  const rewire = async (side, x, y) => {
    const b = await p.locator('[data-anchor="' + side + '"]').boundingBox();
    await drag(p, b.x + b.width / 2, b.y + b.height / 2, x, y);
  };
  await rewire('end', 600, 600);
  const second = await path();
  assert.notEqual(second, original);
  await rewire('start', 900, 300);
  assert.notEqual(await path(), second);
  await btn(p, 'Undo').click();
  assert.equal(await path(), second);
  await btn(p, 'Undo').click();
  assert.equal(await path(), original);
});
test('edit cells, navigate, cancel and grow a table from clipboard', async (t) => {
  const p = await fresh(t);
  const paste = async (selector, text) =>
    p.locator(selector).evaluate((el, text) => {
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });
      event.clipboardData.setData('text/plain', text);
      el.dispatchEvent(event);
    }, text);
  await paste('.pr-root', 'Alpha\tBeta\nRed\tBlue');
  const cells = p.locator('.pr-cells span');
  const input = p.locator('.pr-cell-input');
  await cells.first().dblclick({ force: true });
  assert.equal(await input.inputValue(), 'Alpha');
  await input.fill('First');
  await input.press('Tab');
  assert.equal(await input.inputValue(), 'Beta');
  await input.press('Enter');
  assert.equal(await input.inputValue(), 'Blue');
  await input.fill('Discard');
  await input.press('Escape');
  assert.equal(await cells.nth(3).innerText(), 'Blue');
  await cells.nth(3).dblclick({ force: true });
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/cell.png' });
  await paste('.pr-cell-input', 'A\tB\nC\tD');
  assert.equal(await cells.nth(8).innerText(), 'D');
  assert.equal(await cells.first().innerText(), 'First');
  await btn(p, 'Undo').click();
  assert.equal(await cells.nth(3).innerText(), 'Blue');
  await btn(p, 'Redo').click();
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await cells.nth(8).innerText(), 'D');
});
test('two editors change cells without clobbering neighbors', { skip: !process.env.SYNC }, async (t) => {
  const p = await fresh(t);
  await p.locator('.pr-root').evaluate((el) => {
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    event.clipboardData.setData('text/plain', 'First\tSecond');
    el.dispatchEvent(event);
  });
  await p.locator('.pr-table').click();
  await btn(p, 'Add row').click();
  await btn(p, 'Add column').click();
  assert.equal(await p.locator('.pr-cells span').count(), 15);
  await btn(p, 'Share').click();
  const url = await p.getByLabel('Edit link').inputValue();
  const b = await engine.launch();
  t.after(() => b.close());
  const q = await b.newPage();
  q.setDefaultTimeout(6000);
  await q.goto(url);
  await p.getByText('Open shared copy').click();
  for (const page of [p, q]) await page.getByText('Live', { exact: true }).waitFor();
  await p.locator('.pr-cells span').first().dblclick({ force: true });
  await q.locator('.pr-cells span').nth(1).dblclick({ force: true });
  await p.locator('.pr-cell-input').fill('Left');
  await q.locator('.pr-cell-input').fill('Right');
  await Promise.all([p, q].map((page) => page.locator('.pr-cell-input').press('Enter')));
  for (const page of [p, q]) {
    await page.locator('.pr-cells').getByText('Left', { exact: true }).waitFor();
    await page.locator('.pr-cells').getByText('Right', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
  }
  await btn(p, 'Undo').click();
  await q.locator('.pr-cells').getByText('First', { exact: true }).waitFor();
  await q.locator('.pr-cells').getByText('Right', { exact: true }).waitFor();
});

test('quick actions search, keyboard activation and dismissal', async (t) => {
  const p = await fresh(t);
  await p.mouse.click(480, 410);
  await p.keyboard.press('Control+k');
  const input = p.getByLabel('Find tools and actions');
  await input.fill('no such action');
  await p.getByText('No matching actions').waitFor();
  await input.fill('rec');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/command-palette.png' });
  await input.press('Enter');
  await drag(p, 420, 320, 670, 470);
  assert.equal(await p.locator('.pr-rect').count(), 1);
  await p.keyboard.press('Control+k');
  await input.fill('duplicate');
  await input.press('Enter');
  assert.equal(await p.locator('.pr-rect').count(), 2);
  await p.keyboard.press('Control+k');
  await input.press('Escape');
  await input.waitFor({ state: 'hidden' });
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.pr-rect').count(), 1);
});
test('focus table, search a column and edit the original row after sorting', async (t) => {
  const p = await fresh(t);
  await p.locator('.pr-root').evaluate((el) => {
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    event.clipboardData.setData('text/plain', 'Roadmap 12\tSam\nRoadmap 2\tJo\nWorkshop\tRoadmap');
    el.dispatchEvent(event);
  });
  await p.locator('.pr-table').click();
  await btn(p, 'Focus table').click();
  const dialog = p.getByRole('dialog', { name: 'Table view' });
  await dialog.getByLabel('Column 1', { exact: true }).fill('Project');
  await dialog.getByLabel('Column 1', { exact: true }).press('Enter');
  await dialog.getByLabel('Search table').fill('roadmap');
  await dialog.getByLabel('Filter rows').selectOption('0');
  await dialog.getByText('2 of 4 rows').waitFor();
  await btn(p, 'Sort Project').click();
  assert.equal(await dialog.locator('tbody textarea').first().inputValue(), 'Roadmap 2');
  await btn(p, 'Wrap content').click();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/table.png' });
  const input = dialog.getByLabel('Row 2 column 2');
  await input.fill('Jordan');
  await input.press('Enter');
  await btn(p, 'Delete row 2').click();
  await dialog.getByText('1 of 3 rows').waitFor();
  await btn(p, 'Undo board edit').click();
  await dialog.getByText('2 of 4 rows').waitFor();
  await btn(p, 'Delete column 2').click();
  assert.equal(await dialog.locator('tbody textarea').count(), 2);
  await btn(p, 'Undo board edit').click();
  await btn(p, 'Close table view').click();
  assert.equal(await p.locator('.pr-cells span').nth(3).innerText(), 'Jordan');
  assert.equal(await p.locator('.pr-cells span').first().innerText(), 'Roadmap 12');
  const pending = p.waitForEvent('download');
  await btn(p, 'Download CSV').click();
  const { readFileSync } = await import('node:fs');
  const csv = readFileSync(await (await pending).path(), 'utf8');
  assert.match(csv, /Project/);
  assert.match(csv, /Roadmap 2","Jordan/);
  assert.match(csv, /Workshop/);
});
test('committing note text returns focus to the canvas before the next shortcut', async (t) => {
  const p = await fresh(t);
  for (let i = 0; i < 5; i++) {
    await memo(p, 230 + i * 220, 420, 'Note ' + i);
    assert.equal(await p.evaluate(() => document.activeElement.classList.contains('pr-root')), true);
  }
  assert.equal(await p.locator('.pr-note').count(), 5);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+k');
  await p.getByLabel('Find tools and actions').press('Escape');
  await p.mouse.click(230, 420);
  await btn(p, 'Color').click();
  const r = await p.locator('.pr-pop.pr-palette').boundingBox();
  assert.ok(r.width < 400 && r.y >= 0 && r.y + r.height < 840);
});
test('branch, reroute, reverse, duplicate and restore diagram connectors', async (t) => {
  const p = await fresh(t);
  await memo(p, 280, 400, 'Start');
  await memo(p, 880, 220, 'Yes');
  await memo(p, 880, 590, 'No');
  const wires = p.locator('[data-wire]');
  for (const y of [220, 590]) {
    await p.keyboard.press('Escape');
    await p.keyboard.press('l');
    await p.mouse.click(280, 400);
    await p.mouse.click(880, y);
  }
  assert.equal(await wires.count(), 2);
  await btn(p, 'elbow').click();
  const elbow = await wires.last().getAttribute('d');
  assert.match(elbow, /H.*V.*H/);
  await btn(p, 'Reverse connector').click();
  assert.notEqual(await wires.last().getAttribute('d'), elbow);
  await btn(p, 'Undo').click();
  assert.equal(await wires.last().getAttribute('d'), elbow);
  await p.getByLabel('Connector label').fill('Needs review');
  await p.getByLabel('Connector label').press('Enter');
  await p.locator('.pr-wires').getByText('Needs review').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/branch.png' });
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+a');
  await p.keyboard.press('Control+d');
  assert.equal(await wires.count(), 4);
  await p.keyboard.press('Control+z');
  assert.equal(await wires.count(), 2);
  await p.keyboard.press('Escape');
  await p.mouse.click(280, 400);
  await p.keyboard.press('Backspace');
  assert.equal(await wires.count(), 0);
  await p.keyboard.press('Control+z');
  assert.equal(await wires.count(), 2);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await wires.first().waitFor();
  assert.equal(await wires.count(), 2);
  const mid = await wires.last().evaluate((el) => {
    const v = el.getPointAtLength(el.getTotalLength() / 2).matrixTransform(el.getScreenCTM());
    return [v.x, v.y];
  });
  await p.mouse.click(...mid);
  await btn(p, 'Delete connector').click();
  assert.equal(await wires.count(), 1);
});
test('scale and rotate a multi-selection with atomic undo', async (t) => {
  const p = await fresh(t);
  await memo(p, 350, 360, 'Left note');
  await memo(p, 680, 360, 'Right note');
  await p.keyboard.press('Control+a');
  const left = p.locator('.pr-note').getByText('Left note').locator('..');
  const before = await geom(left);
  const scale = await p.locator('[data-multi=se]').boundingBox();
  const x = scale.x + scale.width / 2,
    y = scale.y + scale.height / 2;
  await drag(p, x, y, x + 135, y + 58);
  const larger = await geom(left);
  assert.ok(larger[2] > before[2] + 30);
  assert.ok(Math.abs(larger[0] - before[0]) < 2);
  const grip = await p.locator('[data-multi=turn]').boundingBox();
  await drag(p, grip.x + grip.width / 2, grip.y + grip.height / 2, 850, 350);
  assert.notDeepEqual(await geom(left), larger);
  await btn(p, 'Undo').click();
  assert.deepEqual(await geom(left), larger);
  await btn(p, 'Undo').click();
  assert.deepEqual(await geom(left), before);
});
test('resize a single edge without stretching both axes', async (t) => {
  const p = await fresh(t);
  await memo(p, 410, 320, 'Resize');
  const item = p.locator('.pr-note');
  const before = await geom(item);
  const r = await p.locator('[data-resize=e]').boundingBox();
  await drag(p, r.x + 3, r.y + 3, r.x + 93, r.y + 53);
  assert.deepEqual(await geom(item), [before[0], before[1], before[2] + 90, before[3]]);
  await btn(p, 'Undo').click();
  assert.deepEqual(await geom(item), before);
});
test('dense note overview supports hit testing and zoom restores actual text', async (t) => {
  const p = await fresh(t);
  const shapes = Array.from({ length: 900 }, (_, i) => ({
    id: 'n' + i,
    kind: 'note',
    x: (i % 30) * 390,
    y: Math.floor(i / 30) * 390,
    width: 340,
    height: 340,
    size: 22,
    z: i,
    angle: 0,
    text: 'Idea ' + i,
    fill: ['#ffe394', '#97ddba', '#ffd2bc', '#a8cfff'][i % 4],
    ink: '#212134',
  }));
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'dense.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ title: 'Planning', version: 1, shapes })),
  });
  const layer = p.locator('[data-batch="900"]');
  await layer.waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/dense.png' });
  const box = await layer.boundingBox();
  const x = box.x + (box.width * (15 * 390 + 170)) / (29 * 390 + 340);
  const y = box.y + (box.height * (15 * 390 + 170)) / (29 * 390 + 340);
  await p.mouse.click(x, y);
  await p.locator('.pr-picked').getByText('Idea 465').waitFor();
  await p.keyboard.press('Control+0');
  await layer.waitFor({ state: 'detached' });
  await p.locator('.pr-note').getByText('Idea 465', { exact: true }).waitFor();
  assert.ok((await p.locator('.pr-note').count()) < 100);
});
test('parametric geometry, constrained drawing and stroke patterns survive reload', async (t) => {
  const p = await fresh(t);
  for (const [i, label] of ['Triangle', 'Polygon', 'Chevron', 'Callout', 'Star'].entries()) {
    await btn(p, 'Shapes and lines').click();
    await btn(p, label).click();
    await p.keyboard.down('Shift');
    await drag(p, 160 + i * 190, 315, 310 + i * 190, 415);
    await p.keyboard.up('Shift');
  }
  const star = p.locator('.pr-star');
  assert.deepEqual((await geom(star)).slice(2), [150, 150]);
  await btn(p, 'Properties').click();
  const toolbar = await p.locator('.pr-options').boundingBox(),
    panel = await p.locator('.pr-inspector').boundingBox();
  assert.ok(
    toolbar.x + toolbar.width <= panel.x ||
      toolbar.y + toolbar.height <= panel.y ||
      toolbar.y >= panel.y + panel.height,
  );
  const n = p.getByLabel('Vertex count');
  await n.fill('7');
  await n.press('Enter');
  await p.getByLabel('Stroke pattern').selectOption('dashed');
  await p.getByLabel('Stroke width').fill('4');
  await p.getByLabel('Stroke width').press('Enter');
  const outline = star.locator('polygon');
  assert.equal((await outline.getAttribute('points')).split(' ').length, 14);
  assert.equal(await outline.getAttribute('stroke-dasharray'), '16 12');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/shapes.png' });
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await outline.getAttribute('stroke-dasharray'), '16 12');
});
test('align and distribute multiple notes from the inspector', async (t) => {
  const p = await fresh(t);
  await memo(p, 250, 300, 'A');
  await memo(p, 520, 380, 'B');
  await memo(p, 930, 490, 'C');
  await p.keyboard.press('Control+a');
  await btn(p, 'Properties').click();
  await btn(p, 'Top').click();
  await btn(p, 'Horizontal').click();
  const boxes = await p
    .locator('.pr-note')
    .evaluateAll((els) => els.map((el) => [el.offsetLeft, el.offsetTop]));
  assert.deepEqual(boxes, [
    [154, 204],
    [494, 204],
    [834, 204],
  ]);
  await btn(p, 'Undo').click();
  // The sidebar changes screen coordinates. Undo restores the board coordinate.
  assert.equal(await p.locator('.pr-note').nth(1).evaluate((el) => el.offsetLeft), 424);
  await btn(p, 'Close properties').click();
  await p.waitForFunction(() => document.querySelector('.pr-canvas-pane').clientWidth === innerWidth);
});
test('vector pen draws closed curves, adjusts a handle and retains shape on undo', async (t) => {
  const p = await fresh(t);
  await p.keyboard.press('j');
  await p.mouse.click(350, 510);
  await drag(p, 640, 220, 750, 225);
  await p.mouse.click(905, 510);
  await p.mouse.click(350, 510);
  const curve = p.locator('.pr-path path.pr-hit');
  const d = await curve.getAttribute('d');
  assert.match(d, / C .* Z$/);
  const control = await p.locator('[data-control="1"]').first().boundingBox();
  await drag(p, control.x + 4, control.y + 4, 830, 350);
  assert.notEqual(await curve.getAttribute('d'), d);
  await btn(p, 'Undo').click();
  assert.equal(await curve.getAttribute('d'), d);
  await btn(p, 'Properties').click();
  await p.getByLabel('Path fill').fill('#87dcca');
  await btn(p, 'Close properties').click();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/curves.png' });
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await curve.getAttribute('d'), d);
  assert.equal(await p.locator('.pr-path path').last().getAttribute('fill'), '#87dcca');
  await p.keyboard.press('j');
  await p.mouse.click(410, 610);
  await p.mouse.click(820, 610);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.pr-path').count(), 1);
});
test('SVG import creates native editable objects and rejects unsupported artwork atomically', async (t) => {
  const p = await fresh(t);
  const upload = async (text) =>
    p
      .locator('input[accept^="image/"]')
      .setInputFiles({ name: 'shapes.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
  await upload(
    '<svg xmlns="http://www.w3.org/2000/svg"><rect width="120" height="160" fill="#bde2ff" rx="24"/><circle cx="240" cy="80" r="75" fill="#fcba87"/><g transform="translate(340 0)"><path fill="#078675" d="M0 150 Q100 -90 200 150Z"/></g></svg>',
  );
  await p.locator('.pr-path').waitFor();
  assert.equal(await p.locator('.pr-item').count(), 3);
  assert.equal(await p.locator('.pr-path path').last().getAttribute('stroke'), 'none');
  assert.match(await p.locator('.pr-path path').last().getAttribute('d'), / C /);
  await btn(p, 'Undo').click();
  assert.equal(await p.locator('.pr-item').count(), 0);
  await btn(p, 'Redo').click();
  await p.keyboard.press('Escape');
  await p.locator('.pr-rect').dblclick();
  await p.getByLabel('Edit content').fill('Editable');
  await p.keyboard.press('Enter');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await p.locator('.pr-stage').getByText('Editable').waitFor();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/svg.png' });
  await upload('<svg><rect width="40" height="30"/><text>Unsupported</text></svg>');
  await p.getByText(/Unable to import SVG/).waitFor();
  assert.equal(await p.locator('.pr-item').count(), 3);
  await upload(
    '<svg xmlns="http://www.w3.org/2000/svg"><path fill="none" stroke="#222222" d="M0 0L30 30M30 0L0 30"/></svg>',
  );
  await p.locator('.pr-path').nth(2).waitFor();
  assert.equal(await p.locator('.pr-item').count(), 5);
});
test('multi-image import is arranged and committed as one undo step', async (t) => {
  const p = await fresh(t);
  const data = await p.evaluate(() =>
    ['#6e7cca', '#cf6346', '#4cb388', '#efa931'].map((color, i) => {
      const c = document.createElement('canvas');
      c.width = 240;
      c.height = 160;
      const g = c.getContext('2d');
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = 'white';
      g.font = 'bold 44px sans-serif';
      g.fillText(String(i + 1), 105, 96);
      return c.toDataURL().split(',')[1];
    }),
  );
  const files = data.map((base64, i) => ({
    name: 'photo' + i + '.png',
    mimeType: 'image/png',
    buffer: Buffer.from(base64, 'base64'),
  }));
  const input = p.locator('input[accept^="image/"]');
  await input.setInputFiles(files);
  await p.locator('.pr-image').nth(3).waitFor();
  const coords = await p
    .locator('.pr-image')
    .evaluateAll((items) => items.map((el) => [el.offsetLeft, el.offsetTop]));
  assert.deepEqual(new Set(coords.map((c) => c[0])).size, 2);
  assert.deepEqual(new Set(coords.map((c) => c[1])).size, 2);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/images.png' });
  await btn(p, 'Undo').click();
  assert.equal(await p.locator('.pr-image').count(), 0);
  await input.setInputFiles([files[0], { ...files[1], buffer: Buffer.from('unreadable') }]);
  await p.getByText('Unable to read image').waitFor();
  assert.equal(await p.locator('.pr-image').count(), 0);
});
test('gradient direction and style clipboard preserve destination text and geometry', async (t) => {
  const p = await fresh(t);
  await memo(p, 360, 330, 'Design');
  await btn(p, 'Properties').click();
  await p.getByLabel('Fill style').selectOption('linear');
  await p.getByLabel('Gradient angle').fill('135');
  await p.getByLabel('Gradient angle').press('Enter');
  await p.getByLabel('End color').fill('#127fc4');
  await btn(p, 'Close properties').click();
  await p.keyboard.press('Control+Alt+c');
  await memo(p, 720, 450, 'Develop');
  const item = p.locator('.pr-note').last();
  const before = await geom(item);
  await p.keyboard.press('Control+Alt+v');
  assert.deepEqual(await geom(item), before);
  assert.equal(await item.innerText(), 'Develop');
  assert.match(await item.evaluate((el) => el.style.backgroundImage), /135deg/);
  await btn(p, 'Undo').click();
  assert.ok(!(await item.evaluate((el) => el.style.backgroundImage)).includes('gradient'));
  await btn(p, 'Redo').click();
  await btn(p, 'Properties').click();
  await p.getByLabel('Fill style').selectOption('radial');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/gradients.png' });
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.match(await item.evaluate((el) => el.style.backgroundImage), /radial-gradient/);
});
test('dissolve only the outer frame while preserving a nested card', async (t) => {
  const p = await fresh(t);
  await memo(p, 500, 380, 'Nested');
  const note = p.locator('.pr-note'),
    before = await geom(note);
  await note.click({ button: 'right' });
  await btn(p, 'Create frame').click();
  await p.locator('.pr-frame').click({ button: 'right', position: { x: 6, y: 6 } });
  await btn(p, 'Create frame').click();
  assert.equal(await p.locator('.pr-frame').count(), 2);
  await p.locator('.pr-frame.pr-picked').click({ button: 'right', position: { x: 8, y: 8 } });
  await btn(p, 'Remove frame only').click();
  assert.equal(await p.locator('.pr-frame').count(), 1);
  assert.deepEqual(await geom(note), before);
  await btn(p, 'Undo').click();
  assert.equal(await p.locator('.pr-frame').count(), 2);
  assert.deepEqual(await geom(note), before);
});
test('subtract front preserves a transparent hole, undo and reload', async (t) => {
  const p = await fresh(t);
  const svg =
    '<svg><rect x="0" y="0" width="380" height="300" fill="#148376" rx="28"/><circle cx="190" cy="150" r="95" fill="#fff"/></svg>';
  await p
    .locator('input[accept^="image/"]')
    .setInputFiles({ name: 'art.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
  await btn(p, 'Combine shapes').click();
  await btn(p, 'Subtract front').click();
  const result = p.locator('.pr-compound path');
  await result.waitFor();
  assert.equal((await result.getAttribute('d')).split('M ').length, 3);
  assert.equal(await result.evaluate((el) => el.isPointInFill(new DOMPoint(190, 150))), false);
  assert.equal(await result.evaluate((el) => el.isPointInFill(new DOMPoint(60, 60))), true);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/subtract.png' });
  await btn(p, 'Undo').click();
  assert.equal(await p.locator('.pr-item').count(), 2);
  await btn(p, 'Redo').click();
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  assert.equal(await result.getAttribute('fill-rule'), 'evenodd');
});
test(
  'pressure pen, a tap and translucent marker remain editable after reload',
  { skip: engine !== chromium },
  async (t) => {
    const p = await fresh(t);
    await btn(p, 'Pen (P)').click();
    await btn(p, 'Pressure brush').click();
    const session = await p.context().newCDPSession(p);
    const draw = (type, x, y, force) =>
      session.send('Input.dispatchMouseEvent', {
        type,
        pointerType: 'pen',
        x,
        y,
        force,
        button: 'left',
        buttons: type === 'mouseReleased' ? 0 : 1,
        clickCount: 1,
      });
    await draw('mousePressed', 250, 330, 0.1);
    for (let i = 1; i <= 50; i++) await draw('mouseMoved', 250 + i * 15, 330 + Math.sin(i / 6) * 55, i / 50);
    await draw('mouseReleased', 1000, 380, 0);
    const ink = p.locator('.pr-path').first().locator('path').last();
    assert.equal(await ink.getAttribute('fill'), '#1e1e1e');
    const path = await ink.getAttribute('d');
    assert.match(path, /Z$/);
    await p.mouse.click(485, 490);
    assert.equal(await p.locator('.pr-path').count(), 2);
    await btn(p, 'Pen (P)').click();
    await btn(p, 'Highlighter').click();
    await drag(p, 290, 470, 1050, 466);
    const marker = p.locator('.pr-path').last();
    assert.equal(await marker.evaluate((el) => el.style.opacity), '0.38');
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/pressure.png' });
    await p.getByText('Saved', { exact: true }).waitFor();
    await p.reload();
    assert.equal(await ink.getAttribute('d'), path);
    assert.equal(await p.locator('.pr-path').count(), 3);
  },
);
test('build a mind map by keyboard, collapse and duplicate a whole branch', async (t) => {
  const p = await fresh(t);
  const text = async (value) => {
    const field = p.getByLabel('Edit content');
    await field.fill(value);
    await field.press('Enter');
  };
  await btn(p, 'Formats').click();
  await btn(p, 'Mind map').click();
  await p.mouse.click(250, 380);
  await text('Launch');
  await p.keyboard.press('Tab');
  await text('Product');
  await p.keyboard.press('Enter');
  await text('Marketing');
  await p.keyboard.press('Tab');
  await text('Docs');
  await p.keyboard.press('Enter');
  await text('Website');
  assert.equal(await p.locator('.pr-topic').count(), 5);
  assert.equal(await p.locator('[data-branch]').count(), 4);
  await p.keyboard.press('Escape');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/map.png' });
  const hit = (name) => p.locator('.pr-topic').filter({ hasText: name }).first().click();
  await hit('Marketing');
  const docs = p.locator('.pr-topic').filter({ hasText: 'Docs' });
  const x = (await geom(docs))[0];
  await p.keyboard.press('Shift+ArrowRight');
  assert.equal((await geom(docs))[0], x + 10);
  await btn(p, 'Collapse branch').click();
  assert.equal(await p.locator('.pr-topic').count(), 3);
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await hit('Marketing');
  await btn(p, 'Expand branch').click();
  await p.keyboard.press('Control+d');
  assert.equal(await p.locator('.pr-topic').count(), 8);
  await btn(p, 'Undo').click();
  assert.equal(await p.locator('.pr-topic').count(), 5);
});
test('keyboard context menu navigates actions without nudging a selection', async (t) => {
  const p = await fresh(t);
  await memo(p, 400, 300, 'Menu item');
  const item = p.locator('.pr-note');
  const pos = await geom(item);
  await p.keyboard.press('Shift+F10');
  const menu = p.getByRole('menu');
  await menu.waitFor();
  await p.keyboard.press('Home');
  assert.equal(await p.evaluate(() => document.activeElement.closest('[role=menu]') !== null), true);
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('End');
  await p.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  assert.deepEqual(await geom(item), pos);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Shift+F10');
  await p.keyboard.press('Home');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Add text');
  await p.keyboard.press('Enter');
  await p.getByLabel('Edit content').waitFor();
});
test('named color styles link across pages and detach without visual changes', async (t) => {
  const p = await fresh(t);
  await memo(p, 430, 340, 'Source');
  await btn(p, 'Properties').click();
  await p.getByLabel('Color style name').fill('Sunshine');
  await btn(p, 'Save color').click();
  await btn(p, 'Detach color').waitFor();
  await btn(p, 'Close properties').click();
  await btn(p, 'Pages').click();
  await btn(p, 'Add page').click();
  await memo(p, 440, 330, 'Linked');
  await btn(p, 'Properties').click();
  await p.getByLabel('Color style', { exact: true }).selectOption({ label: 'Sunshine' });
  await p.getByLabel('Fill', { exact: true }).fill('#4894de');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/style.png' });
  await btn(p, 'Detach color').click();
  await btn(p, 'Close properties').click();
  await btn(p, 'Pages').click();
  await btn(p, 'Page 1').click();
  assert.equal(await p.locator('.pr-note').evaluate((el) => el.style.backgroundColor), 'rgb(72, 148, 222)');
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await p.locator('.pr-note').click();
  await btn(p, 'Properties').click();
  await p.getByLabel('Fill', { exact: true }).fill('#cc2200');
  await btn(p, 'Close properties').click();
  await btn(p, 'Pages').click();
  await btn(p, 'Page 2').click();
  assert.equal(await p.locator('.pr-note').evaluate((el) => el.style.backgroundColor), 'rgb(72, 148, 222)');
});
test('present diagrams with routed arrows and labels inside frames', async (t) => {
  const p = await fresh(t);
  await memo(p, 340, 340, 'Start');
  await memo(p, 850, 460, 'Finish');
  await p.keyboard.press('Escape');
  await p.keyboard.press('l');
  await p.mouse.click(340, 340);
  await p.mouse.click(850, 460);
  await btn(p, 'elbow').click();
  await p.getByLabel('Connector label').fill('Reviewed');
  await p.getByLabel('Connector label').press('Enter');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+a');
  await p.mouse.click(340, 340, { button: 'right' });
  await btn(p, 'Create frame').click();
  await btn(p, 'Present').click();
  const slide = p.locator('.pr-screen');
  await slide.getByText('Reviewed').waitFor();
  await p.waitForFunction(() => document.querySelector('.pr-screen')?.clientWidth > 300);
  assert.ok((await slide.locator('path[marker-end]').boundingBox()).width > 100);
  assert.ok((await slide.getByText('Reviewed').boundingBox()).height > 10);
  assert.match(await slide.locator('path[marker-end]').getAttribute('d'), /H.*V.*H/);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/diagram-slide.png' });
});
test('Alt measures gaps without changing the selection or interfering with drag copies', async (t) => {
  const p = await fresh(t);
  await memo(p, 340, 350, 'A');
  await memo(p, 840, 350, 'B');
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  await p.mouse.click(340, 350);
  await p.mouse.move(840, 350);
  await p.keyboard.down('Alt');
  const label = p.locator('[data-gap]');
  await label.waitFor();
  assert.equal(await label.textContent(), '308');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/measure.png' });
  await p.keyboard.up('Alt');
  await label.waitFor({ state: 'detached' });
  await p.keyboard.down('Alt');
  await drag(p, 340, 350, 340, 630);
  await p.keyboard.up('Alt');
  assert.equal(await p.locator('.pr-note').count(), 3);
  await p.keyboard.press('Control+z');
  assert.equal(await p.locator('.pr-note').count(), 2);
});
test('drag between sibling notes snaps to equal gaps and clears the guides on release', async (t) => {
  const p = await fresh(t);
  await memo(p, 280, 320, 'A');
  await memo(p, 980, 320, 'B');
  await memo(p, 590, 625, 'C');
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  await p.mouse.move(590, 625);
  await p.mouse.down();
  await p.mouse.move(633, 321, { steps: 12 });
  const labels = p.locator('[data-gap]');
  await labels.first().waitFor();
  assert.deepEqual(await labels.allTextContents(), ['158', '158']);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/equal.png' });
  await p.mouse.up();
  await labels.first().waitFor({ state: 'detached' });
  const r = await p.locator('.pr-note').filter({ hasText: 'C' }).boundingBox();
  assert.equal(Math.round(r.x + r.width / 2), 630);
  await p.keyboard.press('Control+z');
  const prior = await p.locator('.pr-note').filter({ hasText: 'C' }).boundingBox();
  assert.equal(Math.round(prior.y + prior.height / 2), 625);
});
test('Shift 2 centers the selected note and Shift 1 fits all without starting text input', async (t) => {
  const p = await fresh(t);
  await memo(p, 230, 350, 'A');
  await memo(p, 1100, 350, 'B');
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  await p.mouse.click(230, 350);
  const note = p.locator('.pr-note').filter({ hasText: 'A' });
  await p.keyboard.press('Shift+Digit2');
  await p.waitForFunction(
    () =>
      Math.abs(
        document.querySelector('.pr-picked')?.getBoundingClientRect().left +
          document.querySelector('.pr-picked')?.getBoundingClientRect().width / 2 -
          innerWidth / 2,
      ) < 2,
  );
  assert.equal(await p.locator('textarea').count(), 0);
  await p.keyboard.press('Shift+Digit1');
  await p.waitForFunction(() => document.querySelector('.pr-picked')?.getBoundingClientRect().left < 300);
  assert.equal(await note.innerText(), 'A');
  await note.dblclick();
  const field = p.getByLabel('Edit content');
  await field.fill('Email');
  await field.press('Shift+Digit2');
  assert.equal(await field.inputValue(), 'Email@');
});
test('table keyboard travel and range paste follow visible rows after filtering and sorting', async (t) => {
  const p = await fresh(t);
  const paste = async (target, text) =>
    target.evaluate((el, text) => {
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });
      event.clipboardData.setData('text/plain', text);
      el.dispatchEvent(event);
    }, text);
  await paste(p.locator('.pr-root'), 'Task 3\tBob\nOther\tSam\nTask 1\tLee');
  await p.locator('.pr-table').click();
  await btn(p, 'Focus table').click();
  const dialog = p.getByRole('dialog', { name: 'Table view' });
  const cell = (r, c) => dialog.getByLabel('Row ' + r + ' column ' + c, { exact: true });
  const focused = (r, c) =>
    p.waitForFunction(
      (label) => document.activeElement?.getAttribute('aria-label') === label,
      'Row ' + r + ' column ' + c,
    );
  await dialog.getByLabel('Search table').fill('Task');
  await btn(p, 'Sort Column 1').click();
  await cell(3, 1).press('Tab');
  await focused(3, 2);
  await cell(3, 2).fill('Lisa');
  await cell(3, 2).press('Enter');
  await focused(1, 2);
  await cell(1, 2).press('Shift+Tab');
  await focused(1, 1);
  await cell(1, 1).press('Shift+Tab');
  await focused(3, 2);
  await paste(cell(3, 2), 'First\nLast');
  assert.equal(await cell(3, 2).inputValue(), 'First');
  assert.equal(await cell(1, 2).inputValue(), 'Last');
  await btn(p, 'Undo board edit').click();
  assert.equal(await cell(3, 2).inputValue(), 'Lisa');
  assert.equal(await cell(1, 2).inputValue(), 'Bob');
  await paste(cell(3, 2), 'First\nLast\nOverflow');
  await dialog.getByRole('alert').waitFor();
  assert.equal(await cell(3, 2).inputValue(), 'Lisa');
  await dialog.getByLabel('Search table').fill('');
  assert.equal(await cell(2, 2).inputValue(), 'Sam');
});
test('table navigation crosses page boundaries in both directions', async (t) => {
  const p = await fresh(t);
  await p.locator('.pr-root').evaluate((el) => {
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    event.clipboardData.setData(
      'text/plain',
      Array.from({ length: 54 }, (_, i) => 'Row ' + i + '\tTest').join('\n'),
    );
    el.dispatchEvent(event);
  });
  await p.keyboard.press('Escape');
  await p.keyboard.press('1');
  await p.locator('.pr-table').click();
  await btn(p, 'Focus table').click();
  const focused = (label) =>
    p.waitForFunction((s) => document.activeElement?.getAttribute('aria-label') === s, label);
  await p.getByLabel('Row 50 column 2', { exact: true }).press('Tab');
  await focused('Row 51 column 1');
  await p.keyboard.press('Shift+Tab');
  await focused('Row 50 column 2');
  await p.keyboard.press('Enter');
  await focused('Row 51 column 2');
});
test('custom zoom validates bounds and preserves the viewport center', async (t) => {
  const p = await fresh(t);
  await memo(p, 340, 320, 'Anchor');
  await p.keyboard.press('Escape');
  const menu = () => btn(p, 'Zoom and navigation').click();
  const input = p.getByLabel('Zoom percentage');
  const center = () =>
    p.locator('.pr-stage .pr-world').evaluate((el) => {
      const c = new DOMPoint(innerWidth / 2, innerHeight / 2).matrixTransform(
        new DOMMatrix(getComputedStyle(el).transform).inverse(),
      );
      return [c.x, c.y];
    });
  const before = await center();
  await menu();
  assert.equal(await btn(p, 'Zoom to selection').isDisabled(), true);
  await input.fill('3001');
  await input.press('Enter');
  assert.equal(await input.evaluate((el) => el.validity.rangeOverflow), true);
  await input.fill('137.5');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/exact-zoom.png' });
  await input.press('Enter');
  await input.waitFor({ state: 'hidden' });
  assert.equal(await btn(p, 'Actual size').innerText(), '138%');
  await p.waitForTimeout(220);
  const after = await center();
  assert.ok(before.every((v, i) => Math.abs(v - after[i]) < 0.01));
  await menu();
  assert.equal(await input.inputValue(), '137.5');
  await input.fill('100');
  await btn(p, 'Apply').click();
  await p.waitForFunction(() => document.querySelector('.pr-canvas-pane').clientWidth === innerWidth);
  const anchor = await p.locator('.pr-note').boundingBox();
  await p.mouse.click(anchor.x + anchor.width / 2, anchor.y + anchor.height / 2);
  await menu();
  await btn(p, 'Zoom to selection').click();
  await p.waitForTimeout(80);
  const b = await p.locator('.pr-note').boundingBox();
  assert.ok(Math.abs(b.x + b.width / 2 - 680) < 1);
});
test('zoom controls retain touch layout and fit precise zoom bounds on narrow and wide screens', async (t) => {
  const p = await fresh(t);
  const zoom = btn(p, 'Actual size');
  assert.equal((await zoom.boundingBox()).width, 56);
  assert.equal((await btn(p, 'Zoom out').boundingBox()).height, 40);
  for (const [width, height, value] of [
    [1360, 820, 3000],
    [390, 844, 1],
    [320, 660, 3000],
    [680, 320, 75],
  ]) {
    await p.setViewportSize({ width, height });
    await btn(p, 'Zoom and navigation').click();
    const input = p.getByLabel('Zoom percentage');
    await input.fill(String(value));
    await input.press('Enter');
    await input.waitFor({ state: 'hidden' });
    assert.equal(await zoom.innerText(), value + '%');
    const bounds = await p.locator('.pr-zoom').boundingBox();
    assert.ok(
      bounds.x >= 0 &&
        bounds.x + bounds.width <= width &&
        bounds.y >= 0 &&
        bounds.y + bounds.height <= height,
    );
    if (process.env.SHOTS && width === 390)
      await p.screenshot({ path: process.env.SHOTS + '/zoom-phone.png' });
  }
});
test('precise sibling spacing accepts decimals and undoes as one edit', async (t) => {
  const p = await fresh(t);
  await memo(p, 260, 300, 'A');
  await memo(p, 590, 330, 'B');
  await memo(p, 965, 375, 'C');
  await p.keyboard.press('Control+a');
  await btn(p, 'Properties').click();
  const field = p.getByLabel('Horizontal gap', { exact: true });
  const xs = () => p.locator('.pr-note').evaluateAll((nodes) => nodes.map((n) => parseFloat(n.style.left)));
  const before = await xs();
  assert.equal(await field.inputValue(), '');
  await field.fill('24.5');
  await field.press('Enter');
  assert.deepEqual(await xs(), [164, 380.5, 597]);
  assert.equal(await field.inputValue(), '24.5');
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/exact-gap.png' });
  await field.fill('10');
  await field.press('Escape');
  assert.deepEqual(await xs(), [164, 380.5, 597]);
  await btn(p, 'Undo').click();
  assert.deepEqual(await xs(), before);
});
test('custom grid packs selected notes and keeps selection through undo', async (t) => {
  const p = await fresh(t);
  await memo(p, 260, 300, 'A');
  await memo(p, 590, 330, 'B');
  await memo(p, 920, 360, 'C');
  await p.keyboard.press('Control+a');
  await btn(p, 'Properties').click();
  const positions = () =>
    p.locator('.pr-note').evaluateAll((items) => items.map((s) => [s.offsetLeft, s.offsetTop]));
  const before = await positions();
  await p.getByLabel('Grid columns').fill('2');
  await p.getByLabel('Grid spacing').fill('32');
  await btn(p, 'Apply grid').click();
  assert.deepEqual(await positions(), [
    [164, 204],
    [388, 204],
    [164, 428],
  ]);
  assert.equal(await p.locator('.pr-note.pr-picked').count(), 3);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/selection-grid.png' });
  await btn(p, 'Undo').click();
  assert.deepEqual(await positions(), before);
  assert.equal(await p.locator('.pr-note.pr-picked').count(), 3);
});
test('swapping a library instance preserves local color without recoloring the source', async (t) => {
  const p = await fresh(t);
  const properties = async () => {
    const more = btn(p, 'More selection tools');
    if (await more.isVisible()) await more.click();
    await btn(p, 'Properties').click();
  };
  await memo(p, 280, 330, 'Ocean');
  await properties();
  await p.getByLabel('Color style name').fill('Sunshine');
  await btn(p, 'Save color').click();
  await btn(p, 'Add to library').click();
  await btn(p, 'Close properties').click();
  await memo(p, 880, 330, 'Sky');
  await properties();
  await p.getByLabel('Fill', { exact: true }).fill('#774499');
  await btn(p, 'Add to library').click();
  await btn(p, 'Close properties').click();
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  await p.locator('.pr-note').filter({ hasText: 'Ocean' }).click();
  await properties();
  await btn(p, 'Create instance').click();
  const card = p.locator('.pr-note.pr-picked');
  await card.waitFor();
  if (!(await p.getByLabel('Swap component').isVisible())) await properties();
  await p.getByLabel('Fill', { exact: true }).fill('#0088aa');
  assert.equal(
    await p
      .locator('.pr-note')
      .first()
      .evaluate((el) => el.style.backgroundColor),
    'rgb(255, 241, 168)',
  );
  await p.getByLabel('Swap component').selectOption({ label: 'Sky' });
  await card.getByText('Sky', { exact: true }).waitFor();
  assert.equal(await card.evaluate((el) => el.style.backgroundColor), 'rgb(0, 136, 170)');
  const current = () => p.getByLabel('Swap component').evaluate((s) => s.selectedOptions[0].textContent);
  assert.equal(await current(), 'Sky');
  await btn(p, 'Undo').click();
  assert.equal(await current(), 'Ocean');
  assert.equal(await card.evaluate((el) => el.style.backgroundColor), 'rgb(0, 136, 170)');
  await btn(p, 'Redo').click();
  assert.equal(await current(), 'Sky');
  await p.getByLabel('Swap component').scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/swap.png' });
  await btn(p, 'Reset overrides').click();
  assert.equal(await card.evaluate((el) => el.style.backgroundColor), 'rgb(119, 68, 153)');
});
test('a library group inserts linked siblings on another page with local overrides', async (t) => {
  const p = await fresh(t);
  await memo(p, 340, 350, 'Brief');
  await memo(p, 680, 350, 'Review');
  await p.keyboard.press('Escape');
  await p.keyboard.press('l');
  await p.mouse.click(340, 350);
  await p.mouse.click(680, 350);
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+a');
  await btn(p, 'Properties').click();
  await btn(p, 'Save as component group').click();
  await btn(p, 'Close properties').click();
  await btn(p, 'Pages').click();
  await btn(p, 'Add page').click();
  await btn(p, 'Formats').click();
  await btn(p, 'Components').click();
  await p.getByLabel('Search components').fill('Review');
  assert.equal(await p.locator('.pr-library-card').count(), 1);
  await p.locator('.pr-library-card img').evaluate((el) => el.decode());
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/group-preview.png' });
  await p.locator('.pr-library-card').click();
  assert.equal(await p.locator('.pr-note.pr-picked').count(), 2);
  assert.equal(await p.locator('[data-wire]').count(), 1);
  await btn(p, 'Undo').click();
  assert.equal(await p.locator('.pr-note').count(), 0);
  assert.equal(await p.locator('[data-wire]').count(), 0);
  await btn(p, 'Redo').click();
  assert.equal(await p.locator('.pr-note').count(), 2);
  assert.equal(await p.locator('[data-wire]').count(), 1);
  const change = async (from, to) => {
    await p.locator('.pr-note').filter({ hasText: from }).dblclick();
    await p.getByLabel('Edit content').fill(to);
    await p.keyboard.press('Enter');
  };
  await change('Brief', 'Custom');
  await btn(p, 'Pages').click();
  await btn(p, 'Page 1').click();
  await change('Review', 'Approval');
  await btn(p, 'Pages').click();
  await btn(p, 'Page 2').click();
  await p.locator('.pr-note').filter({ hasText: 'Approval' }).waitFor();
  await p.getByText('Saved', { exact: true }).waitFor();
  await p.reload();
  await btn(p, 'Pages').click();
  await btn(p, 'Page 2').click();
  await p.locator('.pr-note').filter({ hasText: 'Custom' }).click();
  await btn(p, 'Properties').click();
  await btn(p, 'Reset selected overrides').click();
  await p.locator('.pr-note').filter({ hasText: 'Brief' }).waitFor();
  await btn(p, 'Detach selected instances').click();
  await btn(p, 'Save as component group').waitFor();
});
test('cluster workshop notes by first hashtag and undo the layout in one step', async (t) => {
  const p = await fresh(t);
  await p.mouse.click(110, 110);
  await p.locator('.pr-root').evaluate((el) => {
    const clipboardData = new DataTransfer();
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData });
    event.clipboardData.setData('text/plain', 'Design #UX\nResearch #team\nInterview #ux\nFollow up');
    el.dispatchEvent(event);
  });
  const notes = p.locator('.pr-note');
  await notes.nth(3).waitFor();
  const boxes = () =>
    Promise.all(
      ['Design', 'Research', 'Interview', 'Follow up'].map((hasText) => geom(notes.filter({ hasText }))),
    );
  const positions = () =>
    notes.evaluateAll((els) => els.map((el) => [el.textContent, el.style.left, el.style.top]).sort());
  const before = await positions();
  await btn(p, 'Properties').click();
  await btn(p, 'By #tag').click();
  const [a, b, c, d] = await boxes();
  assert.equal(a[0], c[0]);
  assert.ok(c[1] > a[1] && d[0] > a[0] && d[0] > b[0]);
  assert.ok(d[0] + d[2] < 1360);
  assert.equal(await p.locator('.pr-inspector').count(), 0);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/cluster.png' });
  await btn(p, 'Undo').click();
  assert.deepEqual(await positions(), before);
});
test(
  'dragging a comment pin with touch repositions only the discussion',
  { skip: engine !== chromium },
  async (t) => {
    const p = await fresh(t, { hasTouch: true, viewport: { width: 390, height: 844 } });
    await btn(p, 'Comments').tap();
    await btn(p, 'Add comment').tap();
    await p.touchscreen.tap(126, 365);
    await p.getByLabel('Comment', { exact: true }).fill('Mobile pin');
    await btn(p, 'Post').tap();
    await btn(p, 'Close comments').tap();
    const pin = btn(p, 'Open comment 1');
    const before = await pin.boundingBox();
    const client = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = (i) => [{ x: before.x + 12 + i * 10, y: before.y + 12 + i * 6, id: 1 }];
    await send('touchStart', point(0));
    for (let i = 1; i <= 10; i++) await send('touchMove', point(i));
    await send('touchEnd', []);
    // A drag preview can occupy the drop point before the change is committed.
    const at = (dx, dy) =>
      p.waitForFunction(
        ({ x, y }) => {
          const el = document.querySelector('.pr-pin');
          if (!el || el.style.transform.includes('translate')) return false;
          const rect = el.getBoundingClientRect();
          return Math.abs(rect.x - x) < 1 && Math.abs(rect.y - y) < 1;
        },
        { x: before.x + dx, y: before.y + dy },
      );
    await at(100, 60);
    assert.equal(await p.locator('.pr-discussion').count(), 0);
    await btn(p, 'Undo').tap();
    await at(0, 0);
    await btn(p, 'Redo').tap();
    await at(100, 60);
    await btn(p, 'Undo').tap();
    await at(0, 0);
    await pin.tap();
    await p.getByText('Mobile pin').waitFor();
  },
);
test(
  'touch scrolls a long prototype without panning the board or following a link',
  { skip: engine !== chromium },
  async (t) => {
    const b = await engine.launch();
    t.after(() => b.close());
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    p.setDefaultTimeout(6000);
    await p.goto(app);
    await p
      .locator('.pr-stage .pr-frame')
      .first()
      .tap({ position: { x: 6, y: 8 } });
    await btn(p, 'Properties').tap();
    await p.getByLabel('Scrolling', { exact: true }).selectOption('vertical');
    await btn(p, 'Close properties').tap();
    const camera = () => p.locator('.pr-stage .pr-world').evaluate((el) => el.style.transform);
    const original = await camera();
    await btn(p, 'Present').tap();
    const v = p.locator('.pr-scroll-screen');
    const rect = await v.boundingBox();
    const client = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = (i) => [{ id: 1, x: rect.x + rect.width / 2, y: rect.y + rect.height * (0.8 - i * 0.055) }];
    await send('touchStart', point(0));
    for (let i = 1; i <= 10; i++) await send('touchMove', point(i));
    await send('touchEnd', []);
    await p.waitForFunction(() => document.querySelector('.pr-scroll-screen')?.scrollTop > 80);
    await p
      .locator('.pr-play')
      .getByText(/Plan a visit/)
      .waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await camera(), original);
  },
);
test('hide interface keeps the camera and selection, allows keyboard editing and restores on Escape', async (t) => {
  const p = await fresh(t);
  await memo(p, 500, 430, 'Focus');
  const picked = p.locator('.pr-note.pr-picked');
  await picked.waitFor();
  const initial = await geom(picked);
  const camera = () => p.locator('.pr-stage .pr-world').evaluate((el) => el.style.transform);
  const transform = await camera();
  await p.keyboard.press('Control+Backslash');
  const restore = btn(p, 'Show interface');
  await restore.waitFor();
  assert.equal(await p.locator('.pr-bar:visible').count(), 0);
  assert.deepEqual(await geom(picked), initial);
  assert.equal(await camera(), transform);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/focus.png' });
  await p.keyboard.press('ArrowRight');
  assert.equal((await geom(picked))[0], initial[0] + 1);
  await p.keyboard.press('Escape');
  await btn(p, 'Properties').waitFor();
  assert.equal(await camera(), transform);
  await btn(p, 'Undo').click();
  assert.deepEqual(await geom(picked), initial);
  await btn(p, 'Zoom and navigation').click();
  await btn(p, 'Hide interface').click();
  await restore.click();
  await btn(p, 'Board menu').waitFor();
  await p.reload();
  await btn(p, 'Board menu').waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Control+k');
  await p.getByLabel('Find tools and actions').fill('hide interface');
  await p.keyboard.press('Enter');
  await restore.click();
  await btn(p, 'Board menu').waitFor();
});
test('layer picker finds covered group members, skips hidden items and respects locked layers', async (t) => {
  const p = await fresh(t);
  const rect = (id, x, z, options = {}) => ({
    id,
    kind: 'rect',
    x,
    y: 80,
    width: 250,
    height: 180,
    z,
    angle: 0,
    fill: '#e5d5fa',
    ink: '#162232',
    text: id,
    size: 18,
    ...options,
  });
  const data = {
    version: 1,
    title: 'Layers',
    shapes: [
      rect('Base', 50, 1, { group: 'pair', name: 'Behind the cover' }),
      rect('Sibling', 560, 2, { group: 'pair' }),
      rect('Locked', 60, 3, { locked: true }),
      rect('Hidden', 70, 4, { hidden: true }),
      rect('Cover', 85, 5, { fill: '#abddd4' }),
    ],
  };
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'layers.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.locator('[data-shape="Cover"]').waitFor();
  const cover = p.locator('[data-shape="Cover"]');
  const pick = async () => {
    await cover.click({ button: 'right' });
    await btn(p, 'Select layer').click();
    const list = p.getByRole('dialog', { name: 'Layers at point' });
    await list.waitFor();
    const options = list.getByRole('option');
    assert.equal(await options.count(), 3);
    assert.match(await options.first().innerText(), /Cover/);
    return list;
  };
  const list = await pick();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/choose-layer.png' });
  await list.getByLabel('Find a layer').fill('Behind');
  await p.keyboard.press('Enter');
  const selected = () =>
    p.locator('.pr-item.pr-picked').evaluateAll((els) => els.map((el) => el.dataset.shape));
  assert.deepEqual(await selected(), ['Base']);
  await p.keyboard.press('Shift+ArrowDown');
  assert.equal(await p.locator('[data-shape="Base"]').evaluate((el) => el.style.top), '90px');
  assert.equal(await p.locator('[data-shape="Sibling"]').evaluate((el) => el.style.top), '80px');
  await p.keyboard.press('Escape');
  await p.locator('[data-shape="Sibling"]').click();
  assert.equal((await selected()).length, 2);
  await p.locator('[data-shape="Sibling"]').click({ modifiers: ['Meta'] });
  assert.deepEqual(await selected(), ['Sibling']);
  await p.keyboard.press('Escape');
  await pick();
  await list.getByRole('option').filter({ hasText: 'Locked' }).click();
  await p.keyboard.press('Delete');
  await p.locator('[data-shape="Locked"]').waitFor();
});
test('desktop tool rail uses forty pixel controls without covering the sticky palette', async (t) => {
  const p = await fresh(t);
  const rail = p.locator('.pr-tools');
  const size = () =>
    rail.locator('button').evaluateAll((items) => items.map((el) => [el.offsetWidth, el.offsetHeight]));
  assert.equal((await rail.boundingBox()).width, 48);
  assert.ok((await size()).every(([w, h]) => w === 40 && h === 40));
  await btn(p, 'Sticky note (N)').click();
  const overlay = await p.locator('.pr-fly-note').boundingBox(),
    left = await rail.boundingBox();
  assert.ok(overlay.x >= left.x + left.width + 6);
  assert.ok(Math.abs(overlay.y - (await btn(p, 'Sticky note (N)').boundingBox()).y) < 2);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/rail-desktop.png' });
  await p.setViewportSize({ width: 980, height: 480 });
  await p.waitForFunction(() => {
    const r = document.querySelector('.pr-fly-note')?.getBoundingClientRect();
    return r && r.top > 45 && r.bottom <= window.innerHeight - 45;
  });
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => document.querySelector('.pr-tools button').offsetHeight === 44);
  assert.ok((await size()).every(([w, h]) => w === 44 && h === 44));
});
test('keyboard layer navigation expands and collapses parents and returns focus without moving the selection', async (t) => {
  const p = await fresh(t);
  const rect = (id, x, z, options = {}) => ({
    id,
    kind: 'rect',
    x,
    y: 30,
    width: 100,
    height: 80,
    z,
    angle: 0,
    fill: '#ffdd99',
    ink: '#223344',
    text: id,
    size: 16,
    ...options,
  });
  const data = {
    version: 1,
    title: 'Layer access',
    shapes: [
      rect('frame', 200, 0, { kind: 'frame', width: 450, height: 320 }),
      rect('Title', 130, 1, { parent: 'frame' }),
      rect('Subtitle', 20, 2, { parent: 'frame' }),
      rect('Hidden', 30, 3, { parent: 'frame', hidden: true }),
    ],
  };
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'layers.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  });
  const title = p.locator('[data-shape="Title"]');
  await title.click();
  const before = await title.evaluate((el) => [el.style.left, el.style.top]);
  const press = (key) => p.keyboard.press(key);
  await press('Alt+o');
  const input = p.getByLabel('Search layers');
  await input.waitFor();
  const active = () => p.evaluate(() => document.activeElement?.getAttribute('data-layer-key'));
  await press('ArrowDown');
  assert.equal(await active(), 'frame');
  await press('ArrowLeft');
  assert.equal(await p.locator('.pr-layer-name').count(), 1);
  await press('ArrowRight');
  await press('ArrowRight');
  assert.equal(await active(), 'Subtitle');
  await press('ArrowDown');
  assert.equal(await active(), 'Title');
  assert.deepEqual(await title.evaluate((el) => [el.style.left, el.style.top]), before);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/keyboard-layers.png' });
  await press('ArrowLeft');
  assert.equal(await active(), 'frame');
  await press('Home');
  await press('ArrowUp');
  assert.ok(await input.evaluate((el) => el === document.activeElement));
  await input.fill('Subtit');
  await press('Enter');
  await p.locator('.pr-picked[data-shape="Subtitle"]').waitFor();
  assert.ok(await p.locator('.pr-root').evaluate((el) => el === document.activeElement));
  await press('Alt+o');
  await input.waitFor();
  await press('Escape');
  await input.waitFor({ state: 'hidden' });
  assert.equal(await btn(p, 'Undo').isDisabled(), true);
});
test('keyboard layer navigation reaches the end of a large board without mounting every row', async (t) => {
  const p = await fresh(t);
  const shapes = Array.from({ length: 305 }, (_, i) => ({
    id: 'card-' + i,
    kind: 'note',
    x: (i % 20) * 210,
    y: Math.floor(i / 20) * 200,
    width: 190,
    height: 165,
    z: i,
    angle: 0,
    fill: '#ffefa8',
    ink: '#182035',
    text: 'Card ' + i,
    size: 18,
  }));
  await p.locator('input[accept*=".foldot"]').setInputFiles({
    name: 'cards.foldot',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, title: 'Many layers', shapes })),
  });
  await p.locator('[data-shape="card-0"]').waitFor({ state: 'attached' });
  await p.keyboard.press('Alt+o');
  await p.getByLabel('Search layers').waitFor();
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('End');
  await p.waitForFunction(() => document.activeElement?.dataset.layerKey === 'card-0');
  assert.ok((await p.locator('.pr-layer-name').count()) <= 100);
  await p.keyboard.press('Home');
  await p.waitForFunction(() => document.activeElement?.dataset.layerKey === 'card-304');
  await p.keyboard.press('Enter');
  await p.locator('[data-shape="card-304"].pr-picked').waitFor();
});
