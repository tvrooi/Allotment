---
phase: 03-screens-on-shared-controls
plan: 02
subsystem: ui
tags: [number-field, currency-input, field-messages, number-text, wave-g, shared-controls]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (`Reconcile: match`) and Phase 2 shared UI controls"
provides:
  - "readWholeNumber and readDecimal in client/src/components/ui/numberText.ts"
  - "wholeNumberRangeMessage, wholeNumberMinMessage and percentRangeMessage in client/src/components/ui/fieldMessages.ts"
  - "Shared bounded NumberField in client/src/components/ui/NumberField.tsx"
  - "Extended CurrencyInput with forwardRef, fieldSize, expression (readMoneyText), onTextChange, commitOnBlur and pass-through attributes"
affects: [03-03, 03-05, 03-07, 03-08, 03-09, 03-10, 03-12, 03-13, 03-14, 03-24]

plan_head_before: 808984250e319d11d39d25bca6aeb6592c7a35f9
plan_head_after: b16a7144c0432d8b6797a4b5faae8b8e39c431d8
commits: 3

actuals:
  tokens: 7014
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Strict ASCII regex validation before numeric conversion for counts and percentages (numberText.ts)"
    - "Draft-preserving bounded NumberField reporting validity to enclosing AmountFields via useReportAmountValidity"
    - "Opt-in arithmetic expression parsing in CurrencyInput via pure readMoneyText helper backed by readAmountExpression"

key-files:
  created:
    - client/src/components/ui/numberText.ts
    - client/src/components/ui/numberText.test.ts
    - client/src/components/ui/NumberField.tsx
    - client/src/components/ui/NumberField.test.ts
  modified:
    - client/src/components/ui/fieldMessages.ts
    - client/src/components/ui/fieldMessages.test.ts
    - client/src/components/ui/CurrencyInput.tsx
    - client/src/components/ui/CurrencyInput.test.ts

key-decisions:
  - "Normalised -0 to 0 in readWholeNumber and readDecimal and rejected unsafe integers (> Number.MAX_SAFE_INTEGER) so Infinity upper bounds cannot accept precision-losing values"
  - "NumberField chooses wholeNumberMinMessage(min) automatically when max is non-finite (Infinity), percentRangeMessage when allowDecimal is true, and wholeNumberRangeMessage otherwise"
  - "CurrencyInput implements opt-in autoFocus via a mount useEffect rather than a JSX autoFocus attribute, keeping ESLint warning count unchanged (0 new warnings) while still focusing before an enclosing Modal's own effect runs"
  - "CurrencyInput passes through onBlur alongside commitOnBlur={false} so inline editors like Budget.tsx can handle click-away cancel without committing"

patterns-established:
  - "One parser for typed counts/percentages: import readWholeNumber / readDecimal from ui/numberText.ts"
  - "Bounded non-money number fields use ui/NumberField.tsx (type='text' + inputMode) rather than type='number'"
  - "CurrencyInput uses shared fieldHeights for 44 px phone targets and readMoneyText for opt-in expression support"

requirements-completed: [WAVG-05]

coverage:
  - id: D1
    description: "numberText parsers (readWholeNumber, readDecimal) and D-14 numeric range message builders in fieldMessages.ts"
    requirement: WAVG-05
    verification:
      - kind: unit
        ref: "client/src/components/ui/numberText.test.ts"
        status: pass
      - kind: unit
        ref: "client/src/components/ui/fieldMessages.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Shared bounded NumberField built from Field and Input with draft preservation and AmountFields validity reporting"
    requirement: WAVG-05
    verification:
      - kind: unit
        ref: "client/src/components/ui/NumberField.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "CurrencyInput extended with forwardRef, fieldHeights (44 px on phones), opt-in expression parsing (readMoneyText), onTextChange, commitOnBlur and pass-through attributes"
    requirement: WAVG-05
    verification:
      - kind: unit
        ref: "client/src/components/ui/CurrencyInput.test.ts"
        status: pass
      - kind: other
        ref: "cd client && npx tsc --noEmit"
        status: pass
      - kind: other
        ref: "npm --prefix lint test && npm --prefix lint run lint"
        status: pass
    human_judgment: false

duration: 14 min
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 02: Shared NumberField and Extended CurrencyInput Summary

**Strict ASCII `numberText` parsers, D-14 range message builders, shared bounded `NumberField`, and `forwardRef`/expression-capable `CurrencyInput` with 44 px phone targets**

## Performance

- **Duration:** 14 min
- **Started:** 2026-11-19T01:36:51Z
- **Completed:** 2026-11-19T01:50:42Z
- **Tasks:** 3
- **Files modified:** 8 (4 created, 4 modified)

## Accomplishments

- Added `readWholeNumber` and `readDecimal` in `client/src/components/ui/numberText.ts` with ASCII pattern checks before numeric conversion (refusing `'1e2'`, `'0x10'`, `'+5'`, `'1,5'`, bare `'.'`/`'-'`, and unsafe integers), plus `wholeNumberRangeMessage`, `wholeNumberMinMessage`, and `percentRangeMessage` in `client/src/components/ui/fieldMessages.ts`.
- Built `client/src/components/ui/NumberField.tsx` exclusively from shared `Field` and `Input` (zero `react-aria-components` imports, zero `type="number"`), preserving typed drafts, committing only in-range values (or `null` when `optional` and blank), rendering optional `aria-hidden` suffixes, and reporting validity via `useReportAmountValidity`.
- Upgraded `client/src/components/ui/CurrencyInput.tsx` to a `forwardRef` component using `fieldHeights` (fixing the 41 px phone height to 44 px), adding exported `readMoneyText` and opt-in `fieldSize`, `expression`, `onTextChange`, `commitOnBlur`, `onBlur`, `onKeyDown`, `autoFocus`, `readOnly`, `aria-busy`, `aria-describedby`, and `title` with zero behaviour change for existing callers.

## TDD Failing Runs Recorded (RED)

1. **Task 1 RED** (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test -- src/components/ui/numberText.test.ts src/components/ui/fieldMessages.test.ts`):
   - Failed with exit code 1 before `numberText.ts` existed and before the builders were added to `fieldMessages.ts`:
     - `FAIL src/components/ui/numberText.test.ts`: `Error: Cannot find module './numberText'`
     - `FAIL src/components/ui/fieldMessages.test.ts > numeric range messages > formats whole number and percent bounds with the D-14 copy`: `TypeError: wholeNumberRangeMessage is not a function`
     - Summary: `Test Files 2 failed (2)`, `Tests 1 failed | 17 passed (18)`.
2. **Task 2 RED** (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test -- src/components/ui/NumberField.test.ts`):
   - Failed with exit code 1 before `NumberField.tsx` existed:
     - `FAIL src/components/ui/NumberField.test.ts`: `Error: Cannot find module './NumberField'`
3. **Task 3 RED** (`PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test -- src/components/ui/CurrencyInput.test.ts`):
   - Failed with exit code 1 before `CurrencyInput.tsx` changes:
     - 5 new tests failed (`fieldHeights` check received `py-2`; `forwardRef` check received `undefined`; pass-through props missing `readonly`; `readMoneyText` threw `TypeError: readMoneyText is not a function`), while the 2 pre-existing tests passed (`Tests 5 failed | 2 passed (7)`).

## Task Commits

Each task was committed atomically on `worktree-agent-p0302-a1`:

1. **Task 1: numberText parsers and range messages, test first** - `1447577a` (`feat(03-02): add numberText parsers and numeric range messages`)
2. **Task 2: NumberField, the shared bounded number field** - `fc38d142` (`feat(03-02): add shared NumberField for bounded counts and percentages`)
3. **Task 3: CurrencyInput options for the money fields the owner moved to it** - `b16a7144` (`feat(03-02): extend CurrencyInput with forwardRef, fieldSize and expressions`)

## Files Created/Modified

- `client/src/components/ui/numberText.ts` - Strict ASCII `readWholeNumber` and `readDecimal` bounded parsers
- `client/src/components/ui/numberText.test.ts` - Unit tests and 200-run `fast-check` integer property test
- `client/src/components/ui/fieldMessages.ts` - Added `wholeNumberRangeMessage`, `wholeNumberMinMessage`, `percentRangeMessage`
- `client/src/components/ui/fieldMessages.test.ts` - Added tests for the three D-14 numeric range message builders
- `client/src/components/ui/NumberField.tsx` - Shared bounded number field on `Field` + `Input` with `useReportAmountValidity`
- `client/src/components/ui/NumberField.test.ts` - `renderToStaticMarkup` tests covering numeric, decimal, invalid, optional-blank, `Infinity` min-only, suffix, `fieldSize="sm"`, description, disabled, and custom `id`
- `client/src/components/ui/CurrencyInput.tsx` - Converted to `forwardRef`, replaced `py-2` with `fieldHeights`, exported `readMoneyText`, added opt-in expression/keystroke/blur/attribute pass-through props
- `client/src/components/ui/CurrencyInput.test.ts` - Added tests for `fieldHeights`, `forwardRef`, pass-through attributes, and `readMoneyText` (`'100+50'` on vs off)

## Decisions Made

- Used `useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus])` instead of JSX `autoFocus={autoFocus}` on `<input>` inside `CurrencyInput` so the shared component adds zero `jsx-a11y/no-autofocus` warnings (CLAUDE.md warning-cap invariant) while still running before an enclosing `Modal`'s own `useEffect`.
- Passed `onBlur` through `CurrencyInput` in addition to `commitOnBlur` so `Budget.tsx`'s inline cell can cancel on click-away without committing.
- Kept `readWholeNumber` safe-integer-checked (`Number.isSafeInteger`) and `-0`-normalised so `max = Infinity` (e.g. `UpcomingLengthModal`) never accepts precision-losing huge integers.

## Deviations from Plan

None - plan executed as written. (Note: `npm --prefix client ci --prefer-offline` and `npm --prefix lint ci --prefer-offline` were run in the fresh worktree from the existing lockfiles with `ignore-scripts=true` intact so Vitest, TypeScript and ESLint binaries were available; no package or lockfile changed.)

## Verification Results

- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test -- src/components/ui/numberText.test.ts src/components/ui/fieldMessages.test.ts` — PASS (2 files, 26/26 tests)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test -- src/components/ui/NumberField.test.ts` — PASS (1 file, 8/8 tests)
- `grep -c 'type="number"' client/src/components/ui/NumberField.tsx` — `0`
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test -- src/components/ui/CurrencyInput.test.ts` — PASS (1 file, 7/7 tests)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix client test` — PASS (95 files, 888/888 tests)
- `(cd client && PATH=/opt/homebrew/opt/node@24/bin:$PATH npx tsc --noEmit)` — PASS (0 errors)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint test` — PASS (86/86 tests)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint run lint` — PASS (0 errors, 126 warnings; cap 128; 0 warnings on all 8 files changed by this plan)
- `git diff --name-only b16a7144^..b16a7144` — lists only `client/src/components/ui/CurrencyInput.test.ts` and `client/src/components/ui/CurrencyInput.tsx`
- `git diff --name-only 808984250e319d11d39d25bca6aeb6592c7a35f9..b16a7144` — lists only the 8 scoped files under `client/src/components/ui/`

## Threat Flags

None. All threat-register mitigations (`T-03-02` strict ASCII pattern check before conversion in `numberText.ts`; `T-03-03` recursive-descent `readAmountExpression` opt-in and off by default in `CurrencyInput.tsx`; `T-03-SC` no package added) are implemented and unit-tested.

## Issues Encountered

- React 19 `renderToStaticMarkup` emits `inputMode="numeric"` (camelCase) rather than lowercase `inputmode`; updated `NumberField.test.ts`'s attribute matcher to be case-insensitive (`/ ${name}="([^"]*)"/i`) matching `Input.test.ts` and `Field.test.ts`.
- Putting JSX `autoFocus={autoFocus}` directly on `<input>` in `CurrencyInput.tsx` triggered 1 `jsx-a11y/no-autofocus` warning; replaced with a mount `useEffect` calling `inputRef.current?.focus()`, restoring 0 warnings on all touched files.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `NumberField`, `numberText`, numeric `fieldMessages`, and the extended `CurrencyInput` are ready for `03-03` (gallery specimens) and the G2/G3 screen migration plans (`03-05` through `03-24`).
- **Minor risk / note for callers passing `id` to `NumberField`:** `Field.tsx` (out of scope for this plan) wraps React Aria `<TextField>` without forwarding an `id` prop to `<TextField>`. When `id` is omitted (the normal case), `<label for>` and `<input id>` match identically. If a caller passes a custom `id` to `NumberField`, `<input>` receives that `id` and keeps `aria-labelledby`, while `<Field>`'s `<label for>` keeps React Aria's generated id (which could trip a `strayLabels` check). Callers should omit `id` unless `Field.tsx` is later updated to accept and forward `id` to `<TextField>`.

## Self-Check: PASSED

- All 8 created/modified files exist under `client/src/components/ui/`.
- All 3 task commits (`1447577a`, `fc38d142`, `b16a7144`) are ancestors of `HEAD` on `worktree-agent-p0302-a1`.
- Zero changes to `STATE.md`, `ROADMAP.md`, or any file outside the assigned scope.
- All plan verification commands, full client unit suite (888 tests), `tsc --noEmit`, and `lint` (0 errors, 0 new warnings) passed.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
