---
phase: "02"
slug: "shared-form-controls"
status: draft
shadcn_initialized: false
preset: none
created: "2026-11-16"
---

# Phase 02 — UI Design Contract

> Visual and interaction contract for Phase 02: Shared form controls (Wave G G0–G1). Consumes `.planning/phases/02-shared-form-controls/02-CONTEXT.md` (D-01 through D-11), `.planning/REQUIREMENTS.md` (WAVG-01 through WAVG-04), `DESIGN.md`, `docs/BRAND.md`, and `client/src/index.css`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (`components.json` absent; no shadcn source copied, per D-01, D-02) |
| Preset | not applicable |
| Component library | `react-aria-components` (`1.22.1`, already installed in `client/package.json`; D-01, D-02) |
| Icon library | `lucide-react` (`1.55.0`) |
| Font | `Inter, ui-sans-serif, system-ui, sans-serif` (`@fontsource/inter`, weights `400` and `500` used in this contract) |

---

## Component Inventory

Enumerated by `ls client/src/components/ui/*.tsx | wc -l` — 33 components — react-aria-components@1.22.1 — 2026-11-16.

> Non-exhaustive list of existing `client/src/components/ui/` form and interactive primitives relevant to Phase 02, alongside the 11 shared form controls specified for G1. All styling uses Tailwind CSS v4 utilities over `@theme` tokens from `client/src/index.css` with plain template-string class maps (no `cva`, `clsx`, or `tailwind-merge`; D-02).

| Component | Import path | Notes |
|-----------|-------------|-------|
| `Input`, `Select` (existing) | `client/src/components/ui/Input.tsx` | Current `h-10 max-md:h-11` text input and native `<select>` (40 px / 44 px phone; `Select` stays until Phase 4 removes it) |
| `DatePicker` (existing) | `client/src/components/ui/DatePicker.tsx` | React Aria `DatePicker` on desktop + native `<input type="date">` on phones (`useIsPhone`); baseline for D-04, D-07, D-08 |
| `Switch` (existing) | `client/src/components/ui/Switch.tsx` | Native `<button role="switch">`, 44 px touch target, currently missing disabled visual state (#264) |
| `CurrencyInput`, `amountValidity` | `client/src/components/ui/CurrencyInput.tsx`, `amountValidity.tsx` | Money entry (`type="text" inputMode="decimal"`); stays separate from `Input` (D-03), gains placeholder contrast parity (`text-text-tertiary`) |
| `Button`, `ButtonLink` | `client/src/components/ui/Button.tsx` | Shared height scale (`md`: `h-10`, `sm`: `h-8`, phone `max-md:min-h-11`) and `filledDisabled` reference pattern |
| `Slider` | `client/src/components/ui/Slider.tsx` | Native `<input type="range">` with value bubble; stays native (allowlisted in Phase 4) |
| `SegmentedControl` | `client/src/components/ui/SegmentedControl.tsx` | `aria-pressed` button group for chart range tabs; stays as-is |
| `MonthRangePicker` | `client/src/components/ui/MonthRangePicker.tsx` | Portaled dual `MonthGrid` popover for report month ranges (referenced for `MonthPicker` visual parity; rebuilt or restyled per planner after G0 audit, D-11) |
| `IconPickerPopover` | `client/src/components/ui/IconPickerPopover.tsx` | Portaled category icon grid popover |
| `Textarea`, `Combobox`, `Checkbox`, `RadioGroup`, `MonthPicker`, `Label`, `Field` (Phase 2 additions) | `client/src/components/ui/` | Built on `react-aria-components@1.22.1` in G1 alongside updated `Input`, `Select`, `Switch`, and `DatePicker` |

---

## Spacing Scale

Declared values (must be multiples of 4):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Gap between `Label`, control, help text, and error text inside `Field` (`gap-1`); gap between segmented date units (`gap-1`) |
| sm | 8px | Gap between checkbox/radio indicator and its label (`gap-2`); vertical gap between stacked fields (`gap-2`); popover header/footer spacing |
| md | 16px | Default form field spacing (`space-y-4` / `gap-4`); card padding on phones (`p-4`); page side gutter on phones (`PAGE_GUTTER`) |
| lg | 24px | Gallery card padding on desktop (`p-6`); page side gutter on desktop (`md+`) |
| xl | 32px | Gallery section group breaks (`space-y-8`) |
| 2xl | 48px | Major layout breaks between gallery control categories |
| 3xl | 64px | Page-level bottom clearance on gallery scroll views |

Exceptions:
- `12px` (`px-3`): Horizontal padding inside `Input`, `Textarea`, `Select`, `Combobox`, `DatePicker`, and `MonthPicker` triggers, preserving existing `Input.tsx` and `DESIGN.md` proportions (multiple of 4).
- `32px` (`h-8`): Compact `sm` control height on desktop (`>= 768px`) for dense toolbars, matching `Button size="sm"` (multiple of 4).
- `40px` (`h-10`): Default `md` control height on desktop (`>= 768px`), matching `Button size="md"` and existing `Input.tsx` (multiple of 4).
- `44px` (`max-md:min-h-11`, `min-h-11 min-w-11`): Minimum touch target height on phones (`< 768px`, `useIsPhone`) and for `Switch`, `Checkbox`, and `Radio` hit targets (multiple of 4).

---

## Typography

Declared strictly from `client/src/index.css` `@theme` and `DESIGN.md` (4 sizes, 2 weights: `400` regular and `500` medium):

| Role | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| Helper / Meta | 12px (`0.75rem`, `text-xs`) | 400 (help/error) / 500 (headers) | 1.33 (`16px`) | `Field` help text, `FieldError` messages, popover section headers, calendar weekday headers (`CalendarHeaderCell`) |
| Label / Desktop Control | 14px (`0.875rem`, `text-sm`) | 500 (label/heading) / 400 (value) | 1.43 (`20px`) | `Label` (`font-medium`), desktop `Input`, `Textarea`, `Select`, `Combobox`, `DatePicker`, `MonthPicker`, `Checkbox`/`Radio` labels, calendar month heading (`font-medium`) |
| Body / Phone Control | 16px (`1rem`, `text-base`) | 400 | 1.5 (`24px`) | Gallery body descriptions and phone (`max-md:text-base`) field values to prevent iOS focus zoom (`index.css` `@media (max-width: 767px)`) |
| Display | 28px (`1.75rem`, `text-title`) | 500 | 1.29 (`36px`) | Gallery page `<h1>` via `PageHeader` (reduces to 24px/32px below `md` per `PageHeader.tsx`) |

---

## Color

All color values come exclusively from `client/src/index.css` `@theme` (light) and `.dark` (dark). No inline hex colors or unapproved palette tokens are permitted.

| Role | Value (Light / Dark) | Usage |
|------|----------------------|-------|
| Dominant (60%) | `--color-page` (`#f7f5ef` / `#1c1a17`), `--color-surface` (`#ffffff` / `#262320`) | Page canvas (`--color-page`); resting control fills, gallery cards, and popover surfaces (`--color-surface`) |
| Secondary (30%) | `--color-surface-alt` (`#efece9` / `#302c28`), `--color-border` (`#e4e1de` / `#4a443e`), `--color-border-light` (`#efece9` / `#3a3531`), `--color-hover` (`#eeebe8` / `#3a3531`) | Disabled and read-only field surfaces (`--color-surface-alt`); 1px control borders (`--color-border`); popover dividers (`--color-border-light`); option/cell hover fills (`--color-hover`) |
| Accent (10%) | `--color-brand-600` (`#bf3e00` / `#ff8a57`), `--color-brand-contrast` (`#ffffff` / `#22201d`), `--color-brand-700` (`#9f3300` / `#ffa57e`), `--color-brand-100` (`#ffe9de` / `#4a2a1c`), `--color-brand-50` (`#fff4ee` / `#3a2318`) | Focus rings, checked/selected state fills, and calendar/create-action text (strictly enumerated below) |
| Destructive / Invalid | `--color-negative` (`#cb2b30` / `#ff8f8c`) | Invalid borders/focus rings (`border-negative`), `FieldError` text (`text-negative`), required `*` mark, and destructive actions only |

Accent reserved for (exact enumerable list):
1. Keyboard and field focus indicators: `border-brand-600 ring-1 ring-brand-600` on field containers, and `outline-2 outline-offset-2 outline-brand-600` (`focus-visible`) on discrete toggles (`Checkbox`, `Radio`, `Switch`) and icon buttons.
2. Checked/on states of selection toggles: `bg-brand-600` track on checked `Switch`, `bg-brand-600 border-brand-600 text-brand-contrast` box on checked/indeterminate `Checkbox`, and `border-brand-600` ring + `bg-brand-600` inner dot on selected `Radio`.
3. Active/selected picker items: `bg-brand-600 text-brand-contrast` on selected `CalendarCell` and `MonthPicker` month cell; `bg-brand-50 text-brand-700` on selected `Select`/`Combobox` option; `bg-brand-100` on focused `DateSegment`.
4. Picker inline action text: `"Today"` (`DatePicker` footer), `"This month"` (`MonthPicker` footer), and `"Create new category"` (`CategoryPicker` footer) using `text-brand-600 hover:text-brand-700`.

Placeholder & text contrast contract (WAVG-02 / D-03):
- Text values use `--color-text` (`#262520` / `#f4f1ec`).
- Labels use `--color-text-secondary` (`#5f5d5b` / `#c9c3bb`).
- **Placeholder text MUST use `--color-text-tertiary`** (`#696765` light = `5.63:1` on `--color-surface` and `4.79:1` on `--color-surface-alt`; `#aaa39a` dark = `6.26:1` on `--color-surface` and `5.55:1` on `--color-surface-alt`), meeting >= 4.5:1 WCAG AA contrast in both themes. Never use `--color-text-disabled` (`3.34:1` light / `3.16:1` dark) for placeholders.
- Unchecked `Checkbox` box border and `Radio` ring border, and unchecked `Switch` track, use `--color-text-tertiary` (5.63:1 / 6.26:1 against `--color-surface`) so resting control boundaries remain clearly legible.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | `"Open controls gallery"` (dev gallery navigation); `"Choose from a calendar"` (`DatePicker` trigger `aria-label`); `"Choose a month"` (`MonthPicker` trigger `aria-label`); `"Select today"` / `"Today"` (`DatePicker` shortcut); `"Select this month"` / `"This month"` (`MonthPicker` shortcut); `"Create new category"` (`CategoryPicker` inline creator) |
| Empty state heading | `"No matching options"` (`Combobox` generic empty state); `"No categories found"` (`CategoryPicker` exact preserved text for `e2e/tests/review.spec.ts`) |
| Empty state body | `"Type a different search term or clear the filter to see all choices."` (`Combobox` generic); `"New payee: \"{query}\""` (`PayeeCombobox` new-entry hint) |
| Error state | `"Enter a valid value — check the format and try again"` (generic `Field` error pattern); `"Select a value to continue"` (required picker error); `"Enter a date between {min} and {max}"` (`DatePicker` / `MonthPicker` range error); `"That isn't an amount. Type it like 12.50 or 12,50."` (`CurrencyInput` `UNREADABLE_AMOUNT`, preserved) |
| Destructive confirmation | None in Phase 02 shared form controls (clearing an optional `DatePicker`, `MonthPicker`, or `Combobox` via `"Clear {label}"` is non-destructive and immediately reversible by picking again) |

---

## Shared Controls Visual & Interaction Contract (WAVG-02, WAVG-03, D-01 to D-11)

### 1. Unified Field States (every control, light and dark)

| State | Visual & Surface Treatment | Interactive & ARIA Contract |
|-------|----------------------------|-----------------------------|
| **Default** | `bg-surface border border-border text-text`, placeholder `text-text-tertiary` | Standard keyboard & pointer input; accessible name via `Label` or `aria-label` |
| **Focus** | Fields/triggers: `border-brand-600 ring-1 ring-brand-600 outline-none`; toggles/buttons: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600` | Visible in both light and dark; never `outline: none` without replacement ring |
| **Disabled** | `bg-surface-alt text-text-disabled border-border opacity-75 cursor-not-allowed`; `Switch` track uses `bg-border` (unchecked) or `bg-brand-300` (checked) with `opacity-75` (#264) | `disabled` / `isDisabled`, `aria-disabled="true"`, non-interactive, excluded from tab order where native/React Aria handles it |
| **Invalid** | `border-negative focus:border-negative focus:ring-negative` (toggles: `ring-1 ring-negative`); `FieldError` / `role="alert"` in `text-xs text-negative` | `aria-invalid="true"` / `data-[invalid]`, error text linked via `aria-describedby` (handled automatically by React Aria `FieldError`) |
| **Read-only** | `bg-surface-alt/60 border-border text-text cursor-default` (toggles: `bg-surface-alt border-border text-text-secondary opacity-75 cursor-default`) | `readOnly` / `isReadOnly`, `aria-readonly="true"` / `data-[readonly]`, focusable and selectable, popovers/value mutations blocked |

### 2. Per-Control Contract (`client/src/components/ui/`)

1. **`Label`** — Wraps React Aria `Label` (also usable as `<label>`). `text-sm font-medium text-text-secondary`. When `isRequired` / `required` is set, appends `<span aria-hidden="true" className="ml-0.5 text-negative">*</span>` while the underlying control carries `required` / `isRequired`.
2. **`Field`** — Composes `<Label>`, control slot, optional help text (`<Text slot="description" className="text-xs text-text-tertiary">`), and optional error text (`<FieldError className="text-xs text-negative">`) in a `flex flex-col gap-1` vertical stack. Keeps `Label` left-aligned above the control; wraps long labels and error messages (`break-words`).
3. **`Input`** — Built on React Aria `Input` (inside `TextField` or standalone). Sizes: `md` (`h-10`, `max-md:min-h-11`), `sm` (`h-8`, `max-md:min-h-11`). `px-3 rounded-md text-sm max-md:text-base placeholder:text-text-tertiary`.
4. **`Textarea`** — Built on React Aria `TextArea`. `min-h-20` (80px, `rows={3}` default), `px-3 py-2 rounded-md text-sm max-md:text-base resize-y placeholder:text-text-tertiary`.
5. **`Select`** (D-04, D-05) —
   - **Phone (`useIsPhone()`, `< 768px`)**: Renders native `<select>` (`min-h-11 px-3 rounded-md text-base border bg-surface text-text`) so the OS picker opens.
   - **Desktop (`>= 768px`)**: React Aria `Select` + `Button` trigger (`h-10`, `sm` `h-8`, `px-3 rounded-md justify-between gap-2`, `ChevronDown` icon) + `Popover` (`rounded-lg border border-border-light bg-surface shadow-card animate-menu-in`, `min-w-[var(--trigger-width)] max-w-[calc(100vw-16px)]`) + `ListBox` (`max-h-72 overflow-y-auto p-1`) + `ListBoxItem` (`min-h-9 px-3 py-1.5 rounded-sm text-sm flex items-center justify-between gap-2 cursor-default outline-none data-[focused]:bg-hover data-[selected]:bg-brand-50 data-[selected]:text-brand-700`).
6. **`Combobox`** (D-05, D-06) —
   - Built on React Aria `ComboBox` (`Group` holding `Input` + optional clear `Button` + trigger `Button`, `Popover` + `ListBox` with optional `ListBoxSection` + `Header`, custom empty state, and optional footer slot). Same height, border, focus ring, and phone `max-md:min-h-11` option targets.
   - Used for user-grown lists (accounts, tags, households, people, categories, payees) per D-06; fixed lists use `Select`.
   - **`CategoryPicker` (`components/transactions/CategoryPicker.tsx`)**: Thin wrapper over shared `Combobox` / `Popover` / `ListBox` primitives. Preserves all external props, `aria-label="Search categories"`, `placeholder="Search categories..."`, `"No categories found"` empty state, `"Transfer"` section, and inline `"Create new category"` flow so all existing e2e tests pass unchanged (WAVG-02).
   - **`PayeeCombobox` (`components/transactions/PayeeCombobox.tsx`)**: Thin wrapper over shared `Combobox` primitives. Preserves `aria-label="Payee"`, `placeholder="Payee"`, `"New payee: \"{query}\""` hint, and free-text entry + selection behaviour (WAVG-02).
7. **`Checkbox`** — React Aria `Checkbox` with `min-h-11` phone hit target (`max-md:min-h-11 inline-flex items-center gap-2`). Visual indicator: `size-5` (`20px × 20px`) `rounded-sm border border-text-tertiary bg-surface` when unchecked; `bg-brand-600 border-brand-600 text-brand-contrast` with `Check` (or `Minus` when `isIndeterminate`) when selected. Focus ring: `data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-brand-600` on indicator. Supports all 5 states including `isDisabled`, `isInvalid`, `isReadOnly`.
8. **`RadioGroup`** — React Aria `RadioGroup` + `Radio` with vertical (`gap-2`) or horizontal (`flex-wrap gap-4`) orientation. Each `Radio` has `max-md:min-h-11 inline-flex items-center gap-2`. Visual indicator: `size-5` (`20px × 20px`) `rounded-full border border-text-tertiary bg-surface`; when `data-[selected]`, `border-brand-600` with centered `size-2.5 rounded-full bg-brand-600` dot. Arrow keys move selection within group per WAI-ARIA RadioGroup pattern.
9. **`Switch`** (#264) — React Aria `Switch` with `min-h-11 min-w-11 inline-flex items-center gap-2` touch target. Track: `h-6 w-10 rounded-full transition-colors motion-reduce:transition-none` (`bg-text-tertiary` unchecked, `bg-brand-600` checked; **disabled**: `bg-border` unchecked, `bg-brand-300` checked, `opacity-75 cursor-not-allowed`). Thumb: `size-4 rounded-full bg-surface` (unchecked) / `bg-brand-contrast translate-x-4` (checked). Read-only (`data-[readonly]`): `opacity-75 cursor-default`. Invalid (`data-[invalid]`): `ring-1 ring-negative` around track.
10. **`DatePicker`** (D-04, D-07, D-08) —
    - **Phone (`< 768px`)**: Native `<input type="date">` (`min-h-11 text-base border rounded-md bg-surface text-text`) supporting `value`, `minValue`, `maxValue`, `disabled`, `readOnly`, `aria-invalid`.
    - **Desktop (`>= 768px`)**: React Aria `DatePicker` + `I18nProvider` (using `localeFor(dateFormat)`). `Group` (`h-10 pl-3 pr-1 rounded-md border bg-surface text-sm`) containing typeable `DateInput` / `DateSegment`s (`data-[placeholder]:text-text-tertiary focus:bg-brand-100`), optional `"Clear {label}"` `X` button (`size-8`), and `"Choose from a calendar"` button (`size-8`, `CalendarDays`). Popover (`rounded-lg border border-border-light bg-surface shadow-card p-3`) holds `Calendar` (`ChevronLeft` `"Previous month"`, `Heading` `text-sm font-medium`, `ChevronRight` `"Next month"`, `CalendarGrid`) plus a footer bar (`mt-2 pt-2 border-t border-border-light flex items-center justify-end`) with the **Today** shortcut button (`"Today"`, `aria-label="Select today"`, `text-xs font-medium text-brand-600 hover:text-brand-700 disabled:text-text-disabled disabled:cursor-not-allowed`, disabled when today is outside `minValue`/`maxValue`).
11. **`MonthPicker`** (D-04, D-11) —
    - Value contract: `'yyyy-MM'` string (`''` when optional/unset), `minValue` / `maxValue` `'yyyy-MM'`.
    - **Phone (`< 768px`)**: Native `<input type="month">` (`min-h-11 text-base border rounded-md bg-surface text-text`) supporting all 5 states.
    - **Desktop (`>= 768px`)**: Trigger `Group` (`h-10 pl-3 pr-1 rounded-md border bg-surface text-sm`) with main button displaying formatted month (`formatMonth(value)` e.g. `"Nov 2026"`, or placeholder `"Select month"` in `text-text-tertiary`), optional `"Clear {label}"` `X` button (`size-8`), and `"Choose a month"` icon cue (`CalendarRange`). Opens React Aria `Popover` + `Dialog` (`aria-label="Choose a month"`, `p-3 w-[224px] rounded-lg border border-border-light bg-surface shadow-card`) with year stepper (`ChevronLeft` `"Previous year"`, year `text-sm font-medium tabular-nums`, `ChevronRight` `"Next year"`), 3×4 month grid (`Jan`–`Dec`, `h-9 rounded-md text-xs font-medium`, `aria-pressed`, selected `bg-brand-600 text-brand-contrast`, disabled out-of-range `text-text-disabled cursor-not-allowed`), and footer **"This month"** shortcut (`aria-label="Select this month"`, `text-xs font-medium text-brand-600 hover:text-brand-700`, disabled when current month is out of range).
12. **Phase 2 scope boundary (`Claude's Discretion`)** — `budget/ExpectedNote.tsx` uses React Aria `DialogTrigger`/`Popover`/`ProgressBar` (not form fields) and stays untouched until Phase 3 moves Budget.

### 3. Development-Only Gallery & Screenshot Test Mechanics (WAVG-04)

- **Route & production exclusion**: Registered in `client/src/App.tsx` at `/__dev/controls` only when `import.meta.env.DEV || import.meta.env.VITE_CONTROLS_GALLERY === '1'`, using a lazy chunk (plus Vite `resolveId` stub when the flag is absent, matching `withoutDemoWorker()` in `client/vite.config.ts`) so `vite build`, `--mode electron`, `--mode demo`, and Home Assistant builds never ship the gallery. `e2e/global-setup.ts` sets `VITE_CONTROLS_GALLERY=1` when building the test client.
- **Visual anchor & layout**: `PageHeader` (`<h1>` `"Controls gallery"`, 28px/500) + theme switcher (`Light` / `Dark` via `.dark` class) + one surface card per control showing its 5 states (`Default`, `Focus` / simulated focus-within showcase or interactive focus check, `Disabled`, `Invalid`, `Read-only`) plus interactive `CategoryPicker` and `PayeeCombobox` samples, and a `1280×800` / `390×844` responsive grid (`PAGE_GUTTER`, zero horizontal scroll at 390 px).
- **CI determinism**: Gallery props pin a fixed seed date (`"2026-11-16"`) and month (`"2026-11"`) so Playwright `toHaveScreenshot()` baselines in CI never fail across calendar days. Captured in 4 combinations: `1280` light, `1280` dark, `390` light, `390` dark.

---

## UI Considerations

> Shape-rooted UI state coverage for Phase 02 shared controls and the dev gallery. Empty-state and error-state wording is defined in `## Copywriting Contract` above and referenced here.

Applicable state considerations resolved: 7 covered, 1 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| `empty` | `Combobox`, `CategoryPicker`, `PayeeCombobox` | ✅ covered | Empty filter renders the Copywriting Contract empty state ("No categories found" for `CategoryPicker`, generic empty state for `Combobox`, `New payee: "{query}"` for `PayeeCombobox`) |
| `empty` | `Field`, `Input`, `Textarea`, `DatePicker`, `MonthPicker` | ✅ covered | Unfilled fields show placeholder text in `--color-text-tertiary` (>= 4.5:1 contrast in light and dark) while keeping the `Label` visible above the field |
| `loading` | `CategoryPicker` (inline create) | ✅ covered | Inline category creation disables the Create button and shows `"Creating..."` while `createCategory.isPending` is true |
| `error` | All 11 shared controls via `Field` / `FieldError` | ✅ covered | Invalid state applies `border-negative`, `focus:ring-negative`, `aria-invalid="true"`, and renders `FieldError` / `role="alert"` in `text-xs text-negative` |
| `populated` | `Select`, `Combobox`, `DatePicker`, `MonthPicker` popovers | ✅ covered | Portaled React Aria `Popover` renders `ListBox` with `max-h-72 overflow-y-auto` or fixed calendar/month grid bounded to the viewport |
| `partial` | `DatePicker`, `MonthPicker` | ✅ covered | Partial `DateSegment` typing stays editable without resetting sibling segments; optional `"Clear {label}"` button renders only when a value is set |
| `overflow` | `Select`, `Combobox`, `Label`, `Field` | 🧪 backstop | Long option text and trigger values truncate with `truncate min-w-0` while `Popover` respects `max-w-[calc(100vw-16px)]`; verified at `390×844` in the Playwright gallery screenshot test with zero sideways scroll |
| `long-text` | `Label`, `Field` help/error, `Textarea` | ✅ covered | Labels, help text, and error messages wrap (`break-words`); `Textarea` wraps and scrolls vertically with `resize-y` |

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
