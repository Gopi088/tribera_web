import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';

test('Services hero stays visible when modules arrive after the first render', async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [1920, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 1080 } });
      let releaseModules;
      const modules = new Promise((resolve) => (releaseModules = resolve));
      await page.route('**/_astro/*.js', async (route) => {
        await modules;
        await route.continue();
      });
      await page.addInitScript(() => {
        window.__servicesArrivals = [];
        const original = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
          window.__servicesArrivals.push({
            heroArrival: Boolean(this.closest('.v9-services .hero-c') && this.matches('[data-v9-reveal]')),
            bodyHeading: this.matches('#fix h2'),
            heroInk: Boolean(this.closest('.v9-services .hero-c') && this.matches('.hd-ink')),
          });
          return original.apply(this, args);
        };
      });
      await page.goto(`${base}/services`, { waitUntil: 'commit' });
      const heading = page.locator('main h1');
      await heading.waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await heading.evaluate((e) => getComputedStyle(e).opacity), '1');
      releaseModules();
      await page.waitForFunction(() => document.querySelector('main h1').classList.contains('rv-done'));
      assert.equal(await heading.evaluate((e) => getComputedStyle(e).opacity), '1');
      assert.equal(await page.evaluate(() => window.__servicesArrivals.some((e) => e.heroArrival)), false);
      await page.waitForFunction(() => window.__servicesArrivals.some((e) => e.heroInk));
      const cells = page.locator('main header .hero-field rect');
      const prior = await cells.evaluateAll((items) => items.map((e) => e.getAttribute('fill-opacity')).join(','));
      await page.waitForFunction(
        (before) =>
          [...document.querySelectorAll('main header .hero-field rect')]
            .map((e) => e.getAttribute('fill-opacity'))
            .join(',') !== before,
        prior
      );
      await page.locator('#fix h2').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => window.__servicesArrivals.some((e) => e.bodyHeading));
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
