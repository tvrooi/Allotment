# Household Simple Mode and Partner Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a phone-first **Household only** mode (`/split`), ING Australia CSV upload preset + sorting pile, combined settle-up, and bidirectional partner links (claims) across multi-user budgets so a partner can split shared costs without seeing the rest of Allotment and switch to the full app later with all data intact.

**Architecture:** All state lives in each person's own SQLite budget (additive migration `0089`, backup v35); the multi-user gateway (`server/src/gateway/sharing.ts`, `app.ts`) stores zero new tables and composes both budgets' `shared-export` payloads on read, computing combined settle-up via the existing pure `suggestSettlements` (`householdLedger.ts`). Every household write flows through `householdService` (`sharePayments`, `recordEvent`, `updateEvent`, `removeEvent`) and a new sibling `householdClaimService` + `householdSortService`, reusing `importDuplicates.matchExistingRows` for claim suggestions and `client/src/utils/csv.ts` + `ImportModal` for ING CSV import.

**Tech Stack:** TypeScript, Express + Drizzle ORM + better-sqlite3, Vitest + fast-check, React 19 + TanStack Query + React Router + React Aria shared UI primitives (`client/src/components/ui/`), Tailwind CSS v4 (`@theme` tokens in `client/src/index.css`), Playwright (`e2e/`).

**Spec:** [docs/superpowers/specs/2026-11-26-household-simple-mode-design.md](../specs/2026-11-26-household-simple-mode-design.md) and [docs/HOUSEHOLD-PARTNER-LINKS.md](../../HOUSEHOLD-PARTNER-LINKS.md) (option B).

## Global Constraints

- **Branch & release:** Build on `feat/household-simple-mode` targeting `redesign`, using `redesign`'s design tokens (`client/src/index.css` `@theme`) and shell. Prepare the next version with `npm run release:prepare -- 0.2.0-up.179` (check `package.json` / `CHANGELOG.md` first and take the next unused `up.N` if `179` is already taken) and update `CHANGELOG.md`; **never tag, push, merge or publish** (`redesign`'s release is the owner's decision).
- **Multi-user isolation:** Each person has their own budget behind the gateway. Nothing is copied between budgets; combining stays the live view composed by `server/src/gateway/sharing.ts` from each side's `shared-export`. The other side sees **payee name and logo only** for claimed payments (never account, category, notes, bank balance or transaction id).
- **One implementation per behaviour:** Every share uses `householdService.sharePayments`; edits/removals use `updateEvent`/`removeEvent`; combined settle-up calls `suggestSettlements` in `householdLedger.ts`; claim matching reuses `importDuplicates.matchExistingRows`; ING upload reuses `client/src/utils/csv.ts` + `ImportModal` + `/api/transactions/import/preview` & `/confirm`.
- **Money & dates:** Integer minor units everywhere (`CurrencyInput`, never `type="number"`); real `YYYY-MM-DD` (`isoDate`), displayed via `client/src/utils/dates.ts`. Household and ING imports are AUD only.
- **Database & backups:** Single additive migration `0089_household_simple_mode_claims.sql` with `--> statement-breakpoint` and `_journal.json` `idx: 89`, `when: 1797350400000` (> `1797264000000`). New tables added to `BACKUP_TABLES` in `server/src/services/backupService.ts` with `BACKUP_VERSION = 35`; older backups (v34 and earlier) still restore cleanly.
- **Security & tokens:** Claims, sorting pile, and simple-mode routes are **never** reachable by access tokens (`read`, `categorise`, or `organise`). Only the budget's own person can claim, never the entry's owner on their behalf. Household-only mode is offered only behind the multi-user gateway (`gatewaySecret` set).
- **Naming & copy:** Users see **Allotment**; stored identifiers keep `flybudget`. The simple screen (`/split`) and its sheets avoid every budgeting term: no "envelope", "account", "category", "register", "reconcile", "pool".
- **Client invariants:** Phone-first layouts hold at 390 px with zero sideways scroll; mutations invalidate affected queries; save buttons respect `useCanSave` + `<SavingPausedHint />`; shared form controls (`components/ui/`) and `PAGE_GUTTER` used; Undo goes through `undoStore.push`; in-browser demo (`server/src/browser/app.ts`) and offline modes keep working; `/split` is `lazy()` in `App.tsx`.
- **No new dependencies; no real bank data in tests.** Mock bank data and disposable budgets only. Keep lint warnings at or below cap (`cd lint && npm test && npm run lint`) and format changed files with Prettier.

## Review Focus

1. **Combined settle-up when debt lives in the other person's ledger:** Partner owes Owner $42.10 solely from an expense Owner recorded; Partner's own budget has $0 direct balance. Recording settle-up in Partner's budget must succeed (`advance: true`), and bank payment matching for Partner's repayment must check against the combined direct balance rather than Partner's $0 local balance. _(Pinned in Task 4 tests + Task 10 E2E.)_
2. **Owner edits a claimed entry's date (even by 1 day, still inside the 3-day window) or amount, or removes it:** Because `household_entry_claims` snapshots `owner_amount` and `owner_date` at claim time, any change to the owner's entry's amount or date (or removal) marks the claim stale (`"changed or removed, claim again"`) rather than silently staying linked. _(Pinned in Task 4 `sharing.test.ts`.)_
3. **Retrying simple-screen invite accept, overlapping ING CSV uploads, and unrecognised CSV fallback:** Retrying accept after a transient error reuses an existing uncombined 2-person household rather than creating duplicates; overlapping ING CSVs add 0 exact duplicates and leave possible duplicates out by default with a one-line offer to add them; an unrecognised CSV falls back to `ImportModal` instead of mis-mapping columns. _(Pinned in Task 6 `csv.test.ts` + `importDuplicates.test.ts` and Task 9/10.)_
4. **Access-token and cross-owner authorization boundaries:** `/api/households` is broadly in `READABLE` in `accessTokens.ts`, so `/households/:id/claims*` and `/households/:id/sort-pile*` must be explicitly listed in `UNREADABLE` (and `/api/server/mode` stays outside `READABLE`); an entry's owner calling `POST /api/shared-households/:linkId/claims` on their own entry must be refused with 403. _(Pinned in Task 2 `accessTokens.test.ts` and Task 4 `sharing.test.ts`.)_
5. **All sibling paths on a claimed transaction:** Editing amount/date/account, splitting, linking as a transfer, running "Share with household", or applying a share rule on a claimed payment must be refused/skipped, while editing category/notes/payee succeeds, undoing an import batch preserves claimed rows, and **deleting** the payment removes the claim so the owner's entry becomes unlinked again. _(Pinned in Task 3 `householdClaimService.test.ts`.)_

---

## File Structure

### Server & Gateway

- **Create:** `server/src/db/migrations/0089_household_simple_mode_claims.sql` — additive columns (`budget_settings.household_only`, `household_groups.sort_start_date`, `household_groups.sort_earlier_offered`, `transactions.household_sort_dismissed`) and tables (`household_entry_claims`, `household_claim_dismissals`).
- **Modify:** `server/src/db/migrations/meta/_journal.json` — entry `idx: 89`, `when: 1797350400000`, `tag: "0089_household_simple_mode_claims"`.
- **Modify:** `server/src/db/schema.ts` — Drizzle definitions for the new columns and tables.
- **Modify:** `server/src/services/mainAmountService.ts` — include `householdOnly: null` in `getBudgetSettings()` fallback.
- **Modify:** `server/src/services/backupService.ts` — `BACKUP_VERSION = 35`, add `householdEntryClaims` and `householdClaimDismissals` to `TABLES`, validate new fields in `parseBackup`.
- **Modify:** `server/src/routes/server.ts` & `server/src/browser/app.ts` — `GET /api/server/mode`, `PUT /api/server/mode` (gateway-only; demo returns `{ householdOnly: false, available: false }` and 403 on PUT).
- **Modify:** `server/src/auth/accessTokens.ts` — block `/households/:id/claims*` and `/households/:id/sort-pile*` in `UNREADABLE`.
- **Modify:** `server/src/gateway/app.ts` — `POST /api/people` accepts optional `householdOnly: boolean` and calls `PUT /api/server/mode` on the new budget process.
- **Create:** `server/src/services/householdClaimService.ts` — `listClaims`, `suggestClaimMatches` (reusing `importDuplicates.matchExistingRows`), `createClaim`, `removeClaim`, `dismissClaimSuggestion`, `ClaimError`.
- **Create:** `server/src/services/householdSortService.ts` — `getSortPile`, `updateSortStartDate`, `setSortDismissed`.
- **Modify:** `server/src/services/householdService.ts` — reject claimed payments in `recordEvent`/`repaymentSuggestions`; include `claims` in `sharedExport`; allow optional `directOverride` in `repaymentSuggestions`.
- **Modify:** `server/src/routes/households.ts` — mount `/claims*`, `/sort-pile*`, optional `sortStartDate` on `POST /`, optional `partnerPersonId` + `owed` on `GET /:id/repayment-suggestions`.
- **Modify:** `server/src/gateway/sharing.ts` — include combined `settlements` & `direct` from `householdLedger`, merge claims/staleClaims/`unclaimedByPartner`, clear `possibleDuplicate` on active claims, enrich pending invitee links with `partnerGroupName`/`currency`, add `/claim-suggestions`, `/claims`, `/claims/dismiss` routes.
- **Modify:** `server/src/routes/transactions.ts`, `server/src/services/transactionHelpers.ts`, `server/src/services/transactionEdits.ts`, `server/src/services/transferService.ts`, `server/src/services/ruleService.ts`, `server/src/services/importBatches.ts` — sibling guards and `householdClaim` field on claimed transactions.

### Client

- **Modify:** `client/src/utils/csv.ts` — `detectCsvPreset` (`ing-au` preset).
- **Modify:** `client/src/components/transactions/ImportModal.tsx` — auto-apply `detectCsvPreset` to skip column mapping when recognised; optional `initialFile` prop for simple-mode fallback.
- **Modify:** `client/src/api/server.ts`, `client/src/api/people.ts`, `client/src/api/households.ts`, `client/src/api/sharedHouseholds.ts`, `client/src/types/index.ts` — typed API functions and response shapes.
- **Create:** `client/src/hooks/useHouseholdMode.ts` — `useHouseholdMode()` & `useSetHouseholdMode()`.
- **Modify:** `client/src/App.tsx`, `client/src/components/layout/AppShell.tsx` — lazy `/split` route, `<SimpleShell />` when `householdOnly` is on, redirect all other routes (including `/welcome`) to `/split`.
- **Modify:** `client/src/components/settings/PeopleSettings.tsx` & `ServerSettings.tsx` — "Start in Household only" checkbox when adding a person; "Switch to Household only" in multi-user settings.
- **Modify:** `client/src/components/transactions/TransactionMarks.tsx`, `TransactionDetailPanel.tsx`, `TransactionContextMenu.tsx`, `TransactionTable.tsx` — show claimed badge and disable Share on claimed payments.
- **Create:** `client/src/components/household/ClaimList.tsx` — Claim suggestions ("Claim", "Not mine") and stale-claim clear UI for the full Household page.
- **Modify:** `client/src/components/household/SettleUp.tsx`, `CombinedHousehold.tsx`, `client/src/pages/Household.tsx` — combined settle-up (`advance: true` + combined bank match), Claim list, active/stale/unclaimed badges in combined register, and `"Linked on <partner>'s side"` on owner's own entries.
- **Create:** `client/src/pages/HouseholdSimple.tsx` and `client/src/components/household/simple/` (`simpleBalance.ts`, `SimpleExpenseSheet.tsx`, `SimpleUpload.tsx`, `SimpleSortPile.tsx`, `SimpleSettingsSheet.tsx`) — the phone-first `/split` screen and its sheets.

### Tests & Docs

- **Create:** `server/src/db/householdSimpleMigration.test.ts`, `server/src/services/householdClaimService.test.ts`, `server/src/services/householdSortService.test.ts`, `client/src/components/household/simple/simpleBalance.test.ts`, `e2e/tests/multi-user/household-simple-mode.spec.ts`.
- **Modify:** `server/src/routes/server.test.ts`, `server/src/routes/accessTokens.test.ts`, `server/src/gateway/gateway.test.ts`, `server/src/gateway/sharing.test.ts`, `server/src/routes/importDuplicates.test.ts`, `server/src/routes/backup.test.ts` (+ 15 server tests & 2 e2e tests bumping expected backup version 34 → 35), `client/src/utils/csv.test.ts`.
- **Modify:** `docs/HOUSEHOLDS.md`, `docs/HOUSEHOLD-PARTNER-LINKS.md`, `docs/MULTI-USER-PLAN.md`, `homeassistant/DOCS.md`, `docs/ui/MAP.md`, `HANDOVER.md`, `CHANGELOG.md`, plus `release:prepare` version files.

---

### Task 1: Additive Schema Migration `0089`, Drizzle Schema & Backup v35

**Files:**

- Create: `server/src/db/migrations/0089_household_simple_mode_claims.sql`
- Modify: `server/src/db/migrations/meta/_journal.json:620-629`
- Modify: `server/src/db/schema.ts:150-179,1300-1360,1445-1475`
- Modify: `server/src/services/mainAmountService.ts:33-60`
- Modify: `server/src/services/backupService.ts:6-20,120-217,294-315,405-415,580-595`
- Modify (backup version 34 → 35): `server/src/routes/backup.test.ts:59`, `server/src/routes/currency.test.ts:320`, `server/src/routes/depreciatingAssets.test.ts:280`, `server/src/routes/files.test.ts:510`, `server/src/routes/followups.test.ts:237`, `server/src/routes/investmentIncome.test.ts:367`, `server/src/routes/investmentSales.test.ts:360`, `server/src/routes/investmentSplits.test.ts:277`, `server/src/routes/longTermForecast.test.ts:569`, `server/src/routes/phase9.test.ts:464`, `server/src/routes/targets.test.ts:261`, `server/src/routes/taxHome.test.ts:458`, `server/src/services/cardFunding.test.ts:409`, `server/src/services/paydayService.test.ts:379`, `server/src/services/receiptMatching.test.ts:355`, `server/src/services/resilience.test.ts:512`, `e2e/tests/data.spec.ts:789`, `e2e/tests/demo/category-goals.spec.ts:35`
- Test: `server/src/db/householdSimpleMigration.test.ts`, `server/src/routes/backup.test.ts`

**Interfaces:**

- Produces (schema tables/columns in `server/src/db/schema.ts`):
  - `budgetSettings.householdOnly: integer('household_only')` (nullable `0 | 1 | null`)
  - `householdGroups.sortStartDate: text('sort_start_date')` (nullable `YYYY-MM-DD`)
  - `householdGroups.sortEarlierOffered: integer('sort_earlier_offered').notNull().default(0)`
  - `transactions.householdSortDismissed: integer('household_sort_dismissed').notNull().default(0)`
  - `householdEntryClaims` (`id`, `groupId`, `ownerId`, `ownerEventId`, `transactionId` unique FK cascade, `claimedAt`, `ownerAmount`, `ownerDate`)
  - `householdClaimDismissals` (composite PK `(groupId, ownerId, ownerEventId)`, `dismissedAt`)
- Produces (`server/src/services/backupService.ts`): `BACKUP_VERSION = 35`, `TABLES.householdEntryClaims`, `TABLES.householdClaimDismissals`.

- [x] **Step 1: Write failing migration and backup tests**

Create `server/src/db/householdSimpleMigration.test.ts` (following `server/src/db/loanDetails.test.ts`):

- Runs migrations on an empty DB AND on a pre-populated DB (inserting a `budget_settings` row, `household_groups` row, `accounts` row, `transactions` row before running `0089` or verifying existing rows get defaults `householdOnly: null`, `sortStartDate: null`, `sortEarlierOffered: 0`, `householdSortDismissed: 0`).
- Inserts into `householdEntryClaims`, verifies unique constraint on `transactionId` and unique constraint on `(groupId, ownerId, ownerEventId)`, and verifies deleting the transaction cascades deletion of the claim row.
- Inserts into `householdClaimDismissals`, verifies composite PK `(groupId, ownerId, ownerEventId)` and cascade on group delete.
- Verifies `CHECK` constraints reject `householdOnly = 2`, `sortEarlierOffered = 2`, `householdSortDismissed = 2`, `ownerAmount <= 0`.

In `server/src/routes/backup.test.ts`, add a test:

- Sets `budgetSettings.householdOnly = 1`, `householdGroups.sortStartDate = '2026-11-26'`, `transactions.householdSortDismissed = 1`, inserts a `householdEntryClaims` row and a `householdClaimDismissals` row, runs `createBackup()`, checks `version === 35` and both tables present, wipes/changes state, runs `restoreBackup(parseBackup(backup))`, and asserts every new column and table row round-tripped identically.
- Strips `householdEntryClaims`, `householdClaimDismissals`, `householdOnly`, `sortStartDate`, `sortEarlierOffered`, `householdSortDismissed` and sets `version: 34` (simulating an older backup), runs `restoreBackup(parseBackup(older))`, and asserts it succeeds cleanly with `householdOnly: null`, `householdSortDismissed: 0`, and empty claim tables.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test --prefix server -- src/db/householdSimpleMigration.test.ts src/routes/backup.test.ts`
Expected: FAIL (missing schema exports `householdEntryClaims`, `householdClaimDismissals`, columns, and `BACKUP_VERSION` still `34`).

- [x] **Step 3: Write migration `0089_household_simple_mode_claims.sql` and update `_journal.json`**

Create `server/src/db/migrations/0089_household_simple_mode_claims.sql` with `--> statement-breakpoint` between every statement:

```sql
ALTER TABLE `budget_settings` ADD `household_only` integer CHECK (`household_only` IS NULL OR `household_only` IN (0, 1));
--> statement-breakpoint
ALTER TABLE `household_groups` ADD `sort_start_date` text;
--> statement-breakpoint
ALTER TABLE `household_groups` ADD `sort_earlier_offered` integer DEFAULT 0 NOT NULL CHECK (`sort_earlier_offered` IN (0, 1));
--> statement-breakpoint
ALTER TABLE `transactions` ADD `household_sort_dismissed` integer DEFAULT 0 NOT NULL CHECK (`household_sort_dismissed` IN (0, 1));
--> statement-breakpoint
CREATE TABLE `household_entry_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`owner_event_id` text NOT NULL,
	`transaction_id` text NOT NULL,
	`claimed_at` text NOT NULL,
	`owner_amount` integer NOT NULL CHECK (`owner_amount` > 0),
	`owner_date` text NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `household_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `household_entry_claims_transaction_id_unique` ON `household_entry_claims` (`transaction_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `household_entry_claims_remote_unique` ON `household_entry_claims` (`group_id`, `owner_id`, `owner_event_id`);
--> statement-breakpoint
CREATE INDEX `household_entry_claims_group_idx` ON `household_entry_claims` (`group_id`);
--> statement-breakpoint
CREATE TABLE `household_claim_dismissals` (
	`group_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`owner_event_id` text NOT NULL,
	`dismissed_at` text NOT NULL,
	PRIMARY KEY(`group_id`, `owner_id`, `owner_event_id`),
	FOREIGN KEY (`group_id`) REFERENCES `household_groups`(`id`) ON UPDATE no action ON DELETE cascade
);
```

Append entry `idx: 89`, `version: "6"`, `when: 1797350400000`, `tag: "0089_household_simple_mode_claims"`, `breakpoints: true` to `server/src/db/migrations/meta/_journal.json`.

- [x] **Step 4: Update `schema.ts`, `mainAmountService.ts`, `backupService.ts` and backup-version assertions**

- In `server/src/db/schema.ts`: add the 4 columns and export `householdEntryClaims` and `householdClaimDismissals` matching the SQL exactly.
- In `server/src/services/mainAmountService.ts`: add `householdOnly: null` to the default object returned by `getBudgetSettings()`.
- In `server/src/services/backupService.ts`:
  - Bump `export const BACKUP_VERSION = 35;`.
  - Add `householdEntryClaims` and `householdClaimDismissals` to `TABLES` right after `householdActivity` (after both `transactions` and `householdGroups`).
  - In `parseBackup`: validate `budgetSettings.householdOnly` (`null` or `0`/`1`), `householdGroups.sortStartDate` (`null` or `isoDate`), `householdGroups.sortEarlierOffered` (`undefined` or `0`/`1`), `transactions.householdSortDismissed` (`undefined` or `0`/`1`), `householdEntryClaims` (`ownerAmount > 0`, `isoDate` on `ownerDate` and `claimedAt.slice(0, 10)`, `transactionId` in `transactionIds`, non-empty `ownerId`/`ownerEventId`), and `householdClaimDismissals` (`isoDate` on `dismissedAt.slice(0, 10)`).
- Update the 18 existing tests asserting backup version `34` → `35`.

- [x] **Step 5: Run tests and typecheck**

Run: `npm test --prefix server -- src/db/householdSimpleMigration.test.ts src/routes/backup.test.ts && cd server && npx tsc --noEmit`
Expected: PASS, 0 TypeScript errors.

- [x] **Step 6: Commit**

```bash
git add server/src/db/migrations/0089_household_simple_mode_claims.sql server/src/db/migrations/meta/_journal.json server/src/db/schema.ts server/src/db/householdSimpleMigration.test.ts server/src/services/mainAmountService.ts server/src/services/backupService.ts server/src/routes/*.test.ts server/src/services/*.test.ts e2e/tests/data.spec.ts e2e/tests/demo/category-goals.spec.ts
git commit -m "feat(db): add household simple mode and partner claim schema (0089, backup v35)"
```

---

### Task 2: Household-Only Mode Route, Access-Token Refusals & Gateway Person Creation

**Files:**

- Modify: `server/src/routes/server.ts:85-94`
- Modify: `server/src/browser/app.ts:42-48`
- Modify: `server/src/auth/accessTokens.ts:162-168`
- Modify: `server/src/gateway/app.ts:505-525`
- Test: `server/src/routes/server.test.ts`, `server/src/routes/accessTokens.test.ts`, `server/src/gateway/gateway.test.ts`

**Interfaces:**

- Consumes: `getBudgetSettings`, `updateBudgetSettings` (`server/src/services/mainAmountService.ts`), `gatewaySecret` (`server/src/config.ts`).
- Produces:
  - `GET /api/server/mode` → `{ householdOnly: boolean; available: boolean }`
  - `PUT /api/server/mode` body `{ householdOnly: boolean }` → `200 { householdOnly: boolean; available: true }` (or `403` when `!gatewaySecret`)
  - `POST /api/people` (gateway) body `{ name: string; householdOnly?: boolean }` → `201 { person, inviteCode, householdOnly: boolean }`
  - `readOnlyAllows` / `tokenAllows` (`server/src/auth/accessTokens.ts`) returns `false` for `/server/mode`, `/households/:id/claims*`, and `/households/:id/sort-pile*`.

- [x] **Step 1: Write failing tests for mode route, token refusals, and gateway person creation**

- In `server/src/routes/server.test.ts`:
  - Test `GET /api/server/mode` returns `{ householdOnly: false, available: false }` when `FLYBUDGET_GATEWAY_SECRET` is unset, and `PUT /api/server/mode` returns `403`.
  - Test when `FLYBUDGET_GATEWAY_SECRET` is set (or via an injected/exported helper `createServerRouter({ multiUser })` so tests don't rely on module reload order): `GET /api/server/mode` returns `{ householdOnly: false, available: true }`, `PUT { householdOnly: true }` returns `{ householdOnly: true, available: true }` and persists in `budget_settings.household_only = 1`, `PUT { householdOnly: false }` turns it off (`0`), and invalid body `{ householdOnly: 'yes' }` returns `400`.
- In `server/src/routes/accessTokens.test.ts`:
  - Mount `serverRouter` and `householdsRouter` (or test via `tokenAllows` + HTTP calls) and assert `read`, `categorise`, and `organise` tokens all receive `403` on:
    - `GET /api/server/mode`, `PUT /api/server/mode` (direct and via `/api/assistant/do`)
    - `GET /api/households/g1/claims`, `POST /api/households/g1/claims`, `DELETE /api/households/g1/claims/c1`
    - `GET /api/households/g1/sort-pile`, `PUT /api/households/g1/sort-pile/start-date`, `POST /api/households/g1/sort-pile/dismiss`
  - Assert a normal session cookie succeeds on `GET /api/server/mode` (allowed + nearest-refusal pair).
- In `server/src/gateway/gateway.test.ts`:
  - Test `POST /api/people` with `{ name: 'Edward', householdOnly: true }` starts Edward's budget and calls its `PUT /api/server/mode` with `GATEWAY_HEADER`, so when Edward signs in and calls `GET /api/server/mode` it returns `{ householdOnly: true, available: true }`.
  - Test `POST /api/people` with `{ name: 'Sam' }` (omitted `householdOnly`) leaves `householdOnly: false`.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test --prefix server -- src/routes/server.test.ts src/routes/accessTokens.test.ts src/gateway/gateway.test.ts`
Expected: FAIL (404 on `/api/server/mode`, `readOnlyAllows('GET', '/households/g1/claims')` currently `true`, gateway ignores `householdOnly`).

- [x] **Step 3: Implement mode route, demo stub, token blocks, and gateway loopback call**

- In `server/src/routes/server.ts`:
  - Export `createServerRouter(multiUser = Boolean(gatewaySecret))` and `export const serverRouter = createServerRouter();`.
  - Add `GET /mode`: returns `{ householdOnly: multiUser && getBudgetSettings().householdOnly === 1, available: multiUser }`.
  - Add `PUT /mode`: validates `z.object({ householdOnly: z.boolean() }).strict()`; if `!multiUser` returns `403 { error: 'Household only mode is only available in multi-user mode' }`; calls `updateBudgetSettings({ householdOnly: parsed.data.householdOnly ? 1 : 0 })` and returns `{ householdOnly: parsed.data.householdOnly, available: true }`.
- In `server/src/browser/app.ts`:
  - Add `app.get('/server/mode', (_req, res) => res.json({ householdOnly: false, available: false }));` and `app.put('/server/mode', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));`.
- In `server/src/auth/accessTokens.ts`:
  - Add `/^\/households\/[^/]+\/claims(\/.*)?$/i` and `/^\/households\/[^/]+\/sort-pile(\/.*)?$/i` to `UNREADABLE`.
- In `server/src/gateway/app.ts`:
  - Extend `POST /api/people` body schema to `z.object({ name: nameSchema, householdOnly: z.boolean().optional() })`.
  - After `await budgets.start(person)`, if `parsed.data.householdOnly` is true, send a loopback `PUT /api/server/mode` with `[GATEWAY_HEADER]: budgets.secret` and `{"householdOnly":true}` (helper `setBudgetMode(port, secret, true)` modelled on `revokeTokens`). Return `{ person: describe(...), inviteCode, householdOnly: applied }`.

- [x] **Step 4: Run tests and typecheck**

Run: `npm test --prefix server -- src/routes/server.test.ts src/routes/accessTokens.test.ts src/gateway/gateway.test.ts && cd server && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add server/src/routes/server.ts server/src/browser/app.ts server/src/auth/accessTokens.ts server/src/gateway/app.ts server/src/routes/server.test.ts server/src/routes/accessTokens.test.ts server/src/gateway/gateway.test.ts
git commit -m "feat(server): add household-only mode route, token blocks and gateway person option"
```

---

### Task 3: Partner Links (Claims) Service, Budget Routes & Sibling Transaction Guards

**Files:**

- Create: `server/src/services/householdClaimService.ts`
- Modify: `server/src/routes/households.ts:50-77,150-165`
- Modify: `server/src/services/householdService.ts:347-415,1390-1420`
- Modify: `server/src/routes/transactions.ts:101-143,380-450`
- Modify: `server/src/services/transactionHelpers.ts:57-91`
- Modify: `server/src/services/transactionEdits.ts:75-85,320-351,505-525`
- Modify: `server/src/services/transferService.ts:78-88,155-166`
- Modify: `server/src/services/ruleService.ts:348-375`
- Modify: `server/src/services/importBatches.ts:138-155`
- Test: `server/src/services/householdClaimService.test.ts`

**Interfaces:**

- Consumes: `matchExistingRows`, `DUPLICATE_WINDOW_DAYS` (`server/src/services/importDuplicates.ts`), `snapshot`, `allPoolAccountIds`, `poolGroupOf` (`server/src/services/householdService.ts`), `budgetCurrency` (`server/src/services/mainAmountService.ts`), `gatewayPersonId` (`server/src/config.ts`).
- Produces (`server/src/services/householdClaimService.ts`):
  - `export class ClaimError extends Error { status: number }`
  - `export interface RemoteClaimTarget { ownerId: string; eventId: string; kind: 'expense' | 'settlement'; date: string; amount: number; description: string; direction: 'out' | 'in'; }`
  - `export interface ClaimSuggestion { ownerId: string; ownerEventId: string; kind: 'expense' | 'settlement'; date: string; amount: number; description: string; direction: 'out' | 'in'; match: { transactionId: string; date: string; amount: number; payeeName: string | null } | null; }`
  - `export function listClaims(groupId: string): { claims: Array<{ id: string; groupId: string; ownerId: string; ownerEventId: string; transactionId: string; claimedAt: string; ownerAmount: number; ownerDate: string }>; dismissed: Array<{ ownerId: string; ownerEventId: string }> }`
  - `export function suggestClaimMatches(groupId: string, remoteEntries: RemoteClaimTarget[]): ClaimSuggestion[]`
  - `export function createClaim(groupId: string, input: { ownerId: string; ownerEventId: string; transactionId: string; expectedAmount: number; expectedDate: string; expectedDirection: 'out' | 'in' }, selfGatewayId?: string | null): { id: string; groupId: string; ownerId: string; ownerEventId: string; transactionId: string; claimedAt: string; ownerAmount: number; ownerDate: string }`
  - `export function removeClaim(groupId: string, claimId: string): void`
  - `export function dismissClaimSuggestion(groupId: string, ownerId: string, ownerEventId: string): void`
- Produces (budget routes in `server/src/routes/households.ts`):
  - `GET /api/households/:id/claims`
  - `POST /api/households/:id/claims/suggestions`
  - `POST /api/households/:id/claims`
  - `DELETE /api/households/:id/claims/:claimId`
  - `POST /api/households/:id/claims/dismiss`
- Produces (`GET /api/transactions` row field):
  - `householdClaim: { id: string; groupId: string; ownerId: string; ownerEventId: string } | null`

- [x] **Step 1: Write failing unit, property, and sibling-guard tests**

Create `server/src/services/householdClaimService.test.ts` (using Vitest + `fast-check` + migrations):

- **Happy path:** `createClaim` links a personal-account AUD payment matching amount, direction, and date within 3 days (`±3` days accepted); `listClaims` returns it; `removeClaim` removes it.
- **Every refusal from `docs/HOUSEHOLD-PARTNER-LINKS.md`:**
  - Owner claiming their own entry (`ownerId === selfGatewayId`) → throws `ClaimError` with status `403`.
  - Payment already linked in `household_events` → refused (`409`).
  - Payment already claimed by another entry → refused (`409`).
  - Remote `(ownerId, ownerEventId)` already claimed → refused (`409`).
  - Amount mismatch (e.g. 8999 vs 9000) → refused (`400`).
  - Direction mismatch (credit for expense/out, debit for incoming settlement) → refused (`400`).
  - Date more than 3 days apart (4 days) → refused (`400`).
  - Payment on a pool account (primary or extra pool account) → refused (`400`).
  - Payment in a different currency (USD vs AUD) → refused (`400`).
  - Transfer leg (`transferTransactionId != null`), split parent (`isParent = 1`), split child (`parentTransactionId != null`), or adjustment (`isAdjustment = 1`) → refused (`400`).
- **Dismissal ("Not mine"):** `dismissClaimSuggestion` suppresses that `(ownerId, ownerEventId)` from `suggestClaimMatches`; claiming it directly clears the dismissal.
- **Property-based test (`fast-check`):** over arbitrary lists of remote entries (expenses & settlements) and candidate transactions with varying dates, amounts, and payees:
  1. Every matched `transactionId` appears **at most once** across all suggestions.
  2. Every suggestion's match has exact signed amount (`direction === 'out' ? -amount : +amount`) and `|daysBetween(entry.date, match.date)| <= 3`.
  3. Given one remote entry and two equally-named candidates at `d+0` and `d+2`, nearest day (`d+0`) is always chosen.
- **Sibling guards on a claimed payment:**
  - `sharePayments` / `recordEvent` refuses to share the claimed payment (`ok: false`).
  - `PUT /api/transactions/:id` changing `amount`, `date`, or `accountId` returns `409`; changing `categoryId`, `notes`, or `payeeName` returns `200`.
  - `splitTransaction` returns `409`.
  - `linkTransfer` refuses with `409` and `listTransferSuggestions` excludes the claimed payment.
  - `repaymentSuggestions` excludes the claimed payment.
  - `planRuleApply` skips a `share` rule action on the claimed payment.
  - `undoImportBatch` keeps a claimed row instead of deleting it.
  - `DELETE /api/transactions/:id` (and `deleteTransactionRow`) **succeeds** and removes the `household_entry_claims` row so the entry becomes unlinked again.
  - `GET /api/transactions` returns `householdClaim: { id, groupId, ownerId, ownerEventId }` on claimed rows and `null` on unclaimed rows.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test --prefix server -- src/services/householdClaimService.test.ts`
Expected: FAIL (`householdClaimService.js` does not exist).

- [x] **Step 3: Implement `server/src/services/householdClaimService.ts`**

- Implement `suggestClaimMatches(groupId, remoteEntries)`:
  - Load group, existing claims & dismissals for `groupId`, `allPoolAccountIds()`, `budgetCurrency()`.
  - Filter out remote entries that are already claimed or dismissed.
  - Query candidate transactions in date window `[minDate - 3d, maxDate + 3d]` joined with open non-pool accounts in `group.currency`, excluding `isParent = 1`, `parentTransactionId IS NOT NULL`, `isAdjustment = 1`, `transferTransactionId IS NOT NULL`, and any `transaction.id` present in `household_events` or `household_entry_claims`.
  - Build `FileRow[]` with `amount: e.direction === 'out' ? -e.amount : e.amount`, `date: e.date`, `payeeName: e.description`, `importedId: 'claim:' + e.ownerId + ':' + e.eventId`, and `ExistingRow[]` with `importedId: null` (so real import IDs never collide with `fileIds` in `matchExistingRows`).
  - Call `matchExistingRows(fileRows, existingRows)` — no second matcher!
  - Map results back to `ClaimSuggestion[]`.
- Implement `createClaim`, `removeClaim`, `dismissClaimSuggestion`, `listClaims` inside `db.transaction(...)` enforcing every refusal above.

- [x] **Step 4: Mount routes in `households.ts` and add sibling guards**

- `server/src/routes/households.ts`: add Zod-validated routes for `GET /:id/claims`, `POST /:id/claims/suggestions`, `POST /:id/claims`, `DELETE /:id/claims/:claimId`, `POST /:id/claims/dismiss` (mapping `ClaimError.status` cleanly).
- `server/src/services/householdService.ts`: in `recordEvent` (where `events.transactionId` is checked) also check `householdEntryClaims.transactionId` and throw `'Bank payment is already claimed by a household entry'`; in `repaymentSuggestions` add claimed transaction IDs to `linked`.
- `server/src/routes/transactions.ts`:
  - In `param('id')`: also query `householdEntryClaims` for `id`; when claimed and `req.method !== 'GET'` and `req.method !== 'DELETE'`, enforce the same `safeEdit` allowlist (`categoryId`, `notes`, `payeeId`, `payeeName`, `reconciled`) else return `409 { error: 'Remove the household claim before changing the payment amount, date or account' }`.
  - In `GET /`: `leftJoin(householdEntryClaims, eq(householdEntryClaims.transactionId, transactions.id))` and return `householdClaim`.
- `server/src/services/transactionHelpers.ts`: in `deleteTransactionRow`, `tx.delete(householdEntryClaims).where(inArray(householdEntryClaims.transactionId, ids)).run()` before deleting `transactions`.
- `server/src/services/transactionEdits.ts`: in `splitTransaction`, check `householdEntryClaims` and throw `MarkError('Remove the household claim before splitting this payment', 409)`. In `plan` (bulkEdit) and `deletePlan` (bulkDelete), include `householdEntryClaims.transactionId` in the `household` set (for bulkEdit, claimed rows skip ledger fields; for bulkDelete, keep claimed rows skipped as `'household'` so accidental bulk delete doesn't silently drop claims while single-row delete removes the claim).
- `server/src/services/transferService.ts`: add `sql\`not exists (select 1 from household_entry_claims hc where hc.transaction_id = ${transactions.id})\``to`eligible`, and check `householdEntryClaims`in`ineligibleReason`.
- `server/src/services/ruleService.ts`: include `householdEntryClaims.transactionId` in `shared` so share rules skip claimed payments.
- `server/src/services/importBatches.ts`: include `householdEntryClaims.transactionId` in `linkedToHousehold` so undoing an import keeps claimed payments.

- [x] **Step 5: Run tests and typecheck**

Run: `npm test --prefix server -- src/services/householdClaimService.test.ts src/routes/households.test.ts src/routes/householdShare.test.ts src/routes/transferPairs.test.ts src/routes/importBatches.test.ts src/routes/transactionSelection.test.ts && cd server && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add server/src/services/householdClaimService.ts server/src/services/householdClaimService.test.ts server/src/routes/households.ts server/src/services/householdService.ts server/src/routes/transactions.ts server/src/services/transactionHelpers.ts server/src/services/transactionEdits.ts server/src/services/transferService.ts server/src/services/ruleService.ts server/src/services/importBatches.ts
git commit -m "feat(households): add partner links claim service, routes and transaction guards"
```

---

### Task 4: Gateway Combined Claims, Stale Detection, Combined Settle-Up & Invite Metadata

**Files:**

- Modify: `server/src/services/householdService.ts:1380-1575`
- Modify: `server/src/routes/households.ts:413-417`
- Modify: `server/src/gateway/sharing.ts:26-165,184-260,339-421`
- Test: `server/src/gateway/sharing.test.ts`, `server/src/routes/householdSharing.test.ts`

**Interfaces:**

- Consumes: `householdLedger` (`server/src/services/householdLedger.ts` — already calls `suggestSettlements`), budget claim routes from Task 3.
- Produces (`SharedExport` in `server/src/services/householdService.ts`):
  - Adds `claims: Array<{ id: string; ownerId: string; ownerEventId: string; ownerAmount: number; ownerDate: string; claimedAt: string; merchant: { name: string; logo: string | null } | null }>`.
- Produces (`combine()` & `GET /api/shared-households/:id/register` in `server/src/gateway/sharing.ts`):
  - `settlements: { fromId: string; toId: string; amount: number }[]` (gateway person keys, straight from `householdLedger`'s `suggestSettlements`)
  - `direct: Record<string, number>` (gateway person keys, straight from `householdLedger`)
  - On each `CombinedEntry`:
    - `claim: { id: string; claimantId: string; claimantName: string; mine: boolean; merchant: { name: string; logo: string | null } | null; stale: boolean } | null`
    - `unclaimedByPartner: boolean` (true when no active claim, `!fromBank`, and partner is payer on an expense or payer/recipient on a settlement)
    - `possibleDuplicate: false` whenever `claim && !claim.stale`
  - `staleClaims: Array<{ id: string; ownerId: string; ownerEventId: string; ownerAmount: number; ownerDate: string; merchant: { name: string; logo: string | null } | null; reason: 'changed' | 'removed' }>` (viewer's own stale claims only)
- Produces (`GET /api/shared-households`):
  - Each `HouseholdLink` gains `partnerGroupName?: string | null` and `currency?: string | null` (populated on pending invitee links from inviter's `sharedExport`, gracefully `null` if unavailable).
- Produces (gateway claim routes on `/api/shared-households`):
  - `GET /:id/claim-suggestions` → `ClaimSuggestion[]` (authoritative entries from the other side's `sharedExport`, matched against the caller's own budget)
  - `POST /:id/claims` body `{ ownerId: string; ownerEventId: string; transactionId: string }` → `201` (403 if `ownerId === me.id` or `me.id` is not payer/recipient of the remote entry)
  - `POST /:id/claims/dismiss` body `{ ownerId: string; ownerEventId: string }` → `204`
- Produces (`repaymentSuggestions` in `householdService.ts` + `GET /api/households/:id/repayment-suggestions`):
  - Optional query `?partnerPersonId=<id>&owed=<signedDirectCents>` (negative = self owes partner, positive = partner owes self) so combined settle-up can match the caller's own bank payment against the combined direct balance!

- [x] **Step 1: Write failing tests for gateway claims, combined settle-up, and combined repayment matching**

In `server/src/gateway/sharing.test.ts`:

- **Combined settle-up:** `combine('E', [tristan, edward], [])` returns `settlements` computed from combined `direct` balances (matching `suggestSettlements`) — e.g. when Tristan paid $90 split 3 ways (Tristan/Edward/Sam) and Edward paid $200 split 2 ways (Edward/Tristan), combined `direct` has Tristan `-4000`, Edward `+7000`, Sam `-3000`, and `settlements` clears them in 2 transfers summing to `$70.00`.
- **Active claim in both directions:**
  - Edward claims Tristan's expense where Edward was payer (`T:e2`, `$90`, `2026-10-05`): combined entry shows `merchant: { name: 'Woolworths', logo: 'data:...' }`, `claim: { claimantId: 'E', claimantName: 'Edward', stale: false, ... }`, `possibleDuplicate: false` (even if a same-day/same-amount entry exists), and `unclaimedByPartner: false`.
  - Reverse direction: Tristan claims Edward's expense where Tristan was payer (`E:e10`).
  - Only `merchant: { name, logo }` appears in `SharedExport.claims` (never `accountId`, `categoryId`, `notes`, `transactionId`).
- **Unclaimed entry indicator:** an unlinked entry by Tristan naming Edward as payer has `unclaimedByPartner: true` and `claim: null`.
- **Stale claim on owner edit (1-day date edit OR amount edit) or removal:**
  - Owner changes `e2.date` from `2026-10-05` to `2026-10-06` (still within 3 days of the bank payment): `e.claim.stale === true`, `staleClaims` for viewer `'E'` contains `{ id, reason: 'changed' }`, `e.merchant` is NOT replaced.
  - Owner deletes `e2`: `staleClaims` for viewer `'E'` contains `{ id, reason: 'removed' }`.
- **Stop combining and re-combine:** claim stays in Edward's `sharedExport.claims`; combining again restores active claim immediately.
- **Authorization (allowed vs nearest refusal) on `sharingRouter`:**
  - Partner (`E`) calling `POST /api/shared-households/:linkId/claims` on Tristan's entry where `E` is payer → `201`.
  - Entry's owner (`T`) calling `POST /api/shared-households/:linkId/claims` with `ownerId: 'T'` (trying to claim on partner's behalf) → `403`.
  - Partner (`E`) calling `POST /api/shared-households/:linkId/claims` on Tristan's entry where `T` (not `E`) was payer → `403`.
- In `server/src/routes/householdSharing.test.ts`:
  - Test `repaymentSuggestions(groupId, today, { partnerPersonId, owed: -4210 })` matches Partner's own `-$42.10` payment to Tristan even when Partner's local ledger balance is `$0`, and refuses amounts `> 4210` (SPL-02 rule).

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test --prefix server -- src/gateway/sharing.test.ts src/routes/householdSharing.test.ts`
Expected: FAIL (`settlements`, `claim`, `staleClaims`, `unclaimedByPartner` missing; `repaymentSuggestions` ignores override).

- [x] **Step 3: Implement `sharedExport` claims, `combine()` updates, gateway claim routes, and `repaymentSuggestions` override**

- In `server/src/services/householdService.ts`:
  - In `sharedExport(id)`: query `householdEntryClaims` for `groupId = id`, left-join `transactions` and `payees` to attach `merchant: r.payeeName ? { name: r.payeeName, logo: r.payeeLogo } : null` (prefer `payees.name`, fallback `transactions.payeeName`, logo from `payees.logo`), return `claims` array without `transactionId`.
  - In `repaymentSuggestions(groupId, today, combinedDirect?: { partnerPersonId: string; owed: number })`: when `combinedDirect` is provided (and `partnerPersonId` is a non-self member of `groupId`), use `directOverride` where `self` has `combinedDirect.owed` and `partnerPersonId` has `-combinedDirect.owed` for matching `settlement` (if `owed > 0`) or `payment` (if `owed < 0`), reusing the exact existing personal-account / not-transfer / not-linked / name-match / amount-within-owed logic.
- In `server/src/routes/households.ts`:
  - In `GET /:id/repayment-suggestions`: parse optional `partnerPersonId` (`z.string().min(1).max(64)`) and `owed` (`z.coerce.number().int().min(-1e12).max(1e12)`) and pass to `repaymentSuggestions`.
- In `server/src/gateway/sharing.ts`:
  - Update `combine(viewerId, sides, notes)` to:
    1. Keep `direct` and `settlements` from `householdLedger(...)` and return both.
    2. Build a lookup of claims from each side (`sides[i].data.claims ?? []`) keyed by `${c.ownerId}:${c.ownerEventId}` (only claims whose `ownerId === otherSide.person.id`).
    3. Attach `claim` to each `CombinedEntry` (`stale = c.ownerAmount !== e.amount || c.ownerDate !== e.date`). When active (`!stale`), set `e.merchant = c.merchant ?? e.merchant` and keep `e.possibleDuplicate = false` (also exclude entries actively claimed from flagging the other side as a duplicate).
    4. Set `e.unclaimedByPartner = !activeClaim && !e.fromBank && ((e.kind === 'expense' && e.payer === otherOwnerId) || (e.kind === 'settlement' && (e.payer === otherOwnerId || e.recipient === otherOwnerId)))`.
    5. Build `staleClaims` from viewer's own claims where the referenced event is missing (`reason: 'removed'`) or its amount/date changed (`reason: 'changed'`).
  - Generalise loopback helper `get(...)` to `requestBudget(port, method, path, secret, body?)` for GET/POST.
  - In `GET /`: for pending links where `l.inviteeId === me.id`, best-effort fetch inviter's `sharedExport` to populate `partnerGroupName` and `currency` (catch `Unavailable` → `null`).
  - Add `GET /:id/claim-suggestions`, `POST /:id/claims`, and `POST /:id/claims/dismiss` on `sharingRouter`, enforcing `ownerId === otherSide.person.id` (403 if `ownerId === me.id`), verifying `me.id` is payer (expense) or payer/recipient (settlement) on the authoritative remote event, and forwarding to `mySide`'s `/api/households/:myGroupId/claims*`.

- [x] **Step 4: Run tests and typecheck**

Run: `npm test --prefix server -- src/gateway/sharing.test.ts src/routes/householdSharing.test.ts src/routes/households.test.ts && cd server && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add server/src/services/householdService.ts server/src/routes/households.ts server/src/gateway/sharing.ts server/src/gateway/sharing.test.ts server/src/routes/householdSharing.test.ts
git commit -m "feat(gateway): compose partner claims, combined settle-up and invite metadata"
```

---

### Task 5: Sorting Pile Service & Routes

**Files:**

- Create: `server/src/services/householdSortService.ts`
- Modify: `server/src/routes/households.ts:58-65,117-140,450-464`
- Test: `server/src/services/householdSortService.test.ts`

**Interfaces:**

- Consumes: `snapshot`, `allPoolAccountIds` (`server/src/services/householdService.ts`), `budgetCurrency` (`server/src/services/mainAmountService.ts`), `isoDate` (`server/src/utils/validation.ts`), `todayIso` (`server/src/utils/date.ts`).
- Produces (`server/src/services/householdSortService.ts`):
  - `export interface SortPileItem { id: string; date: string; amount: number; payeeName: string | null; importedPayee: string | null; notes: string | null; }` (`amount` is positive cents `-tx.amount`)
  - `export interface SortPileResponse { sortStartDate: string | null; sortEarlierOffered: boolean; hasEarlierPayments: boolean; items: SortPileItem[]; }`
  - `export function getSortPile(groupId: string, opts?: { dismissed?: boolean }): SortPileResponse`
  - `export function updateSortStartDate(groupId: string, input: { sortStartDate?: string; markOffered?: boolean }): { sortStartDate: string | null; sortEarlierOffered: boolean }`
  - `export function setSortDismissed(groupId: string, transactionId: string, dismissed: boolean): { transactionId: string; dismissed: boolean }`
- Produces (routes in `server/src/routes/households.ts`):
  - `POST /api/households` accepts optional `sortStartDate: isoDate.optional()` (stored on `household_groups.sort_start_date`).
  - `GET /api/households/:id/sort-pile?dismissed=0|1` → `SortPileResponse`
  - `PUT /api/households/:id/sort-pile/start-date` body `{ sortStartDate?: string; markOffered?: boolean }` → `{ sortStartDate, sortEarlierOffered }`
  - `POST /api/households/:id/sort-pile/dismiss` body `{ transactionId: string; dismissed: boolean }` → `{ transactionId, dismissed }`

- [x] **Step 1: Write failing tests for the sorting pile**

Create `server/src/services/householdSortService.test.ts`:

- Creates an AUD household with `sortStartDate: '2026-11-20'` and an AUD personal account.
- Inserts: (a) money out `-9000` on `2026-11-24`, (b) money out `-2500` on `2026-11-20`, (c) money out `-1500` on `2026-11-19` (before start date), (d) money in `+5000` on `2026-11-22`, (e) transfer leg `-3000` on `2026-11-23`, (f) split parent `-4000` on `2026-11-23`, (g) pool-account payment `-6000` on `2026-11-23`, (h) already-shared payment `-1200` on `2026-11-22`, (i) already-claimed payment `-3500` on `2026-11-22`.
- Asserts `getSortPile(groupId)` returns ONLY `(a)` then `(b)` (newest first, positive `amount`: `9000`, `2500`), `hasEarlierPayments: true`, `sortEarlierOffered: false`.
- Calls `updateSortStartDate(groupId, { sortStartDate: '2026-11-15', markOffered: true })` → now returns `(a)`, `(b)`, `(c)`, with `sortEarlierOffered: true` and `hasEarlierPayments: false`.
- Calls `setSortDismissed(groupId, a.id, true)` → `(a)` leaves the active pile and appears in `getSortPile(groupId, { dismissed: true })`; calling with `dismissed: false` (Undo / "Put back to sort") returns `(a)` to the active pile.
- Refuses invalid date (`'2026-02-30'`) or unknown transaction ID (`400`/`404`).

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test --prefix server -- src/services/householdSortService.test.ts`
Expected: FAIL (`householdSortService.js` does not exist).

- [x] **Step 3: Implement `householdSortService.ts` and mount routes in `households.ts`**

- Implement `getSortPile`, `updateSortStartDate`, `setSortDismissed` in `server/src/services/householdSortService.ts` with a cap of `500` items and single SQL queries (no N+1).
- Mount the 3 routes + optional `sortStartDate` on `POST /` in `server/src/routes/households.ts`.

- [x] **Step 4: Run tests and typecheck**

Run: `npm test --prefix server -- src/services/householdSortService.test.ts src/routes/households.test.ts && cd server && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add server/src/services/householdSortService.ts server/src/services/householdSortService.test.ts server/src/routes/households.ts
git commit -m "feat(households): add sorting pile service and routes"
```

---

### Task 6: ING Australia CSV Preset in Importer

**Files:**

- Modify: `client/src/utils/csv.ts:540-565`
- Modify: `client/src/components/transactions/ImportModal.tsx:66-75,245-275,300-360`
- Test: `client/src/utils/csv.test.ts`, `server/src/routes/importDuplicates.test.ts`

**Interfaces:**

- Produces (`client/src/utils/csv.ts`):
  ```ts
  export interface CsvPreset {
    id: 'ing-au';
    name: 'ING Australia';
    delimiter: Delimiter;
    skipRows: number;
    roles: ColumnRole[];
    dateFormat: DateFormat;
    numberFormat: NumberFormat;
    outWord: null;
  }
  export function detectCsvPreset(headers: string[]): CsvPreset | null;
  ```
- Produces (`client/src/components/transactions/ImportModal.tsx`):
  - Optional prop `initialFile?: File | null` so simple-mode upload can fall back to `ImportModal` with the already-selected unrecognised file without forcing the user to pick it twice.
  - When a CSV matches `detectCsvPreset(headers)` and no conflicting saved settings exist on the account, skips the `'map'` step and goes straight to `runPreview(...)`, saving the preset's `ImportSettings` on confirm.

- [x] **Step 1: Write failing unit and server overlap tests**

- In `client/src/utils/csv.test.ts`:
  - Mock ING Australia CSV:
    ```csv
    Date,Description,Credit,Debit,Balance
    03/04/2026,WOOLWORTHS 1234,,-90.00,1210.00
    04/04/2026,SALARY PAYMENT,2500.00,,3710.00
    05/04/2026,LOCAL CAFE,,14.50,3695.50
    ```
  - Assert `detectCsvPreset(headers)` returns `{ id: 'ing-au', dateFormat: 'dmy', numberFormat: 'dot', delimiter: ',', skipRows: 0, roles: ['date', 'payee', 'inflow', 'outflow', 'skip'], outWord: null }`.
  - Assert case/whitespace-insensitive matching and optional trailing empty header (`Date,Description,Credit,Debit,Balance,`) still match, while a different bank header (`Date,Payee,Amount` or extra unknown column `Date,Description,Credit,Debit,Balance,Account`) returns `null`.
  - Assert `buildImportRows` with preset settings parses `03/04/2026` as `'2026-04-03'` (day-first, NOT March 4!), `-90.00` as `-9000`, `2500.00` as `250000`, `14.50` in Debit as `-1450`, and produces stable `importedId`s.
- In `server/src/routes/importDuplicates.test.ts`:
  - Add a test importing mock ING rows via `POST /api/transactions/import/preview` + `/confirm`, then importing an overlapping second mock ING export (2 overlapping rows + 1 new row): assert preview marks the 2 overlapping rows `isDuplicate: true` and `/confirm` inserts only the 1 new row (`imported: 1, skipped: 2`), and re-importing the same file adds `0`.

- [x] **Step 2: Run tests to verify they fail**

Run: `npm test --prefix client -- src/utils/csv.test.ts && npm test --prefix server -- src/routes/importDuplicates.test.ts`
Expected: client test FAILS (`detectCsvPreset` not exported).

- [x] **Step 3: Implement `detectCsvPreset` and wire into `ImportModal.tsx`**

- In `client/src/utils/csv.ts`: implement `detectCsvPreset(headers: string[])` checking for the exact 5 ING Australia headers (`date`, `description`, `credit`, `debit`, `balance`, ignoring trailing empty columns, refusing unknown extra columns) and returning the mapped `CsvPreset`.
- In `client/src/components/transactions/ImportModal.tsx`:
  - When `loadCsv` runs on a newly selected file and `!savedSettings`, check `detectCsvPreset(h)`. If matched, apply its `roles`, `dateFormatChoice = preset.dateFormat`, `numberFormatChoice = preset.numberFormat`, build rows via `buildImportRows`, and call `runPreview(...)` directly (skipping `'map'`).
  - Support optional `initialFile?: File | null` prop (when `isOpen && initialFile`, load it on open).

- [x] **Step 4: Run tests and client build**

Run: `npm test --prefix client -- src/utils/csv.test.ts && npm test --prefix server -- src/routes/importDuplicates.test.ts && npm run build --prefix client`
Expected: PASS, client build succeeds.

- [x] **Step 5: Commit**

```bash
git add client/src/utils/csv.ts client/src/utils/csv.test.ts client/src/components/transactions/ImportModal.tsx server/src/routes/importDuplicates.test.ts
git commit -m "feat(import): add ING Australia CSV preset skipping column mapping"
```

---

### Task 7: Client APIs, Hooks, Household-Only Shell, Admin Option & Register Claim Badges

**Files:**

- Modify: `client/src/api/server.ts:15-39`
- Modify: `client/src/api/people.ts:17-25`
- Modify: `client/src/api/households.ts:125-205,435-447`
- Modify: `client/src/api/sharedHouseholds.ts:6-84`
- Create: `client/src/hooks/useHouseholdMode.ts`
- Modify: `client/src/types/index.ts` (add `householdClaim` on `Transaction`)
- Modify: `client/src/App.tsx:14-45,78-119`
- Modify: `client/src/components/layout/AppShell.tsx:38-105`
- Modify: `client/src/components/settings/PeopleSettings.tsx:311-434`
- Modify: `client/src/components/settings/ServerSettings.tsx:361-483`
- Modify: `client/src/components/transactions/TransactionMarks.tsx:45-90`
- Modify: `client/src/components/transactions/TransactionDetailPanel.tsx:90-100,625-650`
- Modify: `client/src/components/transactions/TransactionContextMenu.tsx:115-140`
- Modify: `client/src/components/transactions/TransactionTable.tsx:350-360`
- Create (stub page so routes compile before Task 9): `client/src/pages/HouseholdSimple.tsx`

**Interfaces:**

- Consumes: Task 2 `/api/server/mode`, Task 3 `/api/households/:id/claims*`, Task 4 `/api/shared-households/*`, Task 5 `/api/households/:id/sort-pile*`.
- Produces:
  - `client/src/hooks/useHouseholdMode.ts`: `useHouseholdMode()`, `useSetHouseholdMode()`, `SIMPLE_PATH = '/split'`.
  - `client/src/api/sharedHouseholds.ts`: updated `HouseholdLink` (`partnerGroupName?`, `currency?`), `CombinedEntry` (`claim`, `unclaimedByPartner`), `CombinedRegister` (`settlements`, `direct`, `staleClaims`), plus `getClaimSuggestions`, `createSharedClaim`, `dismissSharedClaim`.
  - `client/src/api/households.ts`: `createHousehold`, `removeClaim`, `getSortPile`, `updateSortStartDate`, `setSortDismissed`, `shareTransactions(groupId, transactionIds, split?)`, `recordSettleUp(..., advance?)`, `getRepaymentSuggestions(groupId, combined?)`.
  - `client/src/api/people.ts`: `addPerson(name: string, householdOnly?: boolean)`.

- [x] **Step 1: Write failing unit tests for mode routing guard and transaction shareability**

Create `client/src/hooks/useHouseholdMode.test.ts` testing a pure helper `simpleModeRedirect(householdOnly: boolean, pathname: string): string | null`:

- Returns `'/split'` when `householdOnly` is `true` and `pathname` is `'/'`, `'/dashboard'`, `'/welcome'`, `'/budget'`, `'/household'`, `'/settings'`.
- Returns `null` when `householdOnly` is `true` and `pathname === '/split'`.
- Returns `null` when `householdOnly` is `false` for any path.

- [x] **Step 2: Run test to verify it fails**

Run: `npm test --prefix client -- src/hooks/useHouseholdMode.test.ts`
Expected: FAIL (`useHouseholdMode.ts` does not exist).

- [x] **Step 3: Implement client APIs, `useHouseholdMode`, `AppShell` `<SimpleShell />`, `App.tsx`, settings toggles, and register claim badges**

- Add API wrappers in `client/src/api/server.ts`, `people.ts`, `households.ts`, `sharedHouseholds.ts` matching exact server routes from Tasks 2–5.
- Create `client/src/hooks/useHouseholdMode.ts` (`queryKey: ['server-mode']`, `staleTime: 60_000`, `simpleModeRedirect`, `useSetHouseholdMode` invalidating `['server-mode']`).
- In `client/src/App.tsx`:
  - Lazy-load `HouseholdSimplePage = lazy(() => import('./pages/HouseholdSimple'))` at `<Route path="/split" element={page(HouseholdSimplePage)} />`.
  - Guard `/welcome` with a tiny `<WelcomeRoute />` that checks `useHouseholdMode()` and redirects to `/split` when `householdOnly` is true (shows spinner while mode is loading in multi-user mode so `/welcome` never flashes).
- In `client/src/components/layout/AppShell.tsx`:
  - Split `AppShell` into a top-level mode check + `<SimpleShell />` vs `<FullShell />` so when `householdOnly` is `true`:
    - None of `useAddTransactionKeyboard`, `useCommandPaletteKeyboard`, `useGuideKeyboard`, `useUpFreshness`, `Sidebar`, `PhoneTabBar`, `GuideBanner`, `GuideTour`, `GuidesDialog`, `ShellAddTransaction`, or `ShellCommandPalette` mount!
    - Redirects any non-`/split` route to `/split` via `simpleModeRedirect`.
    - Renders `<SkipToContent />`, `<ConnectionBanner />`, `<main id="main" tabIndex={-1} className="flex-1 min-h-0 overflow-y-auto ..."><Outlet /></main>`, and `<Toasts />` with safe-area padding.
- Create minimal placeholder `client/src/pages/HouseholdSimple.tsx` (replaced in Task 9) so client builds cleanly right now.
- In `client/src/components/settings/PeopleSettings.tsx`: add `<Checkbox>` `"Start in Household only"` in the Add person form (using shared `Checkbox` from `../ui/Checkbox`), passing it to `peopleApi.addPerson(name.trim(), householdOnly)` and resetting to `false` on success.
- In `client/src/components/settings/ServerSettings.tsx`: in `SelfHostedSettings` when `auth?.multiUser`, add a `"Household only mode"` section with a `"Switch to Household only"` button calling `setMode.mutate(true)` and navigating to `/split`.
- In `client/src/types/index.ts` and `TransactionMarks.tsx` / `TransactionDetailPanel.tsx` / `TransactionContextMenu.tsx` / `TransactionTable.tsx`:
  - Add `householdClaim?: { id: string; groupId: string; ownerId: string; ownerEventId: string } | null` on `Transaction`.
  - Treat `tx.householdClaim` as non-shareable in `TransactionTable` (`!t.household && !t.householdClaim`), show a `"Claimed for <household>"` badge in `TransactionMarks` & `TransactionDetailPanel` (with an **Unclaim** button in `TransactionDetailPanel` calling `removeClaim`), and keep `TransactionContextMenu` from showing "Share with household" on claimed rows.

- [x] **Step 4: Run client tests and build**

Run: `npm test --prefix client && npm run build --prefix client`
Expected: PASS, 0 TypeScript/Vite build errors.

- [x] **Step 5: Commit**

```bash
git add client/src/api/ client/src/hooks/useHouseholdMode.ts client/src/hooks/useHouseholdMode.test.ts client/src/types/index.ts client/src/App.tsx client/src/components/layout/AppShell.tsx client/src/components/settings/PeopleSettings.tsx client/src/components/settings/ServerSettings.tsx client/src/components/transactions/ client/src/pages/HouseholdSimple.tsx
git commit -m "feat(client): add household-only shell, admin option and register claim badges"
```

---

### Task 8: Full Household Page — Claim List, Partner-Link Badges & Combined Settle-Up

**Files:**

- Create: `client/src/components/household/ClaimList.tsx`
- Modify: `client/src/components/household/SettleUp.tsx:17-140`
- Modify: `client/src/components/household/CombinedHousehold.tsx:180-443`
- Modify: `client/src/pages/Household.tsx` (show quiet `"Linked on <partner>'s side"` badge on owner's own entries when combined)
- Test: `client/src/components/household/SettleUp.test.ts` (or pure helper test) + client test suite & build

**Interfaces:**

- Consumes: `getClaimSuggestions`, `createSharedClaim`, `dismissSharedClaim`, `CombinedRegister`, `CombinedEntry` (`client/src/api/sharedHouseholds.ts`), `removeClaim`, `recordSettleUp`, `getRepaymentSuggestions` (`client/src/api/households.ts`), `useCanSave`, `SavingPausedHint`, `undoStore.push`.
- Produces:
  - `ClaimList({ linkId, groupId, currency, partnerName, staleClaims })`: renders pending claim suggestions (each with **Claim** / **Not mine** buttons) and stale-claim warnings (`"<partner>'s entry changed or was removed — claim again"` with **Clear** button calling `removeClaim`).
  - `SettleUp`: gains optional props `advance?: boolean` (passed to `recordSettleUp` for combined ledgers) and `combinedDirect?: { partnerPersonId: string; owed: number }` (passed to `getRepaymentSuggestions` so combined settle-up offers the caller's matching bank payment).

- [x] **Step 1: Write failing unit test for combined settle-up mapping helper**

Add a small pure helper `mapCombinedSettlements(register, localPeople)` in `client/src/components/household/combinedSettleUp.ts` (mapping gateway `fromId`/`toId` keys onto the local budget's `people` IDs for transfers involving `isMe` and `isPartner`, filtering out third-party housemate-only transfers that don't exist in a 2-person budget) and test it in `client/src/components/household/combinedSettleUp.test.ts`:

- Maps `{ fromId: 'E', toId: 'T', amount: 4210 }` for viewer `'E'` to `{ fromId: localSelfId, toId: localPartnerId, amount: 4210 }`, and computes `combinedDirect = { partnerPersonId: localPartnerId, owed: -4210 }`.
- Ignores housemate-to-owner transfers when housemate is not in viewer's local household.

- [x] **Step 2: Run test to verify it fails**

Run: `npm test --prefix client -- src/components/household/combinedSettleUp.test.ts`
Expected: FAIL (`combinedSettleUp.ts` does not exist).

- [x] **Step 3: Implement `combinedSettleUp.ts`, `ClaimList.tsx`, and update `SettleUp.tsx`, `CombinedHousehold.tsx`, and `Household.tsx`**

- `client/src/components/household/SettleUp.tsx`:
  - Accept optional `advance?: boolean` and `combinedDirect?: { partnerPersonId: string; owed: number }`.
  - Pass `combinedDirect` to `getRepaymentSuggestions(groupId, combinedDirect)` (keyed in queryKey `['repayments', groupId, combinedDirect?.partnerPersonId ?? null, combinedDirect?.owed ?? null]`).
  - Pass `advance` to `recordSettleUp(groupId, t, names, todayIso(), advance)` and invalidate `['shared-households']`, `['households']`, `['household-sort-pile']`.
- `client/src/components/household/ClaimList.tsx`:
  - Queries `['shared-households', linkId, 'claim-suggestions']` via `getClaimSuggestions(linkId)`.
  - Lists each unclaimed remote entry where the viewer is payer (or settlement payer/recipient): shows description, date (`formatDay`), amount (`formatMoney`), and if `match` exists shows the matched bank payment (`formatDay(match.date) · match.payeeName`) with **Claim** button (calls `createSharedClaim` + `undoStore.push` to unclaim on Undo) and **Not mine** button (calls `dismissSharedClaim`).
  - Lists `staleClaims` with `"${partnerName}'s entry changed or was removed — claim again"` and **Clear** button (`removeClaim`).
  - Respects `useCanSave` + `<SavingPausedHint />`.
- `client/src/components/household/CombinedHousehold.tsx`:
  - Renders combined `<SettleUp />` (using `mapCombinedSettlements`, `advance`, `combinedDirect`) right under "Balances, both households" when `mappedSettlements.length > 0`.
  - Renders `<ClaimList />` for the active link (works for both owner and partner!).
  - In `Register` / `EntryDetail`:
    - When `e.claim && !e.claim.stale`: shows payee icon & name (`e.merchant`), `"${e.claim.claimantName}'s payment"` (and if `e.claim.mine`, an **Unclaim** button), hides `possibleDuplicate`.
    - When `e.claim?.stale`: shows `"Changed or removed — claim again"` notice.
    - When `!e.claim && e.unclaimedByPartner`: shows quiet text `"Not matched yet on ${data.link.partner.name}'s side"`.
- `client/src/pages/Household.tsx`:
  - Reads active combined link & its register query (only when `auth?.multiUser` and an active link exists for `group.id`); on any of the owner's own entries that has an active claim from the partner, renders a quiet `<Badge>` `"Linked on ${partnerName}'s side"`.

- [x] **Step 4: Run client tests and build**

Run: `npm test --prefix client && npm run build --prefix client`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add client/src/components/household/combinedSettleUp.ts client/src/components/household/combinedSettleUp.test.ts client/src/components/household/ClaimList.tsx client/src/components/household/SettleUp.tsx client/src/components/household/CombinedHousehold.tsx client/src/pages/Household.tsx
git commit -m "feat(household-ui): add partner claim list, link badges and combined settle-up"
```

---

### Task 9: Household Simple Screen (`/split`), ING Upload, Sorting Pile & Settings Sheet

**Files:**

- Create: `client/src/components/household/simple/simpleBalance.ts`
- Create: `client/src/components/household/simple/simpleBalance.test.ts`
- Create: `client/src/components/household/simple/SimpleExpenseSheet.tsx`
- Create: `client/src/components/household/simple/SimpleUpload.tsx`
- Create: `client/src/components/household/simple/SimpleSortPile.tsx`
- Create: `client/src/components/household/simple/SimpleSettingsSheet.tsx`
- Modify: `client/src/pages/HouseholdSimple.tsx` (full implementation)

**Interfaces:**

- Consumes: `useAuthStatus`, `useSignOut`, `useCanSave`, `useHouseholdMode`, `useSetHouseholdMode`, `useHouseholds`, `useAccounts`, `detectCsvPreset` & `buildImportRows` (`client/src/utils/csv.ts`), `ImportModal`, `EditEntry`, `SplitEditor`, `SettleUp`, `mapCombinedSettlements`, `CurrencyInput`, `DatePicker`, `Input`, `Select`, `Button`, `Modal`, `ConfirmModal`, `PayeeIcon`, `PAGE_GUTTER`, `undoStore.push`.
- Produces:
  - `simpleBalanceText(people, currency)` → `{ headline: string; amount: string | null; tone: 'owe' | 'owed' | 'square' }` (e.g. `"You owe Tristan"` + `"$42.10"`, `"Tristan owes you"` + `"$42.10"`, `"All square"`).
  - Full `/split` phone-first experience with **zero** budgeting terms ("envelope", "account", "category", "register", "reconcile", "pool").

- [x] **Step 1: Write failing unit tests for `simpleBalance` and copy guard**

Create `client/src/components/household/simple/simpleBalance.test.ts`:

- `[{ isMe: true, isPartner: false, name: 'Edward', balance: -4210 }, { isMe: false, isPartner: true, name: 'Tristan', balance: 4210 }]` → `{ headline: 'You owe Tristan', amount: '$42.10', tone: 'owe' }`.
- Positive balance `4210` → `{ headline: 'Tristan owes you', amount: '$42.10', tone: 'owed' }`.
- Both `0` → `{ headline: 'All square', amount: null, tone: 'square' }`.
- Handles multi-person owner household (3 people where Sam owes Tristan, Edward owes `$0`): when Edward's balance is `0`, returns `'All square'` for Edward (never leaks housemate debt into Edward's simple headline).

- [x] **Step 2: Run test to verify it fails**

Run: `npm test --prefix client -- src/components/household/simple/simpleBalance.test.ts`
Expected: FAIL (`simpleBalance.ts` does not exist).

- [x] **Step 3: Implement `simpleBalance.ts` and the 4 simple-mode sheets**

- `SimpleExpenseSheet.tsx`:
  - Shared `Modal` with segmented toggle (**Expense** | **Repayment**).
  - Expense mode: Amount (`CurrencyInput`), What (`Input`), Paid by (`Select` over household people), Date (`DatePicker`, default `todayIso()`), collapsed `<details>` / disclosure **"Change split"** rendering `<SplitEditor />` (default household split / 50/50).
  - When `transactionId` is passed (from sorting pile's `"Change split…"`), locks Amount/Date/Paid by (from bank payment) and saves via `shareTransactions(groupId, [transactionId], chosenSplit)`! Otherwise saves via `POST /api/households/:id/events`.
  - Repayment mode: Amount (`CurrencyInput`), From / To (`Select`), Date (`DatePicker`), saves via `POST /api/households/:id/events` with `kind: 'settlement', advance: true`.
  - Respects `useCanSave` + `<SavingPausedHint />`; invalidates `['households']`, `['shared-households']`, `['household-sort-pile']`.
- `SimpleUpload.tsx`:
  - Renders `<input type="file" accept=".csv,text/csv" className="sr-only" />` triggered by the **Upload** button.
  - On file select:
    1. Find open personal account named `"ING"` (case-insensitive) in `accounts`; if none, silently create `{ name: 'ING', type: 'checking', currency: 'AUD', startingBalance: 0 }` via `POST /api/accounts`.
    2. Decode with `decodeCsvBytes`, parse with `parseCsvRecords`, check `detectCsvPreset(headers)`.
    3. If NOT recognised: open `<ImportModal isOpen initialFile={file} accountId={ingAccountId} onClose={...} onImported={...} />`.
    4. If recognised: build rows with `buildImportRows(..., { dateFormat: 'dmy', numberFormat: 'dot', minor: 2 })`, call `importPreview(ingAccountId, rows)`.
    5. Split into `cleanRows` (`!isDuplicate && !possibleDuplicate`) and `possibleDups` (`!isDuplicate && possibleDuplicate`).
    6. If `cleanRows.length > 0`, call `importConfirm(ingAccountId, cleanRows, file.name)` and `saveImportSettings(ingAccountId, ingImportSettings)`.
    7. Notify parent with `{ imported: cleanRows.length, possibleDuplicates: possibleDups, accountId: ingAccountId }` so the screen displays the one-line summary (`"${n} looked like ones you already have, left out"` with an **"Add them"** button that confirms selected possible duplicates) and opens the sorting pile when new payments are ready to sort!
- `SimpleSortPile.tsx`:
  - Queries `['household-sort-pile', groupId]` (`getSortPile(groupId)`) and `['shared-households', linkId, 'claim-suggestions']` (`getClaimSuggestions(linkId)`).
  - Matches each pile item by `transactionId` to any claim suggestion whose `match?.transactionId === item.id`.
  - Renders one card at a time (newest first, counter `1 of N`) matching spec §4 sketch:
    - Merchant/description, `formatMoney(item.amount, currency)`, `formatDay(item.date)`.
    - If matched claim suggestion exists: `"${partnerName} recorded \"${s.description} ${formatMoney(s.amount, currency)}, you paid\" — is it this?"` + `[ Yes, that's it ]` button (calls `createSharedClaim` + `undoStore.push` to unclaim).
    - `[ Share ${splitLabel} ]` (calls `shareTransactions(groupId, [item.id])` + `undoStore.push` to `removeHouseholdEvent`) and `[ Not shared ]` (calls `setSortDismissed(groupId, item.id, true)` + `undoStore.push` to restore).
    - `Change split…` button opening `SimpleExpenseSheet` prefilled with `item`.
  - If `!sortEarlierOffered && hasEarlierPayments`: shows one-time prompt `"Also sort payments from before ${formatDay(sortStartDate)}?"` with `DatePicker` + **Apply** / **No thanks** (both set `markOffered: true`).
- `SimpleSettingsSheet.tsx`:
  - Modal sheet opened by `⚙` button (`aria-label="Settings"`):
    1. **Payments you didn't share**: collapsible list from `getSortPile(groupId, { dismissed: true })` with **"Put back to sort"** button on each.
    2. **Change password**: current / new / confirm password form calling `authApi.changePassword` (same validation as `ServerSettings`).
    3. **Use the full Allotment**: button calling `setMode.mutateAsync(false)` then `navigate('/dashboard', { replace: true })`.
    4. **Sign out**: button calling `signOut()`.

- [x] **Step 4: Implement `client/src/pages/HouseholdSimple.tsx`**

- Phone-first container (`max-w-md mx-auto min-h-dvh flex flex-col`, `PAGE_GUTTER`, holds at 390 px with zero horizontal overflow).
- Header: household title (e.g. `Home with Tristan` or `Allotment`) + `⚙` Settings button.
- **Uncombined state:**
  - If a pending invitee link exists: one card showing `"${link.partner.name} wants to share expenses with you"` + primary button `"Join ${link.partnerGroupName ?? link.partner.name}"`. Clicking it finds an existing uncombined 2-person household with `link.partner.name` OR creates one via `POST /api/households` (`name: link.partnerGroupName ?? \`Home with ${link.partner.name}\``, `currency: 'AUD'`, `people: [meName, link.partner.name]`, `selfIndex: 0`, `includeBills: false`, `sortStartDate: todayIso()`), then calls `acceptCombine(link.id, { groupId, partnerPersonId })` in the same step!
  - If no pending invite: calm waiting message (never a "create a household" form).
- **Combined state:**
  - Balance card (`simpleBalanceText`) + `[ Settle up ]` button (opens `<Modal title="Settle up">` containing `<SettleUp advance combinedDirect={...} />`).
  - Pile banner when `pile.items.length > 0`: `"N payments to sort"` button opening `<SimpleSortPile />`.
  - Possible-duplicate one-liner when present from latest upload: `"N looked like ones you already have, left out"` + `"Add them"` button.
  - **Recent** list from `CombinedRegister.entries`: each row shows payee/description, `formatDay(e.date)`, payer (`You` / partner name), `formatMoney(e.amount, currency)`. Tapping opens entry detail modal: split breakdown, shared note editor (`saveSharedNote`), who recorded it, claim status, and **Edit** (`<EditEntry />`) / **Remove** (`<ConfirmModal />` → `removeHouseholdEvent`) ONLY when `e.mine` is true.
  - Sticky bottom action bar (`pb-[max(0.75rem,env(safe-area-inset-bottom))]`): `[ + Add expense ]` + `[ Upload ]` (respects `useCanSave`, shows `<SavingPausedHint />` when offline/paused).

- [x] **Step 5: Run client tests and build**

Run: `npm test --prefix client && npm run build --prefix client`
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add client/src/components/household/simple/ client/src/pages/HouseholdSimple.tsx
git commit -m "feat(simple-mode): build phone-first /split screen, ING upload, sorting pile and settings"
```

---

### Task 10: Multi-User E2E Suite (390 px Simple Mode + Two-Way Partner Links)

**Files:**

- Create: `e2e/tests/multi-user/household-simple-mode.spec.ts`

**Interfaces:**

- Consumes: `e2e/playwright.config.ts` `multi-user` project (`E2E_MULTI_USER_LOG`, `MULTI_USER_PORT`), same serial multi-context pattern as `e2e/tests/multi-user/people.spec.ts`.

- [x] **Step 1: Write `e2e/tests/multi-user/household-simple-mode.spec.ts`**

Serial spec with two isolated browser contexts — `owner` (desktop `1400×900`) and `partner` (phone `390×844`) — using mock names/data only (`Tristan`, `Alex`, mock ING CSV in memory via `Buffer.from(...)`):

1. **Setup & create partner in Household only mode:** Owner sets up (or signs in if already set up in shared multi-user server — check how `people.spec.ts` runs against the shared `multi-user` server! Use a unique partner name e.g. `Alex` and check `auth/status` so the spec passes both standalone and after `people.spec.ts`). Owner adds `Alex` with **"Start in Household only"** checked, gets invitation code.
2. **Partner lands directly on `/split` at 390 px:** Alex accepts invitation → lands straight on `/split` (NO `/welcome`, NO sidebar, NO phone tab bar, NO budgeting terms `"envelope"`, `"account"`, `"category"`, `"register"`, `"reconcile"`, `"pool"` in visible page text). Assert `document.documentElement.scrollWidth <= 390`. Navigating to `/budget` or `/welcome` redirects back to `/split`.
3. **One-step combine:** Owner creates household (`Home with Alex`, AUD, `[Tristan, Alex]`) and sends combine request. Partner refreshes/sees invite on `/split`, clicks `"Join Home with Alex"` → combined immediately.
4. **Manual expense & owner entry naming partner as payer:**
   - Owner records `"Groceries"`, `$90.00`, paid by `Alex`, split 50/50.
   - Partner taps `+ Add expense` on `/split`, enters `$40.00`, `"Coffee"`, paid by `Alex`, submits → appears in Recent.
5. **ING Australia CSV upload & sorting pile:**
   - Partner uploads a mock ING CSV (`Date,Description,Credit,Debit,Balance` with today's DD/MM/YYYY date):
     - `WOOLWORTHS 1234`, Debit `-90.00` (matches Owner's `$90` Groceries entry!)
     - `CHEMIST WAREHOUSE`, Debit `-30.00` (to share 50/50)
     - `MY GYM`, Debit `-50.00` (personal, to dismiss)
     - `SALARY`, Credit `1000.00` (money in, must NOT appear in pile)
   - Assert NO column-mapping screen appears; `"3 payments to sort"` banner appears.
   - Re-upload the exact same ING CSV → assert overlap adds nothing (still 3 payments to sort).
   - Open sorting pile:
     - On `WOOLWORTHS 1234`: assert prompt mentions Tristan's `"Groceries"` `$90.00` → click **`Yes, that's it`** (creates claim!).
     - On `CHEMIST WAREHOUSE`: click **`Share 50/50`**.
     - On `MY GYM`: click **`Not shared`**.
   - Pile is now empty (`All sorted`).
6. **Balances match on both sides & claimed entry shows payee without duplicate flag:**
   - Partner owes `$0`? Check exact math: Alex paid `$90` (Groceries) + `$40` (Coffee) + `$30` (Chemist) = `$160` total, 50/50 → **Tristan owes Alex `$80.00`** on BOTH partner's `/split` AND owner's `/household` Combined tab!
   - Owner's Combined view shows `WOOLWORTHS 1234` (`Alex's payment`), NO `Possible duplicate` warning, and owner's own entry shows `Linked on Alex's side`.
7. **Reverse direction (owner claims partner's entry):**
   - Partner adds an expense `"Cinema"`, `$50.00`, paid by `Tristan`, 50/50.
   - Owner has a `-$50.00` personal bank payment to `HOYTS` on today's date; on `/household` Combined tab, Owner sees the **Claim** list suggestion for `"Cinema"` and clicks **Claim**.
   - Combined balance updates identically on both sides (**Tristan owes Alex `$55.00`**).
8. **Settle up:** Partner taps **Settle up** → **Record** → both sides show **All square**.
9. **Switch to full Allotment:** Partner opens `⚙` Settings → verifies `"MY GYM"` appears under `"Payments you didn't share"` → clicks **`Use the full Allotment`** → lands on normal app with sidebar/navigation, navigates to `/accounts`, and verifies the `"ING"` account exists with all 4 imported transactions intact.

- [x] **Step 2: Typecheck `e2e/` and run multi-user E2E tests**

Run:

```bash
cd e2e && npx tsc --noEmit
cd e2e && npm test -- --project=multi-user tests/multi-user/people.spec.ts tests/multi-user/household-simple-mode.spec.ts
```

(Set `E2E_CHROMIUM_PATH` if the machine's Chromium differs from Playwright's default, per `CLAUDE.md`.)
Expected: PASS (both `people.spec.ts` and `household-simple-mode.spec.ts` green, 0 TypeScript errors).

- [x] **Step 3: Commit**

```bash
git add e2e/tests/multi-user/household-simple-mode.spec.ts
git commit -m "test(e2e): add multi-user household simple mode and two-way claims spec"
```

---

### Task 11: Docs, Lint, Prettier, `release:prepare` & Full Verification

**Files:**

- Modify: `docs/HOUSEHOLDS.md`
- Modify: `docs/HOUSEHOLD-PARTNER-LINKS.md`
- Modify: `docs/MULTI-USER-PLAN.md`
- Modify: `homeassistant/DOCS.md`
- Modify: `docs/ui/MAP.md`
- Modify: `HANDOVER.md`
- Modify (via `release:prepare` + manual entry): `package.json`, `package-lock.json`, `homeassistant/config.yaml`, `CHANGELOG.md`

- [x] **Step 1: Update documentation**

- `docs/HOUSEHOLDS.md`: add sections documenting **Household only mode** (`/split`, Settings sheet, switching to full Allotment), **ING Australia upload & sorting pile** (sorting start date, "Not shared", Undo), **Combined settle-up**, and **Partner links (claims)** (matching, badges, stale-claim handling, stop/re-combine lifecycle).
- `docs/HOUSEHOLD-PARTNER-LINKS.md`: update Status line from "design only; nothing is built" to **built** (option B), noting owner's decisions 1, 2, 3, 6 and settled defaults 4, 5, 7 (I-8 mirror deferred), 8, 9.
- `docs/MULTI-USER-PLAN.md` & `homeassistant/DOCS.md`: document the `"Start in Household only"` option when adding a person.
- `docs/ui/MAP.md`: add the `/split` row (`HouseholdSimple.tsx`, `household/simple`, `useHouseholdMode`, `useHouseholds`, `multi-user/household-simple-mode`).
- `HANDOVER.md`: update **State** (note `0.2.0-up.179` Household simple mode & partner links on `feat/household-simple-mode` targeting `redesign`, not tagged) and update **Open items** #5 to note partner links are built (I-8 mirror deferred).

- [x] **Step 2: Run `release:prepare` and update `CHANGELOG.md`**

Check current version in `package.json` (`0.2.0-up.178`) and run:

```bash
npm run release:prepare -- 0.2.0-up.179
```

Verify `package.json`, `package-lock.json`, and `homeassistant/config.yaml` all show `0.2.0-up.179`, and add the user-facing `## 0.2.0-up.179` entry at the top of `CHANGELOG.md` describing Household only mode, ING Australia CSV preset & sorting pile, combined settle-up, and partner payment claims. **Never tag, push, merge, or publish.**

- [x] **Step 3: Format with Prettier and run all verification gates from `CLAUDE.md`**

Run:

```bash
npx prettier --write .
npm test --prefix server && (cd server && npx tsc --noEmit)
npm test --prefix client && npm run build --prefix client
(cd lint && npm test && npm run lint)
(cd e2e && npx tsc --noEmit)
npm run format:check
```

And re-run the affected E2E specs without `E2E_SKIP_BUILD`:

```bash
cd e2e && npm test -- --project=multi-user tests/multi-user/people.spec.ts tests/multi-user/household-simple-mode.spec.ts
cd e2e && npm test -- --project=desktop tests/data.spec.ts tests/household.spec.ts
cd e2e && npm test -- --project=demo tests/demo/category-goals.spec.ts
```

Expected: ALL PASS, 0 lint errors, warnings at or below cap, Prettier clean.

- [x] **Step 4: Commit**

```bash
git add docs/HOUSEHOLDS.md docs/HOUSEHOLD-PARTNER-LINKS.md docs/MULTI-USER-PLAN.md homeassistant/DOCS.md docs/ui/MAP.md HANDOVER.md package.json package-lock.json homeassistant/config.yaml CHANGELOG.md
git commit -m "docs: document household simple mode, partner links and prepare 0.2.0-up.179"
```
