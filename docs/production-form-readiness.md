# Production form readiness

These changes are being verified on `test`. Do not merge or deploy them to `main` until the hosted checks below are complete.

## Repository checks

Use the Node version in `.nvmrc`, then run:

```sh
nvm use
npm ci
npm run check
npm run test:migration:unit
npm audit --audit-level=high
CONTEXT=production URL=https://www.tribera.ai npm run build
npm run test:migration:static
node scripts/check-migration-build.mjs
node --test tests/site-indexing.test.mjs
node scripts/test-v9-public.mjs
```

The build checks published jobs against the server-side application catalog. CI requires the aggregate `migration-required` job to succeed. The static checker permits only the implemented native form pages and continues rejecting unknown endpoints and fragments.

## Hosted checks before merging

The production Netlify build runs `scripts/check-production-form-config.mjs`. Configure these settings in **both Builds and Functions scopes** in the production context. Do not paste their values into logs or review documents.

- `FORM_RUNTIME=production`
- `FORM_RATE_LIMIT_SHARED_URL`: HTTPS shared-limiter endpoint
- `FORM_UPLOAD_SCAN_URL`: HTTPS resume-scanner endpoint
- `FORM_UPLOAD_SCAN_MODE=required`, or leave it unset
- `FORM_REQUEST_TOKEN_SECRET`: at least 32 characters
- `RESEND_API_KEY` and `RESEND_FROM`
- `CONTACT_HIRING_TO`, `CONTACT_LOOKING_TO` and `SAMPLE_LEADS_TO`

`CAREERS_TO` and `CANDIDATES_TO` deliberately retain the existing `careers@tribera.ai` fallback. Set them if delivery should use different inboxes.

The scanner and limiter clients support `FORM_UPLOAD_SCAN_TOKEN` and `FORM_RATE_LIMIT_SHARED_TOKEN`. Configure the credentials required by those services and verify their authentication and response contracts. The repository cannot infer whether a service uses bearer authentication or another access control, so token presence alone is not treated as proof that it is secure.

The preflight proves only that build-time settings have valid shapes. Independently verify that the Functions runtime receives them, the shared limiter is shared across instances, and scanner approval precedes forwarding an upload. Use approved synthetic files and controlled inboxes for any hosted delivery test. Do not submit real candidate details for verification.

Confirm that Netlify supplies `x-nf-client-connection-ip`. Production ignores client-supplied forwarding headers; a missing authoritative header uses a shared `unknown` bucket and must be investigated. Missing limiter configuration or a failed limiter service returns 503. A genuine exhausted quota returns 429. Production uploads cannot opt out of scanning. An unidentified runtime also defaults to these production requirements; local/test runtimes must explicitly identify themselves as development or test.

## GitHub enforcement

GitHub currently rejects protection changes for this private repository because the account plan does not support them. Before merging, enable supported branch protections for `main` and `test`: require pull requests and successful `migration-required`, disallow force pushes and deletion, and apply the policy to administrators. Do not make the repository public as a workaround.

Until those settings can be enabled, the workflow reports failures but cannot enforce branch protection by itself.
