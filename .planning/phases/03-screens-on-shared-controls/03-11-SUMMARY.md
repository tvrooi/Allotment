---
phase: 03-screens-on-shared-controls
plan: 11
subsystem: ui
tags: [react-aria, shared-controls, categories, budget, combobox, radiogroup, checkbox, category-picker, wave-g, wavg-05]

requires:
  - phase: 03-screens-on-shared-controls
    provides: "03-01 D-16 reconciliation (`Reconcile: match`) and 03-04 `CategorySelectButton` `groups`/`allowNone`/`allowCreate`/`includeHidden` pass-through"
provides:
  - "`CategoryManager.tsx` inline rename, new category, and new group inputs on shared `Input` (`fieldSize='sm'`)"
  - "`EditCategoryModal.tsx` on shared `Field` + `Input`, `Combobox` (group, follows account, pool account), card-row `RadioGroup` (`Budget type`), `Checkbox` (`Keep overspending`), and `useCanSave` + `SavingPausedHint`"
  - "`DeleteCategoryModal.tsx` `Merge into` on `CategorySelectButton` over `CategoryPicker` filtered to same-kind groups with source category excluded"
  - "Passing `e2e/tests/settings.spec.ts`, `e2e/tests/household-categories.spec.ts`, and `e2e/tests/phone/targets-phone.spec.ts`"
affects: [03-15]

tech-stack:
  added: []
  patterns:
    - "Non-empty `NONE_ACCOUNT = '__none__'` sentinel for Combobox account 'none' options (`No account`, `The main Ready to assign`) since shared `Combobox` maps `''` to `selectedKey={null}`"
    - "Card-row `RadioGroup` styling via `[&_label]:flex [&_label]:w-full [&_label]:items-start [&_label]:gap-3 [&_label]:p-3` and `border-brand-600 bg-brand-50` / `border-border hover:bg-hover` (matching 03-06 `Payees.tsx`)"
    - "Filtered `CategorySelectButton` with `allowNone={false}`, `allowCreate={false}`, and `includeHidden` for exact D-15 parity on category deletion merge"

key-files:
  created:
    - .planning/phases/03-screens-on-shared-controls/03-11-SUMMARY.md
  modified:
    - client/src/components/settings/CategoryManager.tsx
    - client/src/components/settings/EditCategoryModal.tsx
    - client/src/components/settings/DeleteCategoryModal.tsx
    - e2e/tests/settings.spec.ts

key-decisions:
  - "Used non-empty sentinel `NONE_ACCOUNT = '__none__'` in `EditCategoryModal` account Comboboxes and ignored empty `onChange('')` mid-edit so clearing text to search never snaps back to 'No account' or clears a required group"
  - "Removed the dead `aria-label='Category name'` on `<Input>` inside `<Field label='Icon & Name'>` because React Aria `TextField` binds `<Label>` via `aria-labelledby` (zero stray labels); updated `settings.spec.ts:158` to `{ name: 'Icon & Name' }`"
  - "Wired `useCanSave()` and `<SavingPausedHint />` into `EditCategoryModal.tsx` (previously missing) per Task 1 and `CLAUDE.md` §Client"
  - "Passed `allowCreate={false}` and `includeHidden` on `DeleteCategoryModal`'s `CategorySelectButton` so hidden same-kind categories remain merge targets and inline creation is not offered during deletion (D-15 parity, mirroring 03-04 WR-04)"

patterns-established:
  - "Combobox fields with a visible 'none' option map `''` to a sentinel key (`__none__`) and ignore empty intermediate `onChange('')` during typing so blur reverts to the last selected key"

requirements-completed: [WAVG-05]

plan_head_before: 045792d8fa26ac8c2f0449f2ce29e1fefc87a0d8
plan_head_after: a0e00755bdcb606edfdb2235d48827ffbde0c219
commits: 2

actuals:
  tokens: 6416
  tasks: 2
  commits: 2

coverage:
  - id: D1
    description: "CategoryManager inline rename, new group, and add category inputs migrated to shared Input at sm size (keeping autoFocus, select-on-focus, Enter, Escape, blur) and EditCategoryModal migrated to Field+Input, Combobox, card-row RadioGroup, Checkbox, and useCanSave/SavingPausedHint"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/household-categories.spec.ts tests/settings.spec.ts (21/21 passed)"
        status: pass
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=phone tests/phone/targets-phone.spec.ts (5/5 passed)"
        status: pass
      - kind: other
        ref: "perl raw-control check on CategoryManager.tsx + EditCategoryModal.tsx => 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "DeleteCategoryModal Merge into migrated to CategorySelectButton over CategoryPicker filtered to same income/expense kind with source category excluded, 'Select a category…' placeholder, allowNone=false, allowCreate=false, includeHidden, and T-03-17 assertions in settings.spec.ts"
    requirement: "WAVG-05"
    verification:
      - kind: e2e
        ref: "PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/settings.spec.ts tests/household-categories.spec.ts (21/21 passed)"
        status: pass
      - kind: other
        ref: "perl raw-control check on CategoryManager.tsx + EditCategoryModal.tsx + DeleteCategoryModal.tsx => 0; client build + client vitest + e2e tsc + lint test + eslint (0 errors, 126/128 warnings) all passed"
        status: pass
    human_judgment: false

duration: 14 min
completed: 2026-11-19
status: complete
---

# Phase 03 Plan 11: Category Management and Dialogs on Shared Controls Summary

**Migrated Budget > Categories (`CategoryManager.tsx`, `EditCategoryModal.tsx`, and `DeleteCategoryModal.tsx`) onto the shared `Input`, `Field`, `Combobox`, card-row `RadioGroup`, `Checkbox`, and `CategorySelectButton`/`CategoryPicker` controls with 0 raw non-file form controls remaining and all 21 desktop + 5 phone Playwright tests passing.**

## Performance

- **Duration:** 14 min
- **Started:** 2026-11-19T10:53:54Z
- **Completed:** 2026-11-19T11:08:44Z
- **Tasks:** 2
- **Files modified:** 4 (`CategoryManager.tsx`, `EditCategoryModal.tsx`, `DeleteCategoryModal.tsx`, `e2e/tests/settings.spec.ts`)

## Accomplishments

- Replaced all three raw `<input>` elements in `client/src/components/settings/CategoryManager.tsx` (inline group rename, add category, add group) with shared `Input` at `fieldSize="sm"`, preserving `inputRef` select-on-focus, `autoFocus`, `Enter`/`Escape`/`onBlur` handling, placeholders, and adding accessible `aria-label`s (`Group name`, `Category name`) without changing visual copy. Removed the `border-brand-500` one-off on inline rename.
- Migrated all form controls in `client/src/components/settings/EditCategoryModal.tsx` onto shared controls:
  - Category name to `Input` inside `Field` (`label="Icon & Name"`).
  - `Group`, `Follows the account`, and `Ready to assign from` to shared `Combobox` (per WAVG-01 audit D-06 user-grown lists), keeping `'No account'` and `'The main Ready to assign'` choices, `isDisabled={groupLocked}`, and help descriptions wired via `description`.
  - `Budget type` radios to shared `RadioGroup` (`label="Budget type"`) and `Radio` with UI-SPEC §2 card-row styling (`border-brand-600 bg-brand-50` selected, `border-border hover:bg-hover` unselected), removing the outer `<label>` wrappers and `<div role="group">`.
  - `Keep overspending` to shared `Checkbox` with its help text wired via `description`.
  - Gated Save on `useCanSave()` and rendered `<SavingPausedHint className="text-right" />`.
- Replaced the raw `<select>` in `client/src/components/settings/DeleteCategoryModal.tsx` with `CategorySelectButton` (`label="Merge into"`, `placeholder="Select a category…"`, `allowNone={false}`, `allowCreate={false}`, `includeHidden`) over `filteredGroups` restricted to the deleted category's income/expense kind with the deleted category removed and empty groups dropped.
- Updated `e2e/tests/settings.spec.ts` for the shared controls, verified T-03-17 self-exclusion and same-kind filtering in the merge test, and added an end-to-end test covering inline group rename (`Escape` cancel + `Enter` commit) and editing group, budget type, linked account, and pool account in `EditCategoryModal`.
- Left all other `client/src/components/settings/*` files untouched (Phase 4 WAVG-07) and left `e2e/tests/accessibility.spec.ts:190` to plan 03-15 as instructed.

## Task Commits

Each task was committed atomically on `worktree-agent-p0311-a1`:

1. **Task 1: Category manager and edit category** - `c470734f` (feat)
2. **Task 2: Delete category's Merge into** - `a0e00755` (feat)

## Files Created/Modified

- `client/src/components/settings/CategoryManager.tsx` - Replaced the three raw `<input>` elements with shared `Input` (`fieldSize="sm"`), preserving `ref`, `autoFocus`, select-on-focus, and key/blur handlers.
- `client/src/components/settings/EditCategoryModal.tsx` - Replaced raw `<input>`, `<select>`, radio `<input>`, and checkbox `<input>` elements with shared `Field`+`Input`, `Combobox`, card-row `RadioGroup`/`Radio`, `Checkbox`, and wired `useCanSave()` + `<SavingPausedHint />`.
- `client/src/components/settings/DeleteCategoryModal.tsx` - Replaced the Merge into `<select>` with `CategorySelectButton` over same-kind, source-excluded `filteredGroups`.
- `e2e/tests/settings.spec.ts` - Updated changed category-editor and merge selectors (listed below) and added end-to-end coverage for inline group rename, `RadioGroup`, `Combobox`, and T-03-17 merge filtering.

## Selector changes

`e2e/tests/household-categories.spec.ts` needed no selector changes (it tests `/review` and `/household` and passed unchanged). `e2e/tests/accessibility.spec.ts:190` (`getByRole('group', { name: 'Budget type' })`) was deliberately left untouched for plan 03-15 as specified in Task 1.

| spec:line | before | after | reason |
| --- | --- | --- | --- |
| `e2e/tests/settings.spec.ts:137` | `await keep.check();` | `await setToggle(keep, true);` | `Keep overspending` is now the shared React Aria `Checkbox`, whose hidden 1 px `<input>` sits behind `<span aria-hidden="true">`; `setToggle` from `./fixtures` clicks its wrapping `<label>` and asserts checked state |
| `e2e/tests/settings.spec.ts:145` | `await keep.uncheck();` | `await setToggle(keep, false);` | Same as `:137` — shared React Aria `Checkbox` toggled via `setToggle` |
| `e2e/tests/settings.spec.ts:158` | `dialog.getByRole('textbox', { name: 'Category name' })` | `dialog.getByRole('textbox', { name: 'Icon & Name' })` | Category name moved into shared `Field` (`label="Icon & Name"`), whose React Aria `TextField` binds the visible `<Label>` via `aria-labelledby`, giving the textbox the accessible name `"Icon & Name"` with zero stray labels |
| `e2e/tests/settings.spec.ts:261-264` (was `:184`) | `dialog.getByRole('combobox', { name: 'Merge into' }).selectOption(transit.id)` | `dialog.getByRole('button', { name: 'Merge into: Select a category…' }).click()` + T-03-17 absence checks + `categoryOption(page, 'Transit').click()` | `DeleteCategoryModal` `Merge into` moved from native `<select>` to `CategorySelectButton` over `CategoryPicker` (trigger button + searchable listbox options) |

## Stays native

Per `docs/ui/FORM-CONTROLS-AUDIT.md` and plan `<output>`, both `IconPickerPopover` instances remain unchanged (an icon grid dialog, not a form list):

- `client/src/components/settings/CategoryManager.tsx:287` — `IconPickerPopover` for picking a new category's icon.
- `client/src/components/settings/EditCategoryModal.tsx:135` — `IconPickerPopover` for changing a category's icon.

## Decisions Made

- Used a non-empty sentinel value (`NONE_ACCOUNT = '__none__'`) for the two optional account Comboboxes (`Follows the account` and `Ready to assign from`) and ignored empty `onChange('')` during intermediate typing so React Aria displays `'No account'` / `'The main Ready to assign'` when unset, allows clearing text to filter, and reverts cleanly on blur without saving an empty `groupId`.
- Added `allowCreate={false}` and `includeHidden` on `DeleteCategoryModal`'s `CategorySelectButton` to keep exact D-15 parity with the old `<select>` (mirroring 03-04 WR-04 on `CurrencyDifference`).
- Left `e2e/tests/accessibility.spec.ts:190` untouched for plan 03-15 per Task 1 instructions.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Wired `useCanSave()` and `<SavingPausedHint />` into `EditCategoryModal.tsx`**
- **Found during:** Task 1 (`EditCategoryModal.tsx`)
- **Issue:** Task 1 requires keeping the Save button on `useCanSave` and `SavingPausedHint` (matching `CLAUDE.md` §Client), but `EditCategoryModal.tsx` did not previously import or wire either.
- **Fix:** Imported `useCanSave` from `../../hooks/useConnection` and `SavingPausedHint` from `../connection/SavingPausedHint`, guarded `handleSubmit` and Save's `disabled` prop with `!canSave`, and rendered `<SavingPausedHint className="text-right" />`.
- **Files modified:** `client/src/components/settings/EditCategoryModal.tsx`
- **Verification:** `npm run build --prefix client`, `npm --prefix lint run lint`, `settings.spec.ts` (19/19 passed).
- **Committed in:** `c470734f`

---

**Total deviations:** 1 auto-fixed (1 Rule 2 missing critical)
**Impact on plan:** Aligns `EditCategoryModal` with Task 1 and `CLAUDE.md` §Client with zero scope creep.

## Verification

- Precondition check: `grep -c '^Reconcile: match$' .planning/phases/03-screens-on-shared-controls/03-01-SUMMARY.md` → `1`
- Raw-control check (`perl` regex from Task 2) on `CategoryManager.tsx`, `EditCategoryModal.tsx`, `DeleteCategoryModal.tsx` → `0` (down from 10)
- Acceptance checks: `RadioGroup` (`3`) and `Combobox` (`5`) in `EditCategoryModal.tsx`; `CategorySelectButton` (`2`) in `DeleteCategoryModal.tsx`; `selectOption` on `Merge into` in `settings.spec.ts` → `0`
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm run build --prefix client` → passed (`tsc -b && vite build`)
- `(cd e2e && PATH=/opt/homebrew/opt/node@24/bin:$PATH npx tsc --noEmit)` → passed
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm test --prefix client` → passed
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint test` → passed (0 failed)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix lint run lint` → passed (0 errors, 126 warnings; cap 128; 0 new warnings)
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=desktop tests/settings.spec.ts tests/household-categories.spec.ts` → **21 passed (39.2s)**
- `PATH=/opt/homebrew/opt/node@24/bin:$PATH npm --prefix e2e test -- --project=phone tests/phone/targets-phone.spec.ts` → **5 passed (14.7s)**

## Threat Model Verification

- **T-03-17 (Merge into filtering & self-exclusion):** Verified in `DeleteCategoryModal.tsx` (`filteredGroups` filters by `g.isIncome === sourceIsIncome` and removes `c.id === categoryId`) and proven in `e2e/tests/settings.spec.ts:261-264` (asserting `'Parking'` and `'Paychecks'` have count 0 when merging `'Parking'`).
- **T-03-SC (npm installs):** No packages added (D-02); only existing lockfile `npm ci` was run in the fresh worktree.
- No new security surface introduced; no server files modified.

## Issues Encountered

- Running `npm ci` in `client/`, `server/`, `e2e/`, and `lint/` was needed in the fresh worktree before build, lint, and Playwright verification could execute (using lockfiles with `.npmrc` `ignore-scripts=true` intact).
- Moving `EditCategoryModal`'s category name input inside `<Field label="Icon & Name">` caused React Aria `TextField` to bind `<Label>` via `aria-labelledby`, changing the textbox accessible name from `"Category name"` to `"Icon & Name"` and requiring the documented selector update at `settings.spec.ts:158`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Budget > Categories (`CategoryManager.tsx`, `EditCategoryModal.tsx`, `DeleteCategoryModal.tsx`) is complete and verified on desktop and phone.
- Plan 03-15 will update `e2e/tests/accessibility.spec.ts:190` from `getByRole('group', { name: 'Budget type' })` to `getByRole('radiogroup', { name: 'Budget type' })`.
- `.planning/STATE.md` and `.planning/ROADMAP.md` were left untouched for the orchestrator's post-wave merge.

## Self-Check: PASSED

- Created/modified files verified on disk: `client/src/components/settings/CategoryManager.tsx`, `client/src/components/settings/EditCategoryModal.tsx`, `client/src/components/settings/DeleteCategoryModal.tsx`, `e2e/tests/settings.spec.ts`, `.planning/phases/03-screens-on-shared-controls/03-11-SUMMARY.md`.
- Task commits verified in `worktree-agent-p0311-a1` ancestry: `c470734f`, `a0e00755`.
- `.planning/STATE.md`, `.planning/ROADMAP.md`, and all other `client/src/components/settings/*` files untouched.
- No stubs, placeholders, skips, sleeps, or new threat surface introduced.

---
*Phase: 03-screens-on-shared-controls*
*Completed: 2026-11-19*
