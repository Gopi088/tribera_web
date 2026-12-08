import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8888';
const routes = ['/privacy', '/security', '/terms', '/dpa'];
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage(),
    errors = [],
    trackers = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/google-analytics|googletagmanager|clarity\.ms|static\.hotjar|plausible\.io/.test(request.url()))
      trackers.push(request.url());
  });
  await page.route('**/*', (r) => {
    const url = r.request().url();
    if (/google-analytics|googletagmanager/.test(url))
      return r.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    return r.request().method() === 'POST' ? r.abort() : r.continue();
  });
  for (const width of [1920, 1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.locator('.legal-date').count(), 1);
      assert.equal(await page.locator('.legal-date time').getAttribute('datetime'), '2026-12-06');
      assert.equal(await page.locator('.legal-policies [aria-current=page]').getAttribute('href'), route);
      assert.deepEqual(
        await page.locator('.legal-policies a').evaluateAll((items) => items.map((a) => a.getAttribute('href'))),
        routes
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
        route + ' at ' + width
      );
      assert.deepEqual(
        await page
          .locator('h1,h2,h3')
          .evaluateAll((items) => items.filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent)),
        []
      );
      assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
      const sectionCount = await page.locator('.legal-document__body h2').count();
      assert.ok(sectionCount > 0);
      const nav = page.locator(width > 1000 ? '.legal-contents' : '.legal-mobile-contents');
      if (width <= 1000) await nav.locator('summary').click();
      assert.equal(await nav.locator('a').count(), sectionCount);
      const invalid = await nav
        .locator('a')
        .evaluateAll((items) =>
          items.filter((a) => !document.getElementById(decodeURIComponent(a.hash.slice(1)))).map((a) => a.hash)
        );
      assert.deepEqual(invalid, [], 'all section links resolve');
      const jump = nav.locator('a').nth(Math.min(2, sectionCount - 1));
      const hash = await jump.getAttribute('href');
      await jump.click();
      assert.equal(new URL(page.url()).hash, hash);
      const top = await page.locator(hash).evaluate((e) => e.getBoundingClientRect().top);
      assert.ok(top >= 76 && top < 1000, 'section heading stays below sticky navigation');
      await page.locator('.legal-policies a').first().focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      assert.equal(
        await page
          .locator('.legal-policies a')
          .first()
          .evaluate((e) => getComputedStyle(e).outlineStyle),
        'solid'
      );
    }
  }
  await page.goto(base + '/privacy', { waitUntil: 'networkidle' });
  const privacy = await page.locator('.legal-document__body').textContent();
  assert.match(privacy, /Google Analytics/);
  assert.match(privacy, /cookies/);
  assert.doesNotMatch(privacy, /do not load advertising or analytics tracking scripts/);
  assert.match(privacy, /LLM/);
  assert.match(privacy, /outside India/);
  assert.match(privacy, /CV attachments/);
  assert.match(privacy, /withdraw consent/i);
  assert.doesNotMatch(privacy, /By using our Platform, you agree|Account credentials|Analytics Cookies/);
  for (const route of ['/', '/candidates', '/interview-as-a-service']) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    const text = (await page.locator('main').textContent()).replace(/\s+/g, ' ');
    assert.doesNotMatch(text, /data stays in India|stored in India/i);
    assert.match(text, /outside India/);
  }
  assert.deepEqual(errors, []);
  assert.ok(trackers.length > 0, 'approved Google Analytics loader is present');
  assert.ok(
    trackers.every((url) => url === 'https://www.googletagmanager.com/gtag/js?id=G-53PX4YFSBF'),
    'only the configured analytics loader is requested; its network calls are mocked'
  );
  console.log(
    'Policy pages: four routes at five widths, section navigation, current links/date, keyboard focus, disclosure consistency and disclosed analytics loading (network mocked) passed.'
  );
  await context.close();
  const nojs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 1000 } });
  const native = await nojs.newPage();
  await native.goto(base + '/privacy', { waitUntil: 'networkidle' });
  await native.locator('.legal-mobile-contents summary').click();
  assert.equal(await native.locator('.legal-mobile-contents nav').isVisible(), true);
  await native.locator('.legal-mobile-contents a').first().click();
  assert.ok(new URL(native.url()).hash);
  await nojs.close();
} finally {
  await browser.close();
}
