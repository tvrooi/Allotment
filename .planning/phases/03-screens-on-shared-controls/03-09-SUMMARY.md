---
phase: 03-screens-on-shared-controls
plan: 09
subsystem: ui
tags: [budget, annual-budget, currency-input, checkbox, radio-group, select, textarea, wave-g]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (`Reconcile: match`), 03-02 extended CurrencyInput, 03-06 shared e2e `setToggle` helper"
provides:
  - "Budget.tsx (AmountInput, row Checkbox, search Input), AnnualBudget.tsx (Select), AutoAssign.tsx (RadioGroup, Select), BudgetAmountSheet.tsx (CurrencyInput with expression, Checkbox), CardPayments.tsx (both CurrencyInput fields), FundingRows.tsx (Checkbox), and NoteField.tsx (Field + Textarea) migrated to shared controls"
  - "Failing-first e2e tests covering blur formatting, immediate unreadable-amount marking, and submit gating on BudgetAmountSheet and CardPayments"
affects: [03-10, 03-15, 04-polish]

plan_head_before: 9cddd33b42af59d925ad8018ec6c455fe5ee9e48
plan_head_after: a1789318794fe05e7c11aa319cd952de90305b6e
commits: 2

actuals:
  tokens: 12860
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "CurrencyInput paired with AmountFields (`useAmountValidity`) and live `onTextChange` draft tracking so Enter submits without waiting for blur while unreadable text disables submit immediately"
    - "Budget table `AmountInput` kept on shared `Input` (`fieldSize='sm'`, `isInvalid`, mount focus effect) with `readAmountExpression` + `assignmentToInput` to preserve every pinned BUD-05 rule"

key-files:
  created: []
  modified:
    - client/src/pages/Budget.tsx
    - client/src/pages/AnnualBudget.tsx
    - client/src/components/budget/AutoAssign.tsx
    - client/src/components/budget/BudgetAmountSheet.tsx
    - client/src/components/budget/CardPayments.tsx
    - client/src/components/budget/FundingRows.tsx
    - client/src/components/budget/NoteField.tsx
    - e2e/tests/budget.spec.ts
    - e2e/tests/budget-inspector.spec.ts
    - e2e/tests/card-payments.spec.ts
    - e2e/tests/phone/phone-native.spec.ts

key-decisions:
  - "Kept `Budget.tsx` `AmountInput` on shared `Input` (`fieldSize='sm'`, `readAmountExpression`, `assignmentToInput`) rather than `CurrencyInput` per plan prohibition and D-15: shipped `CurrencyInput` has no focused `isInvalid`/`aria-invalid` prop (breaking BUD-05 focused invalid marking on malformed sums `*2`/`100+`/`10/0` and refused saves) and initializes `-2000` cents to `'-20.00'` instead of `'-20'` (`budget-inspector.spec.ts:70,85`)"
  - "Tracked live parsed cents via `onTextChange` alongside `onChange` and per-form `<AmountFields>` on `BudgetAmountSheet` and both `CardPayments` forms so Enter submits without blurring while unreadable drafts immediately disable submit"
  - "Replaced JSX `autoFocus` on `Budget.tsx` `AmountInput` with a mount focus+select `useEffect`, dropping repo ESLint warnings from 126 to 124 (cap 128)"

patterns-established:
  - "Forms using `CurrencyInput` for submit-on-Enter track `draft` from `onTextChange` and gate submission with `useAmountValidity` + `draft !== null`"
  - "Standalone table/list row checkboxes in `Budget.tsx` and `FundingRows.tsx` use shared `Checkbox` with `aria-label` and `setToggle` in Playwright specs"

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: "Budget table assigned cell on shared Input keeping every BUD-05 sum and keyboard rule intact; phone BudgetAmountSheet on CurrencyInput (expression, allowNegative) and shared Checkbox; CardPayments both money fields on CurrencyInput with per-form AmountFields validity gating"
    requirement: WAVG-05
    verification:
      - kind: e2e
        ref: "e2e/tests/budget.spec.ts (24/24 pass)"
        status: pass
      - kind: e2e
        ref: "e2e/tests/budget-inspector.spec.ts (5/5 pass)"
        status: pass
      - kind: e2e
        ref: "e2e/tests/card-payments.spec.ts (5/5 pass)"
        status: pass
      - kind: e2e
        ref: "e2e/tests/assign-block.spec.ts (2/2 pass)"
        status: pass
      - kind: e2e
        ref: "e2e/tests/phone/phone-native.spec.ts (20/20 pass)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Budget search Input, row Checkbox (inside pl-10, h-14 preserved), AnnualBudget Select (native on phones), AutoAssign RadioGroup/Radio and Select, FundingRows Checkbox, and NoteField Field + Textarea (isReadOnly when saving paused) on shared controls with zero raw controls remaining"
    requirement: WAVG-05
    verification:
      - kind: other
        ref: "perl raw-control gate on all 7 Budget files -> 0 (down from 13)"
        status: pass
      - kind: e2e
        ref: "e2e/tests/envelope-funding.spec.ts, safe-mode.spec.ts, accessibility.spec.ts, polish.spec.ts (80/80 desktop pass)"
        status: pass
      - kind: e2e
        ref: "e2e/tests/phone/annual-budget-phone.spec.ts, polish-phone.spec.ts, budget-first-phone.spec.ts, phone-native.spec.ts, page-gutter.spec.ts (38/38 phone pass)"
        status: pass
      - kind: other
        ref: "npm --prefix lint test (86/86) && npm --prefix lint run lint (0 errors, 124 warnings <= 128 cap)"
        status: pass
    human_judgment: false

duration: 24 min
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 09: Budget Page and Small Budget Components on Shared Controls Summary

**Budget.tsx, AnnualBudget.tsx, AutoAssign.tsx, BudgetAmountSheet.tsx, CardPayments.tsx, FundingRows.tsx, and NoteField.tsx migrated onto shared UI controls (0 raw controls remaining), with CurrencyInput on BudgetAmountSheet and CardPayments, BUD-05 keyboard/sum rules preserved verbatim on Budget's inline cell, and 118/118 desktop and phone Playwright checks green**

## Performance

- **Duration:** 24 min
- **Started:** 2026-11-19T16:48:59Z
- **Completed:** 2026-11-19T17:13:41Z
- **Tasks:** 2
- **Files modified:** 11 (7 client source files, 4 e2e spec files)

## Accomplishments

- Migrated `BudgetAmountSheet.tsx` amount entry to `CurrencyInput` (`expression`, `allowNegative`, `autoFocus`, `<AmountFields>` validity gating, live `onTextChange` draft for Enter submit) and its 12-month repeat checkbox to shared `Checkbox`.
- Migrated both money fields in `CardPayments.tsx` (`Additional funding for ${card.name}` and `Initial card payment funding`) to `CurrencyInput` with separate per-form `<AmountFields>` validity gates, removing hand-rolled `parseCents` / `isUnreadableAmount` parsing.
- Migrated `Budget.tsx` `AmountInput` onto shared `Input` (`fieldSize="sm"`, `isInvalid`, mount focus+select effect replacing JSX `autoFocus`), row selection checkboxes onto shared `Checkbox` (fitted inside `pl-10` without crowding or altering `h-14` row height), and category search onto shared `Input` (`type="search"`, `fieldSize="sm"`, 44 px phone clear target).
- Migrated `AnnualBudget.tsx` jump-to-month picker to shared `Select` (native `<select>` on phones, keeping `selectOption` intact), `AutoAssign.tsx` strategy and mode radios to shared `RadioGroup` + `Radio` and months picker to shared `Select`, `FundingRows.tsx` preview checkboxes to shared `Checkbox`, and `NoteField.tsx` to shared `Field` + `Textarea` (`isReadOnly={!canSave}`, preserving blur-save and status announcements).
- Reduced the raw-control gate count across all 7 files from 13 to `0` and reduced repo ESLint warnings from 126 to 124 (cap 128).

## Task Commits

Each task was committed atomically on `worktree-agent-p0309-a1`:

1. **Task 1: Budget table cell, phone sheet and card payments on CurrencyInput** - `8fcf10ac` (`feat(03-09): move budget money fields and phone sheet to shared controls`)
2. **Task 2: Search, checkboxes, Auto-assign, note and Annual budget** - `a1789318` (`feat(03-09): move Budget search, checkboxes, AutoAssign, NoteField and AnnualBudget to shared controls`)

## Files Created/Modified

- `client/src/pages/Budget.tsx` - Moved `AmountInput` to shared `Input` (`fieldSize="sm"`, `isInvalid`, mount focus effect), row checkboxes to shared `Checkbox`, and category search to shared `Input` (`type="search"`, `fieldSize="sm"`).
- `client/src/pages/AnnualBudget.tsx` - Switched `Select` import from `ui/Input` to `ui/Select` and unwrapped outer `<label>`.
- `client/src/components/budget/AutoAssign.tsx` - Replaced both radio lists with shared `RadioGroup`/`Radio` and the months `<select>` with shared `Select`.
- `client/src/components/budget/BudgetAmountSheet.tsx` - Moved amount to `CurrencyInput` (`expression`, `allowNegative`, `<AmountFields>`) and 12-month checkbox to shared `Checkbox`.
- `client/src/components/budget/CardPayments.tsx` - Moved both raw `<input>` amount fields to `CurrencyInput` with per-form `<AmountFields>` validity gating and `Label` associations.
- `client/src/components/budget/FundingRows.tsx` - Replaced raw preview `<input type="checkbox">` with shared `Checkbox`.
- `client/src/components/budget/NoteField.tsx` - Replaced raw `<label>` + `<textarea>` with shared `Field` + `Textarea` (`isReadOnly={!canSave}`, `isInvalid={status === 'error'}`).
- `e2e/tests/budget.spec.ts` - Added failing-first behaviour-change test for `BudgetAmountSheet` `CurrencyInput` and updated `FundingRows` checkbox and `AutoAssign` radio toggles to `setToggle`.
- `e2e/tests/budget-inspector.spec.ts` - Updated `Budget` row checkbox toggles to `setToggle`.
- `e2e/tests/card-payments.spec.ts` - Added failing-first behaviour-change test covering both `CardPayments` `CurrencyInput` fields.
- `e2e/tests/phone/phone-native.spec.ts` - Updated `BudgetAmountSheet` 12-month checkbox toggle to `setToggle` and amount input typing to `typeAmount` / keyboard typing for `CurrencyInput`.

## Behaviour changes

- **`BudgetAmountSheet.tsx` (`Assigned to ${category.name}` -> `CurrencyInput` with `expression`):**
  - **Observable change:** Blurring after a sum (`20*3`) formats the field in place as `$60` (previously kept literal `20*3`); blurring after unreadable text (`abc`) keeps `abc`, sets `aria-invalid="true"`, shows the `UNREADABLE_AMOUNT` (`That isn't an amount.`) alert immediately, and disables `Save` before submitting.
  - **Failing-first RED run (unmodified code):** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/budget.spec.ts -g "formats sums on blur"` failed at `e2e/tests/budget.spec.ts:824` (`Expected: "$60"`, `Received: "20*3"`).
  - **Proving GREEN test:** `e2e/tests/budget.spec.ts` `"phone budget sheet formats sums on blur and marks unreadable text immediately"` (passed).
- **`CardPayments.tsx` — Setup modal (`Initial card payment funding` -> `CurrencyInput`):**
  - **Observable change:** Blurring after typing `200` formats the field as `$200` (previously kept `200`); blurring after unreadable text (`abc`) keeps `abc`, sets `aria-invalid="true"`, shows `That isn't an amount.` inline, and disables `Preview card setup` before submitting.
  - **Failing-first RED run (unmodified code):** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/card-payments.spec.ts -g "card payment amount fields format on blur"` failed at `e2e/tests/card-payments.spec.ts:200` (`Expected: "$200"`, `Received: "200"`).
  - **Proving GREEN test:** `e2e/tests/card-payments.spec.ts` `"card payment amount fields format on blur and mark unreadable text immediately"` (passed).
- **`CardPayments.tsx` — Fund debt form (`Additional funding for ${card.name}` -> `CurrencyInput`):**
  - **Observable change:** Blurring after typing `50` formats the field as `$50` (previously kept `50`); blurring after unreadable text (`abc`) keeps `abc`, sets `aria-invalid="true"`, shows `That isn't an amount.` inline, and disables `Preview funding` before submitting.
  - **Failing-first RED run:** Covered by the same test in `e2e/tests/card-payments.spec.ts` (unmodified code was an identical raw `<input>` holding raw string state without blur formatting or inline validation).
  - **Proving GREEN test:** `e2e/tests/card-payments.spec.ts` `"card payment amount fields format on blur and mark unreadable text immediately"` (passed, asserting both setup modal and Fund debt fields).
- **`Budget.tsx` (`AmountInput` — desktop table assigned cell -> shared `Input`):**
  - **Observable change:** None observable (kept on shared `Input` with `readAmountExpression` and `assignmentToInput`; see "Findings for the owner" below).
  - **Proving specs:** `e2e/tests/budget-inspector.spec.ts` (`"sums, and the keys that move between envelopes"` and `"Escape and clicking away cancel; only Enter, Tab and the arrows save"`), `e2e/tests/budget.spec.ts` (`"a refused amount stays in the field with its reason, and a save in flight is shown"` and `"a refused quick amount is what stays in the field"`), and `e2e/tests/assign-block.spec.ts`.

## Selector changes

| Spec & line | Before | After | Reason |
| --- | --- | --- | --- |
| `e2e/tests/phone/phone-native.spec.ts:230` (was `:229`) | `sheet.getByRole('textbox', { name: 'Assigned to Groceries' }).fill('425')` | `typeAmount(sheet.getByRole('textbox', { name: 'Assigned to Groceries' }), '425')` | `BudgetAmountSheet` amount moved to `CurrencyInput`, which switches between formatted (`$500`) and plain text on focus (`fixtures.ts` `typeAmount`). Accessible name unchanged. |
| `e2e/tests/phone/phone-native.spec.ts:237-240` (was `:236`) | `sheet.getByRole('checkbox', { name: 'Use this amount for the next 12 months' }).check()` | `setToggle(sheet.getByRole('checkbox', { name: 'Use this amount for the next 12 months' }), true)` | Checkbox moved to shared React Aria `Checkbox`, whose hidden 1 px `<input>` sits behind `<span aria-hidden="true">`; `setToggle` clicks its wrapping `<label>` and asserts checked state. |
| `e2e/tests/phone/phone-native.spec.ts:242-246` (was `:238`) | `await input.fill('30');` | `await input.click(); await expect(input).toBeFocused(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type('30');` | Clicking the checkbox blurred `CurrencyInput` to `$425`; `.fill('30')` raced with React's focus state update, leaving `$425` active on Enter. Clicking and typing over the focused plain value tests real Enter submission. |
| `e2e/tests/budget.spec.ts:533` | `page.getByRole('checkbox', { name: 'Include Groceries' }).uncheck()` | `setToggle(page.getByRole('checkbox', { name: 'Include Groceries' }), false)` | `FundingRows` moved to shared React Aria `Checkbox`; `setToggle` clicks the wrapping `<label>`. Accessible name unchanged. |
| `e2e/tests/budget.spec.ts:550` | `page.getByRole('radio', { name: /Set to zero/ }).check()` | `setToggle(page.getByRole('radio', { name: /Set to zero/ }), true)` | `AutoAssign` moved to shared React Aria `RadioGroup` / `Radio`; `setToggle` clicks the wrapping `<label>`. Accessible name unchanged. |
| `e2e/tests/budget-inspector.spec.ts:180, 187, 206, 221` | `page.getByRole('checkbox', { name: 'Select Groceries' \| 'Select Rent / Mortgage' }).check()` | `setToggle(page.getByRole('checkbox', { name: ... }), true)` | `Budget.tsx` row checkbox moved to shared React Aria `Checkbox`; `setToggle` clicks the wrapping `<label>`. Accessible names unchanged. |

## Findings for the owner

1. **`Budget.tsx` `AmountInput` kept on shared `Input` (not `CurrencyInput`) to preserve BUD-05 (D-15):**
   - `client/src/components/ui/CurrencyInput.tsx` (shipped in 03-02, outside 03-09 scope) has two gaps relative to the Budget table cell's pinned BUD-05 rules:
     1. **No focused `isInvalid` / `aria-invalid` prop:** `CurrencyInput` only sets its internal `invalid` state inside `handleBlur` and accepts no external `isInvalid`/`aria-invalid` prop. In the Budget table, pressing `Enter` or `ArrowDown`/`ArrowUp`/`Tab` on unreadable text (`*2`, `100+`, `10/0`) must keep the editor open, focused, and marked `aria-invalid="true"` (`budget-inspector.spec.ts:67-72`), and a server save refusal must keep the focused field marked invalid with negative border/ring.
     2. **Focused initial format of whole negative amounts:** `CurrencyInput` initializes focused text via `(value < 0 ? '-' : '') + amountToInput(value, style)`, which produces `'-20.00'` for `-2000` cents, whereas `assignmentToInput(-2000)` produces `'-20'` (asserted verbatim at `budget-inspector.spec.ts:85`).
   - Also note the desktop `AmountInput` only mounts while actively editing and unmounts on close/blur (the closed cell renders a `<button>` with `formatCurrency`), so `CurrencyInput`'s blur-formatting never displays there anyway.
   - Per the plan's prohibition and Task 1 fallback instruction, `AmountInput` uses the shared `Input` (`fieldSize="sm"`, `isInvalid`, `readAmountExpression`, `assignmentToInput`), passing the raw-control gate (`0`) and all BUD-05 tests without changing any pinned behaviour. If the owner wants `AmountInput` on `CurrencyInput` later, `CurrencyInput` would need an additive `isInvalid?: boolean` prop and an option to strip trailing whole-unit `.00` on focus.
2. **`MoneyInput` location note:** The plan mentioned removing `MoneyInput` in `CardPayments.tsx` if unused; `CardPayments.tsx` had two raw `<input>` elements and no `MoneyInput` symbol (`MoneyInput` lives in `client/src/components/budget/PaydayPlan.tsx`, which is plan `03-10`).

## Decisions Made

- Kept `Budget.tsx` `AmountInput` on shared `Input` (`fieldSize="sm"`) with `readAmountExpression` + `assignmentToInput` per the plan's BUD-05 prohibition and documented both concrete `CurrencyInput` gaps under "Findings for the owner".
- Keyed `CurrencyInput` in `BudgetAmountSheet` (on suggestion clicks) and `CardPayments` (on opening Fund debt / Review setup) with a monotonically incrementing session counter so reopening or picking a suggestion always clears any lingering unreadable draft cleanly, even if the numeric `value` is unchanged.
- Kept `type="search"` on `Budget.tsx`'s shared `Input` so the ARIA role remains `searchbox` and all existing desktop and phone specs (`budget-inspector.spec.ts`, `envelope-funding.spec.ts`, `polish.spec.ts`, `phone/polish-phone.spec.ts`) pass with zero selector changes.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug / Orchestrator spec check] Updated `e2e/tests/phone/phone-native.spec.ts` for migrated `BudgetAmountSheet` `Checkbox` and `CurrencyInput`**
- **Found during:** Task 1 (phone Playwright verification)
- **Issue:** `e2e/tests/phone/phone-native.spec.ts` (outside `files_modified`, but explicitly run by Task 1's `<verify>`) called `.check()` on `Use this amount for the next 12 months` (which times out on React Aria `Checkbox`'s hidden 1 px input) and `.fill('30')` on the blurred `CurrencyInput` after toggling the checkbox (which raced with `CurrencyInput`'s `onFocus` state update and submitted `$425` instead of `$30`).
- **Fix:** Updated line 230 to `typeAmount`, line 237 to `setToggle(..., true)`, and lines 242-246 to click, select-all, and keyboard-type `'30'` before pressing `Enter`.
- **Files modified:** `e2e/tests/phone/phone-native.spec.ts`
- **Verification:** `tests/phone/phone-native.spec.ts` passed 20/20 (35/35 in Task 1 phone run; 38/38 in final phone run).
- **Committed in:** `8fcf10ac` (Task 1 commit)

**2. [Plan-authorized fallback] Kept `Budget.tsx` `AmountInput` on shared `Input` instead of `CurrencyInput`**
- **Found during:** Task 1 (pre-implementation inspection of `CurrencyInput.tsx` against `budget-inspector.spec.ts`)
- **Issue:** Shipped `CurrencyInput.tsx` lacks a focused `isInvalid`/`aria-invalid` prop and initializes `-2000` cents as `'-20.00'` instead of `'-20'`, which would break pinned BUD-05 rules (`budget-inspector.spec.ts:70,85`).
- **Fix:** Followed the plan's explicit prohibition/fallback clause: moved `AmountInput` onto shared `Input` (`fieldSize="sm"`, `isInvalid`, `readAmountExpression`, `assignmentToInput`) and recorded both gaps under "Findings for the owner".
- **Files modified:** `client/src/pages/Budget.tsx`
- **Verification:** Raw-control gate printed `0`; all 5 tests in `budget-inspector.spec.ts` and all 24 tests in `budget.spec.ts` passed.
- **Committed in:** `8fcf10ac` (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 e2e selector alignment in Task 1's verify target) + 1 plan-authorized fallback (BUD-05 preservation on shared `Input`).
**Impact on plan:** Zero scope creep; every Budget control in the 7 files now uses the shared UI set with zero raw controls remaining and all BUD-05 rules preserved.

## Verification Results

- **Task 1 Precondition:** `grep -c '^Reconcile: match$' .planning/phases/03-screens-on-shared-controls/03-01-SUMMARY.md` -> `1`; `grep -c commitOnBlur client/src/components/ui/CurrencyInput.tsx` -> `8`.
- **Task 1 RED run (unmodified code):** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/budget.spec.ts tests/card-payments.spec.ts -g "formats sums on blur|card payment amount fields format on blur"` -> `2 failed` (`Expected: "$60", Received: "20*3"` at `budget.spec.ts:824`; `Expected: "$200", Received: "200"` at `card-payments.spec.ts:200`).
- **Task 1 Desktop Playwright:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/budget.spec.ts tests/budget-inspector.spec.ts tests/card-payments.spec.ts tests/assign-block.spec.ts` -> `36 passed (1.0m)`.
- **Task 1 Phone Playwright:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=phone tests/phone/polish-phone.spec.ts tests/phone/budget-first-phone.spec.ts tests/phone/phone-native.spec.ts tests/phone/page-gutter.spec.ts` -> `35 passed (1.2m)`.
- **Task 2 Raw-control gate:** `perl ...` across all 7 files -> `0` (down from `HEAD=13`).
- **TypeScript:** `(cd client && PATH=/opt/homebrew/opt/node@24/bin:$PATH npx tsc --noEmit)` -> PASS (0 errors).
- **Client unit tests:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test` -> PASS (100/100 test files).
- **Client production build:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client run build` -> PASS (`built in 892ms`).
- **Lint:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint test && npm --prefix lint run lint` -> PASS (`86/86` lint unit tests; `0 errors, 124 warnings`, cap `128`, down 2 from 126).
- **Task 2 + Orchestrator Desktop Playwright:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/budget.spec.ts tests/budget-inspector.spec.ts tests/envelope-funding.spec.ts tests/safe-mode.spec.ts tests/accessibility.spec.ts tests/polish.spec.ts tests/card-payments.spec.ts tests/assign-block.spec.ts` -> `80 passed (2.0m)`.
- **Task 2 + Annual Budget Phone Playwright:** `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=phone tests/phone/annual-budget-phone.spec.ts tests/phone/polish-phone.spec.ts tests/phone/budget-first-phone.spec.ts tests/phone/phone-native.spec.ts tests/phone/page-gutter.spec.ts` -> `38 passed (1.2m)`.

## Threat Flags

None. All threat-register mitigations hold:
- `T-03-13` (Tampering — assigned cell): `Budget.tsx` and `BudgetAmountSheet.tsx` both use `readAmountExpression` (no `eval`, exact BigInt fractions, `MAX_AMOUNT` bound); `budget.spec.ts` and `budget-inspector.spec.ts` pass.
- `T-03-14` (Information disclosure — Safe mode on Budget): `safe-mode.spec.ts` passed in full.
- `T-03-SC` (Tampering — npm installs): No package added (D-02); only lockfile `npm ci --prefer-offline` was run in the fresh worktree with `.npmrc` `ignore-scripts=true` intact.

## Issues Encountered

- Worktree started without `node_modules/` in `client/`, `server/`, `e2e/`, and `lint/`; ran lockfile-exact `npm ci --prefer-offline` with Node 24 before builds, lint, and Playwright runs (zero lockfile or `.npmrc` modifications).
- Initial behaviour-change test drafts used Playwright `.fill()` on already-blurred `CurrencyInput` fields, which races with `CurrencyInput`'s `onFocus` formatting switch; switched to `typeAmount` from `e2e/tests/fixtures.ts`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Budget's core table, phone sheet, card payments, auto-assign, funding rows, notes, and annual overview are all on shared controls.
- Plan `03-10` (`MoneyMoves`, `TargetCard`, `PaydayPlan`) can proceed next without overlapping any file touched here; `MoneyInput` remains in `PaydayPlan.tsx` for `03-10` to migrate and delete.

## Self-Check: PASSED

- All modified files exist on disk and match the commit diffs (`8fcf10ac`, `a1789318`).
- Both commits (`8fcf10ac`, `a1789318`) verified as ancestors of `HEAD` on `worktree-agent-p0309-a1`.
- `.planning/STATE.md` and `.planning/ROADMAP.md` verified untouched.
- Zero stubs, zero `crypto.randomUUID`, zero `hookTestHarness`, raw-control gate `0`, all desktop/phone/lint/typecheck/build verifications passed.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
