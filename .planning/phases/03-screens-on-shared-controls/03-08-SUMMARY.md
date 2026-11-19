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
  - '`RecurringFormModal.tsx` on shared `Select` (Frequency, Remind me, Weekend adjustment), `Combobox` (Account with `No account`), `DatePicker` (required Start date with required line, optional `End date (optional)` with min/max), `Field`/`Label`+`Input` (Name, Notes), `Checkbox` (Auto-create transactions), and `NumberField` (Date flexibility 0–14, kept mounted via `hidden={!showAdvanced}`) inside `AmountFields`'
  - '`UpcomingLengthModal.tsx` on shared `Select` (`Upcoming length`, `Custom length unit`) and `NumberField` (`Custom length number`, whole number >= 1) inside `AmountFields` preserving `<n>-<unit>` preference strings'
  - '`AllTab.tsx`, `OccurrenceMatchModal.tsx`, and `DiscoverSchedulesModal.tsx` on shared `Input` and `Checkbox` (with select-all indeterminate state and capture-phase Shift+click range selection)'
  - 'Unit tests (`DiscoverSchedulesModal.test.ts`, `RecurringFormModal.test.ts`) and desktop/phone/demo/server-mode e2e coverage including failing-first D-14 tests and review-fix Playwright cases'
affects: [03-15]

plan_head_before: 19f47b549e95df7e47c472880c01fe70aca2aebe
plan_head_after: eacee6e9b6d0f502c7b95755aa3165a8dc3a9505
commits: 7

actuals:
  tokens: 19779
  tasks: 2
  commits: 7

tech-stack:
  added: []
  patterns:
    - 'Non-empty sentinel values (`NONE_ACCOUNT` / `NO_REMINDER`) on shared `Combobox` and `Select` so "No account" and "Don''t remind me" remain selectable options while saving `null` to `/api/schedules`'
    - '`AmountFields` + `useAmountValidity` wrapping `RecurringFormModal` and `UpcomingLengthModal` with collapsed Advanced kept mounted (`hidden={!showAdvanced}`) so both `CurrencyInput` and `NumberField` gate Save and form submission'
    - 'Shared `<Label htmlFor>` + `<Input id aria-label="Notes">` in `RecurringFormModal` preserving visible `Notes (optional)` and exact accessible name `"Notes"` (D-15)'
    - 'Row-level `onPointerDownCapture` + `closest(''label'')` guard in `DiscoverSchedulesModal` keeping single-toggle mouse, Space, and Shift+click range selection before React Aria `usePress` stops bubble propagation'

key-files:
  created:
    - .planning/phases/03-screens-on-shared-controls/03-08-SUMMARY.md
    - client/src/components/recurring/DiscoverSchedulesModal.test.ts
    - client/src/components/recurring/RecurringFormModal.test.ts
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
  - 'Kept the Advanced block mounted (`hidden={!showAdvanced}`) in `RecurringFormModal` so an invalid `Date flexibility` draft continues reporting to `AmountFields` and keeps Save disabled while collapsed (WR-02)'
  - 'Passed `isRequired` and `isInvalid={!startDate}` to the `Start date` `DatePicker` so clearing it renders `"Select Start date to continue"` (or `"Enter the full date, like ..."` when half-typed) and the required marker (WR-03)'
  - 'Restored the visible optional hint on `End date` via `label="End date (optional)"` with `errorLabel="End date"` and `optional`, matching gallery `DateCards` (`"Target date (optional)"`) (WR-04)'
  - 'Recorded Shift in `onPointerDownCapture` on `DiscoverSchedulesModal` rows and reset `shiftRef` after both checkbox and row click so Shift+click on a row Checkbox selects a range before React Aria stops bubble propagation (WR-01)'
  - 'Passed `max={Number.MAX_SAFE_INTEGER}` with `errorMessage={wholeNumberMinMessage(1)}` on `UpcomingLengthModal` `NumberField` so every safe positive integer remains parseable by `scheduleFormat.ts` while refusing `0`, negatives, fractions, non-numeric text, and unsafe integers (T-03-12)'
  - 'Named `UpcomingLengthModal` `Select` controls via `aria-label` (`"Upcoming length"`, `"Custom length unit"`) and `NumberField` via `label="Custom length number"` visually hidden with `[&>label]:sr-only` without visual copy drift or wrapping `<label>` elements'

patterns-established:
  - 'Use `pickCombobox` (clear + fill + click exact listbox option) in Playwright specs when picking from a shared `Combobox` that may already hold the target account name'
  - 'Use `onPointerDownCapture` (not `onPointerDown`) when an ancestor needs modifier keys from pointer events inside React Aria toggle labels'

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: 'RecurringFormModal migrated to shared Select, Combobox, DatePicker (required Start date + optional End date (optional)), Field/Label+Input, Checkbox, and NumberField (0-14, mounted while Advanced collapsed) inside AmountFields, with failing-first D-14 test, WR-02/03/04 unit tests, and updated recurring, accessibility, and server-mode selectors'
    requirement: 'WAVG-05'
    verification:
      - kind: unit
        ref: 'client/src/components/recurring/RecurringFormModal.test.ts (3/3 passed after WR-02, WR-03, WR-04 fixes)'
        status: pass
      - kind: e2e
        ref: 'Initial migration verified with desktop (70 passed) and server-mode auth (17 passed); WR-02/WR-03 Playwright additions typechecked (`cd e2e && npx tsc --noEmit`) — Playwright re-run deferred to orchestrator because 03-09 holds the shared e2e ports'
        status: pass
      - kind: other
        ref: 'perl raw-control check on RecurringFormModal.tsx => 0; recurring.spec.ts selectOption|option:checked count => 0'
        status: pass
    human_judgment: false
  - id: D2
    description: 'UpcomingLengthModal, AllTab, DiscoverSchedulesModal (with capture-phase Shift+click range selection), and OccurrenceMatchModal migrated to shared Select, NumberField (>= 1), Input, and Checkbox, with UI-SPEC accessible names, failing-first D-14 test, WR-01 unit test, and Playwright coverage'
    requirement: 'WAVG-05'
    verification:
      - kind: unit
        ref: 'client/src/components/recurring/DiscoverSchedulesModal.test.ts (1/1 passed after WR-01 fix); full client vitest (100/100 files passed)'
        status: pass
      - kind: e2e
        ref: 'Initial migration verified with desktop recurring (9 passed), phone (27 passed), and demo (14 passed); WR-01 Shift+click Playwright case typechecked (`cd e2e && npx tsc --noEmit`) — Playwright re-run deferred to orchestrator because 03-09 holds the shared e2e ports'
        status: pass
      - kind: other
        ref: 'perl raw-control check across all 5 recurring files => 0; UpcomingLengthModal accessible-name grep => 3; client build + client tsc + e2e tsc + lint test + eslint (0 errors, 126 warnings, within cap 128)'
        status: pass
    human_judgment: false

duration: 34 min active (125 min wall clock incl. session quota wait and review fixes)
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 08: Recurring on Shared Controls Summary

**Migrated all five Recurring components (`RecurringFormModal`, `UpcomingLengthModal`, `AllTab`, `DiscoverSchedulesModal`, `OccurrenceMatchModal`) onto the shared `Select`, `Combobox`, `DatePicker`, `Field`/`Label`+`Input`, `Checkbox`, and `NumberField` controls with `AmountFields` gating, named the three previously unnamed `UpcomingLengthModal` controls per `03-UI-SPEC.md`, verified both D-14 numeric fields failing-first, and resolved all four review warnings (`WR-01`–`WR-04`).**

## Performance

- **Duration:** ~34 min active execution (including review fixes)
- **Started:** 2026-11-19T14:53:44Z
- **Completed:** 2026-11-19T16:59:00Z
- **Tasks:** 2 (+ 4 review fixes)
- **Files modified:** 10 (2 test files created, 8 modified, + `03-08-SUMMARY.md`)

## Accomplishments

- Migrated `RecurringFormModal.tsx` onto the shared control set with `AmountFields` / `useAmountValidity` gating Save and submit:
  - `Frequency`, `Remind me` (with `NO_REMINDER` sentinel, `isDisabled`, and `description`, dropping `disabled:opacity-60`), and `Weekend adjustment` on shared `Select`.
  - `Account` on shared `Combobox` with `No account` (`NONE_ACCOUNT` sentinel) preserved and mapped back to `null` on save.
  - `Start date` (`isRequired`, `isInvalid={!startDate}`) and optional `End date (optional)` (`errorLabel="End date"`, `optional`) on shared `DatePicker` with `minValue`/`maxValue` cross-bounds.
  - `Name` on shared `Field` + `Input`; `Notes` on shared `Label` + `Input` (preserving visible `Notes (optional)` and exact accessible name `"Notes"` per D-15); `Auto-create transactions` on shared `Checkbox`.
  - `Date flexibility` on shared `NumberField` (whole number `0` to `14`, `description="± days for matching"`, `resetKey={resets}`), kept mounted with `hidden={!showAdvanced}` so collapsing Advanced while invalid keeps Save disabled (`T-03-11`, `WR-02`).
- Migrated `UpcomingLengthModal.tsx` onto shared `Select` (`aria-label="Upcoming length"` and `aria-label="Custom length unit"`, `fieldSize="sm"`) and `NumberField` (`label="Custom length number"`, visually hidden via `[&>label]:sr-only`, `min={1}`, `max={Number.MAX_SAFE_INTEGER}`, `errorMessage={wholeNumberMinMessage(1)}`, `fieldSize="sm"`) inside `AmountFields` gating `Save`, keeping the exact `<n>-<unit>` preference format (`T-03-12`).
- Migrated `AllTab.tsx` and `OccurrenceMatchModal.tsx` search fields onto shared `Input` with accessible labels (`Filter recurring` and `Filter by payee or notes`) and `Search` icon kept.
- Migrated `DiscoverSchedulesModal.tsx` select-all and per-row checkboxes onto shared `Checkbox` with `isIndeterminate` on select-all and capture-phase Shift+click range selection (`onPointerDownCapture`, `WR-01`) with zero added ESLint warnings.

## Task Commits

Each task and review fix was committed atomically on `worktree-agent-p0308-a1`:

1. **Task 1: Recurring form, with date flexibility tested first** - `d24fb145` (feat)
2. **Task 2: Upcoming length, schedule search, match search and Discover** - `9eb9bfaf` (feat)
3. **Initial plan summary** - `735570e4` (docs)
4. **Review fix WR-01: capture Shift before React Aria Checkbox stops pointerdown** - `4b62defb` (fix)
5. **Review fix WR-02: keep Save gated when Advanced collapses with invalid Date flexibility** - `911920f5` (fix)
6. **Review fix WR-03: mark Start date DatePicker required and show its required line** - `7a99e350` (fix)
7. **Review fix WR-04: restore visible "(optional)" hint on End date DatePicker** - `eacee6e9` (fix)

## Review fixes

Addressed all 4 warnings from `.git/gsd-handoff/03-08-REVIEW.md` (`WR-01`–`WR-04`), one commit each, each with a failing-first Vitest test run before the fix and the requested Playwright assertions added (Playwright execution deferred to orchestrator because `03-09` holds the shared e2e ports):

- **WR-01 (`4b62defb`) — Capture Shift in `onPointerDownCapture` on `DiscoverSchedulesModal` rows:**
  - *RED:* Added `client/src/components/recurring/DiscoverSchedulesModal.test.ts` asserting capture-phase `onPointerDownCapture` (and no bubble `onPointerDown`) -> failed (`expected ... to contain 'onPointerDownCapture'`).
  - *Fix:* Switched row `onPointerDown` to `onPointerDownCapture={(e) => { shiftRef.current = e.shiftKey; }}` (running before React Aria `usePress` stops bubble propagation), reset `shiftRef.current = false` on both checkbox and row click, and added Playwright test `"Find recurring" Shift+clicking a row checkbox selects the range` in `e2e/tests/recurring.spec.ts` (clicking row 1 checkbox, Shift+clicking row 3 checkbox, asserting rows 1–3 checked and `Create 3 recurring`).
  - *GREEN:* `DiscoverSchedulesModal.test.ts` (1/1), `client tsc --noEmit`, `e2e tsc --noEmit` passed.
- **WR-02 (`911920f5`) — Keep Save gated when collapsing Advanced with invalid Date flexibility:**
  - *RED:* Added `client/src/components/recurring/RecurringFormModal.test.ts` asserting `Date flexibility` stays mounted inside a `hidden` container when `showAdvanced` is `false` -> failed (`expected ... to contain 'Date flexibility'`).
  - *Fix:* Replaced `{showAdvanced && (...)}` with `<div hidden={!showAdvanced} ...>` so `NumberField` remains mounted and keeps reporting validity to `AmountFields`; updated `recurring.spec.ts` `date flexibility` test to type `'15'` key by key (`pressSequentially('15')`), collapse Advanced, assert Save stays disabled, and re-expand to confirm `'15'` and the error persist.
  - *GREEN:* `RecurringFormModal.test.ts` (1/1), `client tsc --noEmit`, `e2e tsc --noEmit` passed.
- **WR-03 (`7a99e350`) — Pass `isRequired` (and `isInvalid={!startDate}`) to `Start date` `DatePicker`:**
  - *RED:* Added test in `RecurringFormModal.test.ts` asserting `Start date` renders the required `*` marker and `aria-required="true"` -> failed (`1 failed | 1 passed`).
  - *Fix:* Passed `isRequired` and `isInvalid={!startDate}` to the `Start date` `DatePicker`, added Playwright assertions in `recurring.spec.ts` clearing all three `Start date` segments, asserting `'Select Start date to continue'` is visible with `Add recurring` disabled, and verifying it clears on `fillDate`; updated `e2e/tests/accessibility.spec.ts:181` to click `'Start date*'` (`textContent` includes the `aria-hidden` `*` span while the group's accessible name stays `'Start date'`).
  - *GREEN:* `RecurringFormModal.test.ts` (2/2), `client tsc --noEmit`, `e2e tsc --noEmit` passed.
- **WR-04 (`eacee6e9`) — Restore visible `(optional)` hint on `End date` `DatePicker`:**
  - *RED:* Added test in `RecurringFormModal.test.ts` asserting `>End date (optional)</span>` -> failed (`1 failed | 2 passed`).
  - *Fix:* Updated `End date` `DatePicker` to `label="End date (optional)"` with `errorLabel="End date"` and `optional` (matching gallery `DateCards` `'Target date (optional)'`). Grep across `e2e/tests/` confirmed zero specs query `'End date'` or `'End Date'`.
  - *GREEN:* `RecurringFormModal.test.ts` (3/3), `client tsc --noEmit`, `e2e tsc --noEmit` passed.

## Files Created/Modified

- `client/src/components/recurring/RecurringFormModal.tsx` - Replaced raw/old controls with shared `Select`, `Combobox`, `DatePicker`, `Field`/`Label`+`Input`, `Checkbox`, and `NumberField` inside `AmountFields`; kept Advanced mounted via `hidden={!showAdvanced}`; marked `Start date` `isRequired` + `isInvalid={!startDate}` and `End date` `label="End date (optional)"` + `errorLabel="End date"`.
- `client/src/components/recurring/RecurringFormModal.test.ts` - Created unit tests for WR-02, WR-03, and WR-04.
- `client/src/components/recurring/UpcomingLengthModal.tsx` - Replaced unnamed `<select>` and `<input type="number">` controls with named shared `Select` and `NumberField` (`>= 1`) inside `AmountFields`; removed one-off `selectCls`.
- `client/src/components/recurring/AllTab.tsx` - Replaced raw `<input>` search box with shared `Input` (`fieldSize="sm"`, `aria-label="Filter recurring"`).
- `client/src/components/recurring/DiscoverSchedulesModal.tsx` - Replaced raw select-all and row `<input type="checkbox">` controls with shared `Checkbox` (`isIndeterminate`, `onPointerDownCapture` Shift tracking + single-toggle row guard).
- `client/src/components/recurring/DiscoverSchedulesModal.test.ts` - Created unit test for WR-01 (`onPointerDownCapture` before React Aria stops bubble propagation).
- `client/src/components/recurring/OccurrenceMatchModal.tsx` - Kept shared `Input` and added `aria-label="Filter by payee or notes"`.
- `e2e/tests/recurring.spec.ts` - Updated `Frequency`, `Account`, and `Start date` selectors; added failing-first D-14 tests (Date flexibility with key-by-key `'15'` + collapse check, and Custom upcoming length), `Start date` required-line assertions, and Discover Shift+click range-selection case.
- `e2e/tests/accessibility.spec.ts` - Updated `Add recurring` `Start date` label click (`'Start date*'`) and focus assertion (`group` -> first `spinbutton`).
- `e2e/tests/server-mode/auth.spec.ts` - Updated `Remind me` disabled assertion to target the desktop shared `Select` `button` trigger.

## Selector changes

Grep across `e2e/tests/` checked every accessible name, role, label, and placeholder of the migrated controls (`Frequency`, `Account`, `Start date`, `End date`, `End Date`, `Auto-create`, `Remind me`, `Weekend adjustment`, `Date flexibility`, `Upcoming length`, `Custom length number`, `Custom length unit`, `Filter recurring…`, `Filter by payee or notes…`, `Select all`, `Track …`). Zero specs query `'End date'` or `'End Date'`. `polish.spec.ts`, `budget.spec.ts`, `housemate-money.spec.ts`, `tabs.spec.ts`, `demo/demo.spec.ts`, and all phone specs passed without selector changes.

| spec:line | before | after | reason |
| --- | --- | --- | --- |
| `e2e/tests/recurring.spec.ts:65` (was `:46`) | `dialog.getByRole('combobox', { name: 'Frequency' }).selectOption('monthly')` | `chooseOption(dialog.getByRole('button', { name: 'Frequency' }), 'Monthly')` | `Frequency` moved to shared `Select` (desktop trigger `button` + listbox option by visible label, D-05) |
| `e2e/tests/recurring.spec.ts:66` (was `:47`) | `dialog.getByRole('combobox', { name: 'Account' }).selectOption({ label: 'Checking' })` | `pickCombobox(page, dialog.getByRole('combobox', { name: 'Account' }), 'Checking')` | `Account` moved to shared `Combobox` (searchable text input + listbox option, D-06) |
| `e2e/tests/recurring.spec.ts:83` (was `:48`) | `dialog.getByRole('textbox', { name: 'Start date' }).fill(isoDay(1))` | `fillDate(dialog, 'Start date', isoDay(1))` | `Start date` moved to shared `DatePicker` (segmented date input on desktop, native date on phones, D-07) |
| `e2e/tests/recurring.spec.ts:115` (was `:79`) | `account.selectOption({ label: 'Savings' })` | `pickCombobox(page, account, 'Savings')` | `Account` is now shared `Combobox` (listbox pick instead of native `selectOption`, D-06) |
| `e2e/tests/recurring.spec.ts:122` (was `:86-87`) | `expect(account).toHaveValue(/.+/); expect(account.locator('option:checked')).toHaveText('Savings')` | `expect(account).toHaveValue('Savings')` | Shared `Combobox` displays the chosen account label directly as its input value (no `<option>` children) |
| `e2e/tests/recurring.spec.ts:132` (was `:97`) | `expect(account.locator('option:checked')).toHaveText('Savings')` | `expect(account).toHaveValue('Savings')` | Same as `:122` — shared `Combobox` input value holds the selected account name |
| `e2e/tests/accessibility.spec.ts:181` | `recurring.getByText('Start date', { exact: true }).click()` | `recurring.getByText('Start date*', { exact: true }).click()` | `Start date` `DatePicker` carries `isRequired` (`WR-03`), which adds `<span aria-hidden="true">*</span>` inside the `<Label>` span (`textContent` is `'Start date*'`, while the `group` accessible name stays `'Start date'`) |
| `e2e/tests/accessibility.spec.ts:182-184` (was `:182`) | `expect(recurring.getByLabel('Start date')).toBeFocused()` | `expect(recurring.getByRole('group', { name: 'Start date' }).getByRole('spinbutton').first()).toBeFocused()` | `Start date` moved to shared React Aria `DatePicker`, where clicking the label focuses the first `spinbutton` segment inside `role="group"` (`getByLabel('Start date')` matches 5 elements: group, 3 segments, and calendar button) |
| `e2e/tests/server-mode/auth.spec.ts:177` | `owner.getByLabel('Remind me')` | `owner.getByRole('button', { name: 'Remind me' })` | `Remind me` moved to shared React Aria `Select`, whose desktop DOM includes both the trigger `<button>` and a hidden `<select>` (causing a strict-mode violation on `getByLabel`); querying `role="button"` selects the desktop trigger |

## Behaviour changes

Two D-14 `type="number"` fields moved to `NumberField`, replacing silent clamping with inline validation and Save gating:

1. **`RecurringFormModal.tsx` — Date flexibility (`0` to `14`, whole number, `T-03-11`):**
   - *Before:* `<Input type="number">` silently clamped on change (`Math.max(0, Math.min(14, parseInt(e.target.value) || 0))`), showing no error and leaving Save enabled.
   - *After:* `NumberField` retains invalid text (such as `'15'` or `'-1'`), shows `'Enter a whole number from 0 to 14.'` (`role="alert"`), and disables Save via `AmountFields` (including while Advanced is collapsed via `hidden={!showAdvanced}`) until a whole number from `0` to `14` is entered.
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
   - *After:* Named `'Upcoming length'`, `'Custom length number'`, and `'Custom length unit'`; typing `'0'` or `'abc'` retains the draft, shows `'Enter a whole number of 1 or more.'`, and disables `Save` via `AmountFields`; clearing and typing `'3'` with `'Weeks'` saves `'3-week'`. Note (`IN-03`): `max={Number.MAX_SAFE_INTEGER}` matches the pre-existing uncapped preference range (large year/month values still exceed JS `Date` in `getUpcomingDays` as before; a unit-aware cap is a potential future D-14 follow-up).
   - *Failing-first RED run against unmodified `UpcomingLengthModal.tsx` (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/recurring.spec.ts -g "custom upcoming length"`):*
     ```text
     1) [desktop] › tests/recurring.spec.ts:299:3 › recurring › custom upcoming length refuses 0 or non-numeric input and saves 3 weeks
       Test timeout of 30000ms exceeded.
       Error: locator.evaluate: Test timeout of 30000ms exceeded.
       Call log:
         - waiting for getByRole('dialog', { name: 'Change upcoming length' }).getByRole('button', { name: 'Upcoming length' })
     1 failed
     ```
3. **Additional Save gating and accessible-name notes (`IN-01`, `IN-06`, `WR-04`):**
   - Wrapping `RecurringFormModal` in `<AmountFields>` also disables Save while `CurrencyInput` holds an unreadable amount (previously saved the prior amount), while `Start date` is empty (with shared `'Select Start date to continue'` / half-typed line), or while `End date < Start date` (with `DatePicker`'s range line).
   - `End date` uses `label="End date (optional)"` (matching gallery `DateCards` `'Target date (optional)'`) with `errorLabel="End date"`.
   - `AllTab.tsx` and `OccurrenceMatchModal.tsx` search boxes gain explicit `aria-label`s (`"Filter recurring"`, `"Filter by payee or notes"`) matching their placeholders.

## Decisions Made

- Kept schedule payload, `upcomingLength` `<n>-<unit>` preference format, and `scheduleFormat.ts` untouched (per plan prohibitions).
- Preserved `MerchantSelect` and `CategorySelectButton` integration in `RecurringFormModal.tsx` unchanged (already migrated in `03-04`).
- Left `STATE.md` and `ROADMAP.md` untouched for the orchestrator's post-wave merge.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug / Cross-spec selector update] Updated `e2e/tests/accessibility.spec.ts:181-184` for shared required `DatePicker`**
- **Found during:** Task 1 + WR-03 review fix (mandatory `accessibility.spec.ts` audit per `<orchestrator_notes>`)
- **Issue:** Moving `RecurringFormModal` `Start date` to shared `DatePicker` with `isRequired` changed `recurring.getByLabel('Start date')` to match 5 elements and gave the `<Label>` span `textContent` `'Start date*'`.
- **Fix:** Updated lines 181–184 to click `recurring.getByText('Start date*', { exact: true })` and assert `recurring.getByRole('group', { name: 'Start date' }).getByRole('spinbutton').first()` is focused.
- **Files modified:** `e2e/tests/accessibility.spec.ts`
- **Committed in:** `d24fb145`, `7a99e350`

**2. [Rule 1 - Bug / Cross-spec selector update] Updated `e2e/tests/server-mode/auth.spec.ts:177` for shared `Select`**
- **Found during:** Task 1 (cross-spec grep and verification per `<orchestrator_notes>`)
- **Issue:** Moving `RecurringFormModal` `Remind me` to shared React Aria `Select` caused `owner.getByLabel('Remind me')` to match both the desktop trigger `<button>` and React Aria's hidden `<select>`, failing strict mode.
- **Fix:** Updated line 177 to `owner.getByRole('button', { name: 'Remind me' })`.
- **Files modified:** `e2e/tests/server-mode/auth.spec.ts`
- **Verification:** `--project=server-mode tests/server-mode/auth.spec.ts` -> 17/17 passed.
- **Committed in:** `d24fb145`

---

**Total deviations:** 2 auto-fixed (2 Rule 1 cross-spec selector updates required by `<orchestrator_notes>`).
**Impact on plan:** Necessary to keep `accessibility.spec.ts` and `server-mode/auth.spec.ts` green after desktop role changes (`DatePicker` and `Select`). No scope creep.

## Issues Encountered

- Worktree initially had no `node_modules/` in root, `client/`, `server/`, `e2e/`, or `lint/`; ran lockfile-exact `npm ci` using Node 24 without modifying any lockfile or `.npmrc`.
- An initial wrapper `<div onClick>` around `Checkbox` in `DiscoverSchedulesModal.tsx` added 2 `jsx-a11y` warnings (126 -> 128); moved the `closest('label')` guard onto the existing row `<div>`, returning ESLint to 126 warnings (0 added).
- During review-fix execution (`WR-01`–`WR-04`), sibling executor `03-09` held the shared e2e ports, so Playwright was not re-run; all unit tests, typechecks (`client` and `e2e`), build, and lint ran cleanly, leaving Playwright re-verification of the 4 review fixes to the orchestrator.

## Verification

- **Precondition:** `grep -c '^Reconcile: match$' .planning/phases/03-screens-on-shared-controls/03-01-SUMMARY.md` -> `1`; `client/src/components/ui/NumberField.tsx` exists.
- **Raw-control perl check across all 5 files** (`RecurringFormModal.tsx`, `UpcomingLengthModal.tsx`, `AllTab.tsx`, `DiscoverSchedulesModal.tsx`, `OccurrenceMatchModal.tsx`): `0` (was 13).
- **`UpcomingLengthModal.tsx` accessible-name grep:** `3` (`Upcoming length`, `Custom length number`, `Custom length unit`).
- **`e2e/tests/recurring.spec.ts` old-selector check** (`selectOption|option:checked`): `0`.
- **Post-review unit tests, typechecks, build, and lint (run after `eacee6e9`):**
  - `cd client && npx vitest run` -> `100 passed (100)` (including `DiscoverSchedulesModal.test.ts` 1/1 and `RecurringFormModal.test.ts` 3/3)
  - `cd client && npx tsc --noEmit` & `npm --prefix client run build` -> passed (0 errors)
  - `cd e2e && npx tsc --noEmit` -> passed (0 errors)
  - `npm --prefix lint test` -> passed
  - `npm --prefix lint run lint` -> `0 errors, 126 warnings` (within cap 128; 0 warnings added)
- **Playwright (run on initial migration `9eb9bfaf`; re-run after `WR-01`–`WR-04` deferred to orchestrator while `03-09` holds e2e ports):**
  - Desktop (`recurring`, `accessibility`, `polish`, `budget`, `housemate-money`, `tabs`): `70 passed (1.7m)`
  - Phone (`phone`, `phone-native`, `page-gutter`): `27 passed (1.0m)`
  - Demo (`demo`): `14 passed (35.9s)`
  - Server-mode (`auth`): `17 passed (47.7s)`

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

All five Recurring components (`RecurringFormModal`, `UpcomingLengthModal`, `AllTab`, `DiscoverSchedulesModal`, `OccurrenceMatchModal`) are on the shared controls with both D-14 numeric fields bounded and tested failing-first and all four review warnings (`WR-01`–`WR-04`) fixed; ready for orchestrator Playwright run, wave integration, and plan `03-15`.

## Self-Check: PASSED

- All created and modified files exist on disk (`DiscoverSchedulesModal.test.ts`, `RecurringFormModal.test.ts`, the 5 recurring components, 3 e2e specs, and `03-08-SUMMARY.md`).
- All 7 commits (`d24fb145`, `9eb9bfaf`, `735570e4`, `4b62defb`, `911920f5`, `7a99e350`, `eacee6e9`) are ancestors of `HEAD` on `worktree-agent-p0308-a1` with zero unexpected deletions.
- `STATE.md` and `ROADMAP.md` have zero modifications.
- Raw-control check returned `0`; `UpcomingLengthModal` accessible-name check returned `3`; `client vitest` (100/100 files), `client tsc`/`build`, `e2e tsc`, `lint test`, and `eslint` (0 errors, 126/128 warnings) all passed.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
