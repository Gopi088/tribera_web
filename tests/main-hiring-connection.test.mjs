import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { handler as inquiry } from '../netlify/functions/site-inquiry.mjs';
import { handler as native } from '../netlify/functions/hiring-form.mjs';
import { resetRateLimitStore } from '../netlify/functions/_lib/request-guards.mjs';
import { createMultipartEvent, withEnv, withMockedFetch } from './netlify-function-test-utils.mjs';
const headers = { origin: 'http://localhost:3000', host: 'localhost:3000' };
const valid = {
  form_type: 'sales',
  form_intent: 'start-role',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'Backend <engineer>',
  company: 'Example & Co',
  message: 'Payments team',
  submission_id: randomUUID(),
};
const env = {
  RESEND_API_KEY: 'test',
  RESEND_FROM: 'test@example.com',
  // Explicitly absent: the production flow must not depend on the v9-only configuration.
  FORM_REQUEST_TOKEN_SECRET: '',
  CONTACT_HIRING_TO: '',
  CONTACT_LOOKING_TO: '',
};
test.beforeEach(resetRateLimitStore);
test('main sales flow delivers role, company and reply-to without v9 configuration', async () => {
  await withEnv(env, () =>
    withMockedFetch(async (calls) => {
      const result = await inquiry(await createMultipartEvent({ fields: valid, headers }));
      assert.equal(result.statusCode, 200);
      assert.equal(calls.length, 1);
      assert.deepEqual(calls[0].json.to, [process.env.SALES_TO || 'sales@tribera.ai']);
      assert.equal(calls[0].json.reply_to, valid.email);
      assert.match(calls[0].json.text, /Role: Backend <engineer>/);
      assert.match(calls[0].json.html, /Backend &lt;engineer&gt;/);
      assert.match(calls[0].json.html, /Example &amp; Co/);
      assert.equal(calls[0].options.headers['Idempotency-Key'], `site-inquiry/sales/${valid.submission_id}`);
    })
  );
});
test('legacy main sales/demo contracts still work with just name/email and without submission IDs', async () => {
  await withEnv(env, () =>
    withMockedFetch(async (calls) => {
      for (const form_type of ['sales', 'demo']) {
        const result = await inquiry(
          await createMultipartEvent({ fields: { form_type, name: valid.name, email: valid.email }, headers })
        );
        assert.equal(result.statusCode, 200);
      }
      assert.equal(calls.length, 2);
      for (const c of calls) assert.equal(c.options.headers['Idempotency-Key'], undefined);
    })
  );
});
test('new role fields, length limits, ID, timing and origin validate before delivery', async () => {
  const cases = [
    { ...valid, role: '' },
    { ...valid, company: '' },
    { ...valid, role: 'x'.repeat(201) },
    { ...valid, company: 'x'.repeat(121) },
    { ...valid, name: 'x'.repeat(121) },
    { ...valid, message: 'x'.repeat(4001) },
    { ...valid, submission_id: 'bad-id' },
    { ...valid, email: 'invalid' },
    { ...valid, form_loaded_at: '' },
  ];
  await withMockedFetch(async (calls) => {
    for (const fields of cases) {
      resetRateLimitStore();
      assert.equal((await inquiry(await createMultipartEvent({ fields, headers }))).statusCode, 400);
    }
    resetRateLimitStore();
    assert.equal(
      (
        await inquiry(
          await createMultipartEvent({ fields: valid, headers: { ...headers, origin: 'https://evil.example' } })
        )
      ).statusCode,
      400
    );
    assert.equal(calls.length, 0);
  });
});
test('accepted but lost response retries with identical provider key and body, with one simulated delivery', async () => {
  await withEnv(env, async () => {
    const original = global.fetch;
    const seen = new Map();
    let deliveries = 0;
    global.fetch = async (url, options) => {
      assert.equal(url, 'https://api.resend.com/emails');
      const key = options.headers['Idempotency-Key'];
      if (!seen.has(key)) {
        seen.set(key, options.body);
        deliveries++;
        throw new TypeError('accepted response lost');
      }
      assert.equal(options.body, seen.get(key));
      return Response.json({ id: 'same-email' });
    };
    try {
      const event = await createMultipartEvent({ fields: valid, headers });
      assert.equal((await inquiry(event)).statusCode, 500);
      assert.equal((await inquiry(event)).statusCode, 200);
      assert.equal(deliveries, 1);
    } finally {
      global.fetch = original;
    }
  });
});
test('provider retry conflicts are terminal and never claim delivery', async () => {
  await withEnv(env, async () => {
    const original = global.fetch;
    global.fetch = async () => Response.json({ message: 'conflicting request' }, { status: 409 });
    try {
      const result = await inquiry(await createMultipartEvent({ fields: valid, headers }));
      assert.equal(result.statusCode, 409);
      assert.equal(JSON.parse(result.body).retryable, false);
    } finally {
      global.fetch = original;
    }
  });
});
test('native hiring GET works without v9 configuration and native POST uses the same main pipeline', async () => {
  await withEnv(env, () =>
    withMockedFetch(async (calls) => {
      const get = await native({ httpMethod: 'GET', headers });
      assert.equal(get.statusCode, 200);
      assert.match(get.headers['Cache-Control'], /no-store/);
      assert.match(get.body, /name="role"/);
      assert.match(get.body, /name="form_type" value="sales"/);
      assert.doesNotMatch(get.body, /request_token/);
      const post = await native(
        await createMultipartEvent({ fields: valid, headers: { ...headers, accept: 'text/html' } })
      );
      assert.equal(post.statusCode, 200);
      assert.match(post.body, /<h1>Role sent<\/h1>/);
      assert.equal(calls.length, 1);
    })
  );
});
test('native uncertain responses retain the same ID, timestamp and read-only payload', async () => {
  await withEnv(env, async () => {
    const original = global.fetch;
    global.fetch = async () => {
      throw new TypeError('lost');
    };
    try {
      const event = await createMultipartEvent({
        fields: { ...valid, form_loaded_at: String(Date.now() - 3000) },
        headers: { ...headers, accept: 'text/html' },
      });
      const result = await native(event);
      assert.equal(result.statusCode, 500);
      assert.match(result.body, new RegExp(`value="${valid.submission_id}"`));
      assert.match(result.body, /readonly/);
      assert.match(result.body, /Retry same request/);
    } finally {
      global.fetch = original;
    }
  });
});

test('the configured main-branch SALES_TO recipient is honored', async () => {
  await withEnv({ ...env, SALES_TO: 'production-hiring@example.com' }, async () => {
    // Main captures recipient settings at module load, just as the deployed function does.
    const { handler } = await import('../netlify/functions/site-inquiry.mjs?configured-sales-recipient');
    await withMockedFetch(async (calls) => {
      const result = await handler(await createMultipartEvent({ fields: valid, headers }));
      assert.equal(result.statusCode, 200);
      assert.deepEqual(calls[0].json.to, ['production-hiring@example.com']);
    });
  });
});
