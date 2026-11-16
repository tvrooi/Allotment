---
phase: "2"
slug: "shared-form-controls"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-16"
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from
> `02-RESEARCH.md` §Validation Architecture; the planner fills the per-task map.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (client unit, Node environment, `renderToStaticMarkup`), ESLint + `node --test` (`lint/`), Playwright 1.64 (`e2e/`) |
| **Config file** | `client/vite.config.ts`, `lint/eslint.config.js`, `e2e/playwright.config.ts` |
| **Quick run command** | `PATH="/opt/homebrew/opt/node@24/bin:$PATH" npm test --prefix client && (cd client && npx tsc --noEmit)` |
| **Full suite command** | `PATH="/opt/homebrew/opt/node@24/bin:$PATH" npm test --prefix client && (cd client && npx tsc --noEmit) && (cd lint && npm test && npm run lint) && npm run format:check && (cd e2e && npx tsc --noEmit && npm test -- --project=desktop && npm test -- --project=phone && npm test -- --project=demo && npm test -- --project=server-mode && npm test -- --project=gallery)` |
| **Estimated runtime** | Quick: about 60 seconds. Full: tens of minutes (browser projects run one at a time; e2e ports are fixed) |

Node 24 only. Never set `E2E_SKIP_BUILD=1`. The `gallery` Playwright project does not exist yet
(Wave 0).

---

## Sampling Rate

- **After every task commit:** Run the quick run command, plus `(cd lint && npm test && npm run lint)` when a `.tsx` file changed
- **After every plan wave:** Run the full suite command (set PR only; the audit PR runs `npm run format:check`)
- **Before `/gsd-verify-work`:** Full suite must be green, and **CI passed** green on the PR
- **Max feedback latency:** 120 seconds for the per-task sample

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 2-TBD | TBD | TBD | WAVG-01 | — | N/A | docs check | `npm run format:check` | ❌ W0 (audit document) | ⬜ pending |
| 2-TBD | TBD | TBD | WAVG-02 | — | N/A | unit | `npm test --prefix client -- src/components/ui/` and `(cd lint && npm test)` | ❌ W0 (`client/src/components/ui/*.test.ts`) | ⬜ pending |
| 2-TBD | TBD | TBD | WAVG-02 (picker wrappers) | — | N/A | e2e | `cd e2e && npm test -- --project=desktop tests/transactions.spec.ts tests/payees.spec.ts tests/review.spec.ts tests/review-payees.spec.ts tests/recurring.spec.ts tests/rules.spec.ts` | ✅ | ⬜ pending |
| 2-TBD | TBD | TBD | WAVG-03 | — | N/A | e2e | `cd e2e && npm test -- --project=desktop tests/accessibility.spec.ts tests/dialog-focus.spec.ts` | ✅ (gallery keyboard checks ❌ W0) | ⬜ pending |
| 2-TBD | TBD | TBD | WAVG-04 | — | Gallery absent from production build | build + e2e | `npm run build --prefix client` and `cd e2e && npm test -- --project=gallery` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

The planner replaces the `2-TBD` rows with real task ids.

---

## Wave 0 Requirements

- [ ] Audit runner (temporary, not committed) producing the table for the audit document (audit PR)
- [ ] `client/src/components/ui/*.test.ts` — `renderToStaticMarkup` tests: ARIA attributes, token-only classes, placeholder colour, disabled Switch (#264), phone native branches
- [ ] `e2e/tests/fixtures.ts` `fillDate` helper — fills the desktop DatePicker segments and the phone date input (D-07)
- [ ] `e2e/tests/gallery/controls-gallery.spec.ts`, a `gallery` Playwright project and Linux screenshot baselines — keyboard, Escape-in-Modal and `toHaveScreenshot` at 1280 and 390 px, light and dark

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| The owner reads the audit and says go before the set PR starts | WAVG-01, D-10 | An owner decision gate, not a test | Owner reads the audit document and screenshots in the audit PR and replies |
| Screen-reader announcements of each control | WAVG-03 | No screen-reader automation in the repo | VoiceOver pass over the gallery: name, role, state and value announced for each control |
| Native pickers open on a real phone | WAVG-03, D-04 | Playwright's phone project emulates; the OS picker is not rendered | On an iPhone at 390 px, tap Select, DatePicker and MonthPicker in the gallery |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
