# Hero column inset

6 December 2026. Scope: Home, Candidates, Intelligence and Services two-column marketing heroes.

The user approved bringing the visual column 24px closer on wide screens, tapering to no shift at 1280px. Added one scoped shared rule in `src/assets/styles/v9/foundation.css`: extra end padding of `clamp(0px, (100vw - 1280px) * 0.15, 24px)` on those four hero grids. End padding preserves the grid's outer width and left copy edge. Reducing the CSS column gap alone would merely widen the flexible copy track and leave the visual in place.

The visual's outer right edge intentionally sits 24px inside the former alignment at 1440px and wider. No content, card dimensions, background field, typography or other section grids changed.

## Verification

Captured and compared all four pages at 1920, 1600, 1440, 1366, 1280, 1024 and 390px (28 views). Confirmed:

- Card movement is exactly 24px at 1440px and wider, approximately 12.9px at 1366px, and zero at 1280px and below.
- Heading and subtitle line breaks and heading font sizes match the baseline.
- Card width/height and vertical position match the baseline.
- Hero grid position/width/height, background field position/size, and copy left edge match the baseline.
- No horizontal overflow.

Artifacts, screenshots and reproducible comparison script: `artifacts/hero-column-gap-review-2026-12-06/`.

Actual Claude records in `artifacts/site-layout-rollout-2026-12-06/`:

- `claude-hero-column-gap-recommendation.txt` — before-change recommendation.
- `claude-hero-column-gap-after.txt` — after-change visual review.

Formatting and diff whitespace checks passed. Production build and the final review were run in the working session. No commit, push or deployment requested.
