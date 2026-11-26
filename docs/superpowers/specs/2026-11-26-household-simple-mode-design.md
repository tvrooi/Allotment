# Household simple mode and partner links — design

Date: 26 November 2026. Status: owner's decisions folded in; awaiting final approval. No code yet.

## Why

The owner's partner splits shared costs with the owner in Tricount. He is sceptical of Allotment
because it looks too complicated: budgets, envelopes, accounts, forecasts. The owner wants him to
use Allotment **only for the Tricount job** (add an expense, see who owes whom, settle up) and do
it more easily than Tricount, mainly because his bank payments can come in from a file instead of
being typed. He can still choose to use the whole app later, without losing or redoing anything.

Success: he can do everything he does in Tricount on his phone, without seeing any other part of
Allotment, and the balances match the owner's view exactly. Failure, even if it technically works:
he meets a budgeting term, an account setup step, a column-mapping screen or a "possible
duplicate" he has to resolve; or the two people's numbers disagree.

## Goals

1. **Household only** mode for one person's budget: a phone-first screen that is the whole app
   for them while the mode is on.
2. Manual entry as quick as Tricount: amount, what, who paid, split (default from the household).
3. Upload an ING Australia CSV export (computer optional; a phone file picker must work), then sort
   the new payments in a short "share or not" pile.
4. Partner links (`docs/HOUSEHOLD-PARTNER-LINKS.md`, option B, a claim row in the claimant's
   budget): when the other person already recorded "you paid", the pile offers that entry so he
   links his payment to it instead of sharing it again. Works in both directions.
5. Turning the mode off shows the full app with everything he did already in place.

## Non-goals

- Live ING bank sync (no supported provider is in scope; file upload only).
- A guest login inside the owner's budget (breaks privacy and the later switch to the full app).
- Changing the owner's Household page beyond the partner-links badges and claim list.
- The I-8 mirror on the partner's categories (partner-links decision 7): later.
- Notifications or nagging about unclaimed entries.

## Constraints (from the project)

- Multi-user mode (`docs/MULTI-USER-PLAN.md`): each person has their own budget behind the gateway.
  The partner's data never enters the owner's budget. Combining stays the view composed by
  `server/src/gateway/sharing.ts` from each side's `shared-export`; nothing is copied.
- Every share goes through `householdService.sharePayments`; edits and removals through
  `updateEvent` / `removeEvent`. The simple screen calls the same routes as the full page. No second
  copy of balance, split or settle-up logic on the client or server.
- CSV import reuses the existing importer (`client/src/components/transactions/ImportModal.tsx`,
  `utils/csv.ts`, `services/importDuplicates.ts`), its duplicate rules and stable IDs.
- Money in integer minor units; additive numbered migrations; new tables in `BACKUP_TABLES`, older
  backups still restore.
- Claims and the simple mode are not reachable by access tokens.
- Phone layouts hold at 390 px; offline/saving-paused state respected (`useCanSave`).
- People see "Allotment"; stored identifiers keep `flybudget`.

## Approaches considered

- **A. Separate simple screen on his own budget (chosen by the owner).** A `household_only` budget
  setting switches the app shell to a new phone-first screen built on the existing household
  hooks and routes. The owner's Household page is untouched. Trade-off: a second screen to keep
  in step, mitigated by sharing all logic and components below the layout.
- **B. Same Household page slimmed by a setting.** Less new UI, but the densest page in the app
  would need a second arrangement that every future change must respect. Rejected.
- **Guest in the owner's budget.** Rejected: his bank data would sit in the owner's budget and the
  later switch to the full app would need a data move.

Partner links: option B from `docs/HOUSEHOLD-PARTNER-LINKS.md`, already chosen by the owner on
5 November 2026 (decisions 1, 2, 3, 6 answered there).

## The design

### 1. The mode

- Stored server side in `budget_settings` (new nullable column `household_only` via an additive
  migration; included in backups), so it follows him across phone and computer. Not a client
  preference.
- When on: the app shell (`AppShell`, `Sidebar`, `PhoneTabBar`, `navPages.ts`, command palette)
  shows only the simple screen and a small **Settings** sheet (password, sign out, the mode
  switch). Every other route redirects to the simple screen. Onboarding/guide prompts for the full
  app are suppressed.
- Turning it off ("Use the full Allotment") shows the normal app. His ING account, imported
  transactions, household and claims are already ordinary data, so nothing migrates. Turning it
  back on is allowed.
- Who turns it on: the person themselves. When the owner creates a person in the gateway, an option
  "Start in Household only" sets it on that new budget at creation (my call: so the partner's first
  sign-in already lands on the simple screen). My call: the gateway stores nothing new; after
  creating the budget it calls that budget's settings route to set the flag. The mode is offered
  only behind the gateway (multi-user mode), since without combining there is no one to split with.
- The household (my call): he never sees "create a household". If he has no combined household
  yet, the screen shows one step: accept the owner's combine request (existing flow, restyled).
  Accepting from the simple screen creates his household at that moment, named as the owner's,
  with two people: him and the owner (names taken from the combine request), default split equal
  (50/50), and links it in the same step. If the owner's household has housemates, they stay in
  the owner's ledger only; his household holds just the two of them, so no person is counted
  twice. (Expenses shared with housemates remain the owner's to record.)

### 2. The simple screen (phone first)

Lazy route (e.g. `/split`, name for the builder), sketch:

```
┌──────────────────────────────┐
│ Home with Tristan        ⚙   │
│                              │
│  You owe Tristan   $42.10    │
│  [ Settle up ]               │
│                              │
│  ● 3 payments to sort   ›    │  ← only after an upload
│                              │
│  Recent                      │
│  Groceries  Tue   You  $90   │
│  Dinner     Mon   T.   $64   │
│  ...                         │
│                              │
│ [ + Add expense ] [ Upload ] │
└──────────────────────────────┘
```

- **Balance** first: combined balances (owner + partner ledgers), in plain words ("You owe
  Tristan", "Tristan owes you", "All square"). My call on settle up: today's settle-up
  suggestion works on one budget's ledger and the gateway only adds balances, so the server's
  settle-up computation is made a pure function of a balances list and the gateway's combined
  register calls that same function (one implementation, two callers; no gateway copy). The
  repayment is always recorded in the budget of the person pressing **Record**, as their own
  entry; the "link a matching bank payment" offer only looks at that person's own payments.
  The owner's combined view gains the same combined settle-up.
- **Recent**: the combined register, newest first, each line: what, date, who paid, amount; tap
  opens the entry with its split, the shared note, and Edit/Remove when it is his own entry.
  Entries the owner made show who made them and are read-only (existing rule).
- **Add expense**: one sheet: amount (`CurrencyInput`), what, who paid (him / the other person;
  with housemates, each person), split (default from the household; equal, percentages or exact
  through the existing split editor in a collapsed "Change split"). Date defaults to today.
  Also "Repayment" as a second kind in the same sheet. Nothing about accounts or categories.
- Wording avoids every budgeting term: no "envelope", "account", "category", "register",
  "reconcile", "pool".

### 3. Upload from ING

- **Upload** opens the phone/computer file picker for a CSV. The first upload creates an account
  named "ING" for him silently (a personal account in AUD; its type is the builder's call within
  existing account types).
- An **ING Australia preset** in the importer: detects ING's header (date, description, credit,
  debit, balance), day-first dates, and maps columns with no mapping screen. The mapping is
  remembered on the account as today. A file the preset does not recognise falls back to the
  existing importer screens (the only place he could meet them; acceptable, since it means ING
  changed its format).
- Duplicates follow the existing importer rules silently (stable IDs; overlapping files add
  nothing). "Possible duplicate" rows that need a decision are skipped by default in simple mode
  and listed in one line ("2 looked like ones you already have, left out") with a way to add them.
- Amounts in the user's ING currency (AUD) only, as the household is AUD.

### 4. The sorting pile

After an upload (and reachable from "N payments to sort"), each **money out** payment dated on or
after the household's **sorting start date**, not yet shared, claimed or dismissed, is one card,
newest first. The start date is the day he joins (accepts combining), owner-decided
26 November 2026. On the first upload the pile offers once "Also sort payments from before
then?" with a date picker, which moves the start date earlier. It is stored on his household so
later uploads with older history do not refill the pile.

```
┌──────────────────────────────┐
│ WOOLWORTHS 1234   $90.00     │
│ Tue 24 Nov                   │
│                              │
│ Tristan recorded "Groceries  │  ← only when a claim match exists
│ $90, you paid" — is it this? │
│ [ Yes, that's it ]           │
│                              │
│ [ Share 50/50 ] [ Not shared]│
│        Change split…         │
└──────────────────────────────┘
```

- **Share** calls `sharePayments` with the default split; **Change split…** opens the same sheet
  as Add expense, prefilled. **Not shared** dismisses it from the pile (a per-transaction flag in
  his budget; it stays in his budget and is never shown to the other person). **Undo** on each.
- **Yes, that's it** creates a claim (section 5) instead of a share, so the expense is not
  recorded twice.
- Money in is not in the pile; repayments he receives are covered by settle up and its matching.
- The pile is empty after sorting; dismissed ones can be reviewed from Settings ("Payments you
  didn't share").

### 5. Partner links (claims)

As specified in `docs/HOUSEHOLD-PARTNER-LINKS.md`, option B, with these points fixed:

- Table `household_entry_claims(id, group_id, owner_id, owner_event_id, transaction_id unique,
  claimed_at)` in the claimant's budget, additive migration, in `BACKUP_TABLES`; older backups
  restore without it. A service next to `householdService` does suggest/claim/unclaim in one DB
  transaction; a claimed payment is guarded against edits that break it (amount, date, account,
  split, transfer structure) like a linked payment, and **Share with household** refuses it.
- Suggestions: the other side's entries where this person is payer (expenses) or a settlement's
  payer/recipient, unclaimed, matched to this person's payments by equal amount, date within 3 days,
  personal account, not transfer-linked, not shared or claimed, payee not contradicting the
  description, reusing `importDuplicates.ts` (`matchExistingRows`), never a second matcher.
  Settlements follow the SPL-02 rule (money out within what is owed). Nearest day first; each
  payment claimed at most once.
- Shown in the simple screen's pile (above) and on the full Household page as a **Claim** list for
  people using the full app, including the owner (in scope: the owner claims the partner's
  entries that name the owner as payer). Both use the same routes; E2E covers both.
- The gateway adds each side's claims to the shared export; the combined register shows a claimed
  entry with the claimant's payee and logo ("Alex's payment"), and drops the "possible duplicate"
  flag for it.
- Both directions: either budget can claim the other's entries naming its person as payer.
- Routes under `/api/households`, not on any token allowlist; only the budget's own person can
  claim, never the entry's owner on their behalf.
- Lifecycle as in that document: stop combining keeps claims hidden and restores them on re-combine;
  an owner's edit to amount/date or removal marks the claim "changed or removed, claim again";
  deleting the payment removes the claim and the entry becomes unlinked again.

Open partner-links decisions, settled here as **my calls** (the owner may overrule):

- 4: the other side sees payee name and logo only.
- 5: an unclaimed entry shows a quiet "not matched yet on Alex's side" in the combined register;
  no notification.
- 7: the I-8 mirror is not in this plan.
- 8: the preconditions (in-place edits, activity log) are built; claims go in this plan.
- 9: a household whose other person has no Allotment needs no setting; claims are silent there.

### 6. Tests

- Server: the mode setting (on/off, backup round trip, older backup); the ING preset on a mock ING
  file (headers, day-first dates, credit/debit, overlap re-import adds nothing); the "not shared"
  flag; the claim round trip across two budgets; the refusals in the partner-links document; a
  fast-check property for the match rule; allowed vs nearest-refusal for who may claim.
- E2E (multi-user project): partner in Household only mode on a 390 px viewport adds an expense,
  uploads a mock ING CSV, shares one payment, claims one the owner recorded, dismisses one; both
  people see the same balance; turning the mode off shows the full app with the ING account and
  transactions present. Mock data only.

### 7. Docs

`docs/HOUSEHOLDS.md` (simple mode, the pile, claims), `docs/HOUSEHOLD-PARTNER-LINKS.md` status to
built, `docs/MULTI-USER-PLAN.md` / `homeassistant/DOCS.md` (start in Household only),
`HANDOVER.md` open item 5, CHANGELOG with the version from `release:prepare`.

## Left to the builder

Route name, component split, the exact column/flag names, which existing account type the ING
account uses, the visual details within `DESIGN.md`, and the order of tasks in the plan.

Branch (owner-decided 26 November 2026): build on `redesign`, with a feature branch and PR into
`redesign`, using its design tokens and shell. Do not tag or publish; `redesign`'s release is
still the owner's decision.
