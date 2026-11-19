import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReportAmountValidity } from './amountValidity';
import { Field } from './Field';
import type { fieldHeights } from './fieldClasses';
import {
  percentRangeMessage,
  present,
  wholeNumberMinMessage,
  wholeNumberRangeMessage,
} from './fieldMessages';
import { Input } from './Input';
import { readDecimal, readWholeNumber } from './numberText';

type NumberFieldProps = {
  /** Visible label and accessible name (kept identical to the field it replaces, D-15) */
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  /** Default false: whole numbers via readWholeNumber; true: decimals via readDecimal */
  allowDecimal?: boolean;
  /** Blank text reads as null and is valid */
  optional?: boolean;
  /** Override the default range message when the UI spec names different wording */
  errorMessage?: ReactNode;
  description?: ReactNode;
  fieldSize?: keyof typeof fieldHeights;
  /** Decorative trailing unit such as '%', hidden from screen readers */
  suffix?: string;
  isDisabled?: boolean;
  /** Change this value to explicitly reset the visible draft from `value` */
  resetKey?: string | number;
  className?: string;
  id?: string;
};

const toDraft = (value: number | null) => (value === null ? '' : String(value));

function parseDraft(
  text: string,
  min: number,
  max: number,
  allowDecimal: boolean,
  optional: boolean,
): { valid: true; value: number | null } | { valid: false; value: null } {
  if (optional && text.trim() === '') return { valid: true, value: null };
  const parsed = allowDecimal ? readDecimal(text, min, max) : readWholeNumber(text, min, max);
  return parsed === null ? { valid: false, value: null } : { valid: true, value: parsed };
}

function isValueInBounds(
  value: number | null,
  min: number,
  max: number,
  allowDecimal: boolean,
  optional: boolean,
): boolean {
  if (value === null) return optional;
  if (!Number.isFinite(value)) return false;
  if (!allowDecimal && !Number.isInteger(value)) return false;
  return value >= min && value <= max;
}

/**
 * Shared bounded number field (D-14), built from Field and Input. Keeps typed text as typed,
 * commits only values inside [min, max] (or null when optional and blank), shows its range
 * message while invalid, and reports validity to an enclosing AmountFields.
 */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  allowDecimal = false,
  optional = false,
  errorMessage,
  description,
  fieldSize = 'md',
  suffix,
  isDisabled = false,
  resetKey,
  className,
  id,
}: NumberFieldProps) {
  const [draft, setDraft] = useState(() => ({
    text: toDraft(value),
    lastValue: value,
    lastResetKey: resetKey,
    pendingEdit: false,
    committed: true,
  }));
  // Keep the typed string across both synchronous and deferred (startTransition) caller rounding;
  // consume pendingEdit only once the caller's updated value arrives (or on blur), while an
  // explicit resetKey change or unprompted prop change replaces the draft.
  if (resetKey !== draft.lastResetKey) {
    setDraft({
      text: toDraft(value),
      lastValue: value,
      lastResetKey: resetKey,
      pendingEdit: false,
      committed: true,
    });
  } else if (value !== draft.lastValue) {
    if (draft.pendingEdit) {
      setDraft((prev) => ({ ...prev, lastValue: value, pendingEdit: false }));
    } else {
      setDraft({
        text: toDraft(value),
        lastValue: value,
        lastResetKey: resetKey,
        pendingEdit: false,
        committed: true,
      });
    }
  }

  const parsed = parseDraft(draft.text, min, max, allowDecimal, optional);
  const controlledValid = isValueInBounds(value, min, max, allowDecimal, optional);
  // Both the typed draft and the controlled value the caller will submit must be inside bounds
  // (e.g. a caller that rounded '3.146' to 3.15 becomes invalid if max tightens to 3.147).
  const valid = parsed.valid && (!draft.committed || controlledValid);
  // Never emit edits through a disabled field; reconcile only once the field is editable again.
  const needsCommit = !isDisabled && parsed.valid && !draft.committed;
  const pendingValue = parsed.valid ? parsed.value : null;

  // Keep Save disabled until a retained draft that became valid after a bound change has been
  // published to the caller, and while the controlled value is outside the active bounds.
  useReportAmountValidity(valid && draft.committed);

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (!needsCommit) return;
    setDraft((prev) =>
      prev.committed ? prev : { ...prev, committed: true, pendingEdit: true },
    );
    onChangeRef.current(pendingValue);
  }, [needsCommit, pendingValue]);

  const defaultError = allowDecimal
    ? percentRangeMessage(min, max)
    : Number.isFinite(max)
      ? wholeNumberRangeMessage(min, max)
      : wholeNumberMinMessage(min);

  const input = (
    <Input
      {...(id ? { id } : {})}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      fieldSize={fieldSize}
      value={draft.text}
      onBlur={() => {
        if (draft.pendingEdit) {
          setDraft((prev) => (prev.pendingEdit ? { ...prev, pendingEdit: false } : prev));
        }
      }}
      onChange={(e) => {
        if (isDisabled) return;
        const nextText = e.target.value;
        const next = parseDraft(nextText, min, max, allowDecimal, optional);
        if (next.valid) {
          setDraft((prev) => ({
            ...prev,
            text: nextText,
            pendingEdit: true,
            committed: true,
          }));
          onChange(next.value);
        } else {
          setDraft((prev) => ({
            ...prev,
            text: nextText,
            pendingEdit: false,
            committed: false,
          }));
        }
      }}
      className={suffix ? 'w-full pr-8' : 'w-full'}
    />
  );

  const resolvedError = errorMessage ?? defaultError;

  return (
    <Field
      label={label}
      description={description}
      isInvalid={!valid}
      errorMessage={
        valid || !present(resolvedError) ? undefined : <span role="alert">{resolvedError}</span>
      }
      isDisabled={isDisabled}
      className={className}
    >
      {suffix ? (
        <div className="relative">
          {input}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-tertiary"
          >
            {suffix}
          </span>
        </div>
      ) : (
        input
      )}
    </Field>
  );
}
