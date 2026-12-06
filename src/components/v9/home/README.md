# Private v9 home migration

`Home.astro` composes ten semantic section components with the accepted `V9Layout`, header/footer, pinned font/icon assets and shared client strip. The public `/` route uses these components. The private `/__v9/home` review route is generated in development or with `V9_PREVIEW=1`, always noindex.

`handoff.css` preserves the ordered final cascade from handoff home v186, scoped below `.v9-home`; the document shell and navigation/footer rules are supplied by the shared foundation, which also owns cross-document page transitions. Local font aliases and the page-owned ink filter are the only source-reference substitutions. `enhancements.css` documents progressive fallback/accessibility repairs. The large field SVGs are retained as inline vector markup, not rasterized or regenerated.

Except for the sample request label documented below, section text and all ten h1/h2 headings match the handoff. The shortlist, nine skill rows/evidence tiles, eight hiring-bar candidates and 126 funnel cells are server-rendered rather than generated only after JavaScript starts. The shared model keeps the four presets, fixed interview scores, normalization, rounded 26/34 verdict boundaries and eight bar scores together. The client list and footer use the accepted shared components.

The page script is a new interaction module rather than an embedded copy of the handoff scripts. It handles presets, weights, evidence, the draggable/keyboard hiring bar, the 36-hour ruler, five keyboard-selectable interviewer fields, five funnel stages, native FAQ disclosures and pausable testimonials. Demo timers stop when the section is offscreen, the document is hidden, reduced motion is requested or the user takes control. Manual interaction never restarts automatic selection. Testimonial clones are hidden from assistive technology.

Intentional differences and repairs:

- Example shortlist names/reasons and the funnel arrangement are deterministic. Scores, totals, ordering and visible example labeling remain as supplied. Unused invented weekly-volume counters and visitor localStorage tracking are removed.
- Every FAQ, all nine interview evidence reasons (native disclosures), and every expert explanation is available without JavaScript; unavailable scoring controls are disabled. Native disclosure controls preserve FAQ use. The reference's no-JS empty scoring/shortlist/field widgets are populated server-side.
- An all-zero brief displays zero total weight and an explanatory note, rather than claiming its weights total 100%. Custom weights replace stale preset commentary. Largest-remainder integer percentages sum to exactly 100 for every nonempty brief.
- Hiring-bar Home/End keys select the minimum/maximum (24/42), following slider conventions; arrows adjust by one. Pointer capture supports touch dragging.
- Shared client-strip behavior replaces the reference's reduced-motion infinite-animation defect. Testimonials recalculate their drift distance when motion preferences change.
- The source label “See a sample” becomes “Request a sample” because the future sample-write-up destination temporarily points to `/contact?intent=sample-write-up` in this private preview. Shared preview route mappings are owned by the coordinator.
- The shortlist data stays deterministic. Hero motion follows the handoff: 14-second grid sweep cycle, 7.6-second sweep, pointer parallax, staggered row arrivals, delayed stamp and underline drawing. Motion stops offscreen, in hidden documents and under reduced-motion preferences. The scorer previews the next preset once and returns to the original; pointer, keyboard, focus, weight input or wheel interaction permanently cancels the demonstration. Hiring-bar easing, the 38-hour count-up, expert and funnel demos, finite section arrivals and the testimonial drift are preserved. Page content and core controls do not depend on decorative motion.

Verification:

```sh
node --test tests/v9-home-model.test.mjs
TEST_BASE_URL=http://127.0.0.1:4391 BROWSER=chromium node --test tests/v9-home.test.mjs
```

The browser test also supports Firefox and WebKit. It requires six responsive widths, all headings, server-rendered data counts, presets/evidence/zero-weight reset, keyboard bar and expert controls, funnel counts, native FAQ, cancellation of automatic demos, testimonial pause/motion changes and no-JavaScript phone fallback. Screenshots are written under `artifacts/v9-g2/home-<browser>/`. Root integration must validate cross-page links, production exclusion, full build/static checks and the exact combined artifact. No provider email action is performed by this page.

Worker spot comparisons against the rendered handoff (same pinned fonts, reduced motion) matched section heights for the 390px hero and the 1366px scorer, hiring bar and expert sections. These observations are not a certification of full-page pixel parity. Claim/content publication approval remains separate from this private implementation.

## A2 private journey integration

Private Contact CTAs now use `/__v9/contact` and preserve service/sector parameters; sample CTAs use `/__v9/sample-write-up`. A2 handlers validate the active form mode and include bounded context in mocked delivery tests. Original A1 fallback notes above describe the prior checkpoint. Hosted recipients, provider/scanner behavior and actual inbox delivery remain later acceptance gates.

Home hiring CTAs open one shared `InquiryDialog` in hiring mode, using the same visual component as the question dialog. The header (including mobile), hero and closing CTA preserve a native hiring-form URL as fallback. Hiring submissions use the production `site-inquiry` sales handler from main. The role is included in the email, and optional submission IDs let uncertain attempts retry with the same provider idempotency key. The native `hiring-form` fallback uses the same handler. Only the existing Resend configuration is required; browser tests mock sending (`tests/v9-hiring-dialog.test.mjs`).

The dialogs now follow the updated `sample_data/Tribera website forms.html` design: external labels, warm 52px fields, responsive rows, visible validation, locked sending controls and a separate confirmed receipt. Shared rules live in `src/assets/styles/v9/forms.css`; contact, CV, sample and newsletter forms use the same primitives. Existing endpoints, upload checks and uncertain-delivery retry contracts remain in place. The contact page’s Role field is optional, matching the supplied design; the role-intake dialog still requires a role. Newsletter wording describes the existing notification list, rather than promising an active quarterly subscription. `tests/external-form-design.test.mjs` verifies the enhanced forms using intercepted delivery requests.

“Book a walkthrough” opens the same shared component in demo mode. Only name and email are required; company, phone and the walkthrough note are optional. It submits `form_type=demo` to the existing `site-inquiry` sales-recipient route and confirms receipt of a request, not a booked appointment. The `demo-form` native fallback and mocked delivery are covered by `tests/v9-demo-dialog.test.mjs`.

Inquiry CTAs open over the originating page with a translucent backdrop. The design images’ solid artboard backgrounds must not replace that page context. An inline head listener queues clicks until the inquiry module is ready, so early clicks cannot navigate to standalone fallback forms. Native forms still work without JavaScript. `tests/v9-inquiry-overlay.test.mjs` checks full-page desktop/mobile context, unchanged URLs and deliberately delayed module loading for all three inquiry kinds.

The shortlist’s “Get a sample” CTA opens `SampleDialog` over the home page and retains `/sample-write-up` as the no-JavaScript destination. It reuses `sample/RequestForm.astro` and the signed-token PDF request handler, independently of the sales/question handlers. The shared inquiry module binds the sample dialog before signalling readiness, covering early clicks too. Closing and reopening preserves a sent or uncertain request; the close control stays available in the success state. `tests/v9-sample-dialog.test.mjs` covers validation, confirmed delivery, preserved retries and fallback navigation with mocked delivery.
