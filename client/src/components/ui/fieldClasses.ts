// The one place the shared form controls' class strings live (02-UI-SPEC.md, "Unified Field
// States"). Plain strings built only from the @theme tokens in index.css: no class helper library
// (D-02), no hex colour, no opacity dimming. Off-grid spacing from older files (px-0.5, py-1.5,
// gap-1.5) is not copied here.

// Discrete toggles (Switch track; later the Checkbox and Radio indicators). The toggle's root
// is a React Aria `group` that carries data-focus-visible, so the ring shows for the keyboard only.

/** The 2 px brand outline around a toggle's visible indicator when the keyboard is on it */
export const toggleFocusRing =
  'group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-brand-600';

/**
 * A disabled toggle, like Button's filledDisabled: a surface-alt fill with an inset border, never
 * a brand colour (issue 264). The 1 px ring is inset so the indicator keeps its size and its
 * thumb or mark stays centred.
 */
export const toggleDisabled = 'bg-surface-alt ring-1 ring-inset ring-border cursor-not-allowed';

/** A read-only toggle: the same quiet fill and border, with no not-allowed cursor */
export const toggleReadOnly = 'bg-surface-alt ring-1 ring-inset ring-border cursor-default';

/** An invalid toggle: a 1 px negative ring around the indicator */
export const toggleInvalid = 'ring-1 ring-negative';
