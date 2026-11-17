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
| 2-01-01 | 02-01 | 1 | WAVG-01 | T-02-01, T-02-02 | N/A | docs or source check | the task's verify block in 02-01-PLAN.md (2 checks; the first is too long to quote) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-01-02 | 02-01 | 1 | WAVG-01 | T-02-01, T-02-02 | N/A | docs or source check | the task's verify block in 02-01-PLAN.md (1 check; the first is too long to quote) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-01-03 | 02-01 | 1 | WAVG-01 | T-02-01, T-02-02 | N/A | docs or source check | the task's verify block in 02-01-PLAN.md (3 checks; the first is too long to quote) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-02-01 | 02-02 | 2 | WAVG-01 | T-02-03, T-02-04, T-02-05 | N/A | docs or source check | the task's verify block in 02-02-PLAN.md (2 checks; the first is too long to quote) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-02-02 | 02-02 | 2 | WAVG-01 | T-02-03, T-02-04, T-02-05 | N/A | docs or source check | the task's verify block in 02-02-PLAN.md (4 checks; the first is too long to quote) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-02-03 | 02-02 | 2 | WAVG-01 | T-02-03, T-02-04, T-02-05 | N/A | docs or source check | `find .ui-evidence -path '*-wave-g0/*' -name '*.png' \| wc -l` (first of 4) | ✅ | ⬜ pending |
| 2-03-01 | 02-03 | 3 | WAVG-01 | T-02-06, T-02-07, T-02-08 | N/A | docs or source check | the task's verify block in 02-03-PLAN.md (3 checks; the first is too long to quote) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-03-02 | 02-03 | 3 | WAVG-01 | T-02-06, T-02-07, T-02-08 | N/A | owner gate (manual) | none: a blocking owner decision (D-10) | n/a | ⬜ pending |
| 2-03-03 | 02-03 | 3 | WAVG-01 | T-02-06, T-02-07, T-02-08 | N/A | docs or source check | `grep -cE '^Owner gate: (go\|go-with-changes\|revise-audit)$' .planning/phases/02-shared-form-controls/02-03-SUMMARY.md` (first of 3) | ✅ | ⬜ pending |
| 2-04-01 | 02-04 | 4 | WAVG-04 | T-02-09, T-02-10 | Gallery absent from every production build | e2e | `npm --prefix e2e test -- --project=gallery tests/gallery/harness.spec.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-15-01 | 02-15 | 5 | WAVG-02, WAVG-03, WAVG-04 | T-02-11, T-02-12, T-02-38 | N/A | unit | `npm --prefix client test -- src/components/ui/Switch.test.ts` (first of 4) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-15-02 | 02-15 | 5 | WAVG-02, WAVG-03, WAVG-04 | T-02-11, T-02-12, T-02-38 | N/A | e2e (Linux container) | `bash e2e/gallery-baselines.sh` (first of 3) | ✅ | ⬜ pending |
| 2-05-01 | 02-05 | 6 | WAVG-02, WAVG-03 | T-02-13, T-02-14 | N/A | e2e | `npm --prefix e2e test -- --project=desktop tests/accessibility.spec.ts tests/menus.spec.ts tests/tabs.spec.ts` (first of 2) | ✅ | ⬜ pending |
| 2-05-02 | 02-05 | 6 | WAVG-02, WAVG-03 | T-02-13, T-02-14 | N/A | docs or source check | `grep -c 'ring-brand-400' client/src/components/rules/RuleEditorModal.tsx` (first of 5) | ✅ | ⬜ pending |
| 2-06-01 | 02-06 | 7 | WAVG-02, WAVG-03 | T-02-15, T-02-16, T-02-17 | N/A | unit | `npm --prefix client test -- src/components/ui/Field.test.ts src/components/ui/Input.test.ts` (first of 4) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-06-02 | 02-06 | 7 | WAVG-02, WAVG-03 | T-02-15, T-02-16, T-02-17 | N/A | docs or source check | `grep -c 'placeholder-text-disabled' client/src/components/ui/CurrencyInput.tsx` (first of 5) | ✅ | ⬜ pending |
| 2-16-01 | 02-16 | 8 | WAVG-02, WAVG-03 | T-02-39, T-02-40 | No default message or Clear button without a subject | unit | `npm --prefix client test -- src/components/ui/fieldMessages.test.ts src/components/ui/Field.test.ts` (first of 5) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-16-02 | 02-16 | 8 | WAVG-02, WAVG-03 | T-02-39, T-02-40 | N/A | unit | `npm --prefix client test -- src/components/ui/Textarea.test.ts src/components/ui/` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-07-01 | 02-07 | 9 | WAVG-02, WAVG-03 | T-02-18, T-02-19 | N/A | unit | `npm --prefix client test -- src/components/ui/Select.test.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-07-02 | 02-07 | 9 | WAVG-02, WAVG-03 | T-02-18, T-02-19 | N/A | unit | `npm --prefix client test -- src/components/ui/Select.test.ts` (first of 4) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-08-01 | 02-08 | 10 | WAVG-02, WAVG-03 | T-02-20, T-02-21 | N/A | unit | `npm --prefix client test -- src/components/ui/dateSegments.test.ts src/components/ui/DatePicker.test.ts` (first of 4) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-08-02 | 02-08 | 10 | WAVG-02, WAVG-03 | T-02-20, T-02-21 | N/A | e2e | `npm --prefix e2e test -- --project=gallery tests/gallery/dates.spec.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-08-03 | 02-08 | 10 | WAVG-02, WAVG-03 | T-02-20, T-02-21 | N/A | unit | `npm --prefix client test -- src/components/ui/MonthPicker.test.ts src/components/ui/` (first of 4) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-09-01 | 02-09 | 11 | WAVG-02, WAVG-03 | T-02-23 | N/A | unit | `npm --prefix client test -- src/components/ui/Combobox.test.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-09-02 | 02-09 | 11 | WAVG-02, WAVG-03 | T-02-23 | N/A | unit | `npm --prefix client test -- src/components/ui/Combobox.test.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-19-01 | 02-19 | 12 | WAVG-02, WAVG-03 | T-02-22, T-02-29 | Escape with payee suggestions open never closes the sheet (D-12) | unit | `npm --prefix client test -- src/components/transactions/PayeeCombobox.test.ts` (first of 7) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-10-01 | 02-10 | 13 | WAVG-02, WAVG-03 | T-02-24, T-02-26 | N/A | e2e | `npm --prefix e2e test -- --project=gallery tests/gallery/pickers.spec.ts` (first of 5) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-10-02 | 02-10 | 13 | WAVG-02, WAVG-03 | T-02-24, T-02-26 | N/A | unit | `npm --prefix client test -- src/components/transactions/CategoryPicker.test.ts` (first of 4) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-17-01 | 02-17 | 14 | WAVG-02, WAVG-03 | T-02-41 | N/A | e2e | `npm --prefix e2e test -- --project=desktop tests/review.spec.ts tests/review-payees.spec.ts tests/review-undo.spec.ts` (first of 4) | ✅ | ⬜ pending |
| 2-17-02 | 02-17 | 14 | WAVG-02, WAVG-03 | T-02-41 | N/A | e2e | `npm --prefix e2e test -- --project=desktop tests/payees.spec.ts tests/rules.spec.ts tests/recurring.spec.ts` (first of 4) | ✅ | ⬜ pending |
| 2-20-01 | 02-20 | 15 | WAVG-02, WAVG-03 | T-02-41 | N/A | e2e | `npm --prefix e2e test -- --project=desktop tests/first-import.spec.ts tests/freshness.spec.ts tests/polish.spec.ts tests/recover.spec.ts` (first of 3) | ✅ | ⬜ pending |
| 2-20-02 | 02-20 | 15 | WAVG-02, WAVG-03 | T-02-41 | N/A | e2e | `npm --prefix e2e test -- --project=phone tests/phone/phone-native.spec.ts tests/phone/polish-phone.spec.ts` (first of 3) | ✅ | ⬜ pending |
| 2-18-01 | 02-18 | 16 | WAVG-02, WAVG-03 | T-02-24, T-02-25, T-02-41 | N/A | e2e | the task's verify block in 02-18-PLAN.md (2 checks; the first is too long to quote) | ✅ | ⬜ pending |
| 2-18-02 | 02-18 | 16 | WAVG-02, WAVG-03 | T-02-24, T-02-25, T-02-41 | N/A | unit | `npm --prefix client test -- src/components/transactions/CategoryPicker.test.ts src/components/ui/Combobox.test.ts` (first of 5) | ✅ (written by plan 02-10) | ⬜ pending |
| 2-18-03 | 02-18 | 16 | WAVG-02, WAVG-03 | T-02-24, T-02-25, T-02-41 | Categories picked only as chosen, on every screen | e2e | the task's verify block in 02-18-PLAN.md (5 checks; the first is too long to quote) | ✅ | ⬜ pending |
| 2-13-01 | 02-13 | 17 | WAVG-02, WAVG-03 | T-02-34, T-02-35 | N/A | unit | `npm --prefix client test -- src/components/ui/Checkbox.test.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-13-02 | 02-13 | 17 | WAVG-02, WAVG-03 | T-02-34, T-02-35 | N/A | unit | `npm --prefix client test -- src/components/ui/RadioGroup.test.ts` (first of 2) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-13-03 | 02-13 | 17 | WAVG-02, WAVG-03 | T-02-34, T-02-35 | N/A | unit | `npm --prefix client test -- src/components/ui/Switch.test.ts` (first of 6) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-14-01 | 02-14 | 18 | WAVG-02, WAVG-03 | T-02-36, T-02-37 | A month range never ends before it starts | unit | `npm --prefix client test -- src/utils/dateRange.test.ts src/components/ui/MonthPicker.test.ts` (first of 6) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-14-02 | 02-14 | 18 | WAVG-02, WAVG-03 | T-02-36, T-02-37 | N/A | unit | `npm --prefix client test -- src/components/ui/MonthRangePicker.test.ts src/components/ui/` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-14-03 | 02-14 | 18 | WAVG-02, WAVG-03 | T-02-36, T-02-37 | N/A | e2e | `npm --prefix e2e test -- --project=phone tests/phone/phone-native.spec.ts` (first of 4) | ✅ | ⬜ pending |
| 2-11-01 | 02-11 | 19 | WAVG-03, WAVG-04 | T-02-27, T-02-28, T-02-29 | N/A | e2e | `npm --prefix e2e test -- --project=gallery tests/gallery/matrix.spec.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-11-02 | 02-11 | 19 | WAVG-03, WAVG-04 | T-02-27, T-02-28, T-02-29 | N/A | e2e | `npm --prefix e2e test -- --project=gallery tests/gallery/overlays.spec.ts` (first of 3) | ❌ W0 (written by this plan) | ⬜ pending |
| 2-11-03 | 02-11 | 19 | WAVG-03, WAVG-04 | T-02-27, T-02-28, T-02-29 | N/A | e2e (Linux container) | `bash e2e/gallery-baselines.sh && bash e2e/gallery-baselines.sh` (first of 4) | ✅ | ⬜ pending |
| 2-12-01 | 02-12 | 20 | WAVG-02, WAVG-03, WAVG-04 | T-02-30, T-02-31, T-02-32, T-02-33 | N/A | docs or source check | the task's verify block in 02-12-PLAN.md (8 checks; the first is too long to quote) | ✅ | ⬜ pending |
| 2-12-02 | 02-12 | 20 | WAVG-02, WAVG-03, WAVG-04 | T-02-30, T-02-31, T-02-32, T-02-33 | N/A | unit | `npm --prefix client test && npm --prefix client run build` (first of 11) | ✅ | ⬜ pending |
| 2-12-03 | 02-12 | 20 | WAVG-02, WAVG-03, WAVG-04 | T-02-30, T-02-31, T-02-32, T-02-33 | N/A | docs or source check | the task's verify block in 02-12-PLAN.md (4 checks; the first is too long to quote) | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

One row per task; a task id is phase, plan and task (`2-04-02` is plan 02-04, Task 2). The command
shown is the task's first automated check, run on Node 24; its full list is in the task's verify
block. Threat Ref lists the threats of the task's plan, whose threat register names each
mitigation. A whole Playwright project runs at a plan's exit gate, not per task, except where the
task says why nothing faster proves its property (the Linux baselines in 02-15, 02-11 and 02-13,
the category-row measures and sweeps in 02-17, 02-20 and 02-18, the payee sweep in 02-19, the whole phone
project in 02-14, and the full check in 02-12). Plans run one per wave in this order: 02-04, 02-15,
02-05, 02-06, 02-16, 02-07, 02-08, 02-09, 02-19, 02-10, 02-17, 02-20, 02-18, 02-13, 02-14, 02-11,
02-12 (waves 4 to 20; plans 02-15 to 02-19 came from the second plan revision's splits, plan 02-20
from the third, which split the category-row measure by owning plan).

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
| Native pickers open on a real phone | WAVG-03, D-04 | Playwright's phone project emulates; the OS picker is not rendered | On an iPhone at 390 px, tap Select, DatePicker, MonthPicker and MonthRangePicker's From and To in the gallery |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
