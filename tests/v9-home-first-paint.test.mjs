import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const engine = process.env.BROWSER || 'chromium';

async function geometry(page) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() =>
    Object.fromEntries(
      ['.hero-c', '.hero-field', '.hero-field svg', '.hero-two', '.hero-clock', '.hero-two h1', '.hero-two .lead'].map(
        (selector) => {
          const rect = document.querySelector(selector).getBoundingClientRect();
          return [
            selector,
            rect.width || rect.height ? [rect.x + scrollX, rect.y + scrollY, rect.width, rect.height] : [],
          ];
        }
      )
    )
  );
}

test(`hero geometry stays stable through script loading, refresh and navigation (${engine})`, async () => {
  const browser = await { chromium, firefox, webkit }[engine].launch();
  try {
    for (const width of [390, 2084]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const staticPage = await browser.newPage({
        viewport: { width, height: 1000 },
        javaScriptEnabled: false,
        reducedMotion: 'reduce',
      });
      try {
        await staticPage.goto(base);
        const initial = await geometry(staticPage);
        assert.ok(await staticPage.locator('head link[rel="stylesheet"]').count());
        await page.route('**/*', async (route) => {
          if (route.request().resourceType() === 'script') await new Promise((resolve) => setTimeout(resolve, 150));
          await route.continue();
        });
        await page.goto(base);
        await page.locator('[data-v9-home][data-enhanced]').waitFor();
        assert.deepEqual(await geometry(page), initial, 'Scripts must not resize the hero');
        for (let refresh = 0; refresh < 2; refresh++) {
          await page.reload();
          assert.deepEqual(await geometry(page), initial, 'Refresh must preserve hero sizing');
        }
        await page.goto(`${base}/sample-write-up`);
        await page.locator('a[href="/"]').first().click();
        await page.locator('.hero-clock').waitFor();
        assert.deepEqual(await geometry(page), initial, 'Navigation home must preserve hero sizing');
        await page.locator('a.hero-cue').click();
        await page.goBack();
        assert.deepEqual(await geometry(page), initial, 'Returning from the section anchor must preserve sizing');
      } finally {
        await staticPage.close();
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
