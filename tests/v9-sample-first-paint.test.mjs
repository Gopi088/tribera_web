import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const engine = process.env.BROWSER || 'chromium';

async function appearance(page) {
  return page.locator('.v9-sample').evaluate(() => {
    const properties = ['backgroundColor', 'borderTopWidth', 'padding', 'fontSize', 'fontWeight', 'rowGap'];
    return Object.fromEntries(
      ['.sw-side', '.sw-form', '.sw-side .tf-title', '.sw-side .tf-field', '#sample-name'].map((selector) => {
        const style = getComputedStyle(document.querySelector(selector));
        return [selector, Object.fromEntries(properties.map((property) => [property, style[property]]))];
      })
    );
  });
}

test(`sample styles render consistently before scripts and after refresh (${engine})`, async () => {
  const browser = await { chromium, firefox, webkit }[engine].launch();
  try {
    for (const width of [390, 1440]) {
      const viewport = { width, height: 1000 };
      const enhanced = await browser.newPage({ viewport });
      await enhanced.goto(`${base}/sample-write-up`);
      await enhanced.locator('#swForm button').waitFor({ state: 'visible' });
      await enhanced.waitForFunction(() => !document.querySelector('#swForm button').disabled);
      const expected = await appearance(enhanced);

      const initial = await browser.newPage({ viewport, javaScriptEnabled: false });
      await initial.goto(`${base}/sample-write-up`);
      for (let refresh = 0; refresh < 3; refresh++) {
        assert.deepEqual(await appearance(initial), expected, 'Initial CSS must not depend on client scripts');
        await initial.reload();
      }
      assert.ok(await initial.locator('head link[rel="stylesheet"]').count());
      assert.equal(await initial.locator('.sw-native').isVisible(), true);
      await initial.close();
      await enhanced.close();
    }
  } finally {
    await browser.close();
  }
});
