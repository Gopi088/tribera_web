import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const out = 'artifacts/sample-cta-review-2026-11-30';
fs.mkdirSync(out, { recursive: true });
const credentials = () => ({
  success: true,
  request_token: 'visual-test-token',
  form_loaded_at: String(Date.now() - 3000),
  ready_at: Date.now() - 1,
});

test('shortlist sample CTA opens the PDF request popup, validates and preserves confirmed delivery on reopen', async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      let sends = 0;
      await page.route('**/.netlify/functions/sample-form-v9?format=json', (r) => r.fulfill({ json: credentials() }));
      await page.route('**/.netlify/functions/sample-request-v9', async (r) => {
        sends++;
        assert.match(r.request().postData(), /visual-test-token/);
        return r.fulfill({ json: { success: true } });
      });
      await page.goto(base);
      const opener = page.locator('.hc-sample');
      await opener.click();
      const dialog = page.locator('[data-sample-dialog]');
      await dialog.waitFor({ state: 'visible' });
      assert.equal(new URL(page.url()).pathname, '/');
      assert.equal(await page.locator('dialog[open]').count(), 1);
      assert.equal(
        await dialog.locator('[data-sample-form]').getAttribute('action'),
        '/.netlify/functions/sample-request-v9'
      );
      assert.equal(await dialog.locator('input[name=name]').evaluate((e) => e === document.activeElement), true);
      await page.screenshot({ path: `${out}/sample-dialog-${width}.png` });
      await dialog.locator('[type=submit]').click();
      assert.equal(sends, 0);
      assert.equal(await dialog.locator('[aria-invalid=true]').count(), 3);
      await dialog.locator('[name=name]').fill('Asha Rao');
      await dialog.locator('[name=company]').fill('Example Co');
      await dialog.locator('[name=email]').fill('asha@example.com');
      await dialog.locator('[type=submit]').click();
      await dialog.locator('#swDone').waitFor({ state: 'visible' });
      assert.equal(sends, 1);
      await dialog.locator('[data-sample-close]').click();
      assert.equal(await opener.evaluate((e) => e === document.activeElement), true);
      await opener.click();
      await dialog.locator('#swDone').waitFor({ state: 'visible' });
      assert.equal(sends, 1);
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await page.locator('html').evaluate((e) => e.style.overflow), '');
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('sample preview remains the usable destination without JavaScript', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.goto(base);
    await page.locator('.hc-sample').click();
    assert.equal(new URL(page.url()).pathname.replace(/\/$/, ''), '/sample-write-up');
    await page.locator('[data-sample-form]').waitFor({ state: 'visible' });
    assert.equal(await page.locator('.sw-native a').getAttribute('href'), '/.netlify/functions/sample-form-v9');
  } finally {
    await browser.close();
  }
});

test('closing an uncertain PDF request preserves its identity and payload for a safe retry', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route('**/.netlify/functions/sample-form-v9?format=json', (r) => r.fulfill({ json: credentials() }));
    const payloads = [];
    await page.route('**/.netlify/functions/sample-request-v9', async (r) => {
      payloads.push(r.request().postData());
      if (payloads.length === 1) return r.abort('failed');
      return r.fulfill({ json: { success: true } });
    });
    await page.goto(base);
    await page.locator('.hc-sample').click();
    const dialog = page.locator('[data-sample-dialog]');
    await dialog.locator('[name=name]').fill('Asha Rao');
    await dialog.locator('[name=company]').fill('Example Co');
    await dialog.locator('[name=email]').fill('asha@example.com');
    await dialog.locator('[type=submit]').click();
    await page.getByRole('button', { name: 'Retry request', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.hc-sample').click();
    assert.equal(await dialog.locator('[name=email]').inputValue(), 'asha@example.com');
    assert.equal(await dialog.locator('[name=email]').getAttribute('readonly'), '');
    await page.getByRole('button', { name: 'Retry request', exact: true }).click();
    await dialog.locator('#swDone').waitFor({ state: 'visible' });
    assert.equal(payloads.length, 2);
    // Multipart boundaries differ, but all original field values and credentials must match.
    const fields = (body) =>
      [...body.matchAll(/name="([^"]+)"\r\n\r\n([^\r]*)/g)].map(([, name, value]) => [name, value]);
    assert.deepEqual(fields(payloads[0]), fields(payloads[1]));
  } finally {
    await browser.close();
  }
});
