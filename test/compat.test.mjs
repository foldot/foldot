import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firefox, webkit } from 'playwright';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const app = process.env.APP || 'http://127.0.0.1:4100/';
for (const engine of [firefox, webkit]) {
  test(
    engine.name() + ' persists edits, plays frames, exports and opens local HTML',
    { skip: !process.env.COMPAT, timeout: 60000 },
    async (t) => {
      const b = await engine.launch();
      const dir = mkdtempSync(join(tmpdir(), 'foldot-'));
      const errors = [];
      t.after(async () => {
        await b.close();
        rmSync(dir, { recursive: true });
        assert.deepEqual(errors, []);
      });
      const page = await b.newPage({ viewport: { width: 1360, height: 840 } });
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(8500);
      const click = (name) => page.getByRole('button', { name, exact: true }).click();
      await page.goto(app, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.locator('.pr-stage').waitFor();
      // On a cold WebKit launch the first painted frame can lag behind the stage DOM.
      await page.getByRole('button', { name: 'Present', exact: true }).click({ timeout: 20000 });
      await page.locator('.pr-play .pr-button').click();
      await page.locator('.pr-play').getByText('A day in the Alps').waitFor();
      await click('Exit presentation');
      await page.locator('.pr-stage').getByText('Lake Solana', { exact: true }).locator('..').dblclick();
      const field = page.getByLabel('Edit content');
      await field.fill('跨浏览器 Lake');
      await field.press('Enter');
      await page.getByText('Saved', { exact: true }).waitFor();
      await page.reload();
      await page.getByText('跨浏览器 Lake', { exact: true }).waitFor();
      await page.keyboard.press('Control+k');
      await page.getByLabel('Find tools and actions').fill('rectangle');
      await page.keyboard.press('Enter');
      await page.mouse.click(110, 310);
      await page.getByText('Saved', { exact: true }).waitFor();
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, engine.name() + '.png') });
      const download = page.waitForEvent('download');
      await click('Export');
      await click('Editable HTML');
      const file = join(dir, 'offline.html');
      await (await download).saveAs(file);
      const offline = await b.newPage({ offline: engine === firefox });
      const requests = [];
      await offline.route(/^https?:/i, (route) => {
        requests.push(route.request().url());
        return route.abort();
      });
      offline.setDefaultTimeout(8500);
      offline.on('pageerror', (e) => errors.push(e.message));
      await offline.goto(pathToFileURL(file).href);
      await offline.getByText('跨浏览器 Lake', { exact: true }).waitFor();
      assert.equal(await offline.locator('.pr-frame').count(), 3);
      assert.deepEqual(requests, []);
    },
  );
}
