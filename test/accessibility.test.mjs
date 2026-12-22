import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { action } from './actions.mjs';
const require = createRequire(import.meta.url);
test('canvas controls, context menu, dialogs and playback pass automated accessibility checks', async (t) => {
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({ viewport: { width: 1360, height: 840 } });
  p.setDefaultTimeout(6500);
  await p.goto(process.env.APP || 'http://127.0.0.1:4100/');
  await p.locator('.pr-stage').waitFor();
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const audit = async (label) => {
    const violations = await p.evaluate(async () => {
      const result = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      });
      return result.violations.map((v) => ({
        rule: v.id,
        targets: v.nodes.slice(0, 3).map((n) => n.target),
      }));
    });
    assert.deepEqual(violations, [], label + ' ' + JSON.stringify(violations));
  };
  const click = (label) => action(p, label).click();
  await audit('Canvas');
  await p.keyboard.press('Control+Backslash');
  await action(p, 'Show interface').waitFor();
  await audit('Focus mode');
  await click('Show interface');
  await p.mouse.click(845, 121, { button: 'right' });
  await audit('Menu');
  await p.keyboard.press('Escape');
  await click('Layers');
  await audit('Layers');
  await click('Close panel');
  await click('Present');
  await audit('Presentation');
  await click('Exit presentation');
  await p.locator('.pr-image').first().click();
  await click('Properties');
  await audit('Properties');
  await click('Close properties');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Control+k');
  await audit('Quick actions');
  await p.keyboard.press('Escape');
  await click('Board menu');
  await click('Templates');
  await audit('Templates');
  await click('Close templates');
  await click('Board menu');
  await click('My boards');
  await audit('Boards');
  await p.locator('.thumbnail img').first().waitFor();
  await audit('Boards loaded');
  await click('Close boards');
  await click('Board menu');
  await click('New board');
  await p.waitForFunction(() => document.querySelector('[aria-label="Board name"]')?.value === 'Untitled');
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  await click('Board menu');
  await click('My boards');
  await p.locator('.thumbnail svg').first().waitFor();
  await audit('Empty board thumbnail');
  await click('Close boards');
  await p.locator('input[accept*=".pinraft"]').setInputFiles('examples/print-shop.pinraft');
  await p.locator('.pr-stage').getByText('Choose a size', { exact: false }).waitFor();
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  await click('Present');
  const stage = p.locator('.pr-play');
  await stage.getByRole('button', { name: /Choose a size/ }).click();
  await stage.getByRole('button', { name: 'About the paper' }).click();
  await stage.getByText('Cotton rag').waitFor();
  await audit('Nested prototype overlay');
  await click('Exit presentation');
  await p.locator('input[accept*=".pinraft"]').setInputFiles('examples/ceramics.pinraft');
  await p.locator('.pr-stage').getByText('10:00', { exact: true }).locator('..').click();
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  await click('Properties');
  await p.getByLabel('Variant Glaze').selectOption('Cobalt');
  await audit('Component variant controls');
});
