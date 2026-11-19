---
phase: 03-screens-on-shared-controls
plan: 08
subsystem: ui
tags:
  [
    react-aria,
    shared-controls,
    recurring,
    select,
    combobox,
    date-picker,
    number-field,
    checkbox,
    input,
    wave-g,
    wavg-05,
  ]

requires:
  - phase: 03-screens-on-shared-controls
    provides: '03-01 D-16 reconciliation (`Reconcile: match`), 03-02 `NumberField`, and 03-04 `MerchantSelect` / `CategorySelectButton`'
provides:
  - '`RecurringFormModal.tsx` on shared `Select` (Frequency, Remind me, Weekend adjustment), `Combobox` (Account with `No account`), `DatePicker` (Start date, optional End date with min/max), `Field`/`Label`+`Input` (Name, Notes), `Checkbox` (Auto-create transactions), and `NumberField` (Date flexibility 0–14) inside `AmountFields`'
  - '`UpcomingLengthModal.tsx` on shared `Select` (`Upcoming length`, `Custom length unit`) and `NumberField` (`Custom length number`, whole number >= 1) inside `AmountFields` preserving `<n>-<unit>` preference strings'
  - '`AllTab.tsx`, `OccurrenceMatchModal.tsx`, and `DiscoverSchedulesModal.tsx` on shared `Input` and `Checkbox` (with select-all indeterminate state and single-toggle row interaction)'
  - 'Passing desktop, phone, demo, and server-mode e2e suites plus failing-first D-14 tests for Date flexibility and Custom upcoming length'
affects: [03-15]

plan_head_before: 19f47b549e95df7e47c472880c01fe70aca2aebe
plan_head_after: 9eb9bfaffe14aa76b2eb85bdcf2e43ab00f02402
commits: 2

actuals:
  tokens: 11861
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - 'Non-empty sentinel values (`NONE_ACCOUNT` / `NO_REMINDER`) on shared `Combobox` and `Select` so "No account" and "Don''t remind me" remain selectable options while saving `null` to `/api/schedules`'
    - '`AmountFields` + `useAmountValidity` wrapping `RecurringFormModal` and `UpcomingLengthModal` so both `CurrencyInput` and `NumberField` gate Save and form submission'
    - 'Shared `<Label htmlFor>` + `<Input id aria-label="Notes">` in `RecurringFormModal` preserving visible `Notes (optional)` and exact accessible name `"Notes"` (D-15)'
    - 'Row-level `closest(''label'')` guard + `shiftRef` in `DiscoverSchedulesModal` keeping single-toggle mouse, Space, and Shift+click range selection with zero extra clickable `<div>` elements or `jsx-a11y` warnings'

key-files:
  created:
    - .planning/phases/03-screens-on-shared-controls/03-08-SUMMARY.md
  modified:
    - client/src/components/recurring/RecurringFormModal.tsx
    - client/src/components/recurring/UpcomingLengthModal.tsx
    - client/src/components/recurring/AllTab.tsx
    - client/src/components/recurring/DiscoverSchedulesModal.tsx
    - client/src/components/recurring/OccurrenceMatchModal.tsx
    - e2e/tests/recurring.spec.ts
    - e2e/tests/accessibility.spec.ts
    - e2e/tests/server-mode/auth.spec.ts

key-decisions:
  - 'Used non-empty sentinels (`NONE_ACCOUNT = ''__none__''`, `NO_REMINDER = ''__none__''`) for Account `Combobox` and Remind me `Select` because shared `Combobox` and `Select` treat `value === ''''` as unset; `handleSubmit` still maps `''''` / sentinel to `null`'
  - 'Passed `max={Number.MAX_SAFE_INTEGER}` with `errorMessage={wholeNumberMinMessage(1)}` on `UpcomingLengthModal` `NumberField` so every safe positive integer preference string remains parseable by `scheduleFormat.ts` while refusing `0`, negatives, fractions, non-numeric text, and unsafe integers (T-03-12)'
  - 'Named `UpcomingLengthModal` `Select` controls via `aria-label` (`"Upcoming length"`, `"Custom length unit"`) and `NumberField` via `label="Custom length number"` visually hidden with `[&>label]:sr-only` so the dialog matches 03-UI-SPEC.md accessible names without visual copy drift or wrapping `<label>` elements'
  - 'Kept row click handling on the existing `DiscoverSchedulesModal` row `<div>` (ignoring clicks inside `<label>` and tracking `shiftKey` on pointer down) so Space, click, and Shift+click toggle once without adding `jsx-a11y` warnings'
  - 'Updated `e2e/tests/accessibility.spec.ts:182` and `e2e/tests/server-mode/auth.spec.ts:177` for the new `DatePicker` (`group` + `spinbutton`) and `Select` (`button`) roles per `<orchestrator_notes>`'

patterns-established:
  - 'Use `pickCombobox` (clear + fill + click exact listbox option) in Playwright specs when picking from a shared `Combobox` that may already hold the target account name'

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: 'RecurringFormModal migrated to shared Select, Combobox, DatePicker, Field/Label+Input, Checkbox, and NumberField (0-14) inside AmountFields, with failing-first D-14 e2e test and updated recurring, accessibility, and server-mode selectors'
    requirement: 'WAVG-05'
    verification:
      - kind: e2e
        ref: 'PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/recurring.spec.ts tests/accessibility.spec.ts tests/polish.spec.ts tests/budget.spec.ts tests/housemate-money.spec.ts tests/tabs.spec.ts (70 passed); --project=server-mode tests/server-mode/auth.spec.ts (17 passed)'
        status: pass
      - kind: other
        ref: 'perl raw-control check on RecurringFormModal.tsx => 0; recurring.spec.ts selectOption|option:checked count => 0'
        status: pass
    human_judgment: false
  - id: D2
    description: 'UpcomingLengthModal, AllTab, DiscoverSchedulesModal, and OccurrenceMatchModal migrated to shared Select, NumberField (>= 1), Input, and Checkbox, with UI-SPEC accessible names, failing-first D-14 e2e test, and desktop/phone/demo suites passing'
    requirement: 'WAVG-05'
    verification:
      - kind: e2e
        ref: 'PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/recurring.spec.ts (9 passed); --project=phone tests/phone/phone.spec.ts tests/phone/phone-native.spec.ts tests/phone/page-gutter.spec.ts (27 passed); --project=demo tests/demo/demo.spec.ts (14 passed)'
        status: pass
      - kind: other
        ref: 'perl raw-control check across all 5 recurring files => 0; UpcomingLengthModal accessible-name grep => 3; client vitest (98 files) + client build + e2e tsc + lint test + eslint (0 errors, 126 warnings, within cap 128)'
        status: pass
    human_judgment: false

duration: 24 min active (106 min wall clock incl. session quota reset)
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 08: Recurring on Shared Controls Summary

**Migrated all five Recurring components (`RecurringFormModal`, `UpcomingLengthModal`, `AllTab`, `DiscoverSchedulesModal`, `OccurrenceMatchModal`) onto the shared `Select`, `Combobox`, `DatePicker`, `Field`/`Label`+`Input`, `Checkbox`, and `NumberField` controls with `AmountFields` gating, named the three previously unnamed `UpcomingLengthModal` controls per `03-UI-SPEC.md`, and verified both D-14 numeric fields failing-first.**

## Performance

- **Duration:** ~24 min active execution (106 min wall clock including session quota wait)
- **Started:** 2026-11-19T14:53:44Z
- **Completed:** 2026-11-19T16:39:40Z
- **Tasks:** 2
- **Files modified:** 8 (+ `03-08-SUMMARY.md`)

## Accomplishments

- Migrated `RecurringFormModal.tsx` onto the shared control set with `AmountFields` / `useAmountValidity` gating Save and submit:
  - `Frequency`, `Remind me` (with `NO_REMINDER` sentinel, `isDisabled`, and `description`, dropping `disabled:opacity-60`), and `Weekend adjustment` on shared `Select`.
  - `Account` on shared `Combobox` with `No account` (`NONE_ACCOUNT` sentinel) preserved and mapped back to `null` on save.
  - `Start date` and optional `End date` on shared `DatePicker` with `minValue`/`maxValue` cross-bounds and Save disabled when `startDate` is empty or `endDate < startDate`.
  - `Name` on shared `Field` + `Input`; `Notes` on shared `Label` + `Input` (preserving visible `Notes (optional)` and exact accessible name `"Notes"` per D-15); `Auto-create transactions` on shared `Checkbox`.
  - `Date flexibility` on shared `NumberField` (whole number `0` to `14`, `description="± days for matching"`, `resetKey={resets}`), replacing silent clamping (`T-03-11`).
- Migrated `UpcomingLengthModal.tsx` onto shared `Select` (`aria-label="Upcoming length"` and `aria-label="Custom length unit"`, `fieldSize="sm"`) and `NumberField` (`label="Custom length number"`, visually hidden via `[&>label]:sr-only`, `min={1}`, `max={Number.MAX_SAFE_INTEGER}`, `errorMessage={wholeNumberMinMessage(1)}`, `fieldSize="sm"`) inside `AmountFields` gating `Save`, keeping the exact `<n>-<unit>` preference format (`T-03-12`).
- Migrated `AllTab.tsx` and `OccurrenceMatchModal.tsx` search fields onto shared `Input` with accessible labels (`Filter recurring` and `Filter by payee or notes`) and `Search` icon kept.
- Migrated `DiscoverSchedulesModal.tsx` select-all and per-row checkboxes onto shared `Checkbox` with `isIndeterminate` on select-all and single-toggle click/Space/Shift+click handling with zero added ESLint warnings.

## Task Commits

Each task was committed atomically on `worktree-agent-p0308-a1`:

1. **Task 1: Recurring form, with date flexibility tested first** - `d24fb145` (feat)
2. **Task 2: Upcoming length, schedule search, match search and Discover** - `9eb9bfaf` (feat)

## Files Created/Modified

- `client/src/components/recurring/RecurringFormModal.tsx` - Replaced raw/old controls with shared `Select`, `Combobox`, `DatePicker`, `Field`/`Label`+`Input`, `Checkbox`, and `NumberField` inside `AmountFields`; removed `Select` from `ui/Input`, outer `<label>` wrappers, and `disabled:opacity-60`.
- `client/src/components/recurring/UpcomingLengthModal.tsx` - Replaced unnamed `<select>` and `<input type="number">` controls with named shared `Select` and `NumberField` (`>= 1`) inside `AmountFields`; removed one-off `selectCls`.
- `client/src/components/recurring/AllTab.tsx` - Replaced raw `<input>` search box with shared `Input` (`fieldSize="sm"`, `aria-label="Filter recurring"`).
- `client/src/components/recurring/DiscoverSchedulesModal.tsx` - Replaced raw select-all and row `<input type="checkbox">` controls with shared `Checkbox` (`isIndeterminate`, single-toggle row guard preserving Space and Shift+click).
- `client/src/components/recurring/OccurrenceMatchModal.tsx` - Kept shared `Input` and added `aria-label="Filter by payee or notes"`.
- `e2e/tests/recurring.spec.ts` - Updated `Frequency`, `Account`, and `Start date` selectors; added failing-first D-14 tests for Date flexibility and Custom upcoming length.
- `e2e/tests/accessibility.spec.ts` - Updated `Add recurring` `Start date` focus assertion for shared `DatePicker` (`group` -> first `spinbutton`).
- `e2e/tests/server-mode/auth.spec.ts` - Updated `Remind me` disabled assertion to target the desktop shared `Select` `button` trigger.

## Selector changes

Grep across `e2e/tests/` checked every accessible name, role, label, and placeholder of the migrated controls (`Frequency`, `Account`, `Start date`, `End date`, `Auto-create`, `Remind me`, `Weekend adjustment`, `Date flexibility`, `Upcoming length`, `Custom length number`, `Custom length unit`, `Filter recurring…`, `Filter by payee or notes…`, `Select all`, `Track …`). `polish.spec.ts`, `budget.spec.ts`, `housemate-money.spec.ts`, `tabs.spec.ts`, `demo/demo.spec.ts`, and all phone specs passed without selector changes.

| spec:line | before | after | reason |
| --- | --- | --- | --- |
| `e2e/tests/recurring.spec.ts:64` (was `:46`) | `dialog.getByRole('combobox', { name: 'Frequency' }).selectOption('monthly')` | `chooseOption(dialog.getByRole('button', { name: 'Frequency' }), 'Monthly')` | `Frequency` moved to shared `Select` (desktop trigger `button` + listbox option by visible label, D-05) |
| `e2e/tests/recurring.spec.ts:65` (was `:47`) | `dialog.getByRole('combobox', { name: 'Account' }).selectOption({ label: 'Checking' })` | `pickCombobox(page, dialog.getByRole('combobox', { name: 'Account' }), 'Checking')` | `Account` moved to shared `Combobox` (searchable text input + listbox option, D-06) |
| `e2e/tests/recurring.spec.ts:66` (was `:48`) | `dialog.getByRole('textbox', { name: 'Start date' }).fill(isoDay(1))` | `fillDate(dialog, 'Start date', isoDay(1))` | `Start date` moved to shared `DatePicker` (segmented date input on desktop, native date on phones, D-07) |
| `e2e/tests/recurring.spec.ts:97` (was `:79`) | `account.selectOption({ label: 'Savings' })` | `pickCombobox(page, account, 'Savings')` | `Account` is now shared `Combobox` (listbox pick instead of native `selectOption`, D-06) |
| `e2e/tests/recurring.spec.ts:104` (was `:86-87`) | `expect(account).toHaveValue(/.+/); expect(account.locator('option:checked')).toHaveText('Savings')` | `expect(account).toHaveValue('Savings')` | Shared `Combobox` displays the chosen account label directly as its input value (no `<option>` children) |
| `e2e/tests/recurring.spec.ts:114` (was `:97`) | `expect(account.locator('option:checked')).toHaveText('Savings')` | `expect(account).toHaveValue('Savings')` | Same as `:104` — shared `Combobox` input value holds the selected account name |
| `e2e/tests/accessibility.spec.ts:182-184` (was `:182`) | `expect(recurring.getByLabel('Start date')).toBeFocused()` | `expect(recurring.getByRole('group', { name: 'Start date' }).getByRole('spinbutton').first()).toBeFocused()` | `Start date` moved to shared React Aria `DatePicker`, where clicking the label focuses the first `spinbutton` segment inside `role="group"` (`getByLabel('Start date')` matches 5 elements: group, 3 segments, and calendar button) |
| `e2e/tests/server-mode/auth.spec.ts:177` | `owner.getByLabel('Remind me')` | `owner.getByRole('button', { name: 'Remind me' })` | `Remind me` moved to shared React Aria `Select`, whose desktop DOM includes both the trigger `<button>` and a hidden `<select>` (causing a strict-mode violation on `getByLabel`); querying `role="button"` selects the desktop trigger |

## Behaviour changes

Two D-14 `type="number"` fields moved to `NumberField`, replacing silent clamping with inline validation and Save gating:

1. **`RecurringFormModal.tsx` — Date flexibility (`0` to `14`, whole number, `T-03-11`):**
   - *Before:* `<Input type="number">` silently clamped on change (`Math.max(0, Math.min(14, parseInt(e.target.value) || 0))`), showing no error and leaving Save enabled.
   - *After:* `NumberField` retains invalid text (such as `'15'` or `'-1'`), shows `'Enter a whole number from 0 to 14.'` (`role="alert"`), and disables Save via `AmountFields` until a whole number from `0` to `14` is entered.
   - *Failing-first RED run against unmodified `RecurringFormModal.tsx` (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/recurring.spec.ts -g "date flexibility"`):*
     ```text
     1) [desktop] › tests/recurring.spec.ts:241:3 › recurring › date flexibility refuses out-of-range values and saves a valid day count
       Error: expect(locator).toBeVisible() failed
       Locator: getByRole('dialog', { name: 'Add recurring' }).getByText('Enter a whole number from 0 to 14.')
       Expected: visible
       Timeout: 7000ms
       Error: element(s) not found
     1 failed
     ```
2. **`UpcomingLengthModal.tsx` — Custom length number (`>= 1`, whole number, `T-03-12`) + missing accessible names (`03-UI-SPEC.md`):**
   - *Before:* Unnamed `<select>`, `<input type="number">`, and `<select>`; typing `'0'` or non-numeric text silently clamped to `1` (`Math.max(1, parseInt(e.target.value, 10) || 1)`).
   - *After:* Named `'Upcoming length'`, `'Custom length number'`, and `'Custom length unit'`; typing `'0'` or `'abc'` retains the draft, shows `'Enter a whole number of 1 or more.'`, and disables `Save` via `AmountFields`; clearing and typing `'3'` with `'Weeks'` saves `'3-week'`.
   - *Failing-first RED run against unmodified `UpcomingLengthModal.tsx` (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/recurring.spec.ts -g "custom upcoming length"`):*
     ```text
     1) [desktop] › tests/recurring.spec.ts:299:3 › recurring › custom upcoming length refuses 0 or non-numeric input and saves 3 weeks
       Test timeout of 30000ms exceeded.
       Error: locator.evaluate: Test timeout of 30000ms exceeded.
       Call log:
         - waiting for getByRole('dialog', { name: 'Change upcoming length' }).getByRole('button', { name: 'Upcoming length' })
     1 failed
     ```

## Decisions Made

- Kept schedule payload, `upcomingLength` `<n>-<unit>` preference format, and `scheduleFormat.ts` untouched (per plan prohibitions).
- Preserved `MerchantSelect` and `CategorySelectButton` integration in `RecurringFormModal.tsx` unchanged (already migrated in `03-04`).
- Left `STATE.md` and `ROADMAP.md` untouched for the orchestrator's post-wave merge.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug / Cross-spec selector update] Updated `e2e/tests/accessibility.spec.ts:182` for shared `DatePicker`**
- **Found during:** Task 1 (mandatory `accessibility.spec.ts` audit per `<orchestrator_notes>`)
- **Issue:** Moving `RecurringFormModal` `Start date` to shared `DatePicker` caused `recurring.getByLabel('Start date')` to match 5 elements (the `group`, 3 `spinbutton` segments, and calendar button), failing strict mode.
- **Fix:** Updated line 182 to assert `recurring.getByRole('group', { name: 'Start date' }).getByRole('spinbutton').first()` is focused after clicking the `'Start date'` label.
- **Files modified:** `e2e/tests/accessibility.spec.ts`
- **Verification:** `tests/accessibility.spec.ts` -> 13/13 passed (including `strayLabels(recurring) === []`).
- **Committed in:** `d24fb145` (Task 1 commit)

**2. [Rule 1 - Bug / Cross-spec selector update] Updated `e2e/tests/server-mode/auth.spec.ts:177` for shared `Select`**
- **Found during:** Task 1 (cross-spec grep and verification per `<orchestrator_notes>`)
- **Issue:** Moving `RecurringFormModal` `Remind me` to shared React Aria `Select` caused `owner.getByLabel('Remind me')` to match both the desktop trigger `<button>` and React Aria's hidden `<select>`, failing strict mode.
- **Fix:** Updated line 177 to `owner.getByRole('button', { name: 'Remind me' })`.
- **Files modified:** `e2e/tests/server-mode/auth.spec.ts`
- **Verification:** `--project=server-mode tests/server-mode/auth.spec.ts` -> 17/17 passed.
- **Committed in:** `d24fb145` (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (2 Rule 1 cross-spec selector updates required by `<orchestrator_notes>`).
**Impact on plan:** Necessary to keep `accessibility.spec.ts` and `server-mode/auth.spec.ts` green after desktop role changes (`DatePicker` and `Select`). No scope creep.

## Issues Encountered

- Worktree initially had no `node_modules/` in root, `client/`, `server/`, `e2e/`, or `lint/`; ran lockfile-exact `npm ci` using Node 24 without modifying any lockfile or `.npmrc`.
- An initial wrapper `<div onClick>` around `Checkbox` in `DiscoverSchedulesModal.tsx` added 2 `jsx-a11y` warnings (126 -> 128); moved the `closest('label')` guard onto the existing row `<div>`, returning ESLint to 126 warnings (0 added).

## Verification

- **Precondition:** `grep -c '^Reconcile: match$' .planning/phases/03-screens-on-shared-controls/03-01-SUMMARY.md` -> `1`; `client/src/components/ui/NumberField.tsx` exists.
- **Raw-control perl check across all 5 files** (`RecurringFormModal.tsx`, `UpcomingLengthModal.tsx`, `AllTab.tsx`, `DiscoverSchedulesModal.tsx`, `OccurrenceMatchModal.tsx`): `0` (was 13).
- **`UpcomingLengthModal.tsx` accessible-name grep:** `3` (`Upcoming length`, `Custom length number`, `Custom length unit`).
- **`e2e/tests/recurring.spec.ts` old-selector check** (`selectOption|option:checked`): `0`.
- **Desktop Playwright:**
  - `tests/recurring.spec.ts` -> `9 passed (25.4s)`
  - `tests/recurring.spec.ts tests/accessibility.spec.ts tests/polish.spec.ts tests/budget.spec.ts tests/housemate-money.spec.ts tests/tabs.spec.ts` -> `70 passed (1.7m)`
- **Phone Playwright:**
  - `tests/phone/phone.spec.ts tests/phone/phone-native.spec.ts tests/phone/page-gutter.spec.ts` -> `27 passed (1.0m)`
- **Demo Playwright:**
  - `tests/demo/demo.spec.ts` -> `14 passed (35.9s)`
- **Server-mode Playwright:**
  - `tests/server-mode/auth.spec.ts` -> `17 passed (47.7s)`
- **Unit tests, typechecks, build, and lint:**
  - `npm --prefix client test` -> `98 files passed`
  - `npm --prefix client run build` & `cd client && npx tsc --noEmit` -> passed (0 errors)
  - `cd e2e && npx tsc --noEmit` -> passed (0 errors)
  - `npm --prefix lint test` -> passed
  - `npm --prefix lint run lint` -> `0 errors, 126 warnings` (within cap 128; 0 warnings added)

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

All five Recurring components (`RecurringFormModal`, `UpcomingLengthModal`, `AllTab`, `DiscoverSchedulesModal`, `OccurrenceMatchModal`) are on the shared controls with both D-14 numeric fields bounded and tested failing-first, ready for wave integration and plan `03-15`.

## Self-Check: PASSED

- All modified files and `.planning/phases/03-screens-on-shared-controls/03-08-SUMMARY.md` exist on disk.
- Task commits `d24fb145` and `9eb9bfaf` are ancestors of `HEAD` on `worktree-agent-p0308-a1` with zero unexpected file deletions.
- `STATE.md` and `ROADMAP.md` have zero modifications.
- Stub scan returned zero matches; raw-control check returned `0`; `UpcomingLengthModal` accessible-name check returned `3`.
- All plan verification commands and cross-spec desktop, phone, demo, and server-mode Playwright suites passed.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
