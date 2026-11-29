# Household only screen: Tricount-style fixes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this
> plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make "who is it for" one tap on the `/split` screen (Add sheet and sorting pile), plus
small phone fixes and three rule fixes, with no server change.

**Architecture:** Client-only. A pure helper maps the new **For** choice to the existing
`HouseholdSplit` shape (reusing `sliderSplit`), and the shared `splitLabel` helper replaces the
pile's private copy. Every write still uses the existing household API calls
(`recordSharedExpense`, `shareTransactions`).

**Tech Stack:** React 19 + TypeScript, TanStack Query, Vitest, Playwright (multi-user project).

**Spec:** `docs/superpowers/specs/2026-11-29-household-only-fixes-design.md` (read it first).

## Global Constraints

- Branch `fix/household-only-for-row` from `main`; PR to `tvrooi/Allotment` (always
  `--repo tvrooi/Allotment`). Conventional commits.
- No server, schema, migration or route change. No new dependency.
- The simple screen never shows these words: envelope, account, category, register, reconcile,
  pool (`SIMPLE_FORBIDDEN_WORDS` in `simple/simpleBalance.ts`; e2e checks the page too).
- Fields come only from `client/src/components/ui/` (lint `allotment/no-raw-form-control`); money
  in integer cents; displayed money through `formatMoney`.
- The owner's full Household page must not change behaviour (new `SplitEditor` prop defaults to
  today's behaviour).
- Layout holds at 390 px with no sideways scroll; tap targets at least 44 px on phone (the shared
  `Button` and `SegmentedControl` already do this).
- User-facing copy uses names, "you" and "they/them" only; never he/she.
- Lint warnings stay at or under the cap in `lint/package.json`.

## Review Focus

1. **The payer is the "For" person** ("Just Tristan" while Tristan paid): nothing is owed. The
   summary line must say so and saving must still work. Test in Task 2.
2. **Amount not typed yet**: the summary must not say "$0.00". It says "the whole amount". Test
   in Task 2.
3. **A household of more than two people** (the owner's housemates never join this household,
   but an older one could): the For row hides and Paid by stays a Select. Test in Task 2
   (`forChoices` returns `[]`) and Task 4 (render).
4. **Reopening the sheet after "Other…"**: it must reset to `Both` with the default split, like
   every other field. Covered by the Task 4 reset effect and the e2e in Task 7.
5. **Undo of "For {partner}" in the pile**: it must remove the shared entry and put the payment
   back in the pile. E2E in Task 7.

---

### Task 1: Shared `splitLabel` reads even percentages/weights as 50/50; the pile uses it

**Files:**

- Modify: `client/src/components/household/splitLabel.ts`
- Modify: `client/src/components/household/simple/SimpleSortPile.tsx` (delete local
  `splitLabel`, lines ~37-44)
- Test: `client/src/components/household/splitLabel.test.ts`

**Interfaces:**

- Produces: `splitLabel(split: HouseholdSplit | null, people: {id: string; name: string}[]): string`.
  The signature is unchanged; it now returns `'50/50'` for a two-person `percentage` or `weight`
  split whose two values are equal.

- [x] **Step 1: Add failing tests** to `splitLabel.test.ts`:

```ts
it('calls an even two-person percentage or weight split 50/50', () => {
  const even = (mode: 'percentage' | 'weight', v: number) => ({
    mode,
    shares: [
      { personId: 'a', value: v },
      { personId: 'b', value: v },
    ],
  });
  expect(splitLabel(even('percentage', 5000), two)).toBe('50/50');
  expect(splitLabel(even('weight', 1), two)).toBe('50/50');
});
```

- [x] **Step 2:** `npm test --prefix client -- splitLabel` → the new test FAILS.
- [x] **Step 3:** Extend `splitLabel`. Exact amounts are never "50/50".
- [x] **Step 4:** In `SimpleSortPile.tsx` replace the local helper with
      `` `Share ${splitLabel(defaultSplit, people)}` `` when it returns `'50/50'`, else `'Share'`
      (same output as today). Import from `../splitLabel`.
- [x] **Step 5:** `npm test --prefix client -- splitLabel` → PASS; `npx tsc -b` in `client` clean.
- [x] **Step 6: Commit** `refactor(simple-mode): one splitLabel for the pile and the full page`

### Task 2: The For-choice helper

**Files:**

- Create: `client/src/components/household/simple/forChoice.ts`
- Test: `client/src/components/household/simple/forChoice.test.ts`

**Interfaces:**

- Consumes: `sliderSplit(myShare, selfId, partnerId)` from `../sliderSplit`; `splitLabel` and
  `describeSplit` (`../SplitEditor`); `formatMoney`.
- Produces:
  - `export type ForChoice = 'both' | 'me' | 'partner' | 'other';`
  - `forChoices(people: SimplePerson[]): { value: ForChoice; label: string }[]`. With exactly
    two people it returns `Both`, `Just me`, `Just {partner.name}`, `Other…` (the ellipsis
    character). Otherwise it returns `[]`.
  - `forChoiceSplit(choice: ForChoice, o: { people: SimplePerson[]; defaultSplit: HouseholdSplit | null; other: HouseholdSplit | null }): HouseholdSplit | null`.
    `both` returns defaultSplit. `me` returns `sliderSplit(100, self, partner)`. `partner`
    returns `sliderSplit(0, self, partner)`. `other` returns `o.other`.
  - `forChoiceSummary(choice: ForChoice, o: { people: SimplePerson[]; payerId: string; amount: number; currency: string; defaultSplit: HouseholdSplit | null; other: HouseholdSplit | null }): string`

- [x] **Step 1: Write failing tests** (people `me`=Alex self, `partner`=Tristan, currency AUD;
      set the currency store as `simpleSplit.test.ts` does):

```ts
expect(forChoices(PEOPLE).map((c) => c.label)).toEqual([
  'Both',
  'Just me',
  'Just Tristan',
  'Other…',
]);
expect(forChoices([...PEOPLE, { id: 'x', name: 'Juno', isSelf: false }])).toEqual([]);
expect(forChoiceSplit('partner', base)).toEqual({
  mode: 'percentage',
  shares: [
    { personId: 'me', value: 0 },
    { personId: 'partner', value: 10_000 },
  ],
});
expect(forChoiceSplit('both', base)).toBe(null); // default split null
// payer me, just Tristan, $40
expect(forChoiceSummary('partner', { ...s, payerId: 'me', amount: 4000 })).toBe(
  'Tristan owes you the whole $40.00',
);
// payer Tristan, just me
expect(forChoiceSummary('me', { ...s, payerId: 'partner', amount: 4000 })).toBe(
  'You owe Tristan the whole $40.00',
);
// payer is the For person: nothing owed
expect(forChoiceSummary('partner', { ...s, payerId: 'partner', amount: 4000 })).toBe(
  'Nothing is owed: it was only for Tristan',
);
expect(forChoiceSummary('me', { ...s, payerId: 'me', amount: 4000 })).toBe(
  'Nothing is owed: it was only for you',
);
// no amount yet
expect(forChoiceSummary('partner', { ...s, payerId: 'me', amount: 0 })).toBe(
  'Tristan owes you the whole amount',
);
expect(forChoiceSummary('both', { ...s, payerId: 'me', amount: 4000 })).toBe('Split 50/50');
```

For `other`, `forChoiceSummary` returns `` `Split: ${describeSplit(other, people, currency)}` ``.
Match money with a regex that allows an optional `A` prefix (`/A?\$40\.00/`) if the store
formats AUD that way. Check `simpleSplit.test.ts` for how it asserts money.

- [x] **Step 2:** `npm test --prefix client -- forChoice` → FAIL (module missing).
- [x] **Step 3:** Implement the three functions in `forChoice.ts`. For `both`, the text is
      `` `Split ${splitLabel(defaultSplit, people)}` ``.
- [x] **Step 4:** `npm test --prefix client -- forChoice` → PASS.
- [x] **Step 5: Commit** `feat(simple-mode): For choice helper for who an expense is for`

### Task 3: No Weights in the simple screen's split editor

**Files:**

- Modify: `client/src/components/household/SplitEditor.tsx` (Props + the options list ~line 104)
- Modify: `client/src/components/household/simple/simpleSplit.ts` (`simpleSplitEditorProps`)
- Test: `client/src/components/household/simple/simpleSplit.test.ts`

**Interfaces:**

- Produces: `SplitEditor` prop `allowWeights?: boolean` (default `true`). When false, the
  `weight` option is left out, unless `current?.mode === 'weight'` (so an existing weight split
  still shows). `simpleSplitEditorProps` returns `allowWeights: false`.

- [x] **Step 1: Failing test** in `simpleSplit.test.ts`: render
      `SplitEditor(simpleSplitEditorProps({...}))` with `renderToStaticMarkup`. The markup does not
      contain `Weights`, and `simpleSplitEditorProps(...).allowWeights` is `false`. Render
      `SplitEditor` without the prop: the markup still contains `Weights`.
- [x] **Step 2:** `npm test --prefix client -- simpleSplit` → FAIL.
- [x] **Step 3:** Add the prop and pass it.
- [x] **Step 4:** `npm test --prefix client -- simpleSplit` → PASS.
- [x] **Step 5: Commit** `feat(simple-mode): no weights in the simple split editor`

### Task 4: Add sheet: For row, one-tap Paid by, titles

**Files:**

- Modify: `client/src/components/household/simple/SimpleExpenseSheet.tsx`
- Modify: `e2e/tests/multi-user/simple-mode.spec.ts` (existing selectors only; new tests in Task 7)

**Interfaces:**

- Consumes: Task 2's `forChoices`, `forChoiceSplit`, `forChoiceSummary`, `ForChoice`; Task 3.
- Produces: dialog titles `Add expense` | `Add repayment` | `Share this payment`. In the
  expense kind with two people: a `SegmentedControl` labelled `Paid by`, with options `You` and
  `{partner.name}`, and a `SegmentedControl` labelled `For`. The summary line has
  `aria-live="polite"`.

- [x] **Step 1:** State: replace the free `split` handling for the expense kind with
      `forChoice: ForChoice` (reset to `'both'` on open) and `other: HouseholdSplit | null` (reset
      to `defaultSplit`). The split sent is `forChoiceSplit(forChoice, …)`. The `payment` (pile)
      path keeps today's `split` + `SplitEditor` behaviour unchanged.
- [x] **Step 2:** Render, for `!payment && kind === 'expense'`:
  - When `forChoices(people).length > 0`: `Paid by` becomes a `SegmentedControl`. Otherwise
    keep the `Select`.
  - `For` `SegmentedControl` under Paid by. Choosing `other` opens the existing `SplitEditor`
    (`simpleSplitEditorProps`, `current: other`). Its save sets `other` and closes the editor,
    and its cancel goes back to the previous choice if no `other` split was ever saved.
  - Under the row: `forChoiceSummary(...)` in `text-xs text-text-secondary`.
  - With more than two people (`forChoices` empty), keep today's "Split: … / Change split" row.
- [x] **Step 3:** The `Modal` title follows the kind (see Produces).
- [x] **Step 4:** Update the existing e2e selectors in `simple-mode.spec.ts`:
  - `dialog` name `'Add'` → `'Add expense'` (3 places).
  - `getByLabel('Paid by').selectOption({ label: 'Tristan' })` →
    `getByRole('group', { name: 'Paid by' }).getByRole('button', { name: 'Tristan' }).click()`.
  - In "exact amounts": `getByRole('button', { name: 'Change split' })` →
    `getByRole('group', { name: 'For' }).getByRole('button', { name: 'Other…' })`.
- [x] **Step 5:** `npm test --prefix client`, `npm run build --prefix client`,
      `cd lint && npm test && npm run lint` → all pass, warnings ≤ cap.
- [x] **Step 6:** `cd e2e && npx playwright test --project=multi-user tests/multi-user/simple-mode.spec.ts`
      → all pass. If the first test fails at sign-in with a blank page, it is the local setup
      problem the orchestrator saw on 29 Nov. Note it and rely on CI for e2e; don't change tests to
      get round it.
- [x] **Step 7: Commit** `feat(simple-mode): one-tap For and Paid by on the Add sheet`

### Task 5: "For {partner}" in the sorting pile

**Files:**

- Modify: `client/src/components/household/simple/SimpleSortPile.tsx`

**Interfaces:**

- Consumes: Task 2's `forChoiceSplit('partner', …)`; `shareTransactions(groupId, ids, split?)`;
  `removeSharedEntries`; `useUndoStore().push`.
- Produces: button `For {partnerName}`, shown only when `people.length === 2`. It shares the
  payment with that split and pushes Undo/Redo described `'Share the payment'` (same as Share).
  Undo calls `removeSharedEntries`; Redo calls `shareTransactions` with the same split.

- [x] **Step 1:** Generalise the `share` mutation to take `{ item, split?: HouseholdSplit | null }`
      and pass `split` to `shareTransactions` and to the Redo. There is one mutation, not two.
- [x] **Step 2:** Buttons on the card, in a `flex flex-wrap gap-2` row: Share label (Task 1),
      `For {partnerName}`, `Not shared` (each `flex-1 min-w-[7rem]` so they wrap on a phone, not
      scroll), then `Change split…` below as now.
- [x] **Step 3:** `npm test --prefix client`, `npx tsc -b` (client) → pass.
- [x] **Step 4: Commit** `feat(simple-mode): For Tristan in the sorting pile, with Undo`

### Task 6: Show older on Recent; two silent failures

**Files:**

- Create: `client/src/components/household/ShowOlder.tsx` (move `ShowOlder` out of
  `client/src/pages/Household.tsx:137-146` unchanged; Household.tsx imports it)
- Modify: `client/src/pages/HouseholdSimple.tsx` (Recent list ~line 374; `addLookalikes` ~241)
- Modify: `client/src/components/household/simple/SimpleUpload.tsx` (~line 108)

**Interfaces:**

- Produces: `export function ShowOlder({ older, onClick }: { older: number; onClick: () => void })`.

- [x] **Step 1:** Move `ShowOlder`; Household.tsx behaviour is unchanged.
- [x] **Step 2:** Recent: `const [shown, setShown] = useState(100)`; render
      `entries.slice(0, shown)` and
      `<ShowOlder older={entries.length - shown > 0 ? entries.length - shown : 0} onClick={() => setShown(shown + 100)} />`.
- [x] **Step 3:** `addLookalikes` gets an `onError` that shows the message in a `role="alert"`
      line next to the "Add them" text.
- [x] **Step 4:** `SimpleUpload`: drop `.catch(() => {})`. Wrap `saveImportSettings` in its own
      try/catch that keeps the upload result (still calls `onDone`) and sets the error to
      `"Your payments are in, but this file’s layout wasn’t remembered. The next upload still works."`
      This copy avoids every forbidden word.
- [x] **Step 5:** `npm test --prefix client`, `npm run build --prefix client`, lint → pass.
- [x] **Step 6: Commit** `fix(simple-mode): show older entries and report two failures that were silent`

### Task 7: E2E for the new choices, docs, release

**Files:**

- Modify: `e2e/tests/multi-user/simple-mode.spec.ts` (two new tests directly after
  `'Alex can split an expense by exact amounts on a newly joined household'`)
- Modify: `docs/HOUSEHOLDS.md` (Household only section), `CHANGELOG.md`, `HANDOVER.md` State
- Version files via `npm run release:prepare -- 0.2.0-up.185`

- [ ] **Step 1: Test `'Alex adds an expense just for Tristan'`:**

```ts
const before = (await register(partner)).people.find((p) => p.name === 'Alex')!.balance;
// Add expense → Amount 40.00, What 'Tristan’s gift', For → 'Just Tristan'
await expect(sheet).toContainText(/Tristan owes you the whole A?\$40(\.00)?/);
// Save → hidden
const after = (await register(partner)).people.find((p) => p.name === 'Alex')!.balance;
expect(after - before).toBe(4_000);
expect(await register(owner)).toEqual(await register(partner)); // same numbers both sides (compare people name/balance as existing tests do)
// Reopening the sheet starts at Both again
await partner.getByRole('button', { name: 'Add expense' }).click();
await expect(
  sheet.getByRole('group', { name: 'For' }).getByRole('button', { name: 'Both' }),
).toHaveAttribute('aria-pressed', 'true');
await partner.keyboard.press('Escape');
```

- [ ] **Step 2: Test `'Alex shares a payment for Tristan from the pile and undoes it'`:**
      upload a one-row ING CSV (pattern of `ing-repayment.csv`, debit `25.00`, description
      `BOOKSHOP`). Open the pile, click `For Tristan` on the BOOKSHOP card. Alex's balance rises by
      `2_500`. Click `Undo` in the toast (`getByRole('status')` or the toast locator used in
      `household.spec.ts:278`). The balance is back to before, and `1 payment to sort` shows again.
      Then click `Not shared` so later tests start clean.
- [ ] **Step 3:** Run the multi-user spec (see Task 4 Step 6 note) → pass.
- [ ] **Step 4:** Docs. In `docs/HOUSEHOLDS.md`'s Household only section, describe the For row
      (Both / Just me / Just {name} / Other…), the pile's For {name} button, and that Weights aren't
      offered on this screen. Update `HANDOVER.md` State in one line.
- [ ] **Step 5:** `npm run release:prepare -- 0.2.0-up.185`. Add a `CHANGELOG.md` entry, and
      check that `package.json`, `package-lock.json` and `homeassistant/config.yaml` agree. Check
      `git tag -l v0.2.0-up.185` is empty.
- [ ] **Step 6:** Prettier on changed files (`npx prettier --write <files>`); full checks:
      `npm test --prefix client`, `npm run build --prefix client`, lint.
- [ ] **Step 7: Commit** `docs(households): For row and pile button; prepare 0.2.0-up.185`
- [ ] **Step 8:** Push the branch and open a PR with `gh pr create --repo tvrooi/Allotment`. Give
      it a summary, a brief test result and the spec/plan paths. Do not merge.
