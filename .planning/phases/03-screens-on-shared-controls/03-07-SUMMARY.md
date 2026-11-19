---
phase: 03-screens-on-shared-controls
plan: 07
subsystem: ui
tags: [react-aria, shared-controls, rules, option-picker, number-field, wave-g, wavg-05]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (`Reconcile: match`), 03-02 shared `NumberField` and `CurrencyInput` `fieldSize`, 03-04 `CategorySelectButton` and `MerchantSelect` on shared controls, and 03-06 shared `setToggle` helper"
provides:
  - "`RuleEditorModal.tsx` migrated completely onto shared `Select`, `Combobox`, `DatePicker`, `NumberField`, `Field` + `Input`, `Checkbox`, and `CurrencyInput` (`sm`) with 0 raw form controls remaining"
  - "`OptionPicker.tsx` single-value branch delegating to `CategorySelectButton`, `MerchantSelect`, and shared `Combobox`; multi-value branch rebuilt on shared `Input` (`sm`) and `Checkbox`"
  - "All five UI-SPEC unnamed rule-editor controls named (`Direction`, `Match value`, `Notes text`, `Split percentage`, `Split notes`) and exercised by role and name in `e2e/tests/rules.spec.ts`"
  - "D-14 split percentage validation (`0` to `100` decimal, `'Enter a percentage from 0% to 100%.'`, empty-draft preservation, `AmountFields` Save gating) backed by failing-first e2e tests"
affects: [03-13, 03-15]

plan_head_before: 06f54db71b3ec92f09dddbe55823d242ea3a2d63
plan_head_after: 3c4c7ac446ca53a8999aa0046797769039124147
commits: 2

actuals:
  tokens: 11471
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Single-value `OptionPicker` delegates by condition `kind` (`category` -> `CategorySelectButton` with `allowNone={false}`, `allowCreate={false}`, `includeHidden`; `payee` -> `MerchantSelect`; otherwise -> shared `Combobox` at `sm`)"
    - "Multi-value `OptionPicker` keeps a popover checklist using shared `Input` (`sm`, ref-focused on open without `autoFocus` lint warning) and shared `Checkbox` rows without nested buttons"
    - "Visually hidden labels via `Field` / `NumberField` `className='... [&>label]:sr-only'` so row density is unchanged while every control keeps a proper `<label for>` association (zero `strayLabels`)"
    - "Non-empty `NONE_OPTION = '__none__'` sentinel in `Tag` and `Household` `Combobox` lists matching `EditCategoryModal` (`03-11`)"
    - "Compact `sm` (`h-8`) desktop `DatePicker` styling via `className='w-full [&>[role=group]]:h-8 [&>[role=group]>button]:size-7 [&>span:first-child]:sr-only [&>label>span:first-child]:sr-only'` without touching out-of-scope `ui/DatePicker.tsx`"

key-files:
  created:
    - .planning/phases/03-screens-on-shared-controls/03-07-SUMMARY.md
  modified:
    - client/src/components/rules/OptionPicker.tsx
    - client/src/components/rules/RuleEditorModal.tsx
    - e2e/tests/rules.spec.ts
    - e2e/tests/accessibility.spec.ts

key-decisions:
  - "OptionPicker form decision (Claude's discretion within D-05 and D-06): single-value OptionPicker delegates to CategorySelectButton (categories), MerchantSelect (payees), and shared Combobox (accounts and other user-grown lists); multi-value OptionPicker keeps its popover checklist built on shared Input (sm) and Checkbox"
  - "Preserved shared `ui/DatePicker.tsx` untouched (out of scope for 03-07 and scheduled for 03-03) and sized the desktop date group to `h-8` (`sm`) via `className` while keeping the 44 px native phone date input intact"
  - "Used `useRef` focus on popover open in `MultiOptionPicker` instead of JSX `autoFocus`, reducing the repository ESLint warning count from 126 to 125"
  - "Updated `e2e/tests/accessibility.spec.ts` (`the rule editor's fields show a brand focus ring`) per orchestrator notes to query the shared `Select` trigger button, check the single-value Account `Combobox` `[role=group]` focus ring, check the multi-value `OptionPicker` button focus ring, and assert `strayLabels(dialog)` is empty"

patterns-established:
  - "Visually hidden `Field` / `NumberField` labels in dense builder rows via `[&>label]:sr-only`"
  - "Rule condition pickers route single values to the entity's canonical picker and multiple values to the shared-control `MultiOptionPicker`"

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: "Split percentage in `RuleEditorModal.tsx` converted from raw `type='number'` to shared `NumberField` (`Split percentage`, `0..100` decimal, `%` suffix, `sm`, `'Enter a percentage from 0% to 100%.'`, Save gated via `AmountFields`), verified test-first"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/rules.spec.ts (7 passed, including split percent validation and clear-to-empty tests)"
        status: pass
      - kind: other
        ref: "grep -c 'type=\"number\"' client/src/components/rules/RuleEditorModal.tsx => 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "All fixed lists, user-grown lists, condition dates, tag-list typing box, notes inputs, apply checkbox, CurrencyInput callers, and `OptionPicker` (single-value delegation + multi-value shared checklist) migrated onto shared controls with all 5 UI-SPEC accessible names wired and tested"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/rules.spec.ts tests/transaction-presets.spec.ts tests/accessibility.spec.ts (22 passed)"
        status: pass
      - kind: other
        ref: "perl raw-control check on OptionPicker.tsx + RuleEditorModal.tsx => 0; 5/5 UI-SPEC names in RuleEditorModal.tsx and rules.spec.ts; client tsc + build + 98/98 vitest files (930 tests); e2e tsc; lint tests (86/86) and eslint (0 errors, 125/128 warnings)"
        status: pass
    human_judgment: false

duration: 14 min
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 07: Rule Editor and OptionPicker on Shared Controls Summary

**RuleEditorModal and OptionPicker now use only shared form controls (`Select`, `Combobox`, `DatePicker`, `NumberField`, `Field` + `Input`, `Checkbox`, `CurrencyInput`, `CategorySelectButton`, `MerchantSelect`), with D-14 decimal percentage validation (`0` to `100`) tested first and all five UI-SPEC accessible names verified end to end.**

## Performance

- **Duration:** 14 min
- **Started:** 2026-11-19T14:34:54Z
- **Completed:** 2026-11-19T14:48:33Z
- **Tasks:** 2
- **Files modified:** 4 (`client/src/components/rules/OptionPicker.tsx`, `client/src/components/rules/RuleEditorModal.tsx`, `e2e/tests/rules.spec.ts`, `e2e/tests/accessibility.spec.ts`)

## Accomplishments

- **Task 1 (TDD, D-14):** Replaced the raw `<input type="number">` split percentage field in `RuleEditorModal.tsx` with the shared `NumberField` (`label="Split percentage"`, `min={0}`, `max={100}`, `allowDecimal`, `suffix="%"`, `fieldSize="sm"`, `errorMessage={percentRangeMessage(0, 100)}`, visually hidden label via `[&>label]:sr-only`), wired inside the existing `<AmountFields>` provider so invalid or empty drafts show `'Enter a percentage from 0% to 100%.'` and disable `Save rule`.
- **Task 2 (Shared controls & OptionPicker):**
  - Replaced all seven fixed lists (`How conditions combine`, `Field`, `Operator`, `Direction`, `Action`, `Tax return label`, `Split amount type`) with the shared `Select` at `fieldSize="sm"`, preserving exact options, order, and values.
  - Replaced `Tag` and `Household` lists with the shared `Combobox` at `fieldSize="sm"` using `NONE_OPTION = '__none__'` to preserve `'Choose a tag…'` and `'Choose a household…'`.
  - Replaced the condition `<input type="date">` (single and between range) with the shared `DatePicker` styled to `sm` (`h-8`) on desktop while keeping the 44 px native phone date input, saving exact `YYYY-MM-DD` strings.
  - Replaced the condition text value, action notes text, split notes, and `TagInput` typing box with the shared `Input` at `fieldSize="sm"` (with `Field` visually-hidden labels for `Match value`, `Notes text`, and `Split notes`).
  - Replaced the `Apply to existing transactions after saving` wrapping `<label><input type="checkbox">` with the shared `Checkbox` (no outer `<label>`).
  - Removed duplicate border/ring classes (`fieldClass`) from every `CurrencyInput` caller in `RuleEditorModal.tsx`, setting `fieldSize="sm"` and explicit accessible names (`Amount`, `Minimum amount`, `Maximum amount`, `Split amount`).
  - Rebuilt `OptionPicker.tsx`: single-value conditions delegate by `kind` to `CategorySelectButton` (categories, `allowNone={false}`, `allowCreate={false}`, `includeHidden`), `MerchantSelect` (payees), or shared `Combobox` (`sm`, accounts and other user-grown lists); multi-value conditions keep the popover checklist rebuilt on shared `Input` (`sm`, ref-focused on open) and shared `Checkbox` rows with shared `fieldClasses` and no `ring-brand-400` or one-off colours.
  - Updated `e2e/tests/rules.spec.ts` and `e2e/tests/accessibility.spec.ts` to use `chooseOption`, `fillDate`, `setToggle`, and all five new UI-SPEC accessible names.

## OptionPicker Decision

Per the audit row ("OptionPicker: Combobox, decide in Phase 3") and D-05 / D-06:
- **Single-value (`!multiple`):** Delegates to the canonical picker of the condition field's kind:
  - `kind="category"` -> `CategorySelectButton` (backed by `CategoryPicker`, with `allowNone={false}`, `allowCreate={false}`, `includeHidden` for D-15 parity).
  - `kind="payee"` -> `MerchantSelect` (backed by shared `Combobox`).
  - `kind="account"` (or unspecified) -> shared `Combobox` (`fieldSize="sm"`).
- **Several-values (`multiple`):** Keeps `OptionPicker`'s popover checklist, rebuilt on shared `fieldClasses` on the trigger button, shared `Input` (`fieldSize="sm"`, `aria-label="Search options"`) for filtering, and shared `Checkbox` rows inside the scrollable list (no nested buttons, `Escape` closes only the popover, empty state says `"No matching options"`).

## Behaviour changes

### D-14 Split percentage (`RuleEditorModal.tsx` -> `NumberField`)

- **Old behaviour:** `<input type="number" min={0} max={100} step="any">` with no `<label>` or `aria-label` (role `spinbutton`), snapping cleared text to `0` (`Number(e.target.value) || 0`), silently clamping values over `100` to `100`, showing no validation message, and never disabling `Save rule`.
- **New behaviour (D-14):** Shared `NumberField` (role `textbox`, accessible name `'Split percentage'`, `inputMode="decimal"`, `fieldSize="sm"`, `%` suffix). Typing `'100.5'` keeps `'100.5'` visible, displays `<span role="alert">Enter a percentage from 0% to 100%.</span>`, and disables `Save rule` via `AmountFields`. Typing `'50.5'` clears the error, re-enables `Save rule`, and saves `50.5`. Selecting all and pressing Backspace leaves the field empty (`''`, not `'0'`) and disables `Save rule`.
- **Failing-first TDD RED run against old code** (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/rules.spec.ts -g "split percent"`):
  - Exit code `1` (`2 failed`):
    1. `[desktop] › tests/rules.spec.ts:145:3 › rules › split percent validates decimals from 0 to 100 and gates Save`:
       `Error: expect(locator).toBeVisible() failed — Locator: getByRole('dialog', { name: 'New rule' }).getByRole('textbox', { name: 'Split percentage' }) — Error: element(s) not found` (old control was an unnamed `spinbutton` `type="number"` with no `'Split percentage'` name, no validation copy, and no Save gating).
    2. `[desktop] › tests/rules.spec.ts:177:3 › rules › clearing split percent leaves the field empty rather than snapping to 0`:
       `Error: locator.click: Test timeout of 30000ms exceeded — waiting for getByRole('dialog', { name: 'New rule' }).getByRole('textbox', { name: 'Split percentage' })`.
- **GREEN run after Task 1:** `tests/rules.spec.ts` — `6 passed (22.6s)`, `grep -c 'type="number"' client/src/components/rules/RuleEditorModal.tsx` -> `0`.

## Selector changes

| spec:line | before | after | reason |
| --- | --- | --- | --- |
| `e2e/tests/rules.spec.ts:43` (was `:33`) | `dialog.getByRole('combobox', { name: 'Field' }).selectOption({ label: 'Payee name' })` | `chooseOption(dialog.getByRole('button', { name: /Field$/ }), 'Payee name')` | `Field` moved from native `<select>` (`combobox`) to shared `Select` (desktop `button` trigger + listbox) |
| `e2e/tests/rules.spec.ts:44` (was `:34`) | `dialog.getByRole('combobox', { name: 'Operator' }).selectOption({ label: 'contains' })` | `chooseOption(dialog.getByRole('button', { name: /Operator$/ }), 'contains')` | `Operator` moved from native `<select>` (`combobox`) to shared `Select` (desktop `button` trigger + listbox) |
| `e2e/tests/rules.spec.ts:45` (was `:35`) | `dialog.getByRole('textbox', { name: 'Text…' }).fill('coffee')` | `dialog.getByRole('textbox', { name: 'Match value' }).fill('coffee')` | Condition text input previously had no label (fell back to placeholder `'Text…'`); now named `'Match value'` per `03-UI-SPEC.md` |
| `e2e/tests/rules.spec.ts:63-66` (was `:53-55`) | `dialog.getByRole('checkbox', { name: 'Apply to existing transactions after saving' }).check()` | `setToggle(dialog.getByRole('checkbox', { name: 'Apply to existing transactions after saving' }), true)` | Checkbox moved to shared React Aria `Checkbox` (`03-06-SUMMARY.md` "For 03-07"), whose hidden 1 px input sits behind `<span aria-hidden="true">` |
| `e2e/tests/accessibility.spec.ts:296` | `dialog.getByLabel('Field', { exact: true }).first()` + `field.selectOption('account')` | `dialog.getByRole('button', { name: /Field$/ }).first()` + `chooseOption(field, 'Account')` | `Field` moved from native `<select>` to shared `Select`, whose desktop trigger is a `button` named `"<chosen> Field"` |
| `e2e/tests/accessibility.spec.ts:305-324` (was `:306`) | `dialog.getByRole('button', { name: 'Choose…' })` | `dialog.getByRole('combobox', { name: 'Account' })` (checking `[role="group"]` boxShadow) + switch `Operator` to `'is one of'` and check `dialog.getByRole('button', { name: 'Account: Choose one or more…' })` + `strayLabels(dialog)` | Single-value Account condition now delegates to shared `Combobox` (role `combobox`, focus ring on `[role="group"]`); multi-value Account keeps `OptionPicker`'s button trigger (`'Account: Choose one or more…'`) |

## Task Commits

Each task was committed atomically on `worktree-agent-p0307-a1`:

1. **Task 1: Split percent to NumberField, test first (D-14)** - `e34edb3d` (`feat(03-07): move split percent to shared NumberField with D-14 validation`)
2. **Task 2: Rule editor lists, date, tag box and OptionPicker** - `3c4c7ac4` (`feat(03-07): move rule editor controls and OptionPicker onto shared controls`)

## Files Created/Modified

- `client/src/components/rules/OptionPicker.tsx` - Split into `SingleOptionPicker` (delegating to `CategorySelectButton`, `MerchantSelect`, or shared `Combobox`) and `MultiOptionPicker` (shared `fieldClasses` trigger, shared `Input` `sm` filter with ref-focus, shared `Checkbox` rows, Escape-closes-list-only, `"No matching options"`).
- `client/src/components/rules/RuleEditorModal.tsx` - Replaced all 18 remaining raw form controls with shared `Select`, `Combobox`, `DatePicker`, `NumberField`, `Field` + `Input`, `Checkbox`, and `CurrencyInput` (`sm`), added the five UI-SPEC accessible names, and removed `fieldClass`.
- `e2e/tests/rules.spec.ts` - Added D-14 split percentage tests and a full shared-controls rule creation test exercising all five new accessible names, `fillDate`, `Combobox`, `CategorySelectButton`, multi-value `OptionPicker`, and `TagInput`; updated moved selectors to `chooseOption` and `setToggle`.
- `e2e/tests/accessibility.spec.ts` - Updated `the rule editor's fields show a brand focus ring` for the shared `Select` button, single-value Account `Combobox` group ring, multi-value `OptionPicker` trigger ring, and `strayLabels(dialog)` check.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Scope Isolation / 03-01 Binding 2] Sized `DatePicker` to `sm` via `className` without editing out-of-scope `ui/DatePicker.tsx`**
- **Found during:** Task 2 (`RuleEditorModal.tsx` condition date)
- **Issue:** `client/src/components/ui/DatePicker.tsx` has no `fieldSize` prop yet (`03-01-SUMMARY.md` Binding 2), and `ui/DatePicker.tsx` is outside 03-07's scope and scheduled for `03-03`.
- **Fix:** Passed `SM_DATE_PICKER_CLASS` (`w-full [&>[role=group]]:h-8 [&>[role=group]>button]:size-7 [&>span:first-child]:sr-only [&>label>span:first-child]:sr-only`) to `DatePicker` in `RuleEditorModal.tsx`, matching the 32 px desktop `sm` height while preserving the 44 px native phone date input and screen-reader / `fillDate` label association. Ready to adopt `fieldSize="sm"` once `DatePicker` adds it.
- **Files modified:** `client/src/components/rules/RuleEditorModal.tsx`
- **Committed in:** `3c4c7ac4`

**2. [Orchestrator directive] Updated `e2e/tests/accessibility.spec.ts` for changed rule-editor control roles**
- **Found during:** Task 2 verification (`accessibility.spec.ts:285-314`)
- **Issue:** `the rule editor's fields show a brand focus ring` queried the old native `Field` `<select>` via `getByLabel('Field', { exact: true }).selectOption('account')` and the old single-value Account button trigger `'Choose…'`.
- **Fix:** Updated the test to use `getByRole('button', { name: /Field$/ })` + `chooseOption`, verify the brand focus ring on both the single-value Account `Combobox`'s `[role="group"]` and the multi-value `OptionPicker` button trigger (`'Account: Choose one or more…'`), and assert `strayLabels(dialog)` is empty.
- **Files modified:** `e2e/tests/accessibility.spec.ts`
- **Committed in:** `3c4c7ac4`

---

**Total deviations:** 2 (1 scope-isolation workaround for `DatePicker` `sm`, 1 orchestrator-mandated role update in `accessibility.spec.ts`)
**Impact on plan:** Zero out-of-scope shared UI edits; all accessibility, label, focus-ring, and e2e checks pass cleanly.

## Threat Model Verification

- **T-03-09 (split percent tampering):** `NumberField` enforces decimal bounds `0` to `100` matching `server/src/routes/rules.ts` `splitPartSchema`; invalid or blank drafts never write to rule state and disable `Save rule` via `AmountFields`. Verified end to end in `e2e/tests/rules.spec.ts`.
- **T-03-10 (condition values):** Single-value pickers (`CategorySelectButton`, `MerchantSelect`, `Combobox`) and multi-value `OptionPicker` return the exact entity IDs the native selects and hand-rolled picker did. Verified by `GET /api/rules` payload assertions in `e2e/tests/rules.spec.ts`.
- **T-03-SC (npm installs):** No packages added (D-02); only lockfile `npm ci` was run in the fresh worktree with `.npmrc` `ignore-scripts=true` intact.

## Verification

- Precondition check: `grep -c '^Reconcile: match$' .planning/phases/03-screens-on-shared-controls/03-01-SUMMARY.md` -> `1`; `client/src/components/ui/NumberField.tsx` exists.
- `grep -c 'type="number"' client/src/components/rules/RuleEditorModal.tsx` -> `0` (was `1`).
- `perl` raw-control check on `OptionPicker.tsx` + `RuleEditorModal.tsx` -> `0` (was `19`).
- UI-SPEC accessible names check (`Direction|Match value|Notes text|Split percentage|Split notes`):
  - `client/src/components/rules/RuleEditorModal.tsx` -> `5`
  - `e2e/tests/rules.spec.ts` -> `5`
- `grep -c 'selectOption' e2e/tests/rules.spec.ts` -> `0`.
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/rules.spec.ts tests/transaction-presets.spec.ts tests/accessibility.spec.ts` -> **22 passed** (7 `rules.spec.ts`, 2 `transaction-presets.spec.ts`, 13 `accessibility.spec.ts`).
- `cd client && PATH=/opt/homebrew/opt/node@24/bin:$PATH npx tsc --noEmit` -> passed (0 errors).
- `cd e2e && PATH=/opt/homebrew/opt/node@24/bin:$PATH npx tsc --noEmit` -> passed (0 errors).
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm run build --prefix client` -> passed (`tsc -b && vite build`).
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm test --prefix client` -> **98 files / 930 tests passed**.
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint test` -> **86 passed, 0 failed**.
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint run lint` -> **0 errors, 125 warnings** (cap 128; down 1 from 126, 0 warnings in modified files).

## Issues Encountered

- Running `npm ci` in `client/`, `server/`, `e2e/`, and `lint/` was required inside the fresh git worktree before type-checks, lint, builds, and Playwright tests could execute (using lockfiles with `.npmrc` `ignore-scripts=true` intact).

## Next Phase Readiness

- Rule editor (`RuleEditorModal.tsx`) and `OptionPicker.tsx` are completely migrated onto shared controls with zero raw form inputs remaining.
- `.planning/STATE.md` and `.planning/ROADMAP.md` were left untouched for the orchestrator's post-wave merge.

## Self-Check: PASSED

- Files verified on disk: `client/src/components/rules/OptionPicker.tsx`, `client/src/components/rules/RuleEditorModal.tsx`, `e2e/tests/rules.spec.ts`, `e2e/tests/accessibility.spec.ts`, `.planning/phases/03-screens-on-shared-controls/03-07-SUMMARY.md`.
- Commits verified in `worktree-agent-p0307-a1` ancestry: `e34edb3d`, `3c4c7ac4`.
- `.planning/STATE.md`, `.planning/ROADMAP.md`, and `client/src/components/ui/*` untouched.
- No stubs, placeholders, skips, sleeps, or new threat surface introduced.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
