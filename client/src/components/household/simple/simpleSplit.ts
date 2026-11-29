import type { HouseholdSplit } from '../../../api/households';
import { formatMoney } from '../../../utils/currency';

export interface SimpleSplitInput {
  people: { id: string; name: string }[];
  split: HouseholdSplit | null;
  amount: number;
  currency: string;
  onSave: (split: HouseholdSplit | null) => void;
  onCancel: () => void;
}

/** Props for SplitEditor in Household only mode: always offers exact amounts for an expense */
export function simpleSplitEditorProps({
  people,
  split,
  amount,
  currency,
  onSave,
  onCancel,
}: SimpleSplitInput) {
  return {
    people,
    current: split,
    equalLabel: 'Split equally',
    allowFixed: true,
    allowWeights: false,
    singleExpense: true,
    expected: amount > 0 ? amount : undefined,
    currency,
    saveLabel: 'Use this split',
    onSave,
    onCancel,
  };
}

/** Validates an expense's chosen split against its total amount before submitting */
export function simpleSplitError(
  split: HouseholdSplit | null,
  amount: number,
  currency: string,
): string | null {
  if (!split) return null;
  if (split.mode === 'exact' && amount > 0) {
    const total = split.shares.reduce((n, s) => n + s.value, 0);
    if (total !== amount) {
      return `Exact amounts add up to ${formatMoney(total, currency)}, not ${formatMoney(amount, currency)}.`;
    }
  }
  if (split.mode === 'percentage') {
    const total = split.shares.reduce((n, s) => n + s.value, 0);
    if (total !== 10_000) return 'Percentages must add up to 100%.';
  }
  return null;
}
