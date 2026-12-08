import { randomUUID } from 'node:crypto';
import { handler as sendInquiry } from '../site-inquiry.mjs';
import { escapeHtml, parseMultipartForm } from './form-utils.mjs';

const page = (kind, { sent = false, message = '', fields = {}, uncertain = false, terminal = false } = {}) => {
  const hiring = kind === 'hiring';
  const demo = kind === 'demo';
  const item = hiring ? 'role' : demo ? 'walkthrough request' : 'question';
  const title = hiring ? 'Start with one role' : demo ? 'Book a walkthrough' : 'Ask us anything';
  const value = (name, limit) => escapeHtml(String(fields[name] || '').slice(0, limit));
  const input = (name, label, limit, type = 'text', required = true) =>
    `<label class="field">${label}<input name="${name}" type="${type}" maxlength="${limit}" value="${value(name, limit)}" autocomplete="${name === 'name' ? 'name' : name === 'email' ? 'email' : name === 'company' ? 'organization' : 'off'}" ${required ? 'required' : ''} ${uncertain ? 'readonly' : ''}></label>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Tribera</title><meta name="robots" content="noindex">
<style>
@font-face{font-family:InterTight;src:url('/fonts/v9/inter-tight-normal-latin-603db177.woff2')}@font-face{font-family:Fraunces;src:url('/fonts/v9/fraunces-normal-latin-6a837066.woff2')}
*{box-sizing:border-box}body{margin:0;padding:24px 16px;background:#f1eee7;color:#131313;font:16px/1.4 InterTight,Arial,sans-serif}main{max-width:520px;margin:5vh auto;padding:28px;background:white;border:1px solid #ddd;border-radius:16px}h1{font:500 32px/1.1 Fraunces,Georgia,serif;margin:0 0 24px}form{display:grid;gap:12px}.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}.field{display:grid;gap:4px;padding:10px 14px;border:1px solid #e4e2df;border-radius:8px;background:#fcfbfa;font-size:13px;color:#68655f}.field:focus-within{border-color:#57565b}input,textarea{width:100%;min-width:0;border:0;padding:0;background:transparent;font:400 16px/1.4 InterTight,Arial,sans-serif;color:#131313}input{height:24px}textarea{min-height:88px;resize:vertical}.question{gap:8px;padding-block:12px}input:focus,textarea:focus{outline:0}.actions{display:flex;align-items:center;justify-content:flex-end;gap:16px;border-top:1px solid #ededeb;padding-top:20px;margin-top:4px}button{border:0;border-radius:30px;background:#da0007;color:white;padding:12px 24px;font:600 16px/1.4 InterTight,Arial,sans-serif;cursor:pointer}a{color:inherit;text-underline-offset:3px}.trap{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}[role=alert]{color:#a00}:is(a,button):focus-visible{outline:2px solid #131313;outline-offset:3px}.return{display:inline-block;margin-top:20px;font-size:13px}@media(max-width:480px){main{padding:20px}.row{grid-template-columns:1fr}.actions{flex-direction:column-reverse;align-items:stretch}.email{text-align:center}}
</style></head><body><main><h1>${sent ? (hiring ? 'Role sent' : demo ? 'Walkthrough request received' : 'Question sent') : title}</h1>
${
  sent
    ? `<p>Your ${item} has been sent. We’ll reply by email within 4 hours.</p>`
    : `${message ? `<p role="alert">${escapeHtml(message)}${uncertain ? ' Retry the same request to confirm delivery.' : ''}</p>` : ''}
${
  terminal
    ? ''
    : `<form action="/.netlify/functions/${kind}-form" method="post" enctype="multipart/form-data">
<input type="hidden" name="form_type" value="${hiring ? 'sales' : demo ? 'demo' : 'question'}">${hiring ? '<input type="hidden" name="form_intent" value="start-role">' : ''}<input type="hidden" name="submission_id" value="${value('submission_id', 36) || randomUUID()}"><input type="hidden" name="form_loaded_at" value="${value('form_loaded_at', 20) || Date.now()}">
<div class="trap" aria-hidden="true"><label>Leave this empty<input name="botcheck" tabindex="-1" autocomplete="off"></label></div>
${hiring ? `<div class="row">${input('role', 'Role', 200)}${input('company', 'Company', 120)}</div>` : demo ? input('company', 'Company (optional)', 120, 'text', false) : ''}
<label class="field question">${hiring ? 'About the role (optional)' : demo ? 'What would you like to see? (optional)' : 'Your question'}<textarea name="message" rows="3" maxlength="4000" ${hiring || demo ? '' : 'required'} ${uncertain ? 'readonly' : ''}>${value('message', 4000)}</textarea></label>
<div class="row">${input('name', 'Name', 120)}${input('email', hiring || demo ? 'Work email' : 'Email', 254, 'email')}</div>
<div class="actions"><button type="submit">${uncertain ? 'Retry same request' : hiring ? 'Send role' : demo ? 'Request a walkthrough' : 'Send question'}</button></div></form>`
}`
}
${terminal ? '<p>Contact <a href="mailto:hello@tribera.ai">hello@tribera.ai</a> about this request.</p>' : ''}<a class="return" href="/">Return to Tribera</a></main></body></html>`;
};
const html = (statusCode, body) => ({
  statusCode,
  headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  },
  body,
});
export const createInquiryNativeHandler = (kind) => async (event) => {
  if (event.httpMethod === 'GET') return html(200, page(kind));
  const response = await sendInquiry(event);
  const accept = event.headers?.accept || event.headers?.Accept || '';
  if (!accept.includes('text/html') || accept.includes('application/json')) return response;
  const result = JSON.parse(response.body);
  if (response.statusCode === 200 && result.success) return html(200, page(kind, { sent: true }));
  let fields = {};
  try {
    ({ fields } = await parseMultipartForm(event, { maxFiles: 0 }));
  } catch {
    /* Invalid bodies still get a usable empty form. */
  }
  const uncertain = response.statusCode >= 500;
  const terminal = response.statusCode === 409 || (uncertain && !fields.submission_id);
  return html(
    response.statusCode,
    page(kind, { message: result.message || 'Your request could not be sent.', fields, uncertain, terminal })
  );
};
