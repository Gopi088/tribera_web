import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const engine = process.env.BROWSER || 'chromium';

test(`sample keeps a static faded preview and email request (${engine})`, async () => {
  const browser = await { chromium, firefox, webkit }[engine].launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      let submissions = 0;
      page.on('request', (request) => {
        if (request.method() === 'POST') submissions++;
      });
      await page.goto(`${base}/sample-write-up`);
      const preview = page.locator('.sw-page');
      assert.equal(await preview.locator('a, button, [tabindex]').count(), 0);
      assert.equal(await page.locator('dialog:has(.sw-page), [data-sample-preview]').count(), 0);
      assert.equal(await page.locator('dialog[open]').count(), 0);
      assert.equal(await preview.evaluate((element) => element.tagName), 'DIV');
      const style = await preview.evaluate((element) => ({
        cursor: getComputedStyle(element).cursor,
        fade: getComputedStyle(element, '::after').backgroundImage,
      }));
      assert.notEqual(style.cursor, 'zoom-in');
      assert.match(style.fade, /linear-gradient/);
      const url = page.url();
      await preview.click({ position: { x: 80, y: 80 } });
      assert.equal(page.url(), url);
      assert.equal(await page.evaluate(() => document.body.style.overflow), '');
      assert.equal(await page.locator('.sw-copy-overlay').count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const submit = page.getByRole('button', { name: 'Email me the sample' });
      await page.waitForFunction(() => !document.querySelector('#swForm button').disabled);
      assert.equal(await submit.isEnabled(), true);
      assert.equal(submissions, 0);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
