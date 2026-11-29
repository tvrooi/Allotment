import type { HouseholdSplit } from '../../../api/households';
import { formatMoney } from '../../../utils/currency';
import { describeSplit } from '../SplitEditor';
import { sliderSplit } from '../sliderSplit';
import { splitLabel } from '../splitLabel';
import type { SimplePerson } from './SimpleExpenseSheet';

export type ForChoice = 'both' | 'me' | 'partner' | 'other';

function pairOf(people: SimplePerson[]): [SimplePerson, SimplePerson] | null {
  if (people.length !== 2) return null;
  const self = people.find((p) => p.isSelf);
  const partner = people.find((p) => !p.isSelf);
  return self && partner ? [self, partner] : null;
}

/** One-tap "who is it for" options for a two-person household; empty otherwise */
export function forChoices(people: SimplePerson[]): { value: ForChoice; label: string }[] {
  const pair = pairOf(people);
  if (!pair) return [];
  const [, partner] = pair;
  return [
    { value: 'both', label: 'Both' },
    { value: 'me', label: 'Just me' },
    { value: 'partner', label: `Just ${partner.name}` },
    { value: 'other', label: 'Other…' },
  ];
}

/** Maps a For choice to the HouseholdSplit sent to the server */
export function forChoiceSplit(
  choice: ForChoice,
  o: {
    people: SimplePerson[];
    defaultSplit: HouseholdSplit | null;
    other: HouseholdSplit | null;
  },
): HouseholdSplit | null {
  if (choice === 'both') return o.defaultSplit;
  if (choice === 'other') return o.other;
  const pair = pairOf(o.people);
  if (!pair) return o.defaultSplit;
  const [self, partner] = pair;
  return sliderSplit(choice === 'me' ? 100 : 0, self.id, partner.id);
}

/** Plain-words summary shown under the For row */
export function forChoiceSummary(
  choice: ForChoice,
  o: {
    people: SimplePerson[];
    payerId: string;
    amount: number;
    currency: string;
    defaultSplit: HouseholdSplit | null;
    other: HouseholdSplit | null;
  },
): string {
  if (choice === 'both') return `Split ${splitLabel(o.defaultSplit, o.people)}`;
  if (choice === 'other') return `Split: ${describeSplit(o.other, o.people, o.currency)}`;
  const pair = pairOf(o.people);
  if (!pair) return `Split ${splitLabel(o.defaultSplit, o.people)}`;
  const [self, partner] = pair;
  const amountText = o.amount > 0 ? formatMoney(o.amount, o.currency) : 'amount';
  if (choice === 'partner') {
    return o.payerId === partner.id
      ? `Nothing is owed: it was only for ${partner.name}`
      : `${partner.name} owes you the whole ${amountText}`;
  }
  return o.payerId === self.id
    ? 'Nothing is owed: it was only for you'
    : `You owe ${partner.name} the whole ${amountText}`;
}
