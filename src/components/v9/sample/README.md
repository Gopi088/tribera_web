# Private sample write-up migration

Source: `sample_data/tribera-web-handoff-v9/sample-write-up.html`.

`/__v9/sample-write-up` exists only in development or a `V9_PREVIEW=1` build and uses the accepted shared V9Layout with noindex. Hero, preview figure/caption, five-item contents list, form labels, privacy note and confirmed-success wording preserve the handoff. Native Astro components and scoped final-cascade CSS replace the standalone document. The public `/sample-write-up` route uses the same components with public navigation and metadata. Source global header/footer are supplied by V9Layout. No raw HTML or iframe is shipped.

## Asset boundary

The original PDF in `sample_data/tribera-web-handoff-v9/docs/email-assets/` remains the fixed design reference. Approved wording changes are listed in `src/data/v9/sample-report-copy.json` and applied directly to that PDF by `scripts/edit-sample-report.py` (requires PyMuPDF). The script preserves line positions, page geometry and graphics, and rejects pixel changes outside the edited text areas. Untouched pages must render identically.

Run the script without arguments for draft PDF/preview and before/after images in `artifacts/sample-report-copy/`. After content and visual review, `python scripts/edit-sample-report.py --publish` updates the private PDF, copy overlay and provenance hashes together. The original JPEG is recovered unchanged from the handoff HTML. The static faded preview displays that JPEG with a small inline vector overlay for the edited words; regenerating the whole preview from the PDF is deliberately avoided because that changes raster text rendering. There is no enlargement link or reader popup. The email request form provides the complete report. The hashes in `src/data/v9/sample-report-assets.json` are checked by asset tests. No complete PDF or page-two image is published. The backend uses `netlify/functions/_assets/sample-write-up.pdf` for email delivery.

## Request contract

The client `src/assets/scripts/v9/sample.ts` prepares on focus or valid submission, never page load. GET `/.netlify/functions/sample-form-v9?format=json` returns a server-issued `request_token`, `form_loaded_at`, and `ready_at`. The client waits until ready_at before POSTing FormData to `/.netlify/functions/sample-request-v9` with name, email, company, empty website/botcheck honeypots, and the server fields. It never invents the timestamp or token.

Only an HTTP success with JSON `success: true` reveals the success state. Network/JSON failures and retryable provider failures retain exactly the same FormData and token, with visible fields read-only for an explicit retry. Validation 400 permits correction; expired/conflict or explicit nonretryable responses stop further submission. Conflict and expiry warn that the original may have completed. The native alternate is hidden once a delivery attempt exists, including ambiguous retries; a terminal state never encourages a fresh request. The backend owns provider confirmation and durable idempotency; no live send was performed during implementation.

The SSR submit button is disabled until JavaScript attaches. The initial message says “Use the link below to request the sample”; “Open the sample request form” opens the separate server-rendered form at `sample-form-v9`. Enhancement clears the message and hides that link; a token-preparation failure reveals the link again. This is an intentional addition to the handoff, as are inline accessible validation, status/error regions, focus styles, and truthful error/retry states. Reduced-motion overrides remove motion.

The request panel uses the updated `sample_data/Tribera website forms.html` design and wording through shared `v9/forms.css` primitives. Name and company share a desktop row, email occupies the full width, and all fields stack on phones. The confirmed state appears only after successful delivery. The email helper is retained to match the supplied design screenshot. The faded report preview and its asset pipeline are unchanged by the form redesign.

## Stable inspection points

- `#swForm[data-sample-form]`: enhanced form.
- `[data-sample-status]`: pending/retry status only.
- `#swErr:not([hidden])`: announced final error (`role=alert`).
- `#swDone:not([hidden])`: confirmed success (`role=status`, receives focus).
- `#sample-name`, `#sample-email`, `#sample-company`: visible fields; associated error spans and aria-invalid.
- `.sw-native a`: native fallback.

Scoped ESLint and Prettier checks pass. Coordinator owns production exclusion, mocked-provider integration, browser, visual, no-JavaScript, accessibility, and independent Claude review gates. No claim of those gates passing is made here.
