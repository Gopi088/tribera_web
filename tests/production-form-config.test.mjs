import test from 'node:test';
import assert from 'node:assert/strict';
import { checkProductionFormConfig } from '../scripts/check-production-form-config.mjs';

const valid = {
  FORM_RUNTIME: 'production',
  RESEND_API_KEY: 'test-key',
  RESEND_FROM: 'forms@example.com',
  CONTACT_HIRING_TO: 'hiring@example.com',
  CONTACT_LOOKING_TO: 'careers@example.com',
  SAMPLE_LEADS_TO: 'samples@example.com',
  FORM_REQUEST_TOKEN_SECRET: 'x'.repeat(32),
  FORM_UPLOAD_SCAN_URL: 'https://scanner.example/scan',
  FORM_RATE_LIMIT_SHARED_URL: 'https://limiter.example/check',
  FORM_UPLOAD_SCAN_MODE: 'required',
};
test('production deployment requires all form dependencies without leaking their values', () => {
  checkProductionFormConfig(valid);
  for (const name of Object.keys(valid).filter((name) => name !== 'FORM_UPLOAD_SCAN_MODE')) {
    assert.throws(
      () => checkProductionFormConfig({ ...valid, [name]: '' }),
      (error) => {
        assert.match(error.message, new RegExp(name));
        assert.ok(!error.message.includes('test-key'));
        return true;
      }
    );
  }
  for (const url of ['http://scanner.example', 'https://user:secret@scanner.example']) {
    assert.throws(() => checkProductionFormConfig({ ...valid, FORM_UPLOAD_SCAN_URL: url }));
  }
  assert.throws(() => checkProductionFormConfig({ ...valid, FORM_UPLOAD_SCAN_MODE: 'off' }));
  for (const pattern of ['*', '.app', '*.netlify.app']) {
    assert.throws(() => checkProductionFormConfig({ ...valid, ALLOWED_FORM_HOST_PATTERNS: pattern }));
  }
  assert.throws(() => checkProductionFormConfig({ ...valid, ALLOWED_FORM_ORIGINS: 'https://*.example.com' }));
  checkProductionFormConfig({ ...valid, ALLOWED_FORM_HOST_PATTERNS: '*.tribera.ai,*--triberaai.netlify.app' });
});
