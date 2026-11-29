import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs';
const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const output = 'artifacts/home-hiring-dialog-2026-11-29';
fs.mkdirSync(output, { recursive: true });
test('home role CTAs open the shared hiring dialog on desktop and mobile with an honest native fallback', async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await page.goto(base);
      const triggers = page.locator('[data-hiring-open]');
      assert.equal(await triggers.count(), 4);
      assert.equal(await page.locator('[data-hiring-dialog]').count(), 1);
      assert.equal(await page.locator('[data-question-dialog]').count(), 1);
      for (let i = 0; i < 4; i++) {
        const trigger = triggers.nth(i);
        if (!(await trigger.isVisible())) continue;
        assert.match(await trigger.getAttribute('href'), /hiring-form/);
        await trigger.click();
        const dialog = page.locator('[data-hiring-dialog]');
        await dialog.waitFor({ state: 'visible' });
        assert.equal(await page.locator('#vh-role').evaluate((el) => el === document.activeElement), true);
        const box = await dialog.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= 900);
        await dialog.screenshot({ path: `${output}/hiring-${width}.png` });
        await page.keyboard.press('Escape');
        assert.equal(await dialog.isVisible(), false);
        assert.equal(await trigger.evaluate((el) => el === document.activeElement), true);
      }
      if (width === 390) {
        await page.locator('[data-v9-menu] summary').click();
        await triggers.nth(1).click();
        assert.equal(await page.locator('[data-v9-menu]').getAttribute('open'), null);
        await page.locator('[data-hiring-dialog] [data-inquiry-header] [data-inquiry-close]').click();
        assert.equal(
          await page.locator('[data-v9-menu] summary').evaluate((el) => el === document.activeElement),
          true
        );
      }
      await page.locator('[data-question-open]').click();
      assert.equal(await page.locator('[data-question-dialog]').isVisible(), true);
      await page.keyboard.press('Escape');
      await page.close();
    }
    const native = await browser.newPage({ javaScriptEnabled: false });
    await native.goto(base);
    await native.locator('.hero-c [data-hiring-open]').click();
    assert.match(native.url(), /hiring-form/);
    assert.equal(await native.locator('input[name=role]').isVisible(), true);
    assert.equal(await native.locator('input[name=request_token]').count(), 0);
    await native.close();
    const other = await browser.newPage();
    await other.goto(`${base}/services`);
    assert.equal(await other.locator('[data-hiring-dialog]').count(), 0);
    await other.close();
  } finally {
    await browser.close();
  }
});
test('hiring errors preserve fields; uncertain delivery retries the exact same request without duplication', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    let sends = 0;
    const payloads = [];
    await page.route('**/site-inquiry', async (route) => {
      sends++;
      payloads.push(route.request().postData());
      if (sends === 1)
        return route.fulfill({
          status: 400,
          json: { success: false, code: 'validation', message: 'Please check the role.', retryable: false },
        });
      if (sends === 2) return route.abort('failed');
      return route.fulfill({ json: { success: true } });
    });
    await page.goto(base);
    await page.locator('.hero-c [data-hiring-open]').click();
    const form = page.locator('[data-hiring-dialog] form'),
      submit = form.locator('[type=submit]'),
      status = form.locator('[data-inquiry-status]');
    await submit.click();
    assert.equal(sends, 0);
    await page.locator('#vh-role').fill('Backend engineer');
    await page.locator('#vh-company').fill('Example Co');
    await page.locator('#vh-name').fill('Asha Rao');
    await page.locator('#vh-email').fill('asha@example.com');
    await submit.click();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-hiring-dialog] [data-inquiry-status]').textContent === 'Please check the role.'
    );
    assert.equal(await page.locator('#vh-role').inputValue(), 'Backend engineer');
    assert.equal(await page.locator('#vh-role').isDisabled(), false);
    await submit.click();
    await page.waitForFunction(
      () => document.querySelector('[data-hiring-dialog] [type=submit]').textContent === 'Retry same request'
    );
    assert.equal(await page.locator('#vh-role').isDisabled(), true);
    await page.keyboard.press('Escape');
    await page.locator('.hero-c [data-hiring-open]').click();
    assert.equal(await submit.textContent(), 'Retry same request');
    await submit.click();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-hiring-dialog] [data-inquiry-status]')
        .textContent.includes('Your role has been sent')
    );
    assert.equal(sends, 3);
    // Multipart boundaries may change; all named values and the submission ID must stay identical.
    const values = (body) => [...body.matchAll(/name="([^"]+)"\r\n\r\n([^]*?)\r\n--/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(values(payloads[1]), values(payloads[2]));
    assert.ok(values(payloads[2]).some(([key, value]) => key === 'form_type' && value === 'sales'));
    assert.ok(values(payloads[2]).some(([key, value]) => key === 'form_intent' && value === 'start-role'));
    assert.ok(values(payloads[2]).some(([key, value]) => key === 'submission_id' && /^[a-f0-9-]{36}$/i.test(value)));
    assert.ok(!values(payloads[2]).some(([key]) => key === 'request_token' || key === 'side'));
    assert.equal(await form.locator('[data-inquiry-fields]').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.locator('.hero-c [data-hiring-open]').click();
    assert.equal(await page.locator('#vh-role').inputValue(), '');
    assert.equal(await page.locator('#vh-role').isDisabled(), false);
    assert.equal(await submit.textContent(), 'Send role');
    assert.equal(await status.textContent(), '');
  } finally {
    await browser.close();
  }
});
test('hiring popup is ready without v9 credentials; terminal delivery conflicts cannot start a new request', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    let credentials = 0,
      sends = 0;
    await page.route('**/contact-form-v9?**', (route) => {
      credentials++;
      return route.abort();
    });
    await page.route('**/site-inquiry', (route) => {
      sends++;
      return route.fulfill({
        status: 409,
        json: {
          success: false,
          code: 'conflict',
          retryable: false,
          message: 'Please email the team before submitting again.',
        },
      });
    });
    await page.goto(base);
    await page.locator('.hero-c [data-hiring-open]').click();
    assert.equal(await page.locator('[data-hiring-dialog] [data-inquiry-status]').textContent(), '');
    assert.equal(await page.locator('#vh-role').isEnabled(), true);
    await page.locator('#vh-role').fill('Backend engineer');
    await page.locator('#vh-company').fill('Example Co');
    await page.locator('#vh-name').fill('Asha Rao');
    await page.locator('#vh-email').fill('asha@example.com');
    await page.locator('[data-hiring-dialog] [type=submit]').click();
    await page.waitForFunction(() => document.querySelector('[data-hiring-dialog] [type=submit]').disabled);
    await page.waitForFunction(() =>
      document
        .querySelector('[data-hiring-dialog] [data-inquiry-status]')
        .textContent.includes('before submitting again')
    );
    assert.equal(sends, 1);
    assert.equal(credentials, 0);
    await page.keyboard.press('Escape');
    await page.locator('.hero-c [data-hiring-open]').click();
    assert.equal(await page.locator('#vh-role').inputValue(), 'Backend engineer');
    assert.equal(await page.locator('[data-hiring-dialog] [type=submit]').isDisabled(), true);
  } finally {
    await browser.close();
  }
});
