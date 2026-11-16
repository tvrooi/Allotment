---
phase: "3"
slug: "screens-on-shared-controls"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-16"
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from
> `03-RESEARCH.md` §Validation Architecture; the planner fills the per-task map. Where this file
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
| 3-TBD | TBD | TBD | WAVG-05 | — | N/A | e2e | `cd e2e && npm test -- --project=desktop` for the specs of Transactions, Accounts, Budget, Payees, Rules and Recurring (list in `docs/ui/MAP.md`) | ✅ | ⬜ pending |
| 3-TBD | TBD | TBD | WAVG-05 (D-14 number fields) | — | Values stay within the server Zod cap | unit or e2e, failing first | per field, set by the planner | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | WAVG-06 | — | N/A | e2e | `cd e2e && npm test -- --project=desktop` for the specs of Goals, Forecast, Investments, Reports, Files and the import and export dialogs | ✅ | ⬜ pending |
| 3-TBD | TBD | TBD | WAVG-06 (D-14 number fields) | — | Values stay within the server Zod cap | unit or e2e, failing first | per field, set by the planner | ❌ W0 | ⬜ pending |
| 3-TBD | TBD | TBD | WAVG-05, WAVG-06 (390 px, demo, server mode) | — | N/A | e2e | `cd e2e && npm test -- --project=phone && npm test -- --project=demo && npm test -- --project=server-mode` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

The planner replaces the `3-TBD` rows with real task ids.

---

## Wave 0 Requirements

- [ ] D-16 reconciliation against the WAVG-01 audit and the shipped controls, at the start of each PR
- [ ] A failing test for each `type="number"` field that changes what can be typed (D-14)
- [ ] Phase 2 e2e helpers (`fillDate`, the listbox selection pattern) present before any selector is rewritten

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Each moved screen looks the same apart from the field look, in light and dark | WAVG-05, WAVG-06, D-15 | No per-screen screenshot baseline exists; only the gallery has one | Owner or reviewer opens each moved screen at 1280 and 390 px in both themes |
| Native pickers open on a real phone on the moved screens | D-04 | Playwright emulates the phone; the OS picker is not rendered | On an iPhone, open one Select, one date and one month field per moved screen |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
