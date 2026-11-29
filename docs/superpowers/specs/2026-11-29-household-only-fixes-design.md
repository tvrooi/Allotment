# Household only screen: Tricount-style fixes — design

Date: 29 November 2026. Status: owner chose approach A and "For Tristan" on the pile; awaiting
approval of this document. Follows `2026-11-26-household-simple-mode-design.md` (PR #294, up.184).

## Why

The goal from the simple-mode spec still stands: the partner does everything he does in Tricount
on his phone, more easily. A review of `/split` after #294 found that the most common uneven case
("I paid, it was all for Tristan") takes four steps through the split editor. It also found
smaller phone frictions and three places where the code breaks the repo's rules.

Success: "for whom" is one tap for both, just me or just the other person, on the Add sheet and in
the sorting pile. The screen holds at 390 px. Every write still goes through the existing
household routes.
Anti-goals: a new split or balance calculation on the client; budgeting words on the screen;
changes to the owner's full Household page beyond a shared component's optional prop.

## Approaches (chosen: A)

- **A. One "For" row (chosen):** Both · Just me · Just {partner} · Other…; Other opens the
  existing split editor. Every common case is one tap, and the result shows before saving.
- B. The two-person slider from the full page: one control, but "all for Tristan" means
  dragging to an end, which is fiddly with a thumb.
- C. Tricount-style tick boxes with amounts per person: familiar, but more to read for two
  people, and uneven amounts still need typing.

## The design

### 1. "For" on the Add sheet (`SimpleExpenseSheet`, expense kind, no payment)

- A `SegmentedControl` labelled **For** under Paid by: `Both`, `Just me`, `Just {partner}`,
  `Other…`. Default `Both`.
- Both = the household's default split (as today). Just me / Just {partner} = the existing
  `sliderSplit(100 | 0, selfId, partnerId)` (`components/household/sliderSplit.ts`), which the
  server already accepts (`checkSplit`: a 100/0 percentage passes). Other… opens the existing
  `SplitEditor` as "Change split" does now; saving it keeps `Other…` selected with that split
  described.
- One line under the row says what the choice means. For example: "Tristan owes you the whole
  $40" or "Split 50/50". The wording comes from the existing `splitLabel` / `describeSplit`
  helpers and the typed amount. There is no new rounding: "Both" never shows per-person cents.
- The mapping from choice to split is a small pure helper with a unit test (my call: next to
  `simpleSplit.ts`).

### 2. "For {partner}" in the sorting pile (`SimpleSortPile`)

- The card's buttons become: **Share 50/50** (or Share), **For {partner}**, **Not shared**, then
  **Change split…** as now. For {partner} shares the payment with `sliderSplit(0, …)` through
  the same `shareTransactions` call. It pushes Undo/Redo just as Share does.
- The pile's own `splitLabel` copy is removed; it uses `household/splitLabel.ts`. My call: the
  shared helper is extended to read an even two-person percentage or weight split as "50/50",
  as the pile's copy does today, so no label changes and both screens agree. Test included.
- On a phone the three buttons may wrap to two rows; no sideways scroll.

### 3. Smaller phone fixes

- **Paid by** becomes a `SegmentedControl` (You · {partner}) when the household has two people;
  more people keep the `Select`.
- The sheet's title follows the kind: "Add expense" / "Add repayment" / "Share this payment".
- The split editor on this screen offers no Weights: `SplitEditor` gets an optional
  `allowWeights` prop (default true, so the full page is unchanged); `simpleSplitEditorProps`
  passes false.
- **Recent**: after 100 entries, a "Show older" button adds 100 more (same pattern as
  `ShowOlder` on the full page; reuse it if it fits).

### 4. Rule fixes

- `SimpleUpload`: a failed `saveImportSettings` is no longer swallowed. The upload stays saved,
  and the error line says the file's layout wasn't remembered (no budgeting words).
- `HouseholdSimple` "Add them" (lookalike payments) shows its error like the other actions.

## Tests

- Unit: the For-choice helper (both / just me / just partner / other round trip), `splitLabel`
  with equal percentages.
- E2E (`e2e/tests/multi-user/simple-mode.spec.ts`, 390 px partner): add an expense "Just
  Tristan" and check the balance moves by the whole amount; in the pile, use "For Tristan" on
  one payment and Undo it once. Keep the forbidden-words check passing. Adjust the existing
  balance expectations to match the new mock data.
- Existing checks: client `npm test`, `build`, lint at or under the warning cap, the phone
  overflow rule.

## Docs and release

`docs/HOUSEHOLDS.md` (Household only section: For row, pile button), CHANGELOG, and
`npm run release:prepare -- 0.2.0-up.185` in the PR (it's an app change). The PR goes to
`tvrooi/Allotment` from a feature branch.

## Left to the builder

Exact wording of the result line, the helper's name, the order of buttons within the wrap, and
whether `ShowOlder` is reused or matched.
