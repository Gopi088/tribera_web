import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const output = 'artifacts/question-dialog-2026-11-29';
fs.mkdirSync(output, { recursive: true });

test('question dialog opens from FAQ links, preserves drafts, closes accessibly and fits mobile', async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      await page.goto(base);
      const trigger = page.locator('[data-question-open]').first();
      const dialog = page.locator('[data-question-dialog]');
      assert.equal(await dialog.isVisible(), false);
      await trigger.click();
      await dialog.waitFor({ state: 'visible' });
      assert.equal(await page.locator('#vq-message').evaluate((e) => e === document.activeElement), true);
      assert.equal(await page.locator('html').evaluate((e) => e.style.overflow), 'hidden');
      await page.locator('#vq-message').fill('A question I am still writing');
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await trigger.evaluate((e) => e === document.activeElement), true);
      assert.equal(await page.locator('html').evaluate((e) => e.style.overflow), '');
      await trigger.click();
      assert.equal(await page.locator('#vq-message').inputValue(), 'A question I am still writing');
      const box = await dialog.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= 1000);
      await dialog.screenshot({ path: `${output}/dialog-${width}.png` });
      await page.mouse.click(2, 2);
      assert.equal(await dialog.isVisible(), false);
      await trigger.click();
      await page.locator('[data-question-close]').click();
      assert.equal(await dialog.isVisible(), false);
      await page.close();
    }
    for (const route of ['/services', '/candidates', '/industries/banking-financial-services']) {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      await page.goto(`${base}${route}`);
      await page.locator('[data-question-open]').first().click();
      assert.equal(await page.locator('[data-question-dialog]').isVisible(), true);
      await page.close();
    }
    const native = await browser.newPage({ javaScriptEnabled: false });
    await native.goto(base);
    await native.locator('[data-question-open]').first().click();
    assert.match(native.url(), /\.netlify\/functions\/question-form/);
    assert.equal(await native.getByRole('heading', { name: 'Ask us anything' }).isVisible(), true);
    assert.equal(await native.locator('textarea[name="message"]').isVisible(), true);
    await native.close();
  } finally {
    await browser.close();
  }
});

test('question submission validates, preserves errors, prevents duplicate sends and confirms mocked delivery', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    let sends = 0;
    let release;
    const delivery = new Promise((resolve) => (release = resolve));
    await page.route('**/.netlify/functions/question-form', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'text/html', body: '<form></form>' });
        return;
      }
      assert.equal(route.request().method(), 'POST');
      sends++;
      if (sends === 1) {
        await route.fulfill({ status: 400, json: { success: false, message: 'Please check your question.' } });
        return;
      }
      assert.match(route.request().postData(), /How do assessments work\?/);
      assert.match(route.request().postData(), /name="form_type"\r\n\r\nquestion/);
      await delivery;
      await route.fulfill({ status: 200, json: { success: true } });
    });
    await page.goto(base);
    await page.locator('[data-question-open]').first().click();
    await page.locator('[data-question-form] .vq-send').click();
    assert.equal(sends, 0, 'Invalid empty form must not submit');
    await page.locator('#vq-name').fill('Asha Rao');
    await page.locator('#vq-email').fill('asha@example.com');
    await page.locator('#vq-message').fill('How do assessments work?');
    await page
      .locator('[data-question-form] [name="form_loaded_at"]')
      .evaluate((e) => (e.value = String(Date.now() - 3000)));
    await page.locator('[data-question-form] .vq-send').click();
    await page.waitForFunction(
      () => document.querySelector('[data-question-status]').textContent === 'Please check your question.'
    );
    assert.equal(await page.locator('#vq-message').inputValue(), 'How do assessments work?');
    await page.locator('[data-question-form] .vq-send').click();
    await page.waitForFunction(
      () => document.querySelector('[data-question-form]').getAttribute('aria-busy') === 'true'
    );
    await page.locator('[data-question-form]').evaluate((e) => e.requestSubmit());
    await page.waitForTimeout(100);
    assert.equal(sends, 2, 'Busy form must not send a duplicate');
    release();
    await page.waitForFunction(() =>
      document.querySelector('[data-question-status]').textContent.includes('Your question has been sent.')
    );
    assert.equal(await page.locator('[data-question-fields]').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.locator('[data-question-open]').first().click();
    assert.equal(await page.locator('#vq-message').inputValue(), '');
    assert.equal(await page.locator('[data-question-fields]').isVisible(), true);
    await page.close();
  } finally {
    await browser.close();
  }
});
