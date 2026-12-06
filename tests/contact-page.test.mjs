import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const token = () => ({
  success: true,
  request_token: 'mock-contact-token',
  form_loaded_at: String(Date.now() - 3000),
  min_submit_ms: 0,
});
const safe = async (browser, options = {}) => {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
  await page.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  return page;
};
test('Contact opens with the working form and stays stable across enhancement, refresh and six widths', async () => {
  const b = await chromium.launch();
  try {
    for (const width of [1920, 1440, 1024, 768, 390, 320]) {
      const ssr = await safe(b, { javaScriptEnabled: false, viewport: { width, height: 1000 } });
      await ssr.goto(`${base}/contact`, { waitUntil: 'networkidle' });
      await ssr.evaluate(() => document.fonts.ready);
      const initial = await ssr.locator('.contact-intro').boundingBox();
      const initialInput = await ssr.locator('#ct-h-name').boundingBox();
      assert.ok(await ssr.locator('noscript a[href*=contact-form-v9]').isVisible());
      await ssr.close();
      const p = await safe(b, { viewport: { width, height: 1000 } });
      await p.route('**/contact-form-v9?**', (r) => r.fulfill({ json: token() }));
      await p.goto(`${base}/contact`, { waitUntil: 'networkidle' });
      await p.evaluate(() => document.fonts.ready);
      const enhanced = await p.locator('.contact-intro').boundingBox();
      assert.ok(
        Math.abs((await p.locator('#ct-h-name').boundingBox()).y - initialInput.y) < 2,
        `first input shifts after enhancement at ${width}`
      );
      const composition = await p.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const intro = box('.contact-intro'),
          form = box('#ctForm'),
          support = box('.contact-support');
        return {
          intro: { x: intro.x, bottom: intro.bottom },
          form: { x: form.x, y: form.y, bottom: form.bottom },
          support: { y: support.y },
          firstInput: box('#ct-h-name').y,
          fieldWidth: box('.contact-field').width,
        };
      });
      if (width > 1100) {
        assert.ok(composition.form.x > composition.intro.x, `form sits beside introduction at ${width}`);
        assert.ok(composition.firstInput < 450, `first field should be immediately accessible at ${width}`);
      } else {
        assert.ok(composition.form.y >= composition.intro.bottom, `form follows introduction at ${width}`);
        assert.ok(composition.support.y >= composition.form.bottom, `support follows form at ${width}`);
        assert.ok(composition.firstInput < 650, `form should precede supporting content at ${width}`);
      }
      assert.equal(composition.fieldWidth, 100);
      assert.equal(await p.locator('#ctForm .tf-head, #ctForm .tf-eyebrow, #ctForm .tf-intro').count(), 0);
      assert.equal(await p.locator('#ctForm').getAttribute('aria-labelledby'), 'contact-title');
      assert.equal(await p.locator('#contact-top h1').textContent(), 'Write to us.');
      assert.equal(await p.locator('#contact-top .cta-row, .v9-contact > #start').count(), 0);

      assert.ok(Math.abs(enhanced.height - initial.height) < 2, `hero changes after enhancement at ${width}`);
      await p.reload({ waitUntil: 'networkidle' });
      assert.ok(
        Math.abs((await p.locator('.contact-intro').boundingBox()).height - enhanced.height) < 2,
        `hero changes on refresh at ${width}`
      );
      for (const side of ['hiring', 'looking']) {
        await p.locator(`[name=side][value=${side}]`).check();
        assert.ok(await p.locator(`[data-timeline=${side}]`).isVisible());
        assert.ok(await p.locator(`[data-for=${side}]`).isVisible());
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
          `${side} overflow at ${width}`
        );
      }
      assert.match(await p.locator('[data-timeline=hiring]').textContent(), /36 hours after the brief is agreed/);
      assert.match(await p.locator('[data-timeline=looking]').textContent(), /30 to 45 minute/);
      assert.equal(await p.locator('.contact-email').getAttribute('href'), 'mailto:hello@tribera.ai');
      for (const summary of await p.locator('.faq summary').all()) {
        if (!(await summary.locator('..').evaluate((e) => e.open))) await summary.click();
        assert.ok(await summary.locator('..').evaluate((e) => e.open));
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
});
test('Contact exposes its fallback on token failure and preserves candidate upload through a frozen retry', async () => {
  const b = await chromium.launch();
  try {
    const p = await safe(b, { viewport: { width: 390, height: 1000 } });
    let failToken = true;
    await p.route('**/contact-form-v9?**', (r) =>
      failToken ? r.fulfill({ status: 503, json: { success: false } }) : r.fulfill({ json: token() })
    );
    const payloads = [];
    await p.route('**/contact-send-v9', (r) => {
      payloads.push(r.request().postData());
      return payloads.length === 1 ? r.abort('failed') : r.fulfill({ json: { success: true } });
    });
    await p.goto(`${base}/contact?side=looking&sector=ai-data&service=iaas`, { waitUntil: 'networkidle' });
    await p.locator('#ct-l-name').focus();
    await p.locator('[data-contact-status]').filter({ hasText: 'unavailable' }).waitFor();
    assert.ok(await p.locator('[data-contact-native]').isVisible());
    assert.match(await p.locator('[data-contact-native]').getAttribute('href'), /side=looking/);
    failToken = false;
    await p.locator('#ct-l-name').fill('Review Example');
    await p.locator('#ct-l-email').fill('review@example.com');
    await p.locator('#ct-l-cv').setInputFiles({
      name: 'example.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 mock CV for local testing'),
    });
    await p.locator('#ct-l-note').fill('A candidate enquiry for testing.');
    await p.locator('#ctForm [type=submit]').click();
    const retry = p.getByRole('button', { name: 'Retry same message', exact: true });
    await retry.waitFor();
    assert.ok(await p.locator('#ct-l-name').isDisabled());
    assert.equal(await p.locator('[data-contact-native]').isVisible(), false);
    await retry.click();
    await p.locator('[data-contact-status]').filter({ hasText: 'Message received' }).waitFor();
    assert.equal(payloads.length, 2);
    // Browser multipart boundaries can differ; every submitted field and file must stay unchanged.
    const normalize = (s) => s.replace(/------WebKitFormBoundary[^\r\n]+/g, 'BOUNDARY');
    assert.equal(normalize(payloads[0]), normalize(payloads[1]));
    for (const value of ['looking', 'ai-data', 'iaas', 'example.pdf', 'mock-contact-token', 'review@example.com'])
      assert.ok(payloads[1].includes(value));
    assert.equal(await p.locator('#ct-l-name').isDisabled(), false);
    assert.equal(await p.locator('.ct-file span').textContent(), 'Choose a file');
    assert.equal(await p.locator('[data-contact-native]').isVisible(), false);
  } finally {
    await b.close();
  }
});
