# Public-site closeout

6 December 2026. Working branch: `test`.

## Known fixes completed

1. **Pune unit 505.** Owner-confirmed. Privacy and Terms now match Contact; verified in all three rendered pages. No 507 reference remains in active source.
2. **Candidates testimonial row.** Desktop starts with the first card at 24px, with 24px edge fades. Verified offscreen pause, in-view animation, pause/play, clone accessibility and seamless loop distance at 1920/1440/1024, plus mobile/reduced-motion behaviour.
3. **Profile-card footer.** Text and rotated stamp have independent grid tracks; the stamp receives a 176×64px host. At 480px and below the text and stamp stack. Non-overlap and card bounds passed at seven widths, with animation and reduced motion. Font size was not reduced.
4. **Candidate interview wording.** Replaced the universal “done your job” qualification claim with CV/role-based interview wording. Updated Candidates, its preview metadata, About and repeated article invitations, plus the equivalent sentence in the trust article. Preserved 30 to 45 minutes. Removed the unconfirmed one-week closing promise and the remaining “expert interview” description on the CV-start page.
5. **Illustrative timeline.** Explicitly labels the example timing and uses conditional step captions. At ≤480px the three small bar labels use the body face at the existing 12px size, preventing collisions without abbreviating words. Checked 480/390/360/320.

## Policy scope

The owner asked whether operational details needed to be called out. Retained the existing concise Privacy disclosure of AI-assisted and international processing, without adding a marketing callout, provider inventory, deletion deadline or training guarantee. Actual retention/provider settings remain unverified operational facts; this closeout does not claim they were established or legally approved. The confirmed unit 505 resolves the address discrepancy only.

## Independent review

Actual Claude reports, under `artifacts/site-layout-rollout-2026-12-06/`:

- `claude-candidates-closeout-before.txt` — before review of the proposed fixes.
- `claude-candidates-closeout-after.txt` — carousel/profile passed; identified the timeline timing ambiguity and 320px label collision.
- `claude-candidates-closeout-final.txt` — final targeted copy and visual PASS after those corrections.

- `claude-closeout-webkit.txt` — two flagged mobile headings confirmed fully visible, with no viewport clipping.
- `claude-closeout-polish-final.txt` — final Services headline spacing, mobile sector breadcrumb and blog eyebrow visual PASS at 1920/390/320.

Separate browser evidence and screenshots: `artifacts/pending-closeout-2026-12-06/`. No real form submissions or email were sent.

## Final verification

Production build, public browser suites, cross-browser route audit, handler/native-form checks, indexing contexts, formatting, static links and focused type checks are recorded in the final closeout evidence. Stale test expectations for the previous newsletter state and old mobile heading minimum were aligned with the approved current behaviour; delivery assertions were retained. Careers application checks explicitly target its hero opener and application dialog because the page now also includes a closing opener and a shared question dialog.

Completed: production build (81 pages); 84 handler/form/model unit tests; all five indexing build contexts; built internal links; focused Astro check (116 files, zero errors or warnings). Cross-browser page audit: 234 views (all 81 routes in Chromium plus 18 representative templates in Firefox and WebKit, each at desktop/mobile); zero page errors and no confirmed layout failures. WebKit was restarted after a page-process crash; completed measurements were retained. Two scrollWidth flags were visually confirmed by Claude as visible Fraunces glyph overhang within the viewport; both headings also passed actual text-range viewport bounds at 360px.

All 15 public browser suites passed across the initial run and targeted resumptions after stale test corrections. This includes route/content checks, blog, careers, role picker, contact, Candidates presentation, policies, shared chrome, release regressions, content journeys, article sharing, client publication and both newsletter suites. The newsletter response suite passed 26 mocked response/viewport cases. No product code changed during these final test corrections. Newsletter success checks verify the form is replaced by its focused confirmation, matching the approved current design; stale input-clearing and removed application-arrow assertions and the old Evident client name were corrected without weakening transport, validation or retry checks.

The final checkpoint is local to `test`. No remote push or deployment is part of this closeout.
