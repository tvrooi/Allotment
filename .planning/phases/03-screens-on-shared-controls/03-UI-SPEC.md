---
phase: "03"
slug: "screens-on-shared-controls"
status: draft
shadcn_initialized: false
preset: none
created: "2026-11-16"
---

# Phase 03 — UI Design Contract

> Visual and interaction contract for Phase 03: Screens on shared controls (Wave G G2–G3). Consumes `.planning/phases/03-screens-on-shared-controls/03-CONTEXT.md` (D-01 through D-17), `.planning/phases/02-shared-form-controls/02-CONTEXT.md` (D-01 through D-11), `.planning/phases/02-shared-form-controls/02-UI-SPEC.md` (inherited without change), `.planning/REQUIREMENTS.md` (WAVG-05, WAVG-06, WAVG-08), `DESIGN.md`, `docs/BRAND.md`, `docs/ui/MAP.md`, and `client/src/index.css`.
>
> **Provenance note:** Phase 1 (Wave F) Accounts and Budget files live in `/Users/tristanvanrooyen/wt-f/client/src` (branch `wave-f`) until PR #273 merges to `redesign`. All other files were inspected in this worktree (`7e552a7`). Phase 3 executes after PR #273 and Phase 2's shared control set PR merge to `redesign`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (`components.json` absent; inherits `02-UI-SPEC.md`, D-01, D-02) |
| Preset | not applicable |
| Component library | `react-aria-components` (`1.22.1`, lockfile-verified in `client/package-lock.json`; consumed only via `client/src/components/ui/`, never imported directly by Phase 3 screens per D-01) |
| Icon library | `lucide-react` (`1.55.0`) |
| Font | `Inter, ui-sans-serif, system-ui, sans-serif` (`@fontsource/inter`, weights `400` and `500` inherited from `02-UI-SPEC.md`) |

---

## Component Inventory

Enumerated by `ls client/src/components/ui/*.tsx | wc -l` — 33 components — flybudget@0.2.0-up.174 (commit `7e552a7`; Phase 2 adds 8 shared controls over `react-aria-components@1.22.1`) — 2026-11-16.

> Non-exhaustive inventory inherited from `.planning/phases/02-shared-form-controls/02-UI-SPEC.md`. Phase 3 screens consume the 11 Phase 2 shared form controls, the two rewired picker wrappers, and existing untouched shared primitives; screens do not import `react-aria-components` directly (D-01) and do not introduce any new utility/CSS package (D-02).

| Component | Import path | Phase 3 Usage |
|-----------|-------------|---------------|
| `Field`, `Label` | `client/src/components/ui/Field.tsx`, `Label.tsx` | Vertical `gap-1` field stack (`Label`, control, help, `FieldError`); `Label elementType="span"` on `Select`, `DatePicker`, `RadioGroup` so `strayLabels` stays empty |
| `Input`, `Textarea` | `client/src/components/ui/Input.tsx`, `Textarea.tsx` | All text, search, password, URL, `inputMode="decimal"`/`"numeric"` non-`CurrencyInput` inputs, D-14 ex-`type="number"` inputs, and multiline textareas (`md` `h-10` default, `sm` `h-8` compact) |
| `Select`, `Combobox` | `client/src/components/ui/Select.tsx`, `Combobox.tsx` | Fixed lists (`Select`, with grouped `ListBoxSection` support where incumbent `<select>` uses `<optgroup>`) vs user-grown lists (`Combobox`), per D-05/D-06 and WAVG-01 audit confirmation (D-16) |
| `Checkbox`, `RadioGroup` | `client/src/components/ui/Checkbox.tsx`, `RadioGroup.tsx` | All checkboxes (labelled and standalone table/list toggles) and radio choices (inline and card-style) |
| `DatePicker` | `client/src/components/ui/DatePicker.tsx` | All `type="date"` inputs across G2 and G3 (D-07, D-08); native `<input type="date">` on phones (`< 768px`, D-04) |
| `Switch`, `MonthPicker` | `client/src/components/ui/Switch.tsx`, `MonthPicker.tsx` | Available from Phase 2 if surfaced; no `type="month"` exists in G2/G3 (`BudgetStartSettings` is Phase 4) |
| `CategoryPicker`, `PayeeCombobox` | `client/src/components/transactions/CategoryPicker.tsx`, `PayeeCombobox.tsx` | Category selection (`CategoryPicker` replaces `CategorySelect` on G2 screens per D-05) and free-text payee entry (`PayeeCombobox`) |
| `CurrencyInput`, `amountValidity` | `client/src/components/ui/CurrencyInput.tsx`, `amountValidity.tsx` | Money entry (`type="text" inputMode="decimal"`); kept untouched on every screen that already uses it (D-15) |
| `SegmentedControl`, `Slider`, `MonthRangePicker`, `IconPickerPopover` | `client/src/components/ui/` | Untouched neighbour controls (`03-CONTEXT.md` Claude's Discretion); `ExpectedNote.tsx` moves/aligns with Budget in G2 without behaviour change |

> **Phase 2 extension trigger (`03-CONTEXT.md` Claude's Discretion):** Where a Phase 3 screen requires a compact `sm` (`h-8`) `DatePicker` (filter bars, desktop `TransactionFormRow`, `RuleEditorModal` date rows) or grouped `Select` sections (`<optgroup>` parity for `AccountTypeSelect`, `FileDetailModal`, `ImportCategories`, `CurrencySelect`), extend the shared control in `client/src/components/ui/` (and its Phase 2 gallery specimen + screenshot) rather than styling around it on the screen. Legacy `Select` in `ui/Input.tsx` and `CategorySelect.tsx` remain exported until Phase 4 (`WAVG-10`) because Phase 4 screens still import them.

---

## Spacing Scale

Inherited verbatim from `.planning/phases/02-shared-form-controls/02-UI-SPEC.md` (multiples of 4 only: `4, 8, 16, 24, 32, 48, 64`, plus Phase 2 control exceptions `0px`, `12px`, `20px`, `32px` `sm`, `36px` `ListBoxItem`, `40px` `md`, `44px` phone touch targets, `80px` `Textarea` default `min-h-20`).

Phase 3 screen-migration exceptions (all multiples of 4, preserving incumbent screen density):
- `32px` (`h-8`, `size="sm"`): Compact desktop height for fields sitting inside table rows (`TransactionFormRow` desktop, `Budget` inline planned cell, `Payees` inline rename, `CategoryManager` inline add/edit), import mapping grids (`ImportModal`, `YnabImportModal`, `ImportCategories`), rule builder rows (`RuleEditorModal`), filter bars (`TransactionFilters`, `Files`, `Rules`, `Payees`, `Budget` search), and narrow sidebars (`ReportBuilderSidebar`).
- `40px` (`h-10`, `size="md"`): Default desktop height for fields inside modals, bottom-sheet editors, detail drawers (`TransactionDetailPanel`), and card/panel forms (`PaydayPlan`, `CashRunway`, `LongTermForecast`, `ReconcilePage`).
- `44px` (`max-md:min-h-11`, `max-md:min-w-11`): Mandatory minimum touch target on phones (`< 768px`) for every migrated control, including standalone table/list checkboxes (`TransactionTable`, `Payees`, `Rules`, `ReconcilePage`, `FundingRows`).

---

## Typography

Inherited verbatim from `.planning/phases/02-shared-form-controls/02-UI-SPEC.md` (4 sizes — `12px` Helper/Meta, `14px` Label/Desktop Control, `16px` Body/Phone Control `max-md:text-base`, `28px`/`24px` Display — and 2 weights `400` / `500`).

Screen preservation notes:
- Existing page headers, section titles, table headers, and numeric summaries (`tabular-nums`) remain untouched; only form controls, field labels, help text, and field errors adopt the Phase 2 typography scale.
- Custom-formatted numeric/money `<Input>` fields (`Budget` planned cell, `BudgetAmountSheet`, `TransactionFormRow` Outflow/Inflow, `SplitTransactionModal`, `TransactionFilters` `AmountBound`, `CardPayments`, `MoneyMoves`, `TargetCard`, `PaydayPlan`, `UnitsInput`, `SaleModals`, `SplitModals`, `CashRunway`, `longterm/fields.tsx`) retain `text-right tabular-nums` via `className`.

---

## Color

Inherited verbatim from `.planning/phases/02-shared-form-controls/02-UI-SPEC.md` (`@theme` light / `.dark` dark tokens only: 60% `--color-page` / `--color-surface`, 30% `--color-surface-alt` / `--color-border` / `--color-border-light` / `--color-hover`, 10% `--color-brand-600` accent reserved strictly for the Phase 2 focus/selection/inline-action list, and `--color-negative` for invalid/destructive states).

One-off color defects eliminated during Phase 3 migration (D-03):
1. Remove `ring-brand-400` (undefined in `@theme`) from `OptionPicker.tsx` (`:20`, `:98`) and `RuleEditorModal.tsx` (`:42`, `:346`) — replace with shared `Combobox` / `Input` `--color-brand-600` focus ring.
2. Remove `border-brand-500` / `ring-brand-500` one-offs on inputs/selects/card-radios (`AccountTypeSelect.tsx`, `EditAccountModal.tsx`, `AddAccountModal.tsx`, `CurrencySelect.tsx`, `EditCategoryModal.tsx`, `Payees.tsx`, `Budget.tsx` planned cell) — unify on `--color-brand-600` (`border-brand-600`, `ring-brand-600`).
3. Remove `placeholder-text-disabled` one-offs (`AddTransactionModal.tsx:33`, `MerchantSelect.tsx:8`, `TransactionFormRow.tsx:177-178`) — unify on `placeholder:text-text-tertiary` (`>= 4.5:1` contrast in light and dark).
4. Remove `opacity-60` / `read-only:opacity-60` disabled and read-only overrides (`NoteField.tsx:69`, `EditCategoryModal.tsx:161`, `RecurringFormModal.tsx:449`, `CurrencySelect.tsx:52`, `Budget.tsx:178`) — use the Phase 2 shared disabled (`bg-surface-alt text-text-disabled border-border-light`) and read-only (`bg-surface-alt/60 border-border text-text`) treatments.

---

## Copywriting Contract

Phase 3 makes **no behavioural or copy changes** (D-15) beyond fixing missing accessible names and replacing browser spin-button `type="number"` fields per D-14.

| Element | Copy |
|---------|------|
| Primary CTA | Unchanged per screen (`Add`, `Save`, `Save rule`, `Apply`, `Preview`, `Import`, `Create`, `Merge`, etc.) — every screen keeps its existing button wording, `useCanSave()` gating, and `<SavingPausedHint />` |
| Empty state heading | Unchanged per screen (`EmptyState` copy, `"No categories found"` in `CategoryPicker`, `"No matches"` -> `"No matching options"` inside shared `Combobox` pickers) |
| Empty state body | Unchanged per screen (`"New payee: \"{query}\""` in `PayeeCombobox`; `"Create \"{query}\""` in `MerchantSelect` / `TagPicker`) |
| Error state | Existing server, form, and inline validation errors stay verbatim (`UNREADABLE_AMOUNT`, `NoteField` `"Saving…" / "Note saved." / "Note not saved. {error}"`, `Budget` `#planned-save-error` `"Not saved. {error}"`, `ImportModal` / `YnabImportModal` format warning banners, `RuleEditorModal` split total warnings). Where a migrated shared `Field` enforces required/range validation, apply `02-UI-SPEC.md` Copywriting Contract templates (`"Enter {subject} to continue"`, `"Select {subject} to continue"`) |
| Destructive confirmation | Unchanged (`DeleteAccountModal` typed confirmation, `BulkDeleteModal` confirmation, `DeleteCategoryModal`, `ConfirmModal` dialogs keep exact wording) |

### Missing Accessible Names to Add During Migration (no visual copy change)
Controls that currently lack `<label>` or `aria-label` must receive an accessible name (`Label` or `aria-label`) matching their visible context (`CLAUDE.md` §Client):
- `UpcomingLengthModal.tsx:57,81,88`: `"Upcoming length"`, `"Custom length number"`, `"Custom length unit"`.
- `RuleEditorModal.tsx:257,326,426,562,589`: `"Direction"`, `"Match value"`, `"Notes text"`, `"Split percentage"`, `"Split notes"`.
- `ImportModal.tsx` & `YnabImportModal.tsx`: convert raw `<label><span>Label</span><select/input/></label>` wrappers to `Field` / `Label elementType="span"` so `Statement`, `Separator`, `Encoding`, `Rows above the header`, `Dates`, `Amounts`, `Word for money out`, `Date format`, and `Amount format` remain programmatically named on React Aria `Select` and `Input` without triggering `strayLabels`.

---

## Screen-Migration Contract (G2 and G3)

### 1. Phase 3 Scope & Delivery Split (D-12, D-13)

| PR | Area | Pages & Sub-pages | Component Folders & Dialogs |
|----|------|-------------------|-----------------------------|
| **G2 (WAVG-05)** | Transactions | `pages/Transactions.tsx` | `components/transactions/*` **except** `ImportModal.tsx`, `YnabImportModal.tsx`, `ImportCategories.tsx`, `ImportHistory.tsx` (G3); **includes** `AddTransactionModal.tsx`, `BulkEditModal.tsx`, `BulkDeleteModal.tsx`, `SplitTransactionModal.tsx`, `TransferSuggestions.tsx`, `TransactionFilters.tsx`, `TransactionFormRow.tsx`, `TransactionDetailPanel.tsx`, `TransactionMarks.tsx`, `TransactionTable.tsx`, `MerchantSelect.tsx`, `CategorySelectButton.tsx`; **plus** `components/receipts/ReceiptsTab.tsx`, `ReceiptEditor.tsx` |
| **G2 (WAVG-05)** | Accounts | `wt-f/pages/Accounts.tsx`, `pages/AccountTransactions.tsx`, `pages/ReconcilePage.tsx` | `wt-f/components/accounts/*` **except** `ConnectedBanks.tsx` (Phase 4); `components/currency/CurrencySelect.tsx` (used by `AddAccountModal`, `EditAccountModal`, and G3 `InvestmentModals`; migrate in G2 so Accounts has zero raw `<select>`) |
| **G2 (WAVG-05)** | Budget | `wt-f/pages/Budget.tsx`, `pages/AnnualBudget.tsx`, `pages/CategoryDetail.tsx`, `wt-f/pages/BudgetCategories.tsx` | `wt-f/components/budget/*` (including `ExpectedNote.tsx` trigger/popover check if needed), `wt-f/components/settings/CategoryManager.tsx`, `components/settings/EditCategoryModal.tsx`, `components/settings/DeleteCategoryModal.tsx` |
| **G2 (WAVG-05)** | Payees | `pages/Payees.tsx`, `pages/PayeeDetail.tsx` | `components/payees/*` |
| **G2 (WAVG-05)** | Rules | `pages/Rules.tsx` | `components/rules/*` (`RuleEditorModal.tsx`, `OptionPicker.tsx`, `ApplyRulesModal.tsx`) |
| **G2 (WAVG-05)** | Recurring | `pages/RecurringTransactions.tsx` | `components/recurring/*` |
| **G3 (WAVG-06)** | Goals | `pages/Goals.tsx` | `components/goals/*` |
| **G3 (WAVG-06)** | Forecast | `pages/Forecast.tsx` | `components/forecast/*`, `components/longterm/*` |
| **G3 (WAVG-06)** | Investments | `pages/Investments.tsx` | `components/investments/*` |
| **G3 (WAVG-06)** | Reports | `pages/Reports.tsx`, `pages/CustomReportBuilder.tsx`, `pages/ReportWidgetView.tsx` | `components/reports/*` (note: `MonthRangePicker` stays untouched per `03-CONTEXT.md`) |
| **G3 (WAVG-06)** | Files | `pages/Files.tsx` | `components/files/*` |
| **G3 (WAVG-06)** | Import & export dialogs | Opened from Account register, `DataExport`, `Welcome` | `components/transactions/ImportModal.tsx`, `YnabImportModal.tsx`, `ImportCategories.tsx` (no separate export dialog exists; CSV/ZIP exports are direct buttons/links, and `DataExport.tsx` is a Settings tab in Phase 4) |

> **Explicit exclusions (Phase 4):** `AccountConnections.tsx`, `ConnectedBanks.tsx`, `Settings.tsx` (`components/settings/*` other than `CategoryManager`, `EditCategoryModal`, `DeleteCategoryModal`), `Review.tsx`, `CashFlow.tsx`, `Household.tsx`, `Tax.tsx`, `PaymentPlans.tsx` (`NewPlanModal.tsx`, `PlanCard.tsx`), `Welcome.tsx`, `Dashboard.tsx`, `AuthGate.tsx`, `CommandPalette.tsx`, and removing `Select` from `ui/Input.tsx` / `CategorySelect.tsx` (`WAVG-10`).

---

### 2. Old-to-Shared Control Mapping & Sizing Matrix

> **Audit precedence (D-16):** At the start of G2 and G3, the planner/executor checks every list classification (`Select` vs `Combobox`) and native allowlist entry below against the shipped WAVG-01 audit. Where the WAVG-01 audit classifies a list differently, the audit wins.

| Incumbent Control | Target Shared Control | Size | Behavioural & Edge Notes |
|-------------------|-----------------------|------|--------------------------|
| Raw `<input type="text \| search \| password \| url \| email">` and old `ui/Input` `<Input>` | Shared `ui/Input` | `md` (`h-10`) in modals/forms/panels; `sm` (`h-8`) in table rows, inline renames, rule rows, import tables, filter bars | Search inputs with left `Search` icon / right `X` clear button keep `pl-8` / `pr-8` via `className`. `Budget` inline planned cell (`Budget.tsx:121`) uses `Input size="sm"` with `w-28 text-right tabular-nums`, preserving `Enter`/`Escape`/`ArrowUp`/`ArrowDown`/`Tab` cell movement and `onBlur` cancellation |
| Raw `<input inputMode="decimal \| numeric">` and old `<Input inputMode="...">` | Shared `ui/Input` (`type="text"` + existing `inputMode`) | `sm` in table/filter/split rows; `md` in modals/panels | Preserves custom parsers (`readAmountExpression`, `readTypedAmount`, `parseUnits`, `parseCents`) and `text-right tabular-nums` |
| `CurrencyInput` | `CurrencyInput` (unchanged) | Existing | Already upgraded in Phase 2 (`placeholder:text-text-tertiary`); remove any caller-supplied `className` overrides that duplicate `border`/`ring` (e.g. `RuleEditorModal.tsx:269`) |
| Raw `<textarea>` | Shared `ui/Textarea` | `rows` preserved per screen (`rows={3}` `resize-none` in `TransactionDetailPanel`; `rows={2}` `resize-y` in `NoteField`, `FileDetailModal`) | `NoteField` passes `isReadOnly={!canSave}` (shared read-only surface, no `opacity-60`) |
| `CategorySelect` (in G2 callers: `TransactionFormRow`, `SplitTransactionModal`, `BulkEditModal`, `ReceiptEditor`) & `CategorySelectButton` | `CategoryPicker` (or `CategorySelectButton` restyled to shared `Select`-trigger tokens over `CategoryPicker`) | `sm` in `TransactionFormRow` desktop & `RuleEditorModal` split rows; `md` in modals & `TransactionFormRow` phone sheet | Per D-05, categories always use `CategoryPicker` (preserving `"Uncategorised"` and `transferAccounts`). Leave `CategorySelect.tsx` file on disk until Phase 4 (`NewPlanModal`, `PlanCard`) |
| `MerchantSelect` (`AddTransactionModal`, `RecurringFormModal`, `RuleEditorModal`) & single-select payee in `OptionPicker` | Shared `Combobox` (or `MerchantSelect` rewritten as a thin wrapper over `Combobox`) | `md` in `AddTransactionModal`, `RecurringFormModal`; `sm` in `RuleEditorModal` action row | Preserves `PayeeIcon`, sort-by-transaction-count, inline `"Create new payee"` (`useCreatePayee`), and clearing unconfirmed text on blur |
| User-grown entity `<select>` / `OptionPicker` (single-select): accounts, tags, households, goals, assets, targets (`BulkEditModal`? no, `RuleEditorModal` `add_tag`, `share_with_household`, `OptionPicker` account/payee, `EditCategoryModal` `linkedAccountId`/`poolAccountId`, `GoalFormModal` `accountId`, `FileDetailModal` `goal`/`account`/`asset`, `YnabImportModal` `accountId`, `AutoAssign` target? check audit) | Shared `Combobox` (D-06, subject to WAVG-01 audit confirmation per D-16) | `md` in modals/drawers; `sm` in `RuleEditorModal` & `YnabImportModal` rows | Searchable filter + optional `"None"` / empty item (`allowsEmptyCollection` / explicit item). Grouped category options in `FileDetailModal` (`kind === 'category'`) use `CategoryPicker` or sectioned `Combobox` per WAVG-01 |
| Fixed-list `<select>` & old `ui/Input` `<Select>`: `AccountTypeSelect`, `CurrencySelect` (or `Combobox` if WAVG-01 classifies 150-item ISO list as searchable), `RuleEditorModal` (`conditionsOp`, `field`, `op`, `direction`, `actionType`, `taxLabel`, `splitKind`), `BulkEditModal` (`mode` / `triState`), `RecurringFormModal` (`frequency`, `weekendAdjust`, `reminderDays`), `UpcomingLengthModal` (`preset`, `unit`), `EditCategoryModal` (`groupId`), `DeleteCategoryModal`, `AutoAssign` (`method`), `MoneyMoves`, `PaydayPlan`, `TargetCard`, `AnnualBudget`, `GoalFormModal` (`source`), `GoalStatusModal`, `CashRunway`, `longterm/*`, `Investments/*`, `ReportBuilderSidebar` (`groupBy`), `Files` (`kind`), `ReceiptsTab`, `ReceiptEditor`, `ImportModal` / `YnabImportModal` / `ImportCategories` | Shared `Select` (D-05, D-06) | `md` in modals/forms; `sm` in `RuleEditorModal`, `ReportBuilderSidebar`, `ImportModal`, `YnabImportModal`, `ImportCategories`, filter bars | Supports grouped `<ListBoxSection>` + `<Header>` for `<optgroup>` callers (`AccountTypeSelect`, `CurrencySelect`, `ImportCategories`). Renders native `<select>` on `< 768px` (D-04) |
| Multi-select pickers (`OptionPicker multiple` in `RuleEditorModal`, `AccountMultiSelect` & `CategoryTreePicker` in `ReportBuilderSidebar`, `TrendCategoryPicker` in `ReportDetail`, `TagPicker` in `TransactionMarks`, `FilterChecklist` in `TransactionFilters`) | Existing multi-select structure with shared `Checkbox` + shared `Input size="sm"` + shared `Popover`/button styling | `sm` internal controls | Preserve multi-select tree/checklist/popover semantics; remove `ring-brand-400` in `OptionPicker` and `bg-brand-50`/`border` drift; `OptionPicker` single-select routes to `Combobox`/`CategoryPicker` |
| Raw `<input type="checkbox">` | Shared `Checkbox` | Standard `size-5` indicator; `max-md:min-h-11 max-md:min-w-11` hit area | Standalone table/list checkboxes (`TransactionTable`, `Payees`, `Rules`, `ReconcilePage`, `FundingRows`, `DiscoverSchedulesModal`, `ApplyRulesModal`) omit visible label, keep `aria-label`, and center phone touch target. In `ReconcilePage.tsx:281`, stop click propagation on the `Checkbox` wrapper so parent `<tr onClick>` never double-toggles |
| Raw `<input type="radio">` (`AutoAssign`, `EditCategoryModal`, `Payees` merge modal, `SaleModals` parcels, `AssumptionsPanel`) | Shared `RadioGroup` + `Radio` | Standard `size-5` indicator | `EditCategoryModal` (`budgetType`) and `Payees` (`keepId`) preserve card-row radio styling (`p-3 rounded-lg border border-brand-600 bg-brand-50` when selected, `border-border hover:bg-hover` when unselected) |
| Raw `<input type="date">` & `<Input type="date">` | Shared `DatePicker` (D-07, D-08) | `sm` (`h-8`) in `TransactionFilters`, `TransactionFormRow` desktop, `Files` filter bar, `RuleEditorModal` date condition; `md` (`h-10`) in modals, `TransactionDetailPanel`, `CashRunway`, `Investments`, `PaydayPlan`, `TargetCard`, `RecurringFormModal`, `Receipts` | `minValue`/`maxValue` preserved (`TransactionFilters` `from`/`to` cross-bounds). `GoalFormModal` already uses `DatePicker` (verify `size="md"` & Today shortcut) |
| Raw `<input type="file">` (6 sites: `ReceiptsTab:72`, `EditAccountModal:157`, `PayeeIcon:99`, `FileParts:199`, `ImportModal:679`, `YnabImportModal:296`) | **Stay native `<input type="file" className="hidden">`** (D-17) | Hidden behind shared `Button` / dropzone | Recorded in G2/G3 PRs as Phase 4 lint allowlist entries |

---

### 3. D-14 `type="number"` Conversion Contract (9 Phase 3 Uses)

All 9 `type="number"` uses in Phase 3 take counts, percentages, days, or years (zero money fields — money fields already use `CurrencyInput` or `type="text" inputMode="decimal"`). Every conversion replaces `type="number"` with shared `Input` (`type="text"` + `inputMode`), removing browser spin buttons and enforcing the matching client/server Zod bounds, with a failing-first test per behaviour change (D-14):

| PR | Screen / File:Line | Field | Shared Control & `inputMode` | Valid Range / Cap (Verified Source) | Invalid / Clamping Behaviour |
|----|--------------------|-------|------------------------------|-------------------------------------|------------------------------|
| G2 | Budget `TargetCard.tsx:115` | Repeats every (months) | `Input` `inputMode="numeric"` | Integer `1..60` (`server/src/services/targetConfig.ts:16`) | Reject/clamp non-integer or out-of-range; invalid state via `isInvalid` when unreadable/out of `1..60` |
| G2 | Budget `PaydayPlan.tsx:246` | Percent | `Input` `inputMode="numeric"` | Integer `0..100` (`server/src/services/paydayConfig.ts:11`; plan rule sum `<= 100`) | Allow typing digits freely without spin-button `NaN` jumps; enforce integer `0..100` |
| G2 | Rules `RuleEditorModal.tsx:563` | Split percent | `Input size="sm"` `inputMode="decimal"` + trailing `%` | `0..100` decimal (`server/src/routes/rules.ts:75`: `Percent must be 0–100`) | Preserve `pr-6` for `%` suffix; reject `< 0` or `> 100` |
| G2 | Recurring `RecurringFormModal.tsx:520` | Date flexibility (± days) | `Input` `inputMode="numeric"` | Integer `0..14` (`server/src/routes/schedules.ts:88`) | Allow clearing while typing; clamp/validate integer `0..14` |
| G2 | Recurring `UpcomingLengthModal.tsx:82` | Custom length count | `Input size="sm"` `inputMode="numeric"` (`w-24`) | Integer `>= 1` (client preference in `UpcomingLengthModal.tsx:83`) | Enforce positive integer `>= 1` |
| G3 | Import `ImportModal.tsx:767` | Rows above the header | `Input size="sm"` `inputMode="numeric"` | Integer `0..Math.max(records.length - 1, 0)` | Keep `skipRowsDraft` while typing; apply table update only when valid integer in bounds |
| G3 | Forecast `CashRunway.tsx:182` (×2) | Variable spending % / Income % | `Input` `inputMode="numeric"` | Integer `0..500` / `0..200` (`server/src/services/forecastConfig.ts:10,12`) | Allow empty while retyping; clamp/validate integer in `0..max` |
| G3 | Forecast `CashRunway.tsx:221` | Goal growth % a year | `Input` `inputMode="decimal"` | `-100..50` decimal (`annualReturnBasisPoints` `-10000..5000`, `forecastConfig.ts:16`) | Allow leading `-` and decimal point; convert to basis points in `-10000..5000` |
| G3 | Forecast `EventEditor.tsx:382` | Last year (`endYear`) | `Input` `inputMode="numeric"` | `null` (blank) or integer `1900..2300` (`server/src/services/longTermConfig.ts:173`) | Blank saves `null`; non-blank validates integer `1900..2300` |

*(The 10th repository `type="number"` at `NewPlanModal.tsx:193` belongs to Payment plans and moves in Phase 4.)*

---

### 4. Container Placement & Layout Rules

1. **Table rows & dense grids** (`TransactionFormRow`, `TransactionRow`, `Budget` planned cell, `Payees` inline rename, `CategoryManager` inline add, `ImportModal` column headers, `ImportCategories` table, `RuleEditorModal` condition/action/split rows):
   - Use `size="sm"` (`h-8` desktop, `max-md:min-h-11` phone) so row rhythm (e.g., `Budget` `h-14` two-line rows) stays compact.
   - All React Aria `Popover` overlays (`Select`, `Combobox`, `DatePicker`, `CategoryPicker`) portal to `document.body` (`z-[60]`), preventing clipping inside `overflow-x-auto` tables and `overflow-clip` panels (`TransactionTable`, `ImportCategories`).
   - In `TransactionFormRow` desktop (`!sheet`), keep the 4-column top grid + `flex items-end gap-3` amount row inside `bg-brand-50 border-b border-brand-100`; in `splitMode`, render `<span>` instead of `<label htmlFor>` on the Category heading so `strayLabels` never reports a dangling `<label>`.
2. **Inline editors** (`TransactionDetailPanel`, `NoteField`, `FileDetailModal`, `Payees` inline rename):
   - Keep save-on-blur / save-on-change semantics, `onBlur` container boundaries (`TransactionDetailPanel.tsx:527` `PayeeCombobox`), and `isDisabled` (reconciled transactions) vs `isReadOnly` (`!canSave` in `NoteField`).
3. **Filter bars** (`TransactionFilters`, `Files`, `Rules`, `Payees`, `Budget` search):
   - Keep leading `Search` icon (`pl-8`), optional trailing `X` clear button (`pr-8`, `size-8` tap target), `flex-wrap`, and `DatePicker size="sm"` (`w-auto` / `min-w-0`) for custom `From`/`To` date filters.
   - `ReportBuilderSidebar` uses `Select size="sm"` for `Group by` inside its fixed sidebar width.
4. **Modals & phone bottom sheets**:
   - Use default `size="md"` (`h-10` desktop, `max-md:min-h-11` phone) inside existing `space-y-4` / `gap-4` stacks.
   - `Escape` closes an open React Aria popover (`Select`, `Combobox`, `DatePicker`, `CategoryPicker`, `OptionPicker`) before closing the outer `Modal` (per `02-UI-SPEC.md` / `02-RESEARCH.md` Pitfall 4).
   - Phone sheets (`TransactionFormRow` `sheet`, `BudgetAmountSheet`) keep `16px` (`text-base`) input text and `44px` (`min-h-11`) touch targets.

---

### 5. What Must Look the Same vs What Is Allowed to Look Different

- **Must look the same (D-15):** Page structure, card layouts, column widths, button placement/variants/wording, Safe mode blurring (`Private`, `PrivateChart`), `CurrencyInput` styling and formatting, table row heights (`Budget` `h-14`), badge/pill styling, inline error/status text, focus-on-open targets (`AddTransactionModal` Amount, `Budget` planned input, `CategoryManager` inline input), and Enter-to-submit / Escape-to-cancel shortcuts.
- **Allowed to look different (D-03, D-05, D-07, D-14):**
  1. Unified 1px `border-border`, `rounded-md` corners, shared `h-10`/`h-8` desktop height scale, `text-text-tertiary` placeholders (`>= 4.5:1`), `--color-brand-600` focus ring, shared disabled (`bg-surface-alt text-text-disabled`), invalid (`border-negative`), and read-only (`bg-surface-alt/60 text-text`) visuals.
  2. Desktop custom React Aria `Select` / `Combobox` listboxes replacing OS native `<select>` popups (D-05, D-06).
  3. Desktop `DatePicker` (typeable segments + calendar button + popover with Today shortcut) replacing native `<input type="date">` browser chrome (D-07, D-08).
  4. Unified `Checkbox` (`size-5 rounded-sm`) and `RadioGroup` (`size-5 rounded-full`) indicators replacing browser-default ticks/radios.
  5. Ex-`type="number"` inputs dropping browser up/down spin buttons in favour of `Input` (`type="text" inputMode="numeric"|"decimal"`) with validated bounds (D-14).

---

### 6. 390 px Phone Behaviour & Verification

- Zero page-level horizontal overflow (`scrollWidth <= 390`) on every migrated route, panel, modal, and phone bottom sheet.
- Every field and button meets `min-h-11` (44px) touch height and `16px` (`text-base`) text size at `< 768px` (no iOS Safari focus zoom).
- Standalone checkboxes (`TransactionTable`, `Payees`, `Rules`, `ReconcilePage`, `FundingRows`) expand to `44x44px` (`max-md:min-h-11 max-md:min-w-11 max-md:justify-center`) without distorting desktop table column widths (`md:` stays compact).
- `Select` and `DatePicker` automatically switch to native `<select>` and `<input type="date">` via `useIsPhone()` (`< 768px`, D-04); screens do not write device branches of their own.
- Existing `desktop`, `phone`, `demo`, and `server-mode` e2e suites pass without skipped or loosened assertions; every selector updated from `selectOption` / native `<input type="date">` to listbox / `fillDate` helper is explained in its PR (D-05, D-07, `WAVG-05`, `WAVG-06`).

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| None (no shadcn, no third-party registries; D-01, D-02) | none | not applicable — no registry blocks used |

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS
- [ ] Dimension 7 Inventory Provenance: PASS

**Approval:** pending
