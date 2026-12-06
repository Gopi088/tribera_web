import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import fs from 'node:fs';

const base = process.env.TEST_BASE_URL || 'http://localhost:8888';
const out = process.env.NEWSLETTER_REVIEW_OUT;
const friendly = 'We couldn’t confirm your request.';
const cases = [
  { name: 'html503', status: 503, body: '<html>Service unavailable</html>', retry: true },
  { name: 'empty409', status: 409, body: '', terminal: true },
  { name: 'json409', status: 409, json: { success: false, message: 'Request conflict.' }, terminal: true },
  { name: 'empty400', status: 400, body: '', editable: true },
  { name: 'html429', status: 429, body: '<html>Too many requests</html>', editable: true },
  {
    name: 'json400',
    status: 400,
    json: { success: false, message: 'Check your email.' },
    editable: true,
    message: 'Check your email.',
  },
  {
    name: 'json429',
    status: 429,
    json: { success: false, message: 'Please wait a moment.' },
    editable: true,
    message: 'Please wait a moment.',
  },
  { name: 'html200', status: 200, body: '<html>Unexpected response</html>', retry: true },
  { name: 'null200', status: 200, json: null, retry: true },
  {
    name: 'objectMessage503',
    status: 503,
    json: { success: false, message: { detail: 'not display copy' } },
    retry: true,
  },
  {
    name: 'json503',
    status: 503,
    json: { success: false, message: 'Service temporarily unavailable.' },
    retry: true,
    message: 'Service temporarily unavailable.',
  },
  { name: 'network', retry: true },
  { name: 'success', status: 200, json: { success: true }, success: true },
];
const submissionId = (body) => body.match(/name="submission_id"\r?\n\r?\n([^\r\n]+)/)?.[1];

test(
  'Newsletter handles unreadable responses and preserves retry identity and terminal states',
  { timeout: 120000 },
  async () => {
    const browser = await chromium.launch();
    const checks = [];
    if (out) fs.mkdirSync(out, { recursive: true });
    try {
      for (const width of [1440, 390]) {
        for (const entry of cases) {
          const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
          const requests = [];
          await page.route('**/.netlify/functions/site-inquiry', async (route) => {
            requests.push(route.request().postData() || '');
            if (requests.length > 1)
              return route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' });
            if (entry.name === 'network') return route.abort('failed');
            const json = Object.hasOwn(entry, 'json');
            return route.fulfill({
              status: entry.status,
              contentType: json ? 'application/json' : 'text/html',
              body: json ? JSON.stringify(entry.json) : entry.body,
            });
          });
          await page.goto(base + '/intelligence', { waitUntil: 'networkidle' });
          const form = page.locator('[data-newsletter-form]').first();
          const email = form.locator('[name=email]');
          const button = form.locator('[type=submit]');
          const status = page.locator('[data-newsletter-status]').first();
          await form.scrollIntoViewIfNeeded();
          await email.fill('review@example.com');
          await button.click();
          await page.waitForFunction(() => {
            const form = document.querySelector('[data-newsletter-form]');
            return (
              !form?.hasAttribute('aria-busy') && document.querySelector('[data-newsletter-status]')?.textContent.trim()
            );
          });
          assert.equal(requests.length, 1);
          const message = await status.innerText();
          const label = await button.innerText();
          const disabled = await button.isDisabled();
          if (entry.success) {
            assert.equal(await form.evaluate((e) => e.hidden), true);
            assert.equal(message, 'Request received. We’ll send the note to your email.');
          } else {
            assert.equal(
              await form.evaluate((e) => e.hidden),
              false,
              'Never report success for an unreadable response'
            );
            assert.doesNotMatch(message, /Unexpected|SyntaxError|JSON|\[object Object\]/);
            if (entry.terminal) {
              assert.equal(message, friendly + ' Please email hello@tribera.ai.');
              assert.equal(disabled, true);
              assert.equal(label, 'Send me the note');
              await form.evaluate((e) => e.requestSubmit());
              await page.waitForTimeout(100);
              assert.equal(requests.length, 1, 'A terminal error must not submit again');
            } else {
              assert.ok(message.startsWith(entry.message || friendly));
              assert.equal(disabled, false);
              assert.equal(label, entry.retry ? 'Retry request' : 'Send me the note');
              assert.equal(await email.evaluate((e) => e.readOnly), Boolean(entry.retry));
            }
            if (out && ['html503', 'empty409'].includes(entry.name)) {
              await page.addStyleTag({ content: '.v9-nav,.v9-skip{visibility:hidden!important}' });
              await form.locator('..').screenshot({ path: `${out}/${entry.name}-after-${width}.png` });
            }
            if (entry.retry) {
              await button.click();
              await page.waitForFunction(() => document.querySelector('[data-newsletter-form]')?.hidden === true);
              assert.equal(requests.length, 2);
              assert.ok(submissionId(requests[0]));
              assert.equal(submissionId(requests[0]), submissionId(requests[1]), 'Retry must keep the submission ID');
              assert.equal(await status.innerText(), 'Request received. We’ll send the note to your email.');
            }
          }
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          checks.push({ case: entry.name, width, message, label, disabled, requests: requests.length, passed: true });
          await page.close();
        }
      }
      if (out) fs.writeFileSync(`${out}/after-checks.json`, JSON.stringify(checks, null, 2) + '\n');
      console.log(`${checks.length} mocked response/viewport checks passed; no emails sent`);
    } finally {
      await browser.close();
    }
  }
);
