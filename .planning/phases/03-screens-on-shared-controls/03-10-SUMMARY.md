---
phase: 03-screens-on-shared-controls
plan: 10
subsystem: ui
tags: [shared-controls, budget, money-moves, targets, payday, category-picker, currency-input, number-field, date-picker, d-14, wave-g, wavg-05]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (`Reconcile: match`); 03-04 `CategorySelectButton` `extraItem`/`hint`/`groups`/`allowNone`/`allowCreate`/`includeHidden`; 03-02 shared Select, Combobox, DatePicker, Checkbox, NumberField, CurrencyInput"
provides:
  - "`MoneyMoves.tsx` From/To on `CategorySelectButton` ('Move from', 'Move to') with '($X available)' hints and To's pinned 'Ready to assign' (same `ready-to-assign` value); amount on `CurrencyInput` with the forwarded ref"
  - "`TargetCard.tsx` on shared `Select`, `CurrencyInput`, `DatePicker` and a `NumberField` cycle bounded 1 to 60, Save target behind `AmountFields`"
  - "`PaydayPlan.tsx` editor, funding panel and plan list on `CurrencyInput`, `CategorySelectButton`, shared `Select`, `Combobox`, `DatePicker`, `Checkbox` and a `NumberField` percent bounded 0 to 100; `MoneyInput` removed"
  - "Two D-14 e2e cases (target cycle, payday percent), each committed failing first"
affects: [03-15]

tech-stack:
  added: []
  patterns:
    - "A `CategorySelectButton` over a caller's own category subset: filter `useCategories()` groups to the ids the screen was given, with `includeHidden` and `allowCreate={false}`, so the picker offers exactly the old `<select>`'s options"
    - "`CurrencyInput` inside a `<form>` also passes `onTextChange` (non-null cents) so Enter submits what was just typed; it commits on blur otherwise"
    - "A visible label beside a HelpTip: `aria-hidden` text plus `DatePicker hideLabel` with the same name"

key-files:
  created:
    - .planning/phases/03-screens-on-shared-controls/03-10-SUMMARY.md
  modified:
    - client/src/components/budget/MoneyMoves.tsx
    - client/src/components/budget/TargetCard.tsx
    - client/src/components/budget/PaydayPlan.tsx
    - e2e/tests/envelope-funding.spec.ts
    - e2e/tests/targets.spec.ts
    - e2e/tests/payday.spec.ts
    - e2e/tests/first-import.spec.ts
    - e2e/tests/polish.spec.ts

key-decisions:
  - "Move money's pickers offer the categories the panel is given (the `categories` prop), not every category: `useCategories()` groups filtered to those ids, hidden ones kept, inline creation off"
  - "The payday rule's category picker offers exactly `/payday/categories` (what the server funds), filtered the same way"
  - "Dates the native inputs marked `required` now gate the save button instead (DatePicker's `validationBehavior=\"aria\"` never blocks a native submit): Save target waits for a due date where one is needed; Save payday plan waits for the anchor and for each 'due' rule's date"
  - "Funding method keeps its accessible name `Funding method N` through `aria-label` with an `aria-hidden` visible caption, as the old wrapping label plus aria-label did (D-15)"
  - "Plan name and Time zone stay on the shared `Input` they already used (they never imported Select); only their surroundings were reformatted"

requirements-completed: [WAVG-05]

plan_head_before: 334b3207da43dce9eb8a29a273653745ebf9ae54
plan_head_after: c7ce2a70b46844a4e4a68c5fdc9176e6c428e912
commits: 6

actuals:
  tokens: 24000
  tasks: 3
  commits: 6

coverage:
  - id: D1
    description: "Move money From/To on CategorySelectButton with '($X available)' hints and pinned 'Ready to assign'; amount on CurrencyInput"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "npm --prefix e2e test -- --project=desktop tests/envelope-funding.spec.ts tests/safe-mode.spec.ts (15/15 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Category target editor on shared Select, CurrencyInput, DatePicker and a 1-to-60 NumberField cycle (D-14)"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "npm --prefix e2e test -- --project=desktop tests/targets.spec.ts (3/3 passed; cycle case failed first)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Payday plan editor, funding panel and plan list on shared controls with a 0-to-100 NumberField percent (D-14)"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "npm --prefix e2e test -- --project=desktop tests/payday.spec.ts tests/envelope-funding.spec.ts (13/13 passed; percent case failed first)"
        status: pass
      - kind: e2e
        ref: "npx playwright test --project=desktop tests/accessibility.spec.ts tests/first-import.spec.ts tests/polish.spec.ts tests/budget.spec.ts tests/category-goals.spec.ts tests/planning.spec.ts (70/70 passed)"
        status: pass
      - kind: other
        ref: "perl raw-control gate on MoneyMoves.tsx + TargetCard.tsx + PaydayPlan.tsx => 0 (HEAD was 11)"
        status: pass
    human_judgment: false

duration: 25 min
completed: 2026-11-20
status: complete
---

# Phase 03 Plan 10: Money Moves, Targets and Payday Plan on Shared Controls Summary

**Moved Budget's money moves, category targets and payday plan onto the shared controls (category picker, CurrencyInput, Select, Combobox, DatePicker, Checkbox, NumberField). The target cycle (1 to 60) and the payday percent (0 to 100) are now bounded NumberFields, and each was tested failing first. The three files have 0 raw controls left (11 before).**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-11-20
- **Tasks:** 3 (plus 1 follow-up fix found during Task 3)
- **Files modified:** 8 (3 components, 5 specs) plus this summary

## Accomplishments

- `MoneyMoves.tsx`: From and To are `CategorySelectButton` (`label` 'Move from' / 'Move to', placeholder 'Choose category') over the categories the panel receives, each with the old `({formatCurrency(balance)} available)` hint. To pins `extraItem` 'Ready to assign' with the same `ready-to-assign` value. Amount is `CurrencyInput` (`aria-label` 'Move amount'). It keeps the forwarded `amountField` ref, so a "move from" request still focuses it. Preview move waits under `AmountFields` while the text cannot be read. Visible captions use the shared `Label htmlFor`.
- `TargetCard.tsx`: Target type is the shared `Select` (same `TYPES` labels, its help as `description`). Target amount is `CurrencyInput`. Due/Next due date is the shared `DatePicker` (`isRequired`, no bounds, as before). 'Repeats every (months)' is a `NumberField` with min 1 and max 60, matching `cycleMonths` in `targetConfig.ts`. Save target sits behind `AmountFields`.
- `PaydayPlan.tsx`: expected pay and rule amounts are `CurrencyInput`, and `MoneyInput` is removed. Each rule's category is `CategorySelectButton` (`Category N`). Weekend adjustment, Funding method and Payday are the shared `Select`. The plan list is the shared `Combobox`. The anchor, due and actual dates are the shared `DatePicker`. The income and 'Show archived plans' boxes are the shared `Checkbox`. Percent is a `NumberField` with min 0 and max 100. The server's 'Percentages must total at most 100' still shows through `save.error`, unchanged.
- Payloads unchanged: moves send `{sourceId, destinationId, amount, revision}`, targets the same `TargetInput`, payday plans the same `PaydayConfig` (verified by the specs' API assertions).

## Task Commits

1. **Task 1: Move money on CategoryPicker and CurrencyInput** - `dfd816e3` (feat)
2. **Task 2 RED: target cycle D-14 case** - `829bbb9a` (test)
3. **Task 2: target editor on shared controls** - `2bf19bf3` (feat)
4. **Task 3 RED: payday percent D-14 case** - `e485f1da` (test)
5. **Task 3: payday plan editor on shared controls** - `e2a478e4` (feat)
6. **Follow-up: Enter in a target's amount saves what was just typed** - `c7ce2a70` (fix)

## Failing-first runs

- **Move amount (observable change):** `envelope-funding.spec.ts:132` changed to `toHaveValue('$50')` against the old code. Result: `unexpected value "50.00"` (1 failed). Passes after Task 1, because unfocused CurrencyInput formats as money.
- **Target amount (observable change):** `targets.spec.ts:19` `toHaveValue('$800')` against the old code. Result: `Received: "800.00"` (1 failed). Passes after Task 2.
- **Target cycle (D-14):** `targets.spec.ts:59` against the old code failed at `expect(range).toBeVisible()`, because the number input clamped '61' to 60 and showed no message. Passes after Task 2.
- **Payday percent (D-14):** `payday.spec.ts:229` against the old code failed at `expect(range).toBeVisible()` for '12.5'. Passes after Task 3.
- **Enter in target amount:** the extended cycle case types '700' and presses Enter. Before `c7ce2a70` the target saved the previous $600. It passes after.

## Selector changes

| spec:line | before | after | reason |
| --- | --- | --- | --- |
| `envelope-funding.spec.ts:72-73` | `getByLabel('Move from'/'Move to').selectOption(id)` | `pickMove(page, 'from'/'to', name)`: open the `^Move from: ` button, click `categoryOption(page, /^name/)`, assert the button's name is `Move from: name` | From/To moved from native `<select>` to `CategorySelectButton` (trigger button plus listbox options named `Name ($X available)`) |
| `envelope-funding.spec.ts:131` | `getByLabel('Move to')).toHaveValue(rent.id)` | `moveField(page,'to')).toHaveAccessibleName('Move to: Rent / Mortgage')` | A button has no value; the shown category is in its name (`${label}: ${shown}`) |
| `envelope-funding.spec.ts:132` | `toHaveValue(/^50(\.00)?$/)` | `toHaveValue('$50')` | CurrencyInput shows the formatted amount when not focused (observable change, failing run above) |
| `envelope-funding.spec.ts:133` | `getByLabel('Move from').selectOption(food.id)` | `pickMove(page, 'from', 'Groceries')` | As 72-73 |
| `envelope-funding.spec.ts:152, 159` | `getByLabel('Move from')).toHaveValue(food.id)` | `moveField(page,'from')).toHaveAccessibleName('Move from: Groceries')` | As 131 |
| `envelope-funding.spec.ts:160` | `getByLabel('Move to').selectOption({ label: 'Ready to assign' })` | `pickMove(page, 'to', 'Ready to assign')` | 'Ready to assign' is now the picker's pinned `extraItem` option |
| `targets.spec.ts:21` | `form.getByLabel('Target type').selectOption('refill')` | `chooseOption(phone ? combobox 'Target type' : button /Target type$/, 'Refill to balance')` | Shared Select: a listbox trigger on desktop, a native select on a phone (D-04); picks by the option's label |
| `targets.spec.ts:27` | `form.getByLabel('Target amount').fill('300')` | `typeAmount(form.getByLabel('Target amount'), '300')` | `fill()` races CurrencyInput's focus swap from '$800' to '800.00' (the desktop run saved $800); `typeAmount` is the fixtures' way to type into it |
| `payday.spec.ts:40, 140` | `getByLabel('Anchor payday').fill(isoDay())` | `fillDate(page, 'Anchor payday', isoDay())` | Anchor payday is the shared DatePicker (segments on desktop, native date on a phone) |
| `payday.spec.ts:41, 141` | `getByLabel('Expected take-home pay').fill(...)` | `typeAmount(...)` | CurrencyInput (as `targets.spec.ts:27`) |
| `payday.spec.ts:43-47` | `getByLabel('Category 1', { exact: true }).selectOption(food.id)` | open button `/^Category 1: /`, click `categoryOption(page, 'Groceries', { exact: true })`, assert name `Category 1: Groceries` | Rule category moved to `CategorySelectButton` |
| `payday.spec.ts:48` | `getByLabel('Rule amount 1').fill('400')` | `typeAmount(...)` | CurrencyInput |
| `payday.spec.ts:51, 91, 156, 162, 197, 211` | `.check()` / `.uncheck()` on the income checkboxes | `setToggle(box, true/false)` | Shared React Aria Checkbox hides its 1 px input; `setToggle` clicks the wrapping label and asserts the state |
| `first-import.spec.ts:145-156` | `getByLabel('Anchor payday')).toHaveValue(salary.latestDate)` | the `Anchor payday` group's year/month/day segments have `aria-valuenow` equal to the detected date's parts | The desktop DatePicker is a group of segments with no input value; `aria-valuenow` is independent of the Date format preference |
| `first-import.spec.ts:157` | `toHaveValue(/^3,?200(\.00)?$/)` | `toHaveValue('$3,200')` | CurrencyInput formats when not focused |
| `polish.spec.ts:225` | `getByLabel('Anchor payday')).toBeVisible()` | `getByRole('group', { name: 'Anchor payday', exact: true })).toBeVisible()` | `getByLabel` would also match the DatePicker's segments; the group is the field |

No accessible name was renamed (D-15). 'Move from', 'Move to', 'Move amount', 'Target type', 'Target amount', 'Repeats every (months)', 'Anchor payday', 'Expected take-home pay', 'Category N', 'Funding method N', 'Rule amount N', 'Percent', 'Due date', 'Payday', 'Actual or adjusted payday', 'Plan' and 'Show archived plans' all keep their names. The category buttons append the shown choice (`Move from: Groceries`), which is the shared `CategorySelectButton` contract.

## Behaviour changes

- Amounts show formatted ('$50', '$800', '$3,200') when not focused, as every CurrencyInput does. In Safe mode at "All amounts", that formatter hides them, so the move amount shows no more than before.
- The cycle and the percent no longer clamp or coerce: '61', '0' and '1.5' (cycle) and '12.5' and '101' (percent) show 'Enter a whole number from 1 to 60.' or '… from 0 to 100.' and keep Save unavailable. '12' and '25' save as before.
- Unreadable amount text keeps Preview move, Save target and Save payday plan unavailable (the `AmountFields` gate), instead of a click-time error.
- Required dates gate the save button instead of the browser's native required bubble (see key decisions).
- 'Ready to assign', the category hints and the moves' available figures use the same `formatCurrency` as the old `<option>` text (T-03-16). `safe-mode.spec.ts` passes.

## Deleted files

None. (`MoneyInput` was a function inside `PaydayPlan.tsx` and is removed, since nothing else called it.)

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Enter in the target amount saved the previous amount**
- **Found during:** Task 3 (applying the same pattern to the payday editor's amounts)
- **Issue:** CurrencyInput commits on blur. In TargetCard's `<form>`, pressing Enter submits without a blur, so the old amount was saved. The old text field updated on every keystroke.
- **Fix:** `onTextChange` sets the amount on every readable keystroke. The payday editor's amounts got the same from the start.
- **Files modified:** `client/src/components/budget/TargetCard.tsx`, `e2e/tests/targets.spec.ts` (the cycle case now types '700' + Enter and checks the saved cycle and amount through the API; it failed before the fix with $600)
- **Commit:** `c7ce2a70`

**2. [Rule 3 - Blocking] Two specs outside `files_modified` queried moved controls**
- **Found during:** Task 3 (orchestrator note 2: run every spec that references a changed control)
- **Issue:** `first-import.spec.ts:145-146` and `polish.spec.ts:225` read the Anchor payday and Expected take-home pay fields by their old shape.
- **Fix:** Updated per the selector table. Both specs pass.
- **Commit:** `e2a478e4`

**3. [Rule 2 - Missing critical] Native `required` on the dates**
- **Found during:** Tasks 2 and 3
- **Issue:** The shared DatePicker uses `validationBehavior="aria"`, so it does not block a native submit like the old `<input type="date" required>` did.
- **Fix:** The save buttons wait for those dates (target due date where needed; the payday anchor and each 'due' rule's date).
- **Commits:** `2bf19bf3`, `e2a478e4`

**Total deviations:** 3 auto-fixed. **Impact:** same values saved as before; no payload change.

## Verification

- Preconditions: `grep -c '^Reconcile: match$' 03-01-SUMMARY.md` gives 1; `grep -c extraItem CategoryPicker.tsx` gives 16.
- `npm --prefix e2e test -- --project=desktop tests/envelope-funding.spec.ts tests/safe-mode.spec.ts`: **15 passed**
- `npm --prefix e2e test -- --project=desktop tests/targets.spec.ts`: **3 passed** (after `c7ce2a70`)
- `npm --prefix e2e test -- --project=desktop tests/payday.spec.ts tests/envelope-funding.spec.ts`: **13 passed**
- `npx playwright test --project=desktop tests/accessibility.spec.ts tests/first-import.spec.ts tests/polish.spec.ts tests/budget.spec.ts tests/category-goals.spec.ts tests/planning.spec.ts`: **70 passed** (orchestrator note 1: accessibility always run)
- Raw-control gate (`perl`, Task 3) on MoneyMoves.tsx, TargetCard.tsx and PaydayPlan.tsx: **0** (HEAD before: 11)
- `npm --prefix lint test`: 86/86 passed. `npm --prefix lint run lint`: 0 errors, 125 warnings (cap 128), none in the changed files.
- `npm test --prefix client`: 101 files / 932 tests passed. `npm run build --prefix client`: built. `tsc --noEmit` passes for client and e2e.
- Phone project: no `e2e/tests/phone/` spec queries a changed control (grep), so it was not run. The phone-viewport variants in `envelope-funding`, `targets` and `payday` (desktop project at 390 px) pass. `demo/payday.spec.ts` only opens the panel and reads text (grep), so it was not run.
- No `crypto.randomUUID`; no unit test uses `hookTestHarness`. STATE.md and ROADMAP.md were not touched.

## Self-Check: PASSED

- All 3 tasks are committed on `worktree-agent-p0310-a1`: `dfd816e3`, `829bbb9a`, `2bf19bf3`, `e485f1da`, `e2a478e4`, `c7ce2a70`.
- The modified files exist and the gate prints 0. Both D-14 cases failed first and pass now. No STATE.md or ROADMAP.md change.
