import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8888';
const browser = await chromium.launch();
try {
  let articleCount;
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
    await page.goto(`${base}/blog`, { waitUntil: 'networkidle' });
    const posts = page.locator('.posts .post');
    articleCount = await posts.count();
    assert.ok(articleCount > 0);
    assert.equal(
      await page.locator('[data-latest-note]').getAttribute('href'),
      await posts.first().getAttribute('href'),
      'hero opens the latest published article'
    );
    const filters = page.locator('.fchip');
    for (let index = 0; index < (await filters.count()); index++) {
      const button = filters.nth(index);
      const topic = await button.getAttribute('data-c');
      const count = Number(await button.locator('span').textContent());
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.fchip[aria-pressed="true"]').count(), 1);
      assert.equal(await page.locator('.post:visible').count(), count);
      const visibleTopics = await page
        .locator('.post:visible')
        .evaluateAll((items) => items.map((item) => item.dataset.c));
      if (topic !== 'All') assert.ok(visibleTopics.every((value) => value === topic));
    }
    await filters.first().click();
    assert.equal(await page.locator('.post:visible').count(), articleCount);
    if (width < 700) {
      assert.equal(
        await page.locator('.fbar').evaluate((bar) => bar.scrollHeight < 80),
        true,
        'mobile topic controls remain one row'
      );
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    const form = page.locator('#sub [data-newsletter-form]');
    assert.equal(await form.getAttribute('aria-labelledby'), 'blog-note-title');
    assert.equal(await form.locator('[name=form_type]').inputValue(), 'newsletter');
    const email = form.getByLabel('Work email');
    await email.fill('invalid');
    await form.getByRole('button', { name: 'Send me the note' }).click();
    assert.equal(await email.getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#blog-note-email-error').isVisible(), true);
    let submitted = false;
    await page.route('**/.netlify/functions/site-inquiry', async (route) => {
      submitted = true;
      assert.equal(route.request().method(), 'POST');
      assert.match(route.request().postData(), /newsletter/);
      assert.match(route.request().postData(), /review@example\.com/);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    });
    await email.fill('review@example.com');
    await form.getByRole('button', { name: 'Send me the note' }).click();
    await page.waitForFunction(() =>
      document.querySelector('#sub [data-newsletter-status]').textContent.includes('Request received')
    );
    assert.equal(submitted, true);
    assert.equal(await form.isVisible(), false);
    assert.equal(await page.locator('#contact a').first().getAttribute('href'), '/contact#write');
    assert.equal(await page.locator('#contact a').last().getAttribute('href'), '/candidates#apply');
    assert.deepEqual(errors, []);
    await page.close();
  }
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${base}/blog`, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.post:visible').count(), articleCount, 'full archive survives without JavaScript');
  const latest = await page.locator('[data-latest-note]').getAttribute('href');
  assert.equal((await page.goto(base + latest)).status(), 200);
  assert.equal(await page.locator('h1').count(), 1);
  await context.close();
  console.log(
    'Blog listing: latest destination, every topic filter at desktop/mobile, no-JS archive and mocked newsletter passed.'
  );
} finally {
  await browser.close();
}
