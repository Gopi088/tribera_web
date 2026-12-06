# Contact page and Careers assessment criteria — 6 December 2026

## Scope

Applied the accepted assessment-bar recommendations across all seven Careers roles, then reviewed and updated the entire Contact page against the established site principles. Changes are local on `test`; this work does not publish the site.

## Careers

- Replaced generic assessment prompts with concrete evidence criteria for all six dimensions in each role.
- Technical criteria cover design choices, working code, tests/debugging, evaluation and failure analysis. Speed names deadlines; Commercial sense ties decisions to the business or product need.
- Entry-level applicants can use coursework, personal projects, volunteering or other jobs. Guidance asks for their own contribution and protects confidential material.
- AI/ML and Growth Intern application prompts are distinct and relevant to their roles.
- Top-weight summaries now name every tied dimension: Craft and Ownership at 22% for Software Intern; Judgment and Ownership at 24% for Senior Delivery Partner.
- Compared the before/after data programmatically: all weights, duties, qualifications, role metadata and shared dimension names are unchanged. Only the 42 criteria descriptions and two application prompts changed. No pass score was introduced.

Actual Claude reviews:

- `artifacts/site-layout-rollout-2026-12-06/claude-careers-bar-review.txt` — before.
- `artifacts/site-layout-rollout-2026-12-06/claude-careers-bar-after.txt` — after; one correction required to accept AI/ML experience outside hiring. Changed “candidate groups” to “user or candidate groups”.
- Final targeted verification (PASS): `artifacts/site-layout-rollout-2026-12-06/claude-contact-careers-final.txt`.

All seven scorecards were captured and checked at 1440 and 390px, including totals, displayed weights, ties, evidence guidance and overflow. Artifacts: `artifacts/careers-bar-fixes-2026-12-06/`.

## Contact

- Clear four-hour response heading and inclusive introduction; shorter contact categories and a direct general-enquiry email route.
- Restored the hero cell field across the composition and kept its original red cells and motion. Removed script-dependent field placement so its layout is identical before and after enhancement.
- Kept both shared form modes, field names/IDs, upload requirements, contextual fields, token endpoint, POST endpoint and frozen-payload retry behaviour.
- Corrected hiring timing: 36 hours follows the agreed brief, specifically for recruitment searches.
- Candidate timeline keeps the 30 to 45 minute interview and profile-sharing agreement; removed automatic anonymity, a new one-week promise and universal interviewer-experience claims.
- Improved form/sidebar spacing; simplified office and FAQ copy; removed the duplicate FAQ write prompt; aligned the compact closing block to the page's content edge.
- Form privacy copy covers enquiries and applications. Fixed the hidden fallback link on token failure, and kept it hidden during a pending retry and after success. Shortened retry messages without changing delivery handling.
- Existing pricing models and office addresses are unchanged. The previously identified 505/507 office-address discrepancy remains a business fact to confirm, outside this copy/layout change.

Actual Claude reviews:

- `artifacts/site-layout-rollout-2026-12-06/claude-contact-page-before-review.txt`.
- `artifacts/site-layout-rollout-2026-12-06/claude-contact-page-after-review.txt` — copy/claims/forms passed; remaining closing alignment corrected with `justify-content: start`.
- Final targeted verification (PASS): `artifacts/site-layout-rollout-2026-12-06/claude-contact-careers-final.txt`.

Before/after screenshots and six-width measurements: `artifacts/contact-page-review-2026-12-06/`.

## Validation

- Careers regression: filters, seven scorecards, all role pages at four widths, modal focus/dismissal, upload validation, mocked failure/retry/success and no-JavaScript fallback passed.
- Existing Contact contract test passed: both modes, context, validation, token flow and frozen retry.
- New Contact tests cover six widths (1920/1440/1024/768/390/320), matching unenhanced/enhanced/refreshed hero geometry, mode switching, FAQ interaction, fallback on token failure and candidate multipart payload preservation on retry.
- Mocked every submission/token interaction; no email or real form submission was sent.
- Focused TypeScript and ESLint checks passed. Focused Astro check: eight files, zero errors/warnings/hints. Prettier checked changed files.
- Production build: 81 pages. Final build and production-preview verification recorded in the working session.

## Contact composition follow-up

The user rejected the hero/form composition after the initial review. Re-reviewed the sections together in full viewport screenshots, rather than relying on separate crops. Changed the desktop heading measure to 18ch for a natural two-line title, vertically centred the contact card and copy, and increased desktop bottom padding to frame the complete animated field. Kept the shared 54px maximum heading size. Removed the form's duplicate Contact eyebrow and four-hour intro; added an accessible form name via `aria-labelledby`.

Measured field-to-section clearance is now 72px at 1920, 62px at 1440 and 89px at 1024. Copy/card centres match. Hero heights below 1024 are unchanged. Six-width tests also enforce two headline lines, field clearance, shared centre, no repeated form intro and stable unenhanced/refreshed geometry.

Full viewport before/after: `artifacts/contact-composition-2026-12-06/`. Actual Claude recommendations: `claude-contact-composition-reconsider.txt`; after-review: `claude-contact-composition-after.txt` in `artifacts/site-layout-rollout-2026-12-06/`.

The full-page after-review also caught an awkward intro wrap and inconsistent tablet axes. Balanced the hero intro, gave the stacked hero/form the same 640px content cap at tablet widths, and centred the form band where it stacks below a two-column hero. Checked the complete form section at 1024 and 768, rather than inferring its layout from the viewport's cropped top. Final screenshots use the `final-` prefix; final actual Claude review is `claude-contact-composition-final.txt`.

## Address closeout

The owner subsequently confirmed Pune unit **505**. Privacy and Terms have been corrected to match Contact; the earlier 505/507 discrepancy is resolved.
