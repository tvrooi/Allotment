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
  className,
  id,
}: NumberFieldProps) {
  const [draft, setDraft] = useState(() => ({
    text: toDraft(value),
    lastValue: value,
    fromEdit: false,
    committed: true,
  }));
  // Keep the typed string when the caller rounds or normalises the value we just emitted;
  // only an unprompted prop change (reset, preset, reopen) replaces the draft.
  if (draft.fromEdit) {
    setDraft((prev) => ({ ...prev, lastValue: value, fromEdit: false }));
  } else if (value !== draft.lastValue) {
    setDraft({ text: toDraft(value), lastValue: value, fromEdit: false, committed: true });
  }

  const parsed = parseDraft(draft.text, min, max, allowDecimal, optional);
  const valid = parsed.valid;
  const needsCommit = valid && !draft.committed;
  const pendingValue = parsed.valid ? parsed.value : null;

  // Keep Save disabled until a retained draft that became valid after a bound change has been
  // published to the caller, so submitting can never send a stale controlled value.
  useReportAmountValidity(valid && draft.committed);

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (!needsCommit) return;
    setDraft((prev) => (prev.committed ? prev : { ...prev, committed: true, fromEdit: true }));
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
      onChange={(e) => {
        const nextText = e.target.value;
        const next = parseDraft(nextText, min, max, allowDecimal, optional);
        if (next.valid) {
          setDraft((prev) => ({
            text: nextText,
            lastValue: prev.lastValue,
            fromEdit: true,
            committed: true,
          }));
          onChange(next.value);
        } else {
          setDraft((prev) => ({
            text: nextText,
            lastValue: prev.lastValue,
            fromEdit: false,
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
