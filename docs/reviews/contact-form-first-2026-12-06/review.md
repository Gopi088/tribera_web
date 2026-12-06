# Contact: form-first opening

6 December 2026. Local changes on `test`.

## Current composition

A single warm opening section replaces the separate promotional hero and form band. The introduction is “Write to us.” with the four-hour response fact. The working form sits beside it on desktop; mobile order is introduction, form, supporting information. Contact people and the selected process are a plain supporting column. The small animated cell field sits beside the email route, without covering copy.

Removed the hero jump buttons, duplicate form title and duplicate closing section. Offices and common questions remain below. Existing public `#write` links still reach the form.

The process no longer repeats the response fact. It retains the 30-minute brief, recruitment delivery 36 hours after the agreed brief, the conditional 30 to 45 minute candidate interview, and agreement before sharing profiles. General enquiries have a direct email route.

## Form contracts

All input and textarea markup was compared against the pre-redesign component and matches, including IDs, names, requirements and upload constraints. Both segmented modes, context fields, honeypot, validation, server token, delivery endpoint and frozen-payload retries remain. The form is named by the page H1.

The JavaScript fallback link starts hidden to prevent initial-render movement, appears on token errors and stays hidden after success or while delivery is pending. A separate noscript link exposes the native form without JavaScript. Tests compare introduction and first-input positions before and after enhancement; a no-JavaScript-only footer does not have to match the enhanced footer height.

## Review and validation

Actual Claude review records, under `artifacts/site-layout-rollout-2026-12-06/`:

- `claude-contact-fresh-design.txt`: structural recommendation, accepted by the user.
- `claude-contact-form-first-after.txt`: full visual review; required a shorter supporting column.
- `claude-contact-form-first-final.txt`: final review of regenerated desktop/mobile screenshots in both modes.

The supporting column was tightened by shortening process copy, widening its readable measure, reducing item gaps and moving the grid beside email. Form height was not increased. Hiring support ends around y851 and the form around y858 at 1920px.

Screenshots and seven-width measurements: `artifacts/contact-form-first-2026-12-06/`.

- Both modes, validation, token errors, upload and exact-payload retry/success: mocked browser checks passed. No real submission/email was sent.
- Six-width regression checks cover first-input access, mobile content order, refresh/enhancement stability, mode-specific content, FAQs and no overflow. Seven-width visual captures also include 1280px.
- Production build: 81 pages. Internal-link check: 3225 links across 83 generated HTML files.
- Focused Astro: 8 files, zero errors/warnings/hints. Focused TypeScript, ESLint and formatting checks passed.
- Existing pricing models and office addresses remain unchanged; the previously recorded 505/507 address question is still a business fact to confirm.

## Address closeout

The owner subsequently confirmed Pune unit **505**. Privacy and Terms have been corrected to match Contact; the earlier 505/507 discrepancy is resolved.
