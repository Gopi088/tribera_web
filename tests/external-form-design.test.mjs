import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs';
const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const out = 'artifacts/forms-design-implementation-2026-11-29';
fs.mkdirSync(out, { recursive: true });
const token = () => ({
  success: true,
  request_token: 'mock-token',
  form_loaded_at: String(Date.now() - 3000),
  ready_at: Date.now() - 1,
  min_submit_ms: 0,
});
const cv = {
  name: 'resume.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'),
};
async function safePage(browser, width = 1440) {
  const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  return page;
}
test('external role design validates accessibly and shows the designed success only after delivery', async () => {
  const b = await chromium.launch();
  try {
    const p = await safePage(b);
    let sends = 0,
      resolve;
    const delivery = new Promise((r) => (resolve = r));
    await p.route('**/site-inquiry', async (r) => {
      sends++;
      await delivery;
      return r.fulfill({ json: { success: true } });
    });
    await p.goto(base);
    await p.locator('.hero-c [data-hiring-open]').click();
    const d = p.locator('[data-hiring-dialog]');
    await d.locator('[type=submit]').click();
    assert.equal(sends, 0);
    assert.equal(await d.locator('[aria-invalid=true]').count(), 4);
    assert.match(await d.locator('[data-inquiry-errors]').textContent(), /4 fields/);
    assert.equal(await p.locator('#vh-role').evaluate((e) => e === document.activeElement), true);
    await d.screenshot({ path: `${out}/role-errors.png` });
    for (const [id, value] of Object.entries({
      'vh-role': 'Backend Engineer',
      'vh-company': 'Example Co',
      'vh-name': 'Asha Rao',
      'vh-email': 'asha@example.com',
      'vh-phone': '+91 9000000000',
    }))
      await p.locator(`#${id}`).fill(value);
    await p.locator('#vh-role').focus();
    const focusStyle = await p.locator('#vh-role').evaluate((e) => {
      const s = getComputedStyle(e);
      return { background: s.backgroundColor, border: s.borderColor, outline: s.outlineWidth };
    });
    assert.deepEqual(focusStyle, { background: 'rgb(255, 255, 255)', border: 'rgb(87, 86, 91)', outline: '0px' });
    await d.locator('[type=submit]').hover();
    assert.equal(
      await d.locator('[type=submit]').evaluate((e) => getComputedStyle(e).backgroundColor),
      'rgb(184, 0, 6)'
    );
    await d.locator('[type=submit]').click();
    assert.equal(await d.locator('[type=submit]').textContent(), 'Sending…');
    assert.equal(await d.locator('[type=submit]').isDisabled(), true);
    assert.equal(await d.locator('[data-inquiry-success]').isVisible(), false);
    await d.screenshot({ path: `${out}/role-sending.png` });
    resolve();
    await d.locator('[data-inquiry-success]').waitFor({ state: 'visible' });
    assert.equal(sends, 1);
    assert.match(await d.locator('[data-inquiry-receipt]').textContent(), /Backend Engineer at Example Co/);
    assert.match(await d.locator('[data-inquiry-next]').textContent(), /asha@example.com.*30/);
    await d.screenshot({ path: `${out}/role-success.png` });
    await d.locator('[data-inquiry-another]').click();
    assert.equal(await p.locator('#vh-role').inputValue(), '');
    assert.equal(await p.locator('#vh-role').evaluate((e) => e === document.activeElement), true);
  } finally {
    await b.close();
  }
});
test('contact keeps both modes, context, validation, token flow and a frozen retry', async () => {
  const b = await chromium.launch();
  try {
    const p = await safePage(b);
    await p.route('**/contact-form-v9?**', (r) => r.fulfill({ json: token() }));
    let sends = 0;
    const payloads = [];
    await p.route('**/contact-send-v9', (r) => {
      payloads.push(r.request().postData());
      sends++;
      return sends === 1 ? r.abort('failed') : r.fulfill({ json: { success: true } });
    });
    await p.goto(`${base}/contact?sector=ai-data&service=perm`);
    const f = p.locator('#ctForm');
    await f.locator('[type=submit]').click();
    assert.equal(sends, 0);
    assert.equal(await f.locator('[aria-invalid=true]').count(), 3);
    await f.screenshot({ path: `${out}/contact-errors.png` });
    await p.locator('#ct-h-name').fill('Asha Rao');
    await p.locator('#ct-h-email').fill('asha@example.com');
    await p.locator('#ct-h-company').fill('Example Co');
    assert.equal(await p.locator('#ct-h-role').evaluate((e) => e.required), false);
    await f.locator('[type=submit]').click();
    await p.waitForFunction(() => document.querySelector('#ctForm [type=submit]').textContent === 'Retry same message');
    assert.equal(await p.locator('#ct-h-name').isDisabled(), true);
    await f.locator('[type=submit]').click();
    await p.waitForFunction(() =>
      document.querySelector('[data-contact-status]').textContent.includes('Message received')
    );
    assert.equal(sends, 2);
    assert.ok(payloads[1].includes('ai-data'));
    assert.ok(payloads[1].includes('perm'));
    await f.locator('input[name=side][value=looking]').hover();
    assert.equal(
      await f.locator('.tf-segments label:has(input[value=looking]) > span').evaluate((e) => getComputedStyle(e).color),
      'rgb(19, 19, 19)'
    );
    await f.locator('input[name=side][value=looking]').check();
    assert.equal(await f.locator('[data-for=hiring]').isVisible(), false);
    await f.locator('[type=submit]').click();
    assert.equal(await p.locator('#ct-l-cv').getAttribute('aria-invalid'), 'true');
    await f.screenshot({ path: `${out}/contact-looking.png` });
  } finally {
    await b.close();
  }
});
test('CV design preserves file selection, radio intent, phone and delivery/error states', async () => {
  const b = await chromium.launch();
  try {
    const p = await safePage(b, 390);
    let payload;
    await p.route('**/candidate-profile-v9', (r) => {
      payload = r.request().postData();
      return r.fulfill({ json: { success: true } });
    });
    await p.goto(`${base}/candidates`);
    const f = p.locator('[data-candidate-upload]');
    await f.locator('[type=submit]').click();
    assert.equal(await p.locator('#candidate-cv').getAttribute('aria-invalid'), 'true');
    await p
      .locator('#candidate-cv')
      .setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not a CV') });
    await f.locator('[type=submit]').click();
    assert.match(await f.locator('#candidate-cv-error').textContent(), /PDF or Word/);
    await f.screenshot({ path: `${out}/candidate-error-390.png` });
    await p.locator('#candidate-cv').setInputFiles(cv);
    await f.locator('input[value=open]').check();
    assert.equal(
      await f.locator('.tf-choice:has(input[value=open])').evaluate((e) => getComputedStyle(e).backgroundColor),
      'rgb(255, 255, 255)'
    );
    await p.locator('#candidate-phone').fill('+91 9000000000');
    await f.locator('[type=submit]').click();
    await p.waitForFunction(() =>
      document.querySelector('[data-upload-status]').textContent.includes('has been received')
    );
    assert.ok(payload.includes('resume.pdf'));
    assert.ok(payload.includes('open'));
    await f.screenshot({ path: `${out}/candidate-success-390.png` });
  } finally {
    await b.close();
  }
});
test('sample design retains credential preparation, field errors, confirmation and the faded preview', async () => {
  const b = await chromium.launch();
  try {
    const p = await safePage(b);
    await p.route('**/sample-form-v9?format=json', (r) => r.fulfill({ json: token() }));
    let sends = 0;
    await p.route('**/sample-request-v9', (r) => {
      sends++;
      return r.fulfill({ json: { success: true } });
    });
    await p.goto(`${base}/sample-write-up`);
    const f = p.locator('[data-sample-form]');
    await f.locator('[type=submit]').click();
    assert.equal(await f.locator('[aria-invalid=true]').count(), 3);
    assert.equal(sends, 0);
    await p.locator('#sample-name').fill('Asha Rao');
    await p.locator('#sample-company').fill('Example Co');
    await p.locator('#sample-email').fill('asha@example.com');
    await f.locator('[type=submit]').click();
    await p.locator('#swDone').waitFor({ state: 'visible' });
    assert.equal(sends, 1);
    assert.match(await p.locator('#swDone').textContent(), /Sample sent/);
    assert.equal(await p.locator('.sw-page img').count(), 1);
    assert.equal(await p.locator('[data-sample-expand]').count(), 0);
    await p.locator('.sw-side.tf').screenshot({ path: `${out}/sample-success.png` });
  } finally {
    await b.close();
  }
});
test('newsletter accepts note requests through the existing handler, with shared and inline forms', async () => {
  const b = await chromium.launch();
  try {
    for (const [route, width] of [
      ['/blog', 390],
      ['/blog/why-tech-hiring-really-takes-so-long', 390],
      ['/intelligence', 1920],
      ['/intelligence', 390],
    ]) {
      const p = await safePage(b, width);
      let sends = 0;
      await p.route('**/site-inquiry', (r) => {
        sends++;
        assert.ok(r.request().postData().includes('newsletter'));
        return r.fulfill({ json: { success: true } });
      });
      const response = await p.goto(`${base}${route}`);
      assert.equal(response.status(), 200);
      const f = p.locator('[data-newsletter-form]');
      if (route === '/intelligence') {
        const labelLines = await f.locator('[type=submit]').evaluate((button) => {
          const range = document.createRange();
          range.selectNodeContents(button);
          return range.getClientRects().length;
        });
        assert.equal(labelLines, 1, 'The newsletter action must stay on one line.');
      }
      await f.locator('[type=submit]').click();
      assert.equal(await f.locator('[name=email]').getAttribute('aria-invalid'), 'true');
      assert.equal(sends, 0);
      await f.locator('[name=email]').fill('asha@example.com');
      await f.locator('[type=submit]').click();
      await p.waitForFunction(() =>
        document.querySelector('[data-newsletter-status]').textContent.includes('Request received.')
      );
      assert.equal(sends, 1);
      assert.doesNotMatch(
        await p.locator('.tf-notification').textContent(),
        /Unsubscribe any time|One email a quarter|In preparation|when it’s ready/
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
});
