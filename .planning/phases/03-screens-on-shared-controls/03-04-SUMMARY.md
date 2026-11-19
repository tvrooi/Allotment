---
phase: 03-screens-on-shared-controls
plan: 04
subsystem: ui
tags: [combobox, select, category-picker, merchant-select, currency, wave-g]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (Reconcile: match) and binding audit classifications"
provides:
  - "MerchantSelect rebuilt as a thin wrapper over shared Combobox with confirmed payees, PayeeIcon, transaction count, blur clearing, and paused-saving footer"
  - "CategoryPicker optional extraItem (reusing SearchListPinned) and hint callback props"
  - "CategorySelectButton optional label, allowNone, noneLabel, groups, extraItem, and hint props on shared fieldClasses"
  - "CurrencySelect on shared Select (Common and All currencies groups, native select on phones per D-04)"
  - "CurrencyDifference category field on CategorySelectButton over CategoryPicker with gain/loss filtering and 'No category (net worth only)'"
affects: [03-05, 03-07, 03-08, 03-10, 03-11, 03-12, 03-17, 03-22, 03-25]

plan_head_before: dd7f34829533a4b1b092d8ad88472b207748ce22
plan_head_after: a26a9792fd38d5d9ac036309ff3c1fde98a4de0d
commits: 4

actuals:
  tokens: 12150
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Confirmed-choice Combobox wrapper with blur clearing and portalContainer inside dialogs (MerchantSelect)"
    - "Optional icon and trailing slots on shared Combobox/listItems options without altering default markup"
    - "CategoryPicker extraItem and hint pass-through through CategorySelectButton"

key-files:
  created:
    - client/src/components/transactions/MerchantSelect.test.ts
  modified:
    - client/src/components/transactions/MerchantSelect.tsx
    - client/src/components/transactions/CategoryPicker.tsx
    - client/src/components/transactions/CategoryPicker.test.ts
    - client/src/components/transactions/CategorySelectButton.tsx
    - client/src/components/currency/CurrencySelect.tsx
    - client/src/components/currency/CurrencyDifference.tsx
    - client/src/components/ui/Combobox.tsx
    - client/src/components/ui/listItems.tsx
    - e2e/tests/recurring.spec.ts
    - e2e/tests/currencies.spec.ts

key-decisions:
  - "Kept MerchantSelect separate from PayeeCombobox: MerchantSelect enforces confirmed payees and clears unpicked text on blur"
  - "Added minimal optional icon/trailing and portalContainer props to Combobox/listItems so payee icons render and dialog-scoped e2e selectors ('Create new payee') stay inside Modal dialogs without altering any existing caller markup"
  - "Reused SearchListPinned for CategoryPicker extraItem when allowNone is off, and placed extraItem as a leading headingless section when both allowNone and extraItem are enabled (serving ImportCategories)"
  - "Moved CurrencySelect onto shared Select per audit D-06 classification (fixed CURRENCY_CODES list), keeping native select on phones (D-04)"

patterns-established:
  - "MerchantSelect exports pure helpers sortPayees and merchantFooterState for direct unit testing"
  - "CategorySelectButton defaults label to 'Category', shows noneLabel only when allowNone is explicitly true and value is null, and uses groups prop over useCategories() when supplied"

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: "MerchantSelect rebuilt on shared Combobox with transactionCount/name sort, PayeeIcon, blur clearing, and paused-saving footer"
    requirement: "WAVG-05"
    verification:
      - kind: unit
        ref: "client/src/components/transactions/MerchantSelect.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/tests/recurring.spec.ts (desktop) + e2e/tests/cash.spec.ts (desktop)"
        status: pass
    human_judgment: false
  - id: D2
    description: "CategoryPicker extraItem and hint props, and CategorySelectButton label/allowNone/noneLabel/groups pass-through"
    requirement: "WAVG-05"
    verification:
      - kind: unit
        ref: "client/src/components/transactions/CategoryPicker.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/tests/transactions.spec.ts (desktop)"
        status: pass
    human_judgment: false
  - id: D3
    description: "CurrencySelect on shared Select (native on phones) and CurrencyDifference on CategorySelectButton/CategoryPicker"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "e2e/tests/currencies.spec.ts (desktop, incl. 390px phone native select and CurrencyDifference CategoryPicker tests)"
        status: pass
    human_judgment: false

duration: 29 min
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 04: Shared Payee, Category, and Currency Adapters Summary

**Rebuilt MerchantSelect on shared Combobox, extended CategoryPicker/CategorySelectButton with extraItem, hint, label, allowNone/noneLabel, and groups props, and moved CurrencySelect to shared Select and CurrencyDifference to CategoryPicker**

## Performance

- **Duration:** 29 min
- **Started:** 2026-11-19T01:54:21Z
- **Completed:** 2026-11-19T02:23:06Z
- **Tasks:** 3
- **Files modified:** 11 (1 created, 10 modified)

## Accomplishments

- Rebuilt `MerchantSelect` as a thin wrapper over the shared `Combobox` while keeping its `{ id, name }` value contract, `transactionCount` descending + `name` ascending sort (`sortPayees`), `PayeeIcon` + transaction count badge, blur clearing of unconfirmed text, Escape-closes-list-only behavior (D-12), and `Create new payee` / reconnect-when-paused footer (`merchantFooterState`), removing `selectorInputClass`.
- Added optional `extraItem` (reusing `SearchListPinned` when `allowNone` is off, and a leading headingless section when both `allowNone` and `extraItem` are enabled) and `hint` callback props to `CategoryPicker`, plus `label`, `allowNone`, `noneLabel`, `groups`, `extraItem`, and `hint` pass-through props to `CategorySelectButton` (migrated off `selectorInputClass` onto shared `fieldClasses`).
- Moved `CurrencySelect` onto the shared `Select` with `Common` and `All currencies` groups (keeping native `<select>` on phones per D-04) and moved `CurrencyDifference`'s category field onto `CategorySelectButton` over `CategoryPicker` with gain/loss group filtering and `No category (net worth only)`.

## Task Commits

Each task was committed atomically:

1. **Task 1: MerchantSelect on the shared Combobox** - `192cf16d` (feat)
2. **Task 2: CategoryPicker pinned item and hint; CategorySelectButton label** - `5ade40ce` (feat)
3. **Task 3: CurrencySelect on the shared Select; CurrencyDifference on CategoryPicker** - `0aff7e67` (feat)
4. **Verification lint fix: remove unused `SelectGroup` import in `listItems.tsx`** - `a26a9792` (fix)

## Files Created/Modified

- `client/src/components/transactions/MerchantSelect.tsx` - Rebuilt on shared `Combobox`, exported `sortPayees`, `merchantFooterState`, and `PAUSED_CREATE_MESSAGE`; removed `selectorInputClass`.
- `client/src/components/transactions/MerchantSelect.test.ts` - Created unit tests for static combobox render/accessible name, `sortPayees`, and `merchantFooterState` (including paused-saving negative case).
- `client/src/components/ui/listItems.tsx` - Added optional `icon` and `trailing` slots on `ListOption` (byte-identical markup when omitted) and generic `isGroup` narrowing.
- `client/src/components/ui/Combobox.tsx` - Added `ComboboxOption`/`ComboboxGroup` (`icon`/`trailing`) and optional `portalContainer` prop on `Combobox` `<Popover>` (no overlap with 03-03's line 13 import move).
- `client/src/components/transactions/CategoryPicker.tsx` - Added optional `extraItem` and `hint` props and updated `categorySections` and `categoryList`.
- `client/src/components/transactions/CategoryPicker.test.ts` - Added TDD unit tests for `extraItem` (with `allowNone` off and on), `hint`, `groups` filtering, and `CategorySelectButton` (`label`, `extraItem`, `allowNone`/`noneLabel`, `groups`).
- `client/src/components/transactions/CategorySelectButton.tsx` - Migrated trigger classes to shared `fieldClasses` and added `label`, `allowNone`, `noneLabel`, `groups`, `extraItem`, and `hint` props.
- `client/src/components/currency/CurrencySelect.tsx` - Rebuilt on shared `Select` with `Common` and `All currencies` `SelectGroup`s.
- `client/src/components/currency/CurrencyDifference.tsx` - Replaced native `<select>` with `CategorySelectButton` filtered to income/expense groups with `allowNone` and `noneLabel="No category (net worth only)"`.
- `e2e/tests/recurring.spec.ts` - Updated three `Payee` field selectors from `textbox` to `combobox`.
- `e2e/tests/currencies.spec.ts` - Updated Currency `Select` selectors to `button` role + `chooseOption` and added phone native `CurrencySelect` (D-04) and `CurrencyDifference` filtered `CategoryPicker` tests.

## Selector changes

Grep across `e2e/` confirmed no other spec selects `MerchantSelect` via `getByRole('textbox', { name: 'Payee' })` (`rules.spec.ts` and `transactions.spec.ts` need no follow-up selector notes).

| spec:line | before | after | reason |
| --- | --- | --- | --- |
| `e2e/tests/recurring.spec.ts:82` | `dialog.getByRole('textbox', { name: 'Payee' }).fill('Iron Temple Gym')` | `dialog.getByRole('combobox', { name: 'Payee' }).fill('Iron Temple Gym')` | `MerchantSelect` is now the shared `Combobox`, whose input has role `combobox` |
| `e2e/tests/recurring.spec.ts:84` | `dialog.getByRole('textbox', { name: 'Payee' })` | `dialog.getByRole('combobox', { name: 'Payee' })` | `MerchantSelect` is now the shared `Combobox`, whose input has role `combobox` |
| `e2e/tests/recurring.spec.ts:98` | `dialog.getByRole('textbox', { name: 'Payee' })` | `dialog.getByRole('combobox', { name: 'Payee' })` | `MerchantSelect` is now the shared `Combobox`, whose input has role `combobox` |
| `e2e/tests/currencies.spec.ts:27` (was `:18`) | `dialog.getByRole('combobox', { name: 'Currency' })` (toHaveCount 0) | `dialog.getByRole('button', { name: /\bCurrency$/ })` (toHaveCount 0) | `CurrencySelect` is now the shared `Select`, whose desktop trigger is a `button` named `"<chosen> Currency"`; absence check retains proof under the new role |
| `e2e/tests/currencies.spec.ts:40` (was `:31`) | `page.getByRole('combobox', { name: 'Budget currency' }).selectOption('EUR')` | `chooseOption(page.getByRole('button', { name: /Budget currency/ }), 'EUR · Euro')` | `CurrencySettings` uses `CurrencySelect` (shared `Select`, desktop trigger `button` + listbox option by visible label) |
| `e2e/tests/currencies.spec.ts:50` (was `:41`) | `dialog.getByRole('combobox', { name: 'Currency' }).selectOption('JPY')` | `chooseOption(dialog.getByRole('button', { name: /\bCurrency$/ }), 'JPY · Japanese Yen')` | `AddAccountModal` uses `CurrencySelect` (shared `Select`, desktop trigger `button` + listbox option by visible label) |
| `e2e/tests/currencies.spec.ts:135` (was `:126`) | `page.getByRole('combobox', { name: 'Currency', exact: true }).selectOption('GBP')` | `chooseOption(page.getByRole('button', { name: /\bCurrency$/ }), 'GBP · British Pound')` | `CurrencySettings` Add rate form uses `CurrencySelect` (shared `Select`, desktop trigger `button` + listbox option by visible label) |

## Safe mode verification (T-03-06)

- Inspected `client/src/components/budget/MoneyMoves.tsx` (:196, :215), `client/src/components/goals/GoalStatusModal.tsx` (:142), and `client/src/utils/currency.ts` (:366-378, :406).
- Both old native `<option>` lists rendered amounts with `formatCurrency(c.balance)` inside `{c.name} ({formatCurrency(c.balance)} available)`. `formatCurrency` calls `formatAmount`, which checks `hidesAllAmounts()` and returns `HIDDEN_AMOUNT` when Safe mode hides all amounts.
- `CategoryPicker`'s `hint?: (categoryId: string) => string` appends the caller-formatted hint directly after `c.name`, so callers using `formatCurrency` produce the exact same Safe mode masking as the native `<option>` elements did.

## Decisions Made

- Preserved `MerchantSelect` as a distinct confirmed-payee wrapper over `Combobox` (never merged into `PayeeCombobox`, per Pitfall 5).
- Rendered `MerchantSelect`'s popover into its wrapper div (`portalContainer`) so `Modal`-scoped Playwright locators (`dialog.getByRole('button', { name: /Create new payee/ })` in `recurring.spec.ts`, `cash.spec.ts`, and `transactions.spec.ts`) keep working unchanged.
- Added `CurrencySelect` phone native test (390x844) and `CurrencyDifference` filtered `CategoryPicker` test (verifying `No category (net worth only)`, expense categories shown for a loss, and income category `Paychecks` absent) directly in `e2e/tests/currencies.spec.ts`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added optional `icon`/`trailing` and `portalContainer` support to `Combobox` and `listItems`**
- **Found during:** Task 1 (`MerchantSelect` on shared `Combobox`)
- **Issue:** Shipped `Combobox`/`listItems` rendered only plain text labels (`SelectOption`) and always portaled `<Popover>` to `document.body`, which blocked rendering `<PayeeIcon>` + transaction count and broke `dialog.getByRole('button', { name: /Create new payee/ })` in `cash.spec.ts`, `transactions.spec.ts`, and `recurring.spec.ts`.
- **Fix:** Added optional `icon` and `trailing` fields on `ListOption`/`ComboboxOption` (producing byte-identical DOM when omitted) and optional `portalContainer` forwarded to `<Popover UNSTABLE_portalContainer={portalContainer}>` (matching `SearchList` in the same file). Edits in `Combobox.tsx` were restricted to lines 28+ so Wave 2 sibling `03-03`'s import move on line 13 merges without conflict.
- **Files modified:** `client/src/components/ui/listItems.tsx`, `client/src/components/ui/Combobox.tsx`
- **Verification:** `Combobox.test.ts` (30/30), `Select.test.ts` (23/23), `MerchantSelect.test.ts` (6/6), `recurring.spec.ts` + `cash.spec.ts` (11/11), `transactions.spec.ts` (44/44).
- **Committed in:** `192cf16d`

**2. [Rule 1 - Bug] Removed unused `SelectGroup` type import in `listItems.tsx`**
- **Found during:** Plan-level lint verification (`npm --prefix lint run lint`)
- **Issue:** Widening `listItems` to `ListGroup` left `SelectGroup` unused in `listItems.tsx`, causing 1 `@typescript-eslint/no-unused-vars` error.
- **Fix:** Removed unused `SelectGroup` import.
- **Files modified:** `client/src/components/ui/listItems.tsx`
- **Verification:** `npm --prefix lint run lint` passed with 0 errors (126 warnings <= 128 cap).
- **Committed in:** `a26a9792`

---

**Total deviations:** 2 auto-fixed (1 Rule 3 blocking, 1 Rule 1 bug)
**Impact on plan:** Both fixes were necessary for correctness and passing tests/lint; zero scope creep and zero overlap with sibling Wave 2 plan `03-03`.

## Verification

- `npm --prefix client test -- src/components/transactions/MerchantSelect.test.ts`: RED (6/6 failed) -> GREEN (6/6 passed).
- `npm --prefix client test -- src/components/transactions/CategoryPicker.test.ts`: RED (7/26 failed, 19 existing passed) -> GREEN (26/26 passed).
- `npm --prefix client test`: all 94 test files passed.
- `(cd client && npx tsc --noEmit)` & `npm --prefix client run build`: passed with 0 errors.
- `(cd e2e && npx tsc --noEmit)`: passed with 0 errors.
- Raw-element checks (`perl` regex from plan): `MerchantSelect.tsx` -> `0`; `CurrencySelect.tsx` + `CurrencyDifference.tsx` -> `0`.
- `npm --prefix e2e test -- --project=desktop tests/recurring.spec.ts tests/cash.spec.ts`: 11/11 passed.
- `npm --prefix e2e test -- --project=desktop tests/transactions.spec.ts`: 44/44 passed (unchanged).
- `npm --prefix e2e test -- --project=desktop tests/currencies.spec.ts`: 11/11 passed (including 390px phone native `CurrencySelect` check and `CurrencyDifference` filtered `CategoryPicker` check).
- `npm --prefix lint test`: 86/86 passed.
- `npm --prefix lint run lint`: 0 errors, 126 warnings (within cap of 128; 0 warnings in modified files).

## Issues Encountered

- Vitest runs in Node where `src/api/base.ts` reads `window` at import time; mocked `usePayees`/`useConnection` in `MerchantSelect.test.ts` and `useCategories` in `CategoryPicker.test.ts`, matching the established pattern in `CategoryPicker.test.ts`.
- Widening `listItems` required making `isGroup` use `Extract<T, ListGroup>` so TypeScript 7 narrowed `SelectOption | SelectGroup` in `Select.tsx`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Shared payee (`MerchantSelect`), category (`CategoryPicker` + `CategorySelectButton`), and currency (`CurrencySelect`, `CurrencyDifference`) adapters are ready for Wave 3 G2 plans (`03-05` through `03-14`, `03-24`) and G3 plans (`03-17`, `03-22`, `03-25`).
- `STATE.md` and `ROADMAP.md` were left untouched for the orchestrator's post-wave merge.

## Self-Check: PASSED

- Created files exist on disk (`client/src/components/transactions/MerchantSelect.test.ts`, `.planning/phases/03-screens-on-shared-controls/03-04-SUMMARY.md`).
- Commits `192cf16d`, `5ade40ce`, `0aff7e67`, `a26a9792` are ancestors of `HEAD` on `worktree-agent-p0304-a1`.
- `STATE.md` and `ROADMAP.md` have zero modifications.
- All plan verification commands passed.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
