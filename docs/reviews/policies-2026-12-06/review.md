# Policy update review — 6 December 2026

Status: local working drafts. Copy and visual review do not establish legal approval or verify the underlying operations.

## Scope

- Privacy, Security, Terms and client data-processing request pages.
- Shared legal-page navigation, readable text measure and single revision date.
- Correct conflicting India-only claims on the Home, Candidates and interview-as-a-service pages.
- Existing contact channels, legal entity and registered address retained.
- Existing liability paragraphs (including INR 8,000), availability/warranty paragraphs, Bengaluru jurisdiction and material-change wording retained. Terms now distinguish website use from separately agreed client engagements; this scope and the carried-forward clauses still need legal review.

## Evidence and changes

The owner confirmed that LLM processing sends some data outside India. The revised Privacy and data-processing pages disclose international processing; active marketing pages link to that information. No India-only residency promise remains in the active components checked.

Website handlers show hosting through Netlify and form delivery through Resend, including CV attachments. The upload-security service depends on deployment configuration, so the copy does not assert an audited deployed control. Enquiry, sample, demo, quarterly-note and candidate/careers purposes are distinguished. Public layouts do not mount the analytics integration named in unused configuration. Browser checks cover the pages under review; this is not a survey of the separately hosted signed-in product.

Interview-processing statements are drawn from the existing service descriptions and the owner's LLM clarification. No provider roster, fixed retention schedule, training prohibition, certification, automatic erasure or guaranteed response period was invented. Reading the website is not described as consent to recording or all data processing. Deletion requests are distinguished from unconditional immediate deletion.

Security remains a vulnerability-reporting policy, with sensitive-evidence guidance and testing boundaries. It makes no certification, bug-bounty-payment or blanket-testing-authorisation promise. The DPA page is a request route, not a purported signed agreement.

## Open factual and legal decisions

- Retention periods and deletion workflow for CVs, recordings, transcripts, scores, correspondence and provider copies/backups.
- LLM and other relevant service providers, processing locations and contract/subprocessor terms.
- Whether any provider uses submitted data for model training and what contractual settings apply.
- Operational ownership of privacy requests and statutory response/grievance procedures.
- Current legal entity, liability allocation and dispute jurisdiction; old approval notes record these as unresolved. They were not revalidated by a code review.
- Scope and notices of the separately hosted authenticated product.

These items remain factual/legal work; clearer website copy does not close the earlier R34/R37 items in docs/pending-approvals-2026-09-16.md.

## Primary legal references checked

- [Digital Personal Data Protection Act, 2023 — India Code](https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf)
- [Digital Personal Data Protection Rules, 2025 — MeitY Gazette](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)

The Act and Rules have phased commencement. This update makes no blanket DPDP-compliance claim and does not present all future requirements as already effective.

## Review artifacts

Before/after source snapshots, screenshots and responsive results: artifacts/policies-review-2026-12-06/.
Actual Claude CLI reports: artifacts/site-layout-rollout-2026-12-06/claude-policies-before-review.txt and claude-policies-after-review.txt.
Browser regression coverage: tests/policy-pages.test.mjs. No real forms were submitted.

## Final verification

- Claude's first after-review requested explicit form routing context and a consistent definition of Service in Terms; both were fixed. Upload-scanning wording remains conditional and provider language was simplified.
- Actual final Claude CLI review: artifacts/site-layout-rollout-2026-12-06/claude-policies-final-review.txt — PASS for the local copy and visual draft, with no must-fix defects. This is not counsel approval.
- Production build passed: 81 pages / 83 generated HTML files. Internal link check: 3,226 links resolve.
- Browser suite passed for all four policies at 1920, 1440, 768, 390 and 320 px, including native no-JavaScript contents links, sticky-header scroll offsets and keyboard focus.
- Screenshots and metrics show no horizontal overflow, clipped headings or page errors in those 20 policy views.
- Home, Candidates and interview-as-a-service disclosures were captured at 1440 and 390 px. The local checks observed no external requests or cookies on those pages. This does not audit remote production configuration or the separate authenticated product.
- Eight existing Terms paragraphs were compared against the before snapshot and remain verbatim.
- Formatting and diff-whitespace checks passed. A repository-wide Astro check includes archived copies and generated scripts under artifacts and reported older snapshot/import errors; those are outside this change.
- Focused Astro check for the changed layout/components and their imports passed: 5 files, 0 errors, 0 warnings, 0 hints.

## Address confirmation

The owner confirmed Pune unit **505** on 6 December 2026. Privacy and Terms now match Contact. This resolves the 505/507 unit discrepancy; it does not confirm retention periods or provider settings.
