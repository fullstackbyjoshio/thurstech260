# Batch 0 layout audit

## Scope and method

Checked `/`, `/products/`, `/products/sample-commercial-hvac-unit/`, `/services/`, `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, and `/does-not-exist/` at CSS viewport widths 320, 360, 390, 768, 820, 1024, 1280, and 1440. The browser runs at 80% zoom; viewports were set to produce the requested CSS widths (the nominal 1024 check measured 1023 CSS px). Each of the three desktop navigation panels was opened at 768, 820, 1024, and 1280 CSS px. The footer was checked in its settled, visible state.

Visible text, link, and button bounds were checked for overlap; text boxes were checked for clipping/overflow; document and body scroll widths were compared with the viewport; computed text sizes and interactive target sizes were measured. Hidden transition states and screen-reader-only content were excluded.

## Baseline findings before fixes

| Page | Width | Issue | Selector |
|---|---:|---|---|
| `/does-not-exist/` | 320, 360, 390 | The pre-fix 403px description box extended beyond the viewport (left edges approximately -42px, -22px, and -7px). The message was also reported to sit beneath the animation; it had no solid card. | `.page-not-found-message` |
| `Products` dropdown | 1024 | One entry collision was reported. Reconstructing the old two-column/nowrap styles did not reproduce it, so this baseline report remains unconfirmed. | `.nav-panel .nav-entry-label`, `.nav-panel .nav-entry-description` |
| Footer wordmark | 320, 360 | Clipping was reported for the former 44px minimum font size. The pre-fix clipping could not be independently reproduced from the available state. | `.tpf-word` |

No page-level horizontal scroll was recorded. Earlier notes about a 24px line box for the 404 and text-height footer legal links were measurement artifacts, not confirmed defects.

## Post-fix findings

| Page | Width | Issue | Selector |
|---|---:|---|---|
| `/`, `/products/` | 320–1440 | Product badge text is 12px. | `span.badge.mt-auto` |
| `/products/sample-commercial-hvac-unit/` | 320–1440 | Product badge text is 12px. | `span.badge.bg-amber-100` |
| `/`, `/products/` | 320–1440 | Product-card title link target is 41px high (3px below 44px). | `a.hover:underline` |
| `/contact/` | 320–1440 | An inline contact link has a 19px target height. | `a.font-bold.text-brand` |
| `/privacy-policy/`, `/terms/` | 320–1440 | The inline contact email link has a 19px target height. | `a.font-bold.text-brand` |
| Footer | 320, 360, 390 | Copyright text is 12px. | `.tpf-foot` |
| Footer | 768 | Copyright and flank text are 13.875px. | `.tpf-foot`, `.tpf-flank` |

These remaining small-text and short-target items are outside the requested B1–B3 fixes and were not changed.

## Before/after counts for B1–B3

| Fix | Before | After |
|---|---|---|
| B1 — 404 message layout | Description-box overflow at 3 phone widths; animation-overlap/card issue reported. | 0 message/control overlaps and 0 horizontal overflow at all 8 widths; reduced-motion mode has no canvas or figures and shows the message on white. |
| B2 — Products dropdown | 1 reported collision at 1024px, not reproduced in the old-style reconstruction. | 0 entry overlaps across 3 panels × 4 widths; all panels remained inside the viewport. |
| B3 — footer wordmark and large links | Wordmark clipping reported at 320/360px but not independently reproduced; old CTA target sizes were not reliably measured. | Wordmark fits at 320/360/390px; both large links have 45px hit areas. No footer text/link overlaps at any audited width. |
| B3 — footer WhatsApp links | Existing message differed from the requested footer-specific message. | All 4 footer WhatsApp links use the exact requested message; shared `waLink` defaults and non-footer links remain unchanged. |
| B3 — footer opening animation | Rip duration 1550ms; related stage/pin timings were longer. | Rip sequence is about 1.32s (520ms stage delay + 800ms rip); requested stage, pin-drop, and re-pin timings are applied. |

## Audit summary

- 9 routes × 8 widths checked; no document/body horizontal scroll.
- No visible text/link/button overlap was found in the main content or footer.
- Products, Services, and Company panels had zero entry overlap and stayed within the viewport at 768, 820, 1024, and 1280 CSS px.
- No confirmed text clipping remained after the fixes.
- Remaining small text and short targets are listed above; they were intentionally left unchanged.
