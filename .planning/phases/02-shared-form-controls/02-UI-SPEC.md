---
phase: "02"
slug: "shared-form-controls"
status: draft
shadcn_initialized: false
preset: none
created: "2026-11-16"
---

# Phase 02 — UI Design Contract

> Visual and interaction contract for Phase 02: Shared form controls (Wave G G0–G1). Consumes `.planning/phases/02-shared-form-controls/02-CONTEXT.md` (D-01 through D-11), `.planning/phases/02-shared-form-controls/02-RESEARCH.md`, `.planning/REQUIREMENTS.md` (WAVG-01 through WAVG-04), `DESIGN.md`, `docs/BRAND.md`, `lint/package.json` (`--max-warnings=128`), and `client/src/index.css`.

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

Enumerated by `ls client/src/components/ui/*.tsx | wc -l` — 33 components — flybudget@0.2.0-up.174 (commit `ce32490`; primitives built on `react-aria-components@1.22.1`) — 2026-11-16.

> Non-exhaustive list of existing `client/src/components/ui/` form and interactive primitives relevant to Phase 02, alongside the 11 shared form controls specified for G1. All styling uses Tailwind CSS v4 utilities over `@theme` tokens from `client/src/index.css` with plain template-string class maps (no `cva`, `clsx`, or `tailwind-merge`; D-02).

| Component | Import path | Notes |
|-----------|-------------|-------|
| `Input`, `Select` (existing) | `client/src/components/ui/Input.tsx` | Current `h-10 max-md:h-11` text input and native `<select>` (`Select` stays exported here until Phase 4 `WAVG-10` removes it; the new desktop React Aria `Select` exports from `ui/Select.tsx`) |
| `DatePicker` (existing) | `client/src/components/ui/DatePicker.tsx` | React Aria `DatePicker` on desktop + native `<input type="date">` on phones (`useIsPhone`); baseline for D-04, D-07, D-08 |
| `Switch` (existing) | `client/src/components/ui/Switch.tsx` | Native `<button role="switch">`, 44 px touch target, currently missing disabled visual state (#264); rebuilt on React Aria `Switch` |
| `CurrencyInput`, `amountValidity` | `client/src/components/ui/CurrencyInput.tsx`, `amountValidity.tsx` | Money entry (`type="text" inputMode="decimal"`); stays separate from `Input` (D-03), gains placeholder contrast parity (`placeholder:text-text-tertiary`) |
| `Button`, `ButtonLink` | `client/src/components/ui/Button.tsx` | Shared height scale (`md`: `h-10`, `sm`: `h-8`, phone `max-md:min-h-11`) and `filledDisabled` reference pattern |
| `Slider` | `client/src/components/ui/Slider.tsx` | Native `<input type="range">` with value bubble; stays native (allowlisted in Phase 4) |
| `SegmentedControl` | `client/src/components/ui/SegmentedControl.tsx` | `aria-pressed` button group for chart range tabs; stays as-is |
| `MonthRangePicker` | `client/src/components/ui/MonthRangePicker.tsx` | Portaled dual `MonthGrid` popover for report month ranges (referenced for `MonthPicker` parity; shared `MonthGrid` helper may be extracted in G1, full rebuild/restyle per planner after G0 audit, D-11) |
| `IconPickerPopover` | `client/src/components/ui/IconPickerPopover.tsx` | Portaled category icon grid popover |
| `Textarea`, `Select`, `Combobox`, `Checkbox`, `RadioGroup`, `MonthPicker`, `Label`, `Field` (Phase 2 additions) | `client/src/components/ui/` | Built on `react-aria-components@1.22.1` in G1 alongside updated `Input`, `Switch`, and `DatePicker` |

---

## Spacing Scale

Declared values (must be multiples of 4):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Gap between `Label`, control, help text, and error text inside `Field` (`gap-1`); gap between segmented date units and required `*` (`ml-1`); `ListBox` inner padding (`p-1`); `DatePicker`/`MonthPicker` trigger trailing padding (`pr-1`) |
| sm | 8px | Gap between checkbox/radio/switch indicator and its label (`gap-2`); vertical gap between stacked fields (`gap-2`); `ListBoxItem` vertical padding (`py-2`); popover header/footer spacing |
| md | 16px | Default form field spacing (`space-y-4` / `gap-4`); card padding on phones (`p-4`); page side gutter on phones (`PAGE_GUTTER`) |
| lg | 24px | Gallery card padding on desktop (`p-6`); page side gutter on desktop (`md+`) |
| xl | 32px | Gallery section group breaks (`space-y-8`) |
| 2xl | 48px | Major layout breaks between gallery control categories |
| 3xl | 64px | Page-level bottom clearance on gallery scroll views |

Exceptions (all multiples of 4):
- `12px` (`px-3`, `pl-3`, `p-3`):
  - Horizontal padding inside `Input`, `Textarea`, `Select`, `Combobox`, `ListBoxItem` options (`px-3`), and leading horizontal padding (`pl-3`, paired with `pr-1` = 4px around trailing icon buttons) inside `DatePicker` and `MonthPicker` trigger groups, preserving existing `Input.tsx` and `DESIGN.md` proportions.
  - Inner padding (`p-3`) inside `DatePicker` popover, `MonthPicker` dialog, and the preserved `CategoryPicker` inline create-category footer, matching incumbent `DatePicker.tsx` and `CategoryPicker.tsx` (D-03).
- `20px` (`size-5`): Visual indicator box/circle for `Checkbox` and `Radio` inside their 44 px phone hit targets.
- `32px` (`h-8`, `size-8`): Compact `sm` control height on desktop (`>= 768px`) matching `Button size="sm"`, and icon buttons (`X`, `CalendarDays`, `ChevronLeft`, `ChevronRight`) inside picker triggers and calendar/month headers.
- `36px` (`min-h-9`, `h-9`, `size-9`): Desktop `ListBoxItem` option row minimum height, `CalendarCell` / `CalendarHeaderCell` size, and `MonthPicker` month cell height (expanding to `max-md:min-h-11` = 44px on phones).
- `40px` (`h-10`): Default `md` control height on desktop (`>= 768px`), matching `Button size="md"` and existing `Input.tsx`.
- `44px` (`max-md:min-h-11`, `min-h-11 min-w-11`): Minimum touch target height on phones (`< 768px`, `useIsPhone`) and for `Switch`, `Checkbox`, and `Radio` hit targets.
- `80px` (`min-h-20`), `224px` (`w-[224px]`), `288px` (`max-h-72`): Default `Textarea` minimum height (`rows={3}`), proposed desktop `MonthPicker` dialog width, and `ListBox` scroll cap.

> **Spacing integrity note:** Every spacing value in this contract is a multiple of 4. Code snippets in `02-RESEARCH.md` (such as `gap-1.5`, `px-2.5`, `py-1.5`, `gap-2.5`) are non-normative illustrations and must not be copied where they violate this scale (`gap-1` / `gap-2` / `px-3` / `py-2` win).

---

## Typography

Declared strictly from `client/src/index.css` `@theme` and `DESIGN.md` (4 sizes — with 1 responsive Display size — and 2 weights: `400` regular and `500` medium; `font-semibold` `600` is not used in Phase 02 controls):

| Role | Size | Weight | Line Height | Usage |
|------|------|--------|-------------|-------|
| Helper / Meta | 12px (`0.75rem`, `text-xs`) | 400 (help/error) / 500 (headers) | 1.33 (`16px`) | `Field` help text, `FieldError` messages, popover section headers, calendar weekday headers (`CalendarHeaderCell`) |
| Label / Desktop Control | 14px (`0.875rem`, `text-sm`) | 500 (label/heading) / 400 (value) | 1.43 (`20px`) | `Label` (`font-medium`), desktop `Input`, `Textarea`, `Select`, `Combobox`, `DatePicker`, `MonthPicker`, `Checkbox`/`Radio` labels, calendar month heading (`font-medium`), `data-[today]` calendar cell (`font-medium`) |
| Body / Phone Control | 16px (`1rem`, `text-base`) | 400 | 1.5 (`24px`) | Gallery body descriptions and phone (`max-md:text-base`) field values to prevent iOS focus zoom (`index.css` `@media (max-width: 767px)`) |
| Display | 28px desktop / 24px phone (`1.75rem` `text-title` / `max-md:text-2xl`, one responsive Display role via untouched `PageHeader`) | 500 | 1.29 (`36px`) / 1.33 (`32px`) | Gallery page `<h1>` via shared `PageHeader` |

---

## Color

All color values come exclusively from `client/src/index.css` `@theme` (light) and `.dark` (dark). No inline hex colors or unapproved palette tokens are permitted.

| Role | Value (Light / Dark) | Usage |
|------|----------------------|-------|
| Dominant (60%) | `--color-page` (`#f7f5ef` / `#1c1a17`), `--color-surface` (`#ffffff` / `#262320`) | Page canvas (`--color-page`); resting control fills, gallery cards, and popover surfaces (`--color-surface`) |
| Secondary (30%) | `--color-surface-alt` (`#efece9` / `#302c28`), `--color-border` (`#e4e1de` / `#4a443e`), `--color-border-light` (`#efece9` / `#3a3531`), `--color-hover` (`#eeebe8` / `#3a3531`) | Disabled and read-only field surfaces (`--color-surface-alt`); 1px control borders (`--color-border`); popover dividers (`--color-border-light`); option/cell hover fills (`--color-hover`) |
| Accent (10%) | `--color-brand-600` (`#bf3e00` / `#ff8a57`), `--color-brand-contrast` (`#ffffff` / `#22201d`), `--color-brand-700` (`#9f3300` / `#ffa57e`), `--color-brand-100` (`#ffe9de` / `#4a2a1c`), `--color-brand-50` (`#fff4ee` / `#3a2318`) | Focus rings, enabled checked/selected state fills, and calendar/create-action text (strictly enumerated below) |
| Destructive / Invalid | `--color-negative` (`#cb2b30` / `#ff8f8c`) | Invalid borders/focus rings (`border-negative`), `FieldError` text (`text-negative`), required `*` mark, and destructive actions only |

Accent reserved for (exact enumerable list):
1. Keyboard and field focus indicators (deliberate two-category rule matching `DESIGN.md` §Dialogs and motion and D-03):
   - **Boxed fields & trigger groups** (`Input`, `Textarea`, `Select` trigger, `Combobox` group, `DatePicker` group, `MonthPicker` group): `border-brand-600 ring-1 ring-brand-600 outline-none` on `focus` / `focus-within` / `data-[focus-visible]` so the ring integrates cleanly with the 1 px field border inside `overflow-clip` panels.
   - **Discrete toggles, icon buttons & calendar/month cells** (`Checkbox` indicator, `Radio` indicator, `Switch` track, icon buttons, `CalendarCell`, month grid cells): `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600` (keyboard-only, matching `index.css:363-366` and `Switch.tsx:20`, with `relative focus-visible:z-10` on grid cells).
2. Enabled checked/on states of selection toggles: `bg-brand-600` track on enabled checked `Switch`, `bg-brand-600 border-brand-600 text-brand-contrast` box on enabled checked/indeterminate `Checkbox`, and `border-brand-600` ring + `bg-brand-600` inner dot on enabled selected `Radio`.
3. Active/selected picker items: `bg-brand-600 text-brand-contrast` on selected `CalendarCell` and `MonthPicker` month cell; `bg-brand-50 text-brand-700` on selected `Select`/`Combobox` option; `bg-brand-100` on focused `DateSegment`.
4. Picker inline action text: `"Today"` (`DatePicker` footer), `"This month"` (`MonthPicker` footer), and `"Create new category"` (`CategoryPicker` footer) using `text-brand-600 hover:text-brand-700`.

Placeholder, disabled & read-only contrast contract (WAVG-02 / D-03):
- Text values use `--color-text` (`#262520` / `#f4f1ec`).
- Labels use `--color-text-secondary` (`#5f5d5b` / `#c9c3bb`).
- **Placeholder text MUST use `--color-text-tertiary`** (`#696765` light = `5.63:1` on `--color-surface` and `4.79:1` on `--color-surface-alt`; `#aaa39a` dark = `6.26:1` on `--color-surface` and `5.55:1` on `--color-surface-alt`), meeting >= 4.5:1 WCAG AA contrast in both themes. Never use `--color-text-disabled` (`3.34:1` light / `3.16:1` dark) for placeholders.
- Unchecked `Checkbox` box border, `Radio` ring border, and unchecked `Switch` track use `--color-text-tertiary` (5.63:1 / 6.26:1 against `--color-surface`) so resting control boundaries remain clearly legible.
- **Disabled controls never stack `opacity-*` over `--color-text-disabled`**, and **disabled toggles follow `Button.tsx` `filledDisabled` (`bg-surface-alt` + inset `ring-1 ring-inset ring-border` + `bg-text-disabled`/`text-text-disabled`)** with zero `bg-brand-*` color so disabled `Switch` (#264), `Checkbox`, and `Radio` unambiguously read as disabled everywhere (D-03).
- **Read-only controls are visually distinct from disabled controls**: they keep full-contrast readable text (`text-text` / `text-text-secondary`, never `text-text-disabled` or `opacity-75`), use `bg-surface-alt/60` on fields and `bg-surface-alt border-border` (with `bg-text-secondary text-surface` when checked) on toggles, and keep `cursor-default` while remaining focusable in Tab order.

---

## Copywriting Contract

Phase 02 ships shared library primitives and a standalone dev gallery route (`/dev/controls`, which has no form submission flow — only a light/dark theme toggle), rather than a user-facing screen submission CTA.

| Element | Copy |
|---------|------|
| Primary CTA | `"Switch to dark theme"` / `"Switch to light theme"` (dev gallery theme switcher on `/dev/controls`); `"Choose from a calendar"` (`DatePicker` calendar icon button `aria-label`); `"Select today"` / `"Today"` (`DatePicker` footer shortcut); `"Select this month"` / `"This month"` (`MonthPicker` footer shortcut); `"Clear {label}"` (optional `Combobox` / `DatePicker` / `MonthPicker` clear button `aria-label`); `"Create new category"` (`CategoryPicker` inline creator toggle) |
| Empty state heading | `"No matching options"` (`Combobox` generic empty state); `"No categories found"` (`CategoryPicker` exact preserved text for `e2e/tests/review.spec.ts`) |
| Empty state body | `"Type a different search term or clear the filter to see all choices."` (`Combobox` generic); `"New payee: \"{query}\""` (`PayeeCombobox` new-entry hint); `"Select month"` (`MonthPicker` unset trigger placeholder) |
| Preserved `CategoryPicker` inline creator copy | Input `aria-label`: `"New category name"`; input placeholder: `"Category name"`; budget types: `"Fixed"`, `"Flexible"`, `"Non-Monthly"`; submit button: `"Create"` / `"Creating..."` (single word preserved to keep existing behaviour and tests intact); cancel `aria-label`: `"Cancel new category"` |
| Error state | Required empty field (`Input` / `Textarea`): `"Enter {label.toLowerCase()} to continue"`; required picker/choice (`Select` / `Combobox` / `RadioGroup` / `Checkbox` / `Switch`): `"Select {label.toLowerCase()} to continue"`; invalid `DatePicker` format: `"Enter a date like 16/11/2026"` (or matching user `dateFormat`); `DatePicker` range errors: `"Enter a date between {min} and {max}"` (both), `"Enter a date on or after {min}"` (min only), `"Enter a date on or before {max}"` (max only); `MonthPicker` range errors: `"Choose a month between {min} and {max}"` (both), `"Choose a month on or after {min}"` (min only), `"Choose a month on or before {max}"` (max only); `CurrencyInput`: `"That isn't an amount. Type it like 12.50 or 12,50."` (`UNREADABLE_AMOUNT`, preserved) |
| Destructive confirmation | None in Phase 02 shared form controls (clearing an optional `DatePicker`, `MonthPicker`, or `Combobox` via `"Clear {label}"` is non-destructive and immediately reversible by picking again) |

---

## Shared Controls Visual & Interaction Contract (WAVG-02, WAVG-03, D-01 to D-11)

### 1. Unified Field States (every control, light and dark)

| State | Visual & Surface Treatment | Interactive & ARIA Contract |
|-------|----------------------------|-----------------------------|
| **Default** | `bg-surface border border-border text-text`, placeholder `text-text-tertiary` | Standard keyboard & pointer input; accessible name via `Label` or `aria-label` |
| **Focus** | Fields/triggers: `border-brand-600 ring-1 ring-brand-600 outline-none`; toggles/icon buttons/grid cells: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600` | Visible in both light and dark; never `outline: none` without replacement ring |
| **Disabled** | Fields: `bg-surface-alt text-text-disabled border-border-light cursor-not-allowed`; `Checkbox`/`Radio`: `bg-surface-alt border-border text-text-disabled cursor-not-allowed`; `Switch`: `filledDisabled` pattern (`bg-surface-alt ring-1 ring-inset ring-border` track + `bg-text-disabled` thumb positioned to reflect `isSelected`, `cursor-not-allowed`) (#264). No `opacity-*` stacking. | `disabled` / `isDisabled`, `aria-disabled="true"`, non-interactive, excluded from tab order where native/React Aria handles it |
| **Invalid** | `border-negative focus:border-negative focus:ring-negative` (toggles: `ring-1 ring-negative`); `FieldError` / `role="alert"` in `text-xs text-negative` | `aria-invalid="true"` / `data-[invalid]`, error text linked via `aria-describedby` (handled automatically by React Aria `FieldError`) |
| **Read-only** | Fields: `bg-surface-alt/60 border-border text-text cursor-default`; toggles: `bg-surface-alt border-border text-text-secondary cursor-default` (checked/selected indicator uses `bg-text-secondary border-text-secondary text-surface` instead of `bg-brand-600`, no `opacity-*` dimming) | `readOnly` / `isReadOnly`, `aria-readonly="true"` / `data-[readonly]`, focusable and selectable, popovers/value mutations blocked |

### 2. Per-Control Contract (`client/src/components/ui/`)

1. **`Label`** — Wraps React Aria `Label` (supports `elementType="span"` for non-labelable control groups such as `RadioGroup`, desktop `Select`, desktop `DatePicker`, and desktop `MonthPicker` so `e2e/tests/accessibility.spec.ts` `strayLabels` never flags an unassociated `<label>`). `text-sm font-medium text-text-secondary`. When `isRequired` / `required` is set, appends `<span aria-hidden="true" className="ml-1 text-negative">*</span>` while the underlying control carries `required` / `isRequired`.
2. **`Field`** — Composes `<Label>`, control slot, optional help text (`<Text slot="description" className="text-xs text-text-tertiary">`), and optional error text (`<FieldError className="text-xs text-negative">`) in a `flex flex-col gap-1` vertical stack. Keeps `Label` left-aligned above the control; wraps long labels and error messages (`break-words`).
3. **`Input`** — Built on React Aria `Input` (inside `TextField` or standalone). Sizes: `md` (`h-10`, `max-md:min-h-11`), `sm` (`h-8`, `max-md:min-h-11`). `px-3 rounded-md text-sm max-md:text-base placeholder:text-text-tertiary`.
4. **`Textarea`** — Built on React Aria `TextArea`. `min-h-20` (80px, `rows={3}` default), `px-3 py-2 rounded-md text-sm max-md:text-base resize-y placeholder:text-text-tertiary`.
5. **`Select`** (D-04, D-05) —
   - **Phone (`useIsPhone()`, `< 768px`)**: Renders native `<select>` (`min-h-11 px-3 rounded-md text-base border bg-surface text-text`) associated with its `<label>` so the OS picker opens.
   - **Desktop (`>= 768px`)**: React Aria `Select` + `<Label elementType="span">` + `Button` trigger (`h-10`, `sm` `h-8`, `px-3 rounded-md justify-between gap-2`, `ChevronDown` icon `aria-hidden`) + `Popover` (`rounded-lg border border-border-light bg-surface shadow-card animate-menu-in`, `min-w-[var(--trigger-width)] max-w-[calc(100vw-16px)]`) + `ListBox` (`max-h-72 overflow-y-auto p-1`) + `ListBoxItem` (`min-h-9 px-3 py-2 rounded-sm text-sm flex items-center justify-between gap-2 cursor-default outline-none data-[focused]:bg-hover data-[selected]:bg-brand-50 data-[selected]:text-brand-700`). Supports `isReadOnly` via `isOpen={isReadOnly ? false : undefined}` + `onOpenChange` guard + `data-readonly` attribute so it stays focusable and visually matches read-only fields (`02-RESEARCH.md` Open Question 3).
6. **`Combobox`** (D-05, D-06) —
   - Built on React Aria `ComboBox` (`Group` holding `Input` + optional clear `Button` + trigger `Button`, `Popover` + `ListBox` with `min-h-9 px-3 py-2` items, optional `ListBoxSection` + `Header`, custom empty state, and optional footer slot). Same height, border, focus ring, and phone `max-md:min-h-11` option targets.
   - Used for user-grown lists (accounts, tags, households, people, categories, payees) per D-06; fixed lists use `Select`.
   - **`CategoryPicker` (`components/transactions/CategoryPicker.tsx`)**: Thin wrapper over shared React Aria `Popover` + `Dialog` + `Autocomplete` (`disableAutoFocusFirst={false}` so typing + `Enter` selects the first filtered match, while guarding empty-query `Enter` so nothing is committed when query is `""`) + `TextField` / `Input` (NOT `SearchField`, preserving `role="textbox"` for `getByRole('textbox', { name: 'Search categories' })`) + `ListBox` / `ListBoxSection` / `ListBoxItem` (`min-h-9 px-3 py-2`, `max-md:min-h-11`). Preserves all external props, `"No categories found"` empty state, `"Transfer"` section, and inline `"Create new category"` footer (using shared `Select`/`Input`/`Button` with `type="button"`). Existing e2e suites pass with role-corrected option selectors (`button` -> `option` on `ListBoxItem`, documented in PR 2 per `02-CONTEXT.md` Claude's Discretion).
   - **`PayeeCombobox` (`components/transactions/PayeeCombobox.tsx`)**: Thin wrapper over shared `Combobox` (`allowsCustomValue`, `menuTrigger="focus"`). Preserves `aria-label="Payee"`, `placeholder="Payee"`, `"New payee: \"{query}\""` hint, and free-text entry + selection behaviour. Because React Aria `ComboBox` gives `<Input>` `role="combobox"`, the 5 existing e2e selectors (`getByRole('textbox', { name: 'Payee' })`) update to `getByRole('combobox', { name: 'Payee' })` with the reason documented in PR 2 (`02-CONTEXT.md` Claude's Discretion, `02-RESEARCH.md` Pitfall 1).
7. **`Checkbox`** — React Aria `Checkbox` (wraps a native `<input>`, so callers must never wrap it in an outer `<label>`) with `min-h-11` phone hit target (`max-md:min-h-11 inline-flex items-center gap-2`). Visual indicator: `size-5` (`20px × 20px`) `rounded-sm border border-text-tertiary bg-surface` when unchecked; `bg-brand-600 border-brand-600 text-brand-contrast` with `Check` (or `Minus` when `isIndeterminate`) when selected. Focus ring: `data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-brand-600` on indicator. Supports all 5 states including `isDisabled`, `isInvalid`, `isReadOnly`.
8. **`RadioGroup`** — React Aria `RadioGroup` (`<Label elementType="span">` so `strayLabels` never flags an unassociated `<label>`) + `Radio` with vertical (`gap-2`) or horizontal (`flex-wrap gap-4`) orientation. Each `Radio` has `max-md:min-h-11 inline-flex items-center gap-2`. Visual indicator: `size-5` (`20px × 20px`) `rounded-full border border-text-tertiary bg-surface`; when `data-[selected]`, `border-brand-600` with centered `size-2` (`8px × 8px`) `rounded-full bg-brand-600` dot. Arrow keys move selection within group per WAI-ARIA RadioGroup pattern.
9. **`Switch`** (#264) — React Aria `Switch` (wraps native `<input>` inside `<label>`) with `min-h-11 min-w-11 inline-flex items-center gap-2` touch target. Track: `h-6 w-10 rounded-full transition-colors motion-reduce:transition-none` (`bg-text-tertiary` unchecked, `bg-brand-600` checked; **disabled**: `filledDisabled` pattern `bg-surface-alt ring-1 ring-inset ring-border cursor-not-allowed`; **read-only**: `bg-surface-alt border border-border cursor-default`, checked `bg-text-secondary border-text-secondary`). Thumb: `size-4 rounded-full bg-surface` (unchecked) / `bg-brand-contrast translate-x-4` (checked) / `bg-text-disabled` (disabled, still `translate-x-4` when selected). Invalid (`data-[invalid]`): `ring-1 ring-negative` around track. Focus ring: `group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-brand-600` on track.
10. **`DatePicker`** (D-04, D-07, D-08) —
    - **Phone (`< 768px`)**: Native `<input type="date">` (`min-h-11 text-base border rounded-md bg-surface text-text`) supporting `value`, `minValue`, `maxValue`, `disabled`, `readOnly`, `aria-invalid`, inside `<label>` for valid `strayLabels` association.
    - **Desktop (`>= 768px`)**: React Aria `DatePicker` + `I18nProvider` with fixed `localeFor(dateFormat)` (`'d MMM yyyy'` -> `'en-AU'`, `'dd/MM/yyyy'` -> `'en-AU'`, `'yyyy-MM-dd'` -> `'en-CA'`, `'dd.MM.yyyy'` -> `'de-DE'`, `'MM/dd/yyyy'` -> `'en-US'`, fixing `02-RESEARCH.md` Pitfall 5). `<Label elementType="span">` (`strayLabels` safe). `Group` (`h-10 pl-3 pr-1 rounded-md border bg-surface text-sm`) containing typeable `DateInput` / `DateSegment`s (`data-[placeholder]:text-text-tertiary focus:bg-brand-100`), optional `"Clear {label}"` `X` button (`size-8`), and `"Choose from a calendar"` button (`size-8`, `CalendarDays` `aria-hidden`). Popover (`rounded-lg border border-border-light bg-surface shadow-card p-3`) holds `Calendar` (`ChevronLeft` `"Previous month"`, `Heading` `text-sm font-medium`, `ChevronRight` `"Next month"`, `CalendarGrid` with `size-9` cells and `data-[today]:font-medium data-[today]:ring-1 data-[today]:ring-inset data-[today]:ring-border` — never `font-semibold`) plus a footer bar (`mt-2 pt-2 border-t border-border-light flex items-center justify-end`) with the **Today** shortcut button (`"Today"`, `aria-label="Select today"`, `text-xs font-medium text-brand-600 hover:text-brand-700 disabled:text-text-disabled disabled:cursor-not-allowed`, disabled when today from `today(getLocalTimeZone())` is outside `minValue`/`maxValue`).
11. **`MonthPicker`** (D-04, D-11) —
    - Value contract: `'yyyy-MM'` string (`''` when optional/unset), `minValue` / `maxValue` `'yyyy-MM'`.
    - **Phone (`< 768px`)**: Native `<input type="month">` (`min-h-11 text-base border rounded-md bg-surface text-text`) supporting all 5 states inside `<label>`.
    - **Desktop (`>= 768px`) — Proposed default (pending owner confirmation at the G0 audit checkpoint per D-10 / `02-RESEARCH.md` Open Question 1 & Assumption A2; alternative under consideration: typeable `MM/YYYY` segments on desktop, as React Aria `DatePicker` lacks `granularity="month"` editable segments):**
      - `<Label elementType="span">` (`id={labelId}`, `strayLabels` safe).
      - Trigger `Group` (`h-10 pl-3 pr-1 rounded-md border bg-surface text-sm flex items-center gap-1`) containing:
        1. One `DialogTrigger` `<AriaButton>` (`id={triggerId}`, `aria-labelledby="{labelId} {valueId}"` so screen readers announce `"{Label}, Nov 2026"` or `"{Label}, Select month"`, satisfying WCAG 2.5.3 Label in Name; `flex-1 min-w-0 h-full flex items-center justify-between gap-2 text-left outline-none`) displaying `<span id={valueId} className="truncate">` (`formatMonth(value)` e.g. `"Nov 2026"`, or `"Select month"` in `text-text-tertiary`) and a decorative `CalendarRange` icon (`size={16}`, `aria-hidden="true"`, `shrink-0 text-text-tertiary`).
        2. Optional `"Clear {label.toLowerCase()}"` `X` `<AriaButton>` (`size-8`, `slot={null}`, outside `DialogTrigger`, rendered when `optional && value && !isDisabled && !isReadOnly`).
      - Opens React Aria `Popover` + `Dialog` (`aria-label="Choose a month"`, `p-3 w-[224px] rounded-lg border border-border-light bg-surface shadow-card`) with year stepper (`ChevronLeft` `"Previous year"`, year `text-sm font-medium tabular-nums`, `ChevronRight` `"Next year"`), 3×4 month grid (`Jan`–`Dec`, `h-9 rounded-md text-xs font-medium`, `aria-pressed`, selected `bg-brand-600 text-brand-contrast`, disabled out-of-range `text-text-disabled cursor-not-allowed`), and footer **"This month"** shortcut (`aria-label="Select this month"`, `text-xs font-medium text-brand-600 hover:text-brand-700`, disabled when current month is out of range).
12. **Phase 2 scope boundary (`Claude's Discretion`)** — `budget/ExpectedNote.tsx` uses React Aria `DialogTrigger`/`Popover`/`ProgressBar` (zero form fields) and stays untouched until Phase 3 moves Budget.

### 3. Development-Only Gallery & Screenshot Test Mechanics (WAVG-04)

- **Route & production exclusion**: Registered in `client/src/App.tsx` at `/dev/controls` **outside `<AppShell>` and `<AuthGate>`**, guarded by `import.meta.env.DEV || import.meta.env.MODE === 'gallery'`, using a lazy chunk (`DevControlsGallery.tsx`) paired with `client/vite.config.ts`'s `withoutDevGallery()` `resolveId` plugin (`command === 'build' && mode !== 'gallery'` resolves `DevControlsGallery` to `DevControlsGallery.stub.ts`, mirroring `withoutDemoWorker()`). This guarantees production `vite build`, `--mode electron`, `--mode demo`, Docker, and HA bundles stay provably free of gallery code.
- **Dedicated E2E gallery harness**: Built in `e2e/global-setup.ts` via `--mode gallery` on its own fixed port (`GALLERY_PORT = 3181` in `e2e/ports.ts`) and run via a dedicated `gallery` Playwright project (`e2e/playwright.config.ts`) so existing desktop/web/demo test builds stay identical to production.
- **Visual anchor & layout**: `PageHeader` (`<h1>` `"Controls gallery"`, `28px` desktop / `24px` phone, weight `500`) + theme switcher (`"Switch to dark theme"` / `"Switch to light theme"` via `.dark` class) + one surface card per control showing its 5 states (`Default`, `Focus`, `Disabled`, `Invalid`, `Read-only`) plus interactive `CategoryPicker` and `PayeeCombobox` samples, and a `1280×800` / `390×844` responsive grid (`PAGE_GUTTER`, zero horizontal scroll at 390 px).
- **CI determinism**: Gallery props pin a fixed seed date (`"2026-11-16"`) and month (`"2026-11"`) so Playwright `toHaveScreenshot()` baselines in CI never fail across calendar days. Committed `*-linux.png` baselines are generated via `mcr.microsoft.com/playwright:v1.64.0-noble` after `document.fonts.ready` with `animations: 'disabled'` across 4 combinations: `1280` light, `1280` dark, `390` light, `390` dark. Lint checks must remain within `lint/package.json`'s `--max-warnings=128` cap.

---

## UI Considerations

> Shape-rooted UI state coverage for Phase 02 shared controls and the dev gallery. Empty-state and error-state wording is defined in `## Copywriting Contract` above and referenced here.

Applicable state considerations resolved: 7 covered, 1 backstop, 0 unresolved

| Category | Element(s) | Status | Resolution / Reason |
|----------|------------|--------|---------------------|
| `empty` | `Combobox`, `CategoryPicker`, `PayeeCombobox` | ✅ covered | Empty filter renders the Copywriting Contract empty state ("No categories found" for `CategoryPicker`, generic empty state for `Combobox`, `New payee: "{query}"` for `PayeeCombobox`) |
| `empty` | `Field`, `Input`, `Textarea`, `DatePicker`, `MonthPicker` | ✅ covered | Unfilled fields show placeholder text in `--color-text-tertiary` (>= 4.5:1 contrast in light and dark) while keeping the `Label` visible above the field |
| `loading` | `CategoryPicker` (inline create) | ✅ covered | Inline category creation disables the Create button and shows `"Creating..."` while `createCategory.isPending` is true |
| `error` | All 11 shared controls via `Field` / `FieldError` | ✅ covered | Invalid state applies `border-negative`, `focus:ring-negative`, `aria-invalid="true"`, and renders `FieldError` / `role="alert"` in `text-xs text-negative` using the field-specific Copywriting Contract error copy |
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
