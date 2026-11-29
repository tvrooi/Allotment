import type { HouseholdSplit } from '../../api/households';
import { describeSplit } from './SplitEditor';

/** "50/50" for two people splitting equally, else the split in words */
export function splitLabel(split: HouseholdSplit | null, people: { id: string; name: string }[]) {
  const equal = !split || split.mode === 'equal';
  const evenTwo =
    people.length === 2 &&
    split !== null &&
    (split.mode === 'percentage' || split.mode === 'weight') &&
    split.shares.length === 2 &&
    split.shares[0].personId !== split.shares[1].personId &&
    split.shares[0].value > 0 &&
    split.shares[0].value === split.shares[1].value;
  if ((equal && people.length === 2) || evenTwo) return '50/50';
  if (equal) return `equally between all ${people.length}`;
  return describeSplit(split, people);
}
