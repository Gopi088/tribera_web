import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Check names and configuration shape only; never log credentials or URLs.
export function checkProductionFormConfig(env = process.env) {
  assert.equal(env.FORM_RUNTIME, 'production', 'FORM_RUNTIME must be production in both build and function scopes');
  const required = ['RESEND_API_KEY', 'RESEND_FROM', 'CONTACT_HIRING_TO', 'CONTACT_LOOKING_TO', 'SAMPLE_LEADS_TO'];
  for (const name of required) assert.ok(env[name]?.trim(), `Missing production form setting: ${name}`);
  assert.ok(
    (env.FORM_REQUEST_TOKEN_SECRET || '').length >= 32,
    'FORM_REQUEST_TOKEN_SECRET must contain at least 32 characters'
  );
  for (const name of ['FORM_RATE_LIMIT_SHARED_URL', 'FORM_UPLOAD_SCAN_URL']) {
    let url;
    try {
      url = new URL(env[name]);
    } catch {
      /* Report the setting name only. */
    }
    assert.ok(
      url?.protocol === 'https:' && !url.username && !url.password,
      `${name} must be an HTTPS service URL without embedded credentials`
    );
  }
  assert.ok(
    !env.FORM_UPLOAD_SCAN_MODE || env.FORM_UPLOAD_SCAN_MODE === 'required',
    'Production FORM_UPLOAD_SCAN_MODE must be required'
  );
  for (const origin of (env.ALLOWED_FORM_ORIGINS || '').split(',').filter(Boolean)) {
    let url;
    try {
      url = new URL(origin.trim());
    } catch {
      /* Reject below without logging values. */
    }
    assert.ok(
      url?.protocol === 'https:' &&
        !url.hostname.includes('*') &&
        !url.username &&
        !url.password &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash,
      'ALLOWED_FORM_ORIGINS must contain exact HTTPS origins'
    );
  }
  for (const pattern of (env.ALLOWED_FORM_HOST_PATTERNS || '').split(',').filter(Boolean)) {
    const host = pattern.trim().toLowerCase();
    const wildcard = host.includes('*');
    assert.ok(
      !wildcard || host === '*.tribera.ai' || /^\*--(?:tribera|triberaai)\.netlify\.app$/.test(host),
      'ALLOWED_FORM_HOST_PATTERNS contains an overly broad wildcard'
    );
    assert.ok(
      wildcard || /^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/.test(host),
      'ALLOWED_FORM_HOST_PATTERNS must contain explicit hosts'
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production') {
    checkProductionFormConfig();
    console.log(
      'Production build settings verified. Function-scope settings and service health require hosted validation.'
    );
  }
}
