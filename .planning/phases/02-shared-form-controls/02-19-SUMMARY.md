---
phase: 02-shared-form-controls
plan: 19
subsystem: client/ui
tags: [ui, form-controls, combobox, payee, react-aria, e2e]
status: blocked
checkpoint: decision
requires:
  - phase: 02-shared-form-controls
    plan: 09
    provides: "The shared Combobox (allowsCustomValue, menuTrigger, filter, emptyState, footer, inputClassName, popoverClassName)"
provides:
  - "Committed: characterisation tests for the payee field (e2e/tests/transactions.spec.ts, 'the payee field' describe), passing on the hand-rolled field"
  - "Not committed, saved as 02-19-WIP.patch: the PayeeCombobox wrapper, its unit tests, a Combobox fieldClassName option, D-12 Escape containment in the shared Combobox, the role-changed selectors and the gallery specimen"
affects: [02-10, 02-11, CategoryPicker plan]
actuals:
  tasks: 0 of 1 complete (Step 1 of 4 committed; Steps 2 to 4 written and saved as a patch)
  commits: 1
plan_head_before: 9c7064b
plan_head_after: 501c99b
tech-stack:
  added: []
  patterns:
    - "D-12 in the shared Combobox: an onKeyDownCapture snapshot of the open state (from React Aria's onOpenChange), then preventDefault on an Escape that closed the list, so Modal.tsx stays open"
key-files:
  created:
    - .planning/phases/02-shared-form-controls/02-19-WIP.patch
  modified:
    - e2e/tests/transactions.spec.ts
key-decisions:
  - "Blocked at a decision checkpoint: React Aria's useComboBox marks everything outside the field and its list aria-hidden while the list is open (unconditional, no prop), so seven desktop and one server-mode suite that fill the payee and then reach the next field by role time out. Passing them needs either a test step beyond the role change (forbidden by the plan) or defeating React Aria's hide-outside (private internals)"
  - "D-12 moved from the wrapper into the shared Combobox: the payee input's aria-expanded cannot be read reliably at keydown time from outside, and the rule is Combobox-wide (D-12), which the CategoryPicker plan can reuse"
  - "Combobox gained fieldClassName (deviation, Rule 3): it replaces the field box and its buttons with the caller's input classes, so the register row, the detail panel and the phone sheet keep their own look as the plan requires"
requirements-completed: []
duration: 75min
completed: null
---

# Phase 02 Plan 19: PayeeCombobox on the shared Combobox (BLOCKED, decision needed)

**The payee field's behaviour is pinned by committed characterisation tests, and the rewired
wrapper is written and passes its own unit, gallery and payee-field browser tests. Eight
existing browser suites fail because React Aria hides the rest of the form from role queries
while the payee list is open. Making them pass needs a decision the plan does not allow the
executor to make.**

## Decision needed

React Aria 1.22.1's `useComboBox` runs `ariaHideOutside([input, popover])` whenever the list is
open (`react-aria/dist/private/combobox/useComboBox.mjs`, lines 344 to 353; no prop turns it off).
Every other field in the form gets `aria-hidden` until the list closes. Sighted pointer users are
unaffected (clicking another field closes the list), and screen-reader users get the WAI-ARIA
containment. But a test that fills the payee and then runs
`form.getByRole('textbox', { name: 'Outflow' })` or
`getByRole('combobox', { name: 'Category' })` finds nothing and times out. The old hand-rolled
list hid nothing.

Failing with the WIP patch applied (all fail at the first role query after the payee fill):

| Suite | Test |
|-------|------|
| `transactions.spec.ts:37`, `:64`, `:86`, `:99`, `:116` | the five `fillNewTransaction` tests (helper line 27) |
| `rules.spec.ts:74` | rules run on transactions entered by hand (line 85) |
| `settings.spec.ts:249` | amounts and dates the European way (line 288) |
| `connection.spec.ts:42` | mid-session keeps new transactions (line 85); it leaves the server stopped, so `:119`, `:153` and `:163` then fail in the same run |
| `server-mode/auth.spec.ts:403` | server unreachable keeps new transactions (line 437) |

Options:

1. **(Recommended) Allow one added step per affected call site**, closing the list before the
   next field: `await field.press('Tab')` after the payee `fill` (Tab commits the typed name and
   moves on, as a keyboard user does). There are five call sites: the `fillNewTransaction` helper,
   `rules.spec.ts:85`, `settings.spec.ts:288`, `connection.spec.ts:85` and
   `server-mode/auth.spec.ts:437`. No expectation changes. This keeps React Aria's screen-reader
   containment.
2. Keep the form reachable while suggestions show, as the old field did, by undoing React Aria's
   hide-outside for the payee field. The only route is React Aria's private `keepVisible`
   observer internals (not exported) or leaving the React Aria ComboBox. Not recommended: it
   relies on private internals and goes against D-06.
3. Re-plan: leave PayeeCombobox hand-rolled in this phase.

## Pinned behaviour (Step 1, committed `501c99b`, passing on the hand-rolled field)

What the hand-rolled field did, recorded by `e2e/tests/transactions.spec.ts` ("the payee field"):

- **Focus** opens the suggestions. Typing narrows them, ignoring letter case. `New payee: "<text>"`
  shows when the text equals no payee in any case, including when nothing matches.
- **Enter** in the field, in the add row and in the detail panel, did nothing: no save, the
  row or panel stays, the typed name stays. The row is a `role="form"` div, not a `<form>`.
- **Escape** with suggestions open: in the add row nothing happened (row and text kept). In the
  detail panel the panel closed: its own document listener ignores `defaultPrevented`, and it is a
  complementary panel, not a dialog. In the phone sheet the sheet closed (Modal.tsx saw an
  unhandled Escape).
- **Clicking a suggestion** sets that payee's id and name. In the detail panel it saves at once.

## The WIP rewrite (saved as `02-19-WIP.patch`, not committed)

Apply it with `git apply .planning/phases/02-shared-form-controls/02-19-WIP.patch`. It holds:

- `PayeeCombobox.tsx`: a thin wrapper, same props and export, with `aria-label` and `placeholder`
  "Payee", `id`, `allowsCustomValue`, `menuTrigger="focus"`, `filter={false}` with its own items,
  `emptyState={null}`, and the new-payee `footer`. The pure `payeeSuggestions` (first eight,
  lower-cased substring, accents significant, caller order) and `isNewPayee` (exact match in any
  case) sit in the same file. A ref keeps a choice from being reported again as typing. No
  `addEventListener` (grep count 0). `TransactionFormRow.tsx` and `TransactionDetailPanel.tsx`
  are not touched.
- `PayeeCombobox.test.ts`: 8 unit tests (top eight, order, `gRoCeR`, accents, new-payee rule,
  name, placeholder, id, non-ASCII value, row/panel/sheet classes). They pass.
- `Combobox.tsx` (a deviation, Rule 3, outside the plan's file list):
  - `fieldClassName` replaces the field box and its buttons with the caller's input classes.
    The row stays bare, the panel keeps its bordered input and the sheet keeps its 16px input.
    There is one unit test in `Combobox.test.ts`.
  - **D-12**: `onOpenChange` keeps the open state, `onKeyDownCapture` snapshots it before React
    Aria handles the key, and `onKeyDown` calls `preventDefault()` on an Escape that closed the
    list. React Aria lets that Escape propagate when `allowsCustomValue` is set, and Modal.tsx
    closes unless the event was handled.
- **Enter is kept with no wrapper code.** With the list open, React Aria commits the typed text
  and closes the list. With it closed, Enter reaches nothing, as before. The pinned Enter tests
  pass unchanged apart from the role.
- **D-12 test change** (the only expectation changed): "in the phone sheet, Escape with
  suggestions open closes only the list". Before, the sheet closed. After, only the list closes,
  the sheet saves what was typed, and a second Escape closes the sheet. A comment cites
  `D-12, owner-approved 17 Nov 2026`. The test now clicks the field before filling it (see
  Findings). The detail-panel Escape test is unchanged: the panel still closes, because it is not
  a dialog or sheet and its listener ignores `defaultPrevented`.
- **Negative case**, run and reverted: with the shared Combobox's `preventDefault()` replaced by a
  no-op, the D-12 test fails (the sheet closes and Save cannot be clicked). The layer broken was
  the shared Combobox's `onKeyDown`. An earlier wrapper-level `preventDefault()` keyed on the
  input's `aria-expanded` never fired, because `fill` on a still-moving sheet field leaves the
  list closed (see Findings). The first, weaker test passed during the sheet's exit animation.
  That is why the test now proves the sheet is open by saving from it.
- New tests: "ArrowDown then Enter picks the first suggestion" (desktop row), and a "Payee field"
  gallery specimen (twelve payees, starting at the unmatched "Night Market") with a gallery test
  for the hint row, ArrowDown then Enter, and the first eight on an empty field.

### Selectors changed (role only: the field is now a combobox with a listbox, its correct role)

| File:line | Before | After |
|-----------|--------|-------|
| `rules.spec.ts:85` | `getByRole('textbox', { name: 'Payee' })` | `getByRole('combobox', { name: 'Payee' })` |
| `transactions.spec.ts:27` | textbox | combobox |
| `settings.spec.ts:288` | textbox | combobox |
| `connection.spec.ts:85` | textbox | combobox |
| `server-mode/auth.spec.ts:437` | textbox | combobox |
| `phone/phone-native.spec.ts:171`, `:175` | textbox | combobox |
| `phone/phone.spec.ts:179` | textbox | combobox |
| `transactions.spec.ts` "the payee field" (4 Step 1 selectors) | textbox | combobox |

`recurring.spec.ts` (three, `MerchantSelect`) is unchanged. The plan's grep expects 3 `textbox`
Payee selectors to remain; there are **4**. The fourth is `gallery/text-fields.spec.ts:73`, a
TextField specimen labelled "Payee" added after the plan's count. It is not PayeeCombobox and
stays as it is.

## Verification run (WIP patch applied)

- `npm --prefix client test -- src/components/transactions/PayeeCombobox.test.ts src/components/ui/Combobox.test.ts`: 27 passed
- `npm run build --prefix client`: built
- Gallery `tests/gallery/combobox.spec.ts`: 14 passed
- Desktop "the payee field" (5 tests): passed
- Desktop list from the plan: 7 failed and 86 passed without `connection.spec.ts`; `connection.spec.ts` alone: 4 failed and 2 passed (the hide-outside finding above)
- Phone `phone-native.spec.ts` and `phone.spec.ts`: 21 passed, 1 failed. `phone.spec.ts:77`
  ("the welcome screen fits a phone screen", sideways overflow) also fails on the unmodified
  code, so it was already failing and is unrelated
- Server mode `auth.spec.ts`: 12 passed, 1 failed (`:403`, hide-outside)
- Lint was not run (blocked before the final checks)

## Findings for later plans (CategoryPicker, 02-10, 02-11)

- **Hide-outside**: any React Aria ComboBox hides the rest of the page from the accessibility tree
  while its list is open. Suites that move from a picker to the next field by role need the list
  closed first.
- **Close on scroll**: React Aria closes an open list when a scroll container around the field
  scrolls (`useCloseOnScroll`). In the phone sheet, Playwright's `fill` on a field still sliding in
  scrolls the sheet and closes the list at once. Tests should click the field first; the click
  waits for it to stop moving. On real devices, a scroll caused by the virtual keyboard is exempt
  (React Aria's visual-viewport guard). The 02-09 gallery spec's `onScreen` helper covers the
  same thing on the page.
- **`aria-expanded`** on the input is reliable once the list is really open. Use it in tests to
  check the list is open, rather than option visibility, which also passes during an exit
  animation.
- D-12 now lives in the shared Combobox, so the CategoryPicker needs no Escape code of its own.

## Deviations from Plan

- [Rule 3, blocking] `client/src/components/ui/Combobox.tsx` and `Combobox.test.ts` are edited
  (not in the plan's file list): the `fieldClassName` option (look preserved) and D-12 in the
  shared Combobox instead of the wrapper.
- [Rule 4, architectural] Stopped at a decision checkpoint (above) rather than changing test steps
  beyond the role.

## Task Commits

1. Step 1: `501c99b` test(e2e): pin the payee field's behaviour before it moves onto the shared
   Combobox (#267)
2. Steps 2 to 4: not committed; `02-19-WIP.patch`

## Self-Check: PASSED for the blocked state

- `501c99b` exists on `worktree-agent-p0219-a1`; this SUMMARY and the patch are in a
  planning-only commit; no STATE.md or ROADMAP.md change; the WIP patch applies to `501c99b`.
- The plan itself is not complete: its acceptance criteria wait on the decision above.
