---
phase: "4"
slug: "remaining-screens-and-the-guard"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-16"
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from
> `04-RESEARCH.md` §Validation Architecture; the planner fills the per-task map. Where this file
> and that section differ on a command, the research section is the source.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (client unit), ESLint + `node --test` (`lint/`), Playwright (`e2e/`) |
| **Config file** | `client/vite.config.ts`, `lint/eslint.config.js`, `e2e/playwright.config.ts` |
| **Quick run command** | `PATH="/opt/homebrew/opt/node@24/bin:$PATH" npm test --prefix client && (cd client && npx tsc --noEmit)` |
| **Full suite command** | `PATH="/opt/homebrew/opt/node@24/bin:$PATH" npm test --prefix client && (cd client && npx tsc --noEmit) && npm run build --prefix client && (cd lint && npm test && npm run lint) && npm run format:check && (cd e2e && npx tsc --noEmit && npm test -- --project=desktop && npm test -- --project=phone && npm test -- --project=demo && npm test -- --project=server-mode && npm test -- --project=gallery)` |
| **Estimated runtime** | Quick: about 60 seconds. Full: tens of minutes (browser projects run one at a time; e2e ports are fixed) |

Node 24 only. Never set `E2E_SKIP_BUILD=1`. The `gallery` Playwright project is added by Phase 2.

---

## Sampling Rate

- **After every task commit:** Run the quick run command, plus `(cd lint && npm test && npm run lint)` when a `.tsx` file changed, plus the desktop e2e spec(s) of the screen the task touched
- **After every plan wave:** Run the full suite command
- **Before `/gsd-verify-work`:** Full suite must be green, and CI green on the PR
- **Max feedback latency:** 120 seconds for the per-task sample (unit and types); the screen's e2e spec follows

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 4-TBD | TBD | TBD | WAVG-07 | — | Password, token and credential fields keep `type`, `autoComplete` and masking (D-20) | e2e | `cd e2e && npm test -- --project=desktop` for the specs of Settings, the bank sections, Review, Cash flow, Household, Tax, Dashboard, Payment plans, Welcome and sign-in (list in `docs/ui/MAP.md`) | ✅ | ⬜ pending |
| 4-TBD | TBD | TBD | WAVG-07 (390 px, demo, server mode) | — | N/A | e2e | `cd e2e && npm test -- --project=phone && npm test -- --project=demo && npm test -- --project=server-mode` | ✅ | ⬜ pending |
| 4-TBD | TBD | TBD | WAVG-08 | — | No money through `type="number"`; values within the Zod cap | unit (source scan), failing first | `npm test --prefix client -- <scan test set by the planner>` | ❌ W0 | ⬜ pending |
| 4-TBD | TBD | TBD | WAVG-09 | — | Lint refuses a raw field outside `components/ui/` | lint rule tests (one allowed, one refused) | `cd lint && npm test && npm run lint` | ❌ W0 | ⬜ pending |
| 4-TBD | TBD | TBD | WAVG-10 | — | N/A | types + build + search | `(cd client && npx tsc --noEmit) && npm run build --prefix client` and a search for each removed name | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

The planner replaces the `4-TBD` rows with real task ids.

---

## Wave 0 Requirements

- [ ] D-16 reconciliation against the WAVG-01 audit, the shipped controls and what Phase 3 moved, at the start of each PR
- [ ] The source-scan test for `type="number"` (WAVG-08), written to fail before the last field is fixed
- [ ] The lint rule test file in `lint/` with an allowed case and a refusal (WAVG-09)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Password managers still fill sign-in and bank credential fields | WAVG-07, D-20 | Browser password managers are not automated in the repo | Sign in with a saved password in Safari and Chrome; open one bank connect form and paste a token |
| Shelved pages look the same apart from the field look | WAVG-07, D-09 | No per-screen screenshot baseline exists | Owner or reviewer opens Review, Cash flow, Household and Tax at 1280 and 390 px in both themes |
| Native pickers open on a real phone on the moved screens | D-04 | Playwright emulates the phone | On an iPhone, open one Select and one date field in Settings and Household |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
