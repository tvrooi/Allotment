---
phase: 03-screens-on-shared-controls
plan: 06
subsystem: ui
tags: [react-aria, shared-controls, payees, rules, wave-g, wavg-05]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (`Reconcile: match`) and Phase 2 shared UI controls (`Input`, `Checkbox`, `RadioGroup`)"
provides:
  - "Payees page (`Payees.tsx`) and merge dialog on shared `Input`, `Checkbox`, and `RadioGroup`"
  - "Rules page search (`Rules.tsx`) and `ApplyRulesModal.tsx` checkboxes on shared `Input` and `Checkbox`"
  - "Updated `e2e/tests/payees.spec.ts` selectors and coverage for `radiogroup`, indeterminate select-all, clear search, and Escape-cancel rename"
  - "Handoff note for 03-07 (`e2e/tests/rules.spec.ts:61`) and 03-15 (`e2e/tests/phone/phone-native.spec.ts:309,310,314`)"
affects: [03-07, 03-15]

plan_head_before: dd7f34829533a4b1b092d8ad88472b207748ce22
plan_head_after: a22da41ca5ae7abf5fe87591fd49f7ac548508fe

actuals:
  tokens: 5865
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Card-row RadioGroup styling via `[&_label]:flex [&_label]:w-full [&_label]:items-center [&_label]:gap-3 [&_label]:p-3` on the row wrapper without editing shared `ui/RadioGroup.tsx`"
    - "Clicking `control.locator('xpath=ancestor::label[1]')` in Playwright for React Aria `Checkbox` and `Radio` (matching `e2e/tests/first-run.spec.ts:18` `switchTarget`), because React Aria visually hides the 1 px `<input>` behind the indicator span"
    - "Stopping click propagation on `<td>` wrapping a `Checkbox` inside `<tr onClick>` (`ApplyRulesModal.tsx`) so row clicks and checkbox clicks never double-toggle"

key-files:
  created: []
  modified:
    - client/src/pages/Payees.tsx
    - client/src/pages/Rules.tsx
    - client/src/components/rules/ApplyRulesModal.tsx
    - e2e/tests/payees.spec.ts

key-decisions:
  - "Preserved shared `ui/RadioGroup.tsx` untouched (respecting wave isolation) and achieved the UI-SPEC §2 card-row radio look in `Payees.tsx` using a wrapper `div` with `border-brand-600 bg-brand-50` / `border-border hover:bg-hover` and `[&_label]` layout classes"
  - "Used `selectedInView` (filtered payees in `selected`) to drive `allSelected` and `isIndeterminate` on Payees' select-all checkboxes so search filtering cannot misreport selection state"
  - "Added `useCanSave()` and `<SavingPausedHint />` to `ApplyRulesModal.tsx` per Task 2 and `CLAUDE.md` §Client"
  - "Left `e2e/tests/rules.spec.ts` untouched per plan prohibition and recorded line 61 under 'For 03-07'"

patterns-established:
  - "Search bars on `Payees.tsx` and `Rules.tsx` use `Input fieldSize=\"sm\"` with leading `Search` (`pointer-events-none`, `pl-8`) and trailing `X` clear button (`aria-label=\"Clear search\"`, `md:h-8 md:w-8 max-md:min-h-11 max-md:min-w-11`, `pr-8 max-md:pr-11`)"

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: "Payees page (search, phone & desktop select-all/row checkboxes, phone & desktop inline rename) and merge dialog (card-row RadioGroup) use only shared controls, with 0 raw non-file inputs"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/payees.spec.ts tests/review-payees.spec.ts (15 passed)"
        status: pass
      - kind: other
        ref: "perl raw-input check on client/src/pages/Payees.tsx => 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "Rules page search box uses shared Input with search icon and clear button; role=switch button unchanged (no audit row)"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/rules.spec.ts (tests 2, 3, 4 passed; test 1 blocked only at line 61, handed off to 03-07)"
        status: pass
      - kind: other
        ref: "perl raw-input check on client/src/pages/Rules.tsx => 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "ApplyRulesModal select-all and row checkboxes use shared Checkbox with indeterminate state, td click stopPropagation, and useCanSave/SavingPausedHint on the Apply button"
    requirement: "WAVG-05"
    verification:
      - kind: other
        ref: "perl raw-input check on client/src/components/rules/ApplyRulesModal.tsx => 0; client tsc -b && vite build pass; client vitest (93 files, 866 tests) pass; lint tests (86/86) and eslint (0 errors, 126/128 warnings) pass"
        status: pass
      - kind: e2e
        ref: "e2e/tests/rules.spec.ts:59-61 (line 59 passes with 3 checkboxes; line 61 uncheck selector owned by 03-07)"
        status: fail
    human_judgment: true
    rationale: "e2e/tests/rules.spec.ts is prohibited from edit in 03-06 (owned by 03-07); interactive uncheck of ApplyRulesModal Checkbox in Playwright will be verified end-to-end when 03-07 updates line 61"

duration: 16 min
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 06: Payees and Rules list on shared controls Summary

**Payees (including its merge dialog and phone/desktop inline rename), the Rules search bar, and ApplyRulesModal now use only the shared `Input`, `Checkbox`, and `RadioGroup` controls, with 0 raw non-file inputs remaining across all three files.**

## Performance

- **Duration:** 16 min
- **Started:** 2026-11-19T02:26:47Z
- **Completed:** 2026-11-19T02:43:16Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Migrated `client/src/pages/Payees.tsx` completely onto shared `Input`, `Checkbox`, and `RadioGroup` (perl raw-input count dropped from 8 to 0):
  - `MergeModal` uses `RadioGroup` (`aria-label="Payee to keep"`) and `Radio` with UI-SPEC §2 card-row styling (`border-brand-600 bg-brand-50` when selected, `border-border hover:bg-hover` when unselected, removing one-off `border-brand-500` and outer `<label>` wrappers).
  - Search uses `Input` (`fieldSize="sm"`, `aria-label="Search payees"`, `pl-8 pr-8 max-md:pr-11`) with leading `Search` icon and trailing `Clear search` button (`md:h-8 md:w-8 max-md:min-h-11 max-md:min-w-11`).
  - Phone and desktop select-all and row checkboxes use `Checkbox` with preserved `aria-label`s, indeterminate state (`someSelected`), and outer `<label>` wrappers removed.
  - Phone and desktop inline rename fields use `Input` at `fieldSize="sm"` with `autoFocus`, `renameInputRef` select-on-focus, `Enter` to save, `Escape` to cancel, and save on blur.
- Migrated `client/src/pages/Rules.tsx` search and `client/src/components/rules/ApplyRulesModal.tsx` checkboxes onto shared `Input` and `Checkbox` (perl raw-input count dropped from 3 to 0):
  - `Rules.tsx` search uses `Input` (`fieldSize="sm"`, `aria-label="Search rules"`, `pl-8 pr-8 max-md:pr-11`) with leading `Search` icon and trailing `Clear search` button.
  - `Rules.tsx:92` enable/disable `button[role="switch"]` left untouched: the WAVG-01 audit (`docs/ui/FORM-CONTROLS-AUDIT.md`) has no row for it and it is not an `input`, `select`, or `textarea`.
  - `ApplyRulesModal.tsx` select-all and row checkboxes use `Checkbox` with indeterminate state (`someOn`), `onClick={(e) => e.stopPropagation()}` on `<td>` to prevent double-toggling with `<tr onClick>`, and `useCanSave()` + `<SavingPausedHint />` on the Apply footer.
- Updated `e2e/tests/payees.spec.ts` for React Aria `Checkbox` and `Radio` click targeting and added assertions for `radiogroup`, select-all indeterminate state, clear search, select-on-focus, and Escape-cancel rename; all 15 desktop tests in `payees.spec.ts` and `review-payees.spec.ts` pass.

## Task Commits

Each task was committed atomically:

1. **Task 1: Payees page and its merge dialog** - `8ac98af8` (feat)
2. **Task 2: Rules page search and Apply rules dialog** - `a22da41c` (feat)

## Files Created/Modified

- `client/src/pages/Payees.tsx` - Replaced merge radio inputs, search input, phone/desktop checkboxes, and phone/desktop inline rename inputs with shared `RadioGroup`/`Radio`, `Input`, and `Checkbox`.
- `client/src/pages/Rules.tsx` - Replaced search input with shared `Input` (`sm`) and added `Clear search` button; left `role="switch"` button unchanged.
- `client/src/components/rules/ApplyRulesModal.tsx` - Replaced select-all and row checkboxes with shared `Checkbox` (with indeterminate state and `td` `stopPropagation`), and wired `useCanSave()` + `<SavingPausedHint />` on the Apply button.
- `e2e/tests/payees.spec.ts` - Updated checkbox/radio click interactions to click the wrapping `<label>` (`toggleTarget`) and added coverage for `radiogroup`, indeterminate select-all, clear search, select-on-focus, and Escape-cancel rename.

## Selector changes

In `e2e/tests/payees.spec.ts`:
- **Lines 53–54 (`Select AMZN Mktp`, `Select Amazon` checkboxes)** and **Line 58 (`Amazon` merge radio):** Changed `.check()` on `getByRole('checkbox', ...)` / `getByRole('radio', ...)` to click the wrapping `<label>` via `toggleTarget(control).click()` (`control.locator('xpath=ancestor::label[1]')`, matching `switchTarget` in `e2e/tests/first-run.spec.ts:18`) followed by `await expect(control).toBeChecked()`.
  - **Reason:** React Aria's `CheckboxButton` and `RadioButton` render the native `<input>` inside a visually hidden 1 px clipped wrapper behind the visible `<span aria-hidden="true">` indicator. Calling Playwright `.check()` on the `<input>` directly times out with `<span aria-hidden="true"> intercepts pointer events`. Clicking the wrapping `<label>` tests the real user click path while keeping `getByRole('checkbox')` / `getByRole('radio')` and `toBeChecked()` assertions intact.
- **Merge dialog radio lookup:** Scoped the radio lookup through `dialog.getByRole('radiogroup', { name: 'Payee to keep' })` to verify the shared `RadioGroup`'s `radiogroup` role and accessible name.

**Note for 03-15 (phone e2e suite, out of 03-06 scope):**
- `e2e/tests/phone/phone-native.spec.ts` lines 309, 310, and 314 call `.check()` directly on `getByRole('checkbox', { name: 'Select Corner Grocery' })`, `getByRole('checkbox', { name: 'Select Streamflix Premium' })`, and `merge.getByRole('radio', { name: /Corner Grocery/ })`. They will need the same wrapping-`<label>` click helper when plan 03-15 runs the phone project.

## Stays native

- `client/src/components/payees/PayeeIcon.tsx:99` — hidden `<input type="file" accept="image/*">` (D-17: browser file dialog for uploading a payee logo, triggered by a button).
- Also noted (not a raw form element, no audit row): `client/src/pages/Rules.tsx:92` — `<button type="button" role="switch">` for enabling/disabling a rule. Left unchanged as required.

## For 03-07

`e2e/tests/rules.spec.ts` was NOT edited (prohibited by plan 03-06; owned by plan 03-07). Running `npm --prefix e2e test -- --project=desktop tests/rules.spec.ts` passes tests 2, 3, and 4 and fails only at:

- **`e2e/tests/rules.spec.ts:61`**:
  ```ts
  await apply.getByRole('checkbox', { name: 'Include this transaction' }).first().uncheck();
  ```
  - **Reason:** `ApplyRulesModal.tsx` now uses the shared React Aria `Checkbox`, whose native `<input type="checkbox">` is visually hidden inside its `<label>` behind the visible `<span aria-hidden="true">` indicator. Playwright's `.uncheck()` on the `<input>` times out because `<span aria-hidden="true">` / `<td>` intercepts pointer events.
  - **Required update in 03-07:** Click the wrapping `<label>` (matching `switchTarget` in `e2e/tests/first-run.spec.ts:18` and `toggleTarget` in `e2e/tests/payees.spec.ts:30`), e.g.:
    ```ts
    const firstBox = apply.getByRole('checkbox', { name: 'Include this transaction' }).first();
    await firstBox.locator('xpath=ancestor::label[1]').click();
    await expect(firstBox).not.toBeChecked();
    ```
  - Note: line 59 (`await expect(apply.getByRole('checkbox', { name: 'Include this transaction' })).toHaveCount(3);`) already passes unchanged.

## Decisions Made

- Kept `client/src/components/ui/RadioGroup.tsx` untouched (within assigned scope and wave isolation) and styled the merge dialog's card rows in `Payees.tsx` with `[&_label]` utility classes on the row wrapper.
- Added `useCanSave()` and `<SavingPausedHint />` to `ApplyRulesModal.tsx` (previously missing) to align with Task 2's instruction and `CLAUDE.md` §Client.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Added `useCanSave` and `<SavingPausedHint />` to `ApplyRulesModal.tsx`**
- **Found during:** Task 2 (`ApplyRulesModal.tsx`)
- **Issue:** Task 2 stated "keep the apply button on useCanSave and SavingPausedHint", and `CLAUDE.md` §Client requires save actions to respect connection state, but `ApplyRulesModal.tsx` did not previously wire `useCanSave` or render `<SavingPausedHint />`.
- **Fix:** Imported `useCanSave` and `SavingPausedHint`, rendered `<SavingPausedHint />` beside the modal footer buttons, and added `!canSave` to the Apply button's `disabled` condition.
- **Files modified:** `client/src/components/rules/ApplyRulesModal.tsx`
- **Verification:** `npm run build --prefix client`, `npm --prefix lint run lint`, `npm test --prefix client` all pass.
- **Committed in:** `a22da41c` (part of Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 Rule 2)
**Impact on plan:** Necessary for offline/paused-saving correctness and CLAUDE.md compliance. No scope creep.

## Issues Encountered

- Running `npm ci` in `client/`, `server/`, `e2e/`, and `lint/` was required inside the fresh git worktree before builds, lint, and Playwright tests could execute (obeying `.npmrc` `ignore-scripts=true` and existing lockfiles).
- React Aria's visually hidden `<input>` inside `CheckboxButton` and `RadioButton` causes Playwright's `.check()` / `.uncheck()` to fail hit-testing against `<span aria-hidden="true">`. Resolved in `e2e/tests/payees.spec.ts` using the repo's established `ancestor::label[1]` click helper (`first-run.spec.ts:18`), and documented for 03-07 (`rules.spec.ts:61`) and 03-15 (`phone-native.spec.ts:309,310,314`).

## Verification Results

- `grep -c '^Reconcile: match$' .planning/phases/03-screens-on-shared-controls/03-01-SUMMARY.md` → `1` (precondition met)
- `perl` raw-input check on `client/src/pages/Payees.tsx` → `0` (was 8)
- `perl` raw-input check on `client/src/pages/Rules.tsx client/src/components/rules/ApplyRulesModal.tsx` → `0` (was 3)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/payees.spec.ts tests/review-payees.spec.ts` → **15 passed**
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/rules.spec.ts` → **3 passed, 1 failed at line 61** (prohibited from editing `rules.spec.ts`; recorded under `## For 03-07`)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm run build --prefix client` → **passed** (`tsc -b && vite build`)
- `cd e2e && PATH=/opt/homebrew/opt/node@24/bin:$PATH npx tsc --noEmit` → **passed**
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm test --prefix client` → **93 files / 866 tests passed**
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint test` → **86 passed, 0 failed**
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint run lint` → **0 errors, 126 warnings (cap 128; 0 new warnings)**

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Payees, payee detail, Rules search, and ApplyRulesModal are ready for G2 completion.
- Plan 03-07 can proceed to migrate `RuleEditorModal.tsx` and `OptionPicker.tsx` and update `e2e/tests/rules.spec.ts:61` alongside its rule-editor selector updates.
- Plan 03-15 should update `e2e/tests/phone/phone-native.spec.ts:309,310,314` when running the phone e2e suite.

## Self-Check: PASSED

- Files verified on disk: `client/src/pages/Payees.tsx`, `client/src/pages/Rules.tsx`, `client/src/components/rules/ApplyRulesModal.tsx`, `e2e/tests/payees.spec.ts`, `.planning/phases/03-screens-on-shared-controls/03-06-SUMMARY.md`.
- Commits verified in worktree branch `worktree-agent-p0306-a1` ancestry: `8ac98af8` (Task 1), `a22da41c` (Task 2).
- `e2e/tests/rules.spec.ts`, `.planning/STATE.md`, `.planning/ROADMAP.md`, and `client/src/components/ui/*` untouched.
- No stubs, placeholders, or new threat surface introduced.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
