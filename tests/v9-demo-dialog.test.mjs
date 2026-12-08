import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import { handler as native } from '../netlify/functions/demo-form.mjs';
import { createMultipartEvent, withEnv, withMockedFetch } from './netlify-function-test-utils.mjs';
import { resetRateLimitStore } from '../netlify/functions/_lib/request-guards.mjs';

test('walkthrough opens a distinct demo form, validates and confirms only mocked delivery', async () => {
  const b = await chromium.launch();
  const out = 'artifacts/demo-form-2026-11-29';
  fs.mkdirSync(out, { recursive: true });
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      let sends = 0;
      await p.route(/https:\/\/(?:[^/]+\.)?(?:googletagmanager|google-analytics|analytics\.google)\.com\//, (r) =>
        r.fulfill({ status: 200, body: '', contentType: 'application/javascript' })
      );
      await p.route('**/site-inquiry', async (r) => {
        assert.equal(r.request().method(), 'POST');
        const data = r.request().postData();
        assert.match(data, /name="form_type"\r\n\r\ndemo/);
        assert.doesNotMatch(data, /name="form_intent"/);
        assert.match(data, /asha@example.com/);
        sends++;
        await r.fulfill({ json: { success: true } });
      });
      await p.goto('http://localhost:8888');
      const trigger = p.locator('[data-demo-open]');
      assert.equal(await trigger.getAttribute('href'), '/.netlify/functions/demo-form');
      await trigger.click();
      const d = p.locator('[data-demo-dialog]');
      assert.equal(await d.isVisible(), true);
      assert.equal(await p.locator('[data-hiring-dialog]').isVisible(), false);
      assert.equal(await p.locator('[data-question-dialog]').isVisible(), false);
      assert.equal(await d.locator('[name="role"]').count(), 0);
      await d.locator('[type="submit"]').click();
      assert.equal(sends, 0);
      assert.equal(await d.locator('[aria-invalid=true]').count(), 2);
      await p.locator('#vd-name').fill('Asha Rao');
      await p.locator('#vd-email').fill('asha@example.com');
      await p.locator('#vd-company').fill('Example Co');
      await d.screenshot({ path: `${out}/demo-${width}.png` });
      await d.locator('[type="submit"]').click();
      await d.locator('[data-inquiry-success]').waitFor({ state: 'visible' });
      assert.equal(sends, 1);
      assert.match(await d.locator('[data-inquiry-receipt]').textContent(), /walkthrough request/);
      assert.match(await d.locator('[data-inquiry-next]').textContent(), /arrange your walkthrough/);
      await p.keyboard.press('Escape');
      assert.equal(await trigger.evaluate((e) => e === document.activeElement), true);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await p.close();
    }
  } finally {
    await b.close();
  }
});

test('native demo fallback uses the demo contract and sales recipient without role requirements', async () => {
  resetRateLimitStore();
  const get = await native({ httpMethod: 'GET', headers: {} });
  assert.equal(get.statusCode, 200);
  assert.match(get.body, /Book a walkthrough/);
  assert.match(get.body, /name="form_type" value="demo"/);
  assert.doesNotMatch(get.body, /name="role"/);
  await withEnv({ RESEND_API_KEY: 'test', RESEND_FROM: 'test@example.com' }, () =>
    withMockedFetch(async (calls) => {
      const event = await createMultipartEvent({
        fields: { form_type: 'demo', name: 'Asha Rao', email: 'asha@example.com' },
        headers: { origin: 'http://localhost:3000', host: 'localhost:3000', accept: 'text/html' },
      });
      const result = await native(event);
      assert.equal(result.statusCode, 200);
      assert.match(result.body, /Walkthrough request received/);
      assert.equal(calls.length, 1);
      assert.match(calls[0].json.subject, /Walkthrough request/);
      assert.deepEqual(calls[0].json.to, [process.env.SALES_TO || 'sales@tribera.ai']);
    })
  );
});
