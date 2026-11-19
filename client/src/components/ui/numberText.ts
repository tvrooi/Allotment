// One parser for typed whole-number counts and decimal percentages (D-14).
// Pattern-checked before conversion so scientific notation ('1e2'), hex ('0x10'),
// leading plus ('+5'), comma decimals ('1,5') and bare punctuation ('.', '-') are refused.

const WHOLE_NUMBER = /^-?[0-9]+$/;
const DECIMAL_NUMBER = /^-?(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/;

/**
 * A whole number typed as plain ASCII digits with an optional leading minus, within [min, max].
 * Surrounding spaces are trimmed; '-0' normalises to 0 when 0 is in bounds.
 */
export function readWholeNumber(text: string, min: number, max: number): number | null {
  const trimmed = text.trim();
  if (!WHOLE_NUMBER.test(trimmed)) return null;
  const raw = Number(trimmed);
  if (!Number.isSafeInteger(raw)) return null;
  const n = raw === 0 ? 0 : raw;
  return n >= min && n <= max ? n : null;
}

/**
 * A decimal number typed as plain ASCII digits with an optional leading minus and at most one
 * dot (with digits on at least one side), within [min, max]. Surrounding spaces are trimmed.
 */
export function readDecimal(text: string, min: number, max: number): number | null {
  const trimmed = text.trim();
  if (!DECIMAL_NUMBER.test(trimmed)) return null;
  const raw = Number(trimmed);
  if (!Number.isFinite(raw)) return null;
  const n = raw === 0 ? 0 : raw;
  return n >= min && n <= max ? n : null;
}
