import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { handler as inquiry } from '../netlify/functions/site-inquiry.mjs';
import { handler as question } from '../netlify/functions/question-form.mjs';
import { resetRateLimitStore } from '../netlify/functions/_lib/request-guards.mjs';
import { createMultipartEvent, withEnv, withMockedFetch } from './netlify-function-test-utils.mjs';

const headers = { origin: 'http://localhost:3000', host: 'localhost:3000', 'x-forwarded-for': '203.0.113.89' };
const valid = {
  form_type: 'question',
  name: 'Asha Rao',
  email: 'asha@example.com',
  message: 'How does assessment work?',
};
beforeEach(() => resetRateLimitStore());

test('question fallback issues a fresh native form without hiring or candidate requirements', async () => {
  const result = await question({ httpMethod: 'GET', headers });
  assert.equal(result.statusCode, 200);
  assert.match(result.headers['Content-Type'], /text\/html/);
  assert.match(result.body, /Ask us anything/);
  assert.match(result.body, /name="form_loaded_at" value="\d+"/);
  assert.doesNotMatch(result.body, /type="file"|name="role"|name="company"/);
});

test('question delivery uses the contact inbox, correct reply-to, and escaped email content', async () => {
  await withEnv({ RESEND_API_KEY: 'test_key', RESEND_FROM: 'Tribera <no-reply@example.com>' }, async () => {
    await withMockedFetch(async (calls) => {
      const event = await createMultipartEvent({
        fields: { ...valid, message: '<script>alert(1)</script>\nSecond line' },
        headers,
      });
      const result = await inquiry(event);
      assert.equal(result.statusCode, 200);
      assert.equal(calls.length, 1);
      assert.deepEqual(calls[0].json.to, [process.env.CONTACT_TO || 'hello@tribera.ai']);
      assert.equal(calls[0].json.reply_to, valid.email);
      assert.equal(calls[0].json.subject, 'Website question: Asha Rao');
      assert.match(calls[0].json.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;\r?<br \/>Second line/);
      assert.doesNotMatch(calls[0].json.html, /<script>/);
    });
  });
});

test('question fields are validated before any email delivery', async () => {
  for (const fields of [
    { ...valid, message: ' ' },
    { ...valid, email: 'not-email' },
    { ...valid, message: 'x'.repeat(4001) },
  ]) {
    resetRateLimitStore();
    await withMockedFetch(async (calls) => {
      const result = await inquiry(await createMultipartEvent({ fields, headers }));
      assert.equal(result.statusCode, 400);
      assert.equal(calls.length, 0);
    });
  }
});

test('question fallback preserves submitted text on validation errors and escapes it', async () => {
  await withMockedFetch(async (calls) => {
    const result = await question(
      await createMultipartEvent({
        fields: { ...valid, email: 'invalid', message: '<b>Question</b>' },
        headers: { ...headers, accept: 'text/html' },
      })
    );
    assert.equal(result.statusCode, 400);
    assert.match(result.headers['Content-Type'], /text\/html/);
    assert.match(result.body, /Please enter a valid email address/);
    assert.match(result.body, /&lt;b&gt;Question&lt;\/b&gt;/);
    assert.equal(calls.length, 0);
  });
});

test('native question success is a readable confirmation, while enhanced requests get JSON', async () => {
  await withEnv({ RESEND_API_KEY: 'test_key', RESEND_FROM: 'Tribera <no-reply@example.com>' }, async () => {
    await withMockedFetch(async (calls) => {
      for (const accept of ['text/html', 'application/json']) {
        const result = await question(await createMultipartEvent({ fields: valid, headers: { ...headers, accept } }));
        assert.equal(result.statusCode, 200);
        if (accept === 'text/html') assert.match(result.body, /<h1>Question sent<\/h1>/);
        else assert.deepEqual(JSON.parse(result.body), { success: true });
      }
      assert.equal(calls.length, 2);
    });
  });
});
