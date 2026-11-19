---
phase: 03-screens-on-shared-controls
plan: 14
subsystem: ui
tags:
  [
    react-aria,
    shared-controls,
    receipts,
    datepicker,
    combobox,
    select,
    checkbox,
    category-picker,
    wavg-05,
  ]

requires:
  - phase: 03-screens-on-shared-controls
    provides: '03-01 D-16 reconciliation (`Reconcile: match`) and 03-04 `CategorySelectButton` `groups`/`allowCreate`/`includeHidden` pass-through'
provides:
  - '`ReceiptEditor.tsx` on shared `DatePicker` (Date), `CategorySelectButton` (`Item N category`), `Combobox` (Account), `Input` and `CurrencyInput`, with `useCanSave` + `SavingPausedHint` on Save'
  - '`ReceiptsTab.tsx` receipt settings on shared `Checkbox` (four toggles), `Select` (Who reads them), `Combobox` (local Model) and `Input` (API key, cloud Model, Server address)'
affects: [03-15]

tech-stack:
  added: []
  patterns:
    - 'Line-item rows keyed by a stable key (server line item id, or `newClientId()` for a new row), stripped before saving'
    - "A Combobox whose choice is saved at once ignores `onChange('')` (emptying the text to search), so a mid-edit clear is never saved"

key-files:
  created:
    - .planning/phases/03-screens-on-shared-controls/03-14-SUMMARY.md
  modified:
    - client/src/components/receipts/ReceiptEditor.tsx
    - client/src/components/receipts/ReceiptsTab.tsx
    - e2e/tests/receipts-tab.spec.ts
    - e2e/tests/receipts-reader.spec.ts

key-decisions:
  - "Merchant, notes, item descriptions and the search field stay on the shared `Input` (owner's answer: merchant text fields stay Input)"
  - 'Item categories pass `groups`, `allowCreate={false}` and `includeHidden`, so the list matches the old native select (every category, `Uncategorised` as none, no inline create)'
  - 'Wired `useCanSave()` and `<SavingPausedHint />` onto the receipt Save button: the plan said to keep them, but the file had neither (CLAUDE.md §Client)'
  - "The local Model Combobox is not `optional` and ignores `''`: React Aria clears the selection when the text is emptied to search, and saving that would drop the model mid-edit. The old `Choose a model…` empty option (unset the model) is no longer offered; reading is still turned off with its own checkbox"

requirements-completed: [WAVG-05]

plan_head_before: 6c48bb2e96aa917438c57430b57548eeb1885df8
plan_head_after: a605a6f50188f776ca182ea0d2a0fecce173b9c3
commits: 3

actuals:
  tasks: 2
  commits: 3

coverage:
  - id: D1
    description: 'Receipt editor on shared DatePicker, CategorySelectButton, Combobox, Input and CurrencyInput; Save on useCanSave'
    requirement: 'WAVG-05'
    verification:
      - kind: e2e
        ref: 'e2e/tests/receipts-tab.spec.ts'
  - id: D2
    description: 'Receipt settings on shared Checkbox, Select, Combobox and Input; photo input stays native'
    requirement: 'WAVG-05'
    verification:
      - kind: e2e
        ref: 'e2e/tests/receipts-reader.spec.ts'

duration: ~40min
completed: 2026-11-20
---

# Phase 3 Plan 14: Receipt dialogs on shared controls Summary

**Receipt editor and receipt settings moved onto the shared DatePicker, CategorySelectButton, Combobox, Select, Checkbox and Input; only the scan-a-receipt photo input stays native**

## Performance

- **Duration:** ~40 min
- **Completed:** 2026-11-20
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Receipt editor: Date is the shared `DatePicker` (optional, so it can be cleared as before), each item's category is `CategorySelectButton` named `Item N category: <shown>`, the account for a new transaction is a `Combobox` over open accounts with the `Choose an account…` wording, and the item category's extra bordered wrapper is gone.
- Line-item rows now have stable keys, so removing a row never hands its draft amount or open picker to the next one.
- The Save button follows `useCanSave()` and shows `<SavingPausedHint />`.
- Receipt settings: the three receipt toggles and "Read new photos when they are added" are shared `Checkbox`es with the label and hint as children; the provider is the shared `Select` (same values); the local model is a `Combobox` over the models the server reports (same labels, vision models first); the API key stays a password `Input` with `autoComplete="off"` and the saved key is never put in it.

## Task Commits

1. **Task 1: Receipt editor** - `21a88c6b` (feat)
2. **Task 2: Receipt reader settings** - `eeef4901` (feat)
3. **Task 2 fix: save the local model only when one is picked** - `a605a6f5` (fix)

## Files Created/Modified

- `client/src/components/receipts/ReceiptEditor.tsx` - DatePicker, CategorySelectButton, Combobox; stable row keys; useCanSave + SavingPausedHint
- `client/src/components/receipts/ReceiptsTab.tsx` - Checkbox, Select (ui/Select), Combobox; `Select` no longer imported from ui/Input
- `e2e/tests/receipts-tab.spec.ts` - fillDate, category picker, account Combobox, setToggle
- `e2e/tests/receipts-reader.spec.ts` - model Combobox pick, setToggle, DatePicker segment check

## Selector changes

| Spec                              | Before                                                                                                                                  | After                                                                                                                                      | Reason                                                                                                                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `receipts-tab.spec.ts` (4 places) | `getByLabel('Date', { exact: true }).fill(isoDay())`                                                                                    | `fillDate(dialog, 'Date', isoDay())`                                                                                                       | Date is the shared DatePicker (segments), not a native date input (D-07)                                                                |
| `receipts-tab.spec.ts` (2 loops)  | `getByLabel('Item N category').selectOption(id)`                                                                                        | `getByRole('button', { name: /^Item N category:/ }).click()` then `categoryOption(dialog, name, { exact: true }).click()`                  | Native select became CategorySelectButton; its name is `Item N category: <shown>` (prefix unchanged, D-15) and rows are listbox options |
| `receipts-tab.spec.ts`            | `getByLabel('Account').selectOption(card.id)`                                                                                           | `getByRole('combobox', { name: 'Account' }).fill('Card')` then the `Card` option                                                           | Native select became the shared Combobox (user-grown list)                                                                              |
| `receipts-tab.spec.ts`            | `getByLabel(/Autosplit…/).uncheck()`, `getByLabel(/Tag "Receipt"/).uncheck()`                                                           | `setToggle(…, false)`                                                                                                                      | Shared Checkbox hides React Aria's 1 px input; the wrapping label takes the click                                                       |
| `receipts-reader.spec.ts`         | `getByLabel('Model').selectOption('qwen3-vl:4b-instruct')` and `getByRole('option', { name: 'qwen2.5:3b (text only)' }).toBeAttached()` | `getByRole('combobox', { name: 'Model' }).fill('qwen')`, the text-only option visible in the listbox, then click `/^qwen3-vl:4b-instruct/` | Local model is the shared Combobox; its options exist only while the list is open                                                       |
| `receipts-reader.spec.ts`         | `reading.check()`                                                                                                                       | `setToggle(reading, true)`                                                                                                                 | Shared Checkbox (as above)                                                                                                              |
| `receipts-reader.spec.ts`         | `getByLabel('Date', { exact: true }).toHaveValue(isoDay())`                                                                             | `group 'Date'` segments' `aria-valuenow` equal today's year, month and day                                                                 | DatePicker has no single input value; the segments hold the day                                                                         |

Accessible names are unchanged: `Date`, `Item N category`, `Account`, `Who reads them`, `Model`, `API key`, `Server address`, and the toggles' label-plus-hint text.

## Stays native

- `client/src/components/receipts/ReceiptsTab.tsx` — the scan-a-receipt photo input (`<input type="file" accept="image/*" capture="environment">`, "Scan receipt: take a photo"), D-17: the browser's file dialog / camera. It is the only native input left in either file.

## Deleted files

None.

## Decisions Made

See `key-decisions` above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing] Save button had no useCanSave / SavingPausedHint**

- **Found during:** Task 1
- **Issue:** The plan said to keep them, but `ReceiptEditor.tsx` had neither.
- **Fix:** Added `useCanSave()` to the Save button's `disabled` and `<SavingPausedHint />` above it.
- **Commit:** `21a88c6b`

**2. [Rule 2 - Missing] Index keys on line-item rows**

- **Issue:** Rows holding CurrencyInput drafts and a picker were keyed by index (orchestrator note 3).
- **Fix:** Stable key per row (server id, or `newClientId()`), stripped before saving.
- **Commit:** `21a88c6b`

**3. [Rule 1 - Bug] Clearing the Model Combobox text saved no model**

- **Found during:** Task 2 review
- **Issue:** React Aria clears the selection when the text is emptied to search; the handler saved `model: null` at once.
- **Fix:** Ignore `''`; the Combobox is not `optional`. The old "Choose a model…" unset choice is gone (see key-decisions).
- **Commit:** `a605a6f5`

## Verification

- `npm --prefix e2e test -- --project=desktop tests/receipts-tab.spec.ts`: 3 passed (after Task 1)
- `npm --prefix e2e test -- --project=desktop tests/receipts-reader.spec.ts tests/receipts-tab.spec.ts tests/receipts-tax.spec.ts`: 6 passed (after the final commit)
- Plan gate (perl, both receipt files): printed `0` (HEAD was 6); `ReceiptsTab.tsx` keeps exactly one `type="file"`
- `cd e2e && npx playwright test --project=desktop tests/accessibility.spec.ts`: 13 passed
- Specs grepped for every changed name (`Date`, `Item N category`, `Account`, `Model`, `Who reads them`, the toggle labels): only the receipts specs reference them; `Search transactions` (files.spec.ts) is unchanged; no phone spec opens the receipt dialogs
- `npm test --prefix client`: 101 files, 933 tests passed; `tsc -b` clean
- Lint: 0 errors, 124 warnings (cap 128), none in the receipt files

## Threat Model Verification

- T-03-22: the API key field is still the shared `Input` with `type="password"` and `autoComplete="off"`; its value is only local typing (`key`), cleared after save; the saved key is never placed in it.
- T-03-SC: no package added.

## Issues Encountered

None.

## User Setup Required

None.

## Next Phase Readiness

Receipt dialogs are on the shared set; no gallery specimen added, so no baselines to regenerate.

## Self-Check: PASSED

- Files exist: ReceiptEditor.tsx, ReceiptsTab.tsx, both specs, this SUMMARY
- Commits exist: 21a88c6b, eeef4901, a605a6f5
- No STATE.md or ROADMAP.md change
