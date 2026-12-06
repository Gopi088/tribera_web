import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const out = 'artifacts/forms-overlay-fix-2026-11-29';
fs.mkdirSync(out, { recursive: true });
const runtimePaths = new Set([
  '/src/scripts/v9/inquiry-dialog.ts',
  ...(fs.existsSync('dist/_astro')
    ? fs
        .readdirSync('dist/_astro')
        .filter(
          (file) =>
            file.endsWith('.js') && fs.readFileSync(`dist/_astro/${file}`, 'utf8').includes('tribera:inquiries-ready')
        )
        .map((file) => `/_astro/${file}`)
    : []),
]);

test('inquiry and sample popups retain the original page with a translucent backdrop', async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(base);
      const url = page.url();
      for (const kind of ['question', 'hiring', 'demo', 'sample']) {
        await page
          .locator(kind === 'hiring' ? '.hero-c [data-hiring-open]' : `[data-${kind}-open]`)
          .first()
          .click();
        const dialog = page.locator(`[data-${kind}-dialog]`);
        await dialog.waitFor({ state: 'visible' });
        assert.equal(page.url(), url, 'Opening a popup must not navigate');
        assert.equal(await page.locator('#main h1').isVisible(), true);
        assert.equal(
          await dialog.evaluate((e) => getComputedStyle(e, '::backdrop').backgroundColor),
          'rgba(19, 19, 19, 0.52)'
        );
        await page.screenshot({ path: `${out}/${kind}-context-${width}.png` });
        await page.keyboard.press('Escape');
        assert.equal(await dialog.isVisible(), false);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('clicks during delayed popup initialization stay on the existing page and open when ready', async () => {
  const browser = await chromium.launch();
  try {
    for (const kind of ['question', 'hiring', 'demo', 'sample']) {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      let release;
      const ready = new Promise((resolve) => {
        release = resolve;
      });
      await page.route('**/*', async (route) => {
        if (runtimePaths.has(new URL(route.request().url()).pathname)) await ready;
        await route.continue().catch(() => {});
      });
      try {
        await page.goto(base, { waitUntil: 'commit' });
        await page
          .locator(kind === 'hiring' ? '.hero-c [data-hiring-open]' : `[data-${kind}-open]`)
          .first()
          .click();
        assert.equal(await page.locator('html').getAttribute('data-inquiries-ready'), null);
        assert.equal(page.url(), `${base}/`, 'An early click must not follow the standalone fallback');
        release();
        await page.locator(`[data-${kind}-dialog]`).waitFor({ state: 'visible' });
        assert.equal(page.url(), `${base}/`);
        await page.close();
      } finally {
        release();
      }
    }
  } finally {
    await browser.close();
  }
});

test('unavailable popup scripts retain a working native fallback', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.route('**/*', (route) =>
      runtimePaths.has(new URL(route.request().url()).pathname) ? route.abort('failed') : route.continue()
    );
    await page.goto(base);
    await page.locator('[data-question-open]').first().click();
    assert.match(page.url(), /\.netlify\/functions\/question-form/);
  } finally {
    await browser.close();
  }
});
