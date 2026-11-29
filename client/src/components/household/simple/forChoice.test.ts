import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useCurrencyStore } from '../../../store/currencyStore';
import { forChoices, forChoiceSplit, forChoiceSummary } from './forChoice';

const PEOPLE = [
  { id: 'me', name: 'Alex', isSelf: true },
  { id: 'partner', name: 'Tristan', isSelf: false },
];

beforeEach(() => {
  useCurrencyStore.getState().setBudgetCurrency('AUD');
});
afterEach(() => {
  useCurrencyStore.getState().setBudgetCurrency(null);
});

describe('forChoice', () => {
  const base = { people: PEOPLE, defaultSplit: null, other: null };
  const s = { ...base, currency: 'AUD' };

  it('offers four choices for two people and hides otherwise', () => {
    expect(forChoices(PEOPLE).map((c) => c.label)).toEqual([
      'Both',
      'Just me',
      'Just Tristan',
      'Other…',
    ]);
    expect(forChoices([...PEOPLE, { id: 'x', name: 'Juno', isSelf: false }])).toEqual([]);
    expect(forChoices([PEOPLE[0]])).toEqual([]);
  });

  it('maps each choice to the expected HouseholdSplit', () => {
    expect(forChoiceSplit('partner', base)).toEqual({
      mode: 'percentage',
      shares: [
        { personId: 'me', value: 0 },
        { personId: 'partner', value: 10_000 },
      ],
    });
    expect(forChoiceSplit('me', base)).toEqual({
      mode: 'percentage',
      shares: [
        { personId: 'me', value: 10_000 },
        { personId: 'partner', value: 0 },
      ],
    });
    expect(forChoiceSplit('both', base)).toBeNull();
    const custom = {
      mode: 'exact' as const,
      shares: [
        { personId: 'me', value: 1500 },
        { personId: 'partner', value: 2500 },
      ],
    };
    expect(forChoiceSplit('other', { ...base, other: custom })).toBe(custom);
  });

  it('summarises what each choice means', () => {
    // payer me, just Tristan, $40 and $40.50
    expect(forChoiceSummary('partner', { ...s, payerId: 'me', amount: 4000 })).toBe(
      'Tristan owes you the whole $40',
    );
    expect(forChoiceSummary('partner', { ...s, payerId: 'me', amount: 4050 })).toBe(
      'Tristan owes you the whole $40.50',
    );
    // payer Tristan, just me
    expect(forChoiceSummary('me', { ...s, payerId: 'partner', amount: 4000 })).toBe(
      'You owe Tristan the whole $40',
    );
    // payer is the For person: nothing owed
    expect(forChoiceSummary('partner', { ...s, payerId: 'partner', amount: 4000 })).toBe(
      'Nothing is owed: it was only for Tristan',
    );
    expect(forChoiceSummary('me', { ...s, payerId: 'me', amount: 4000 })).toBe(
      'Nothing is owed: it was only for you',
    );
    // no amount yet
    expect(forChoiceSummary('partner', { ...s, payerId: 'me', amount: 0 })).toBe(
      'Tristan owes you the whole amount',
    );
    expect(forChoiceSummary('me', { ...s, payerId: 'partner', amount: 0 })).toBe(
      'You owe Tristan the whole amount',
    );
    // both
    expect(forChoiceSummary('both', { ...s, payerId: 'me', amount: 4000 })).toBe('Split 50/50');
    // other
    const custom = {
      mode: 'exact' as const,
      shares: [
        { personId: 'me', value: 1500 },
        { personId: 'partner', value: 2500 },
      ],
    };
    expect(forChoiceSummary('other', { ...s, payerId: 'me', amount: 4000, other: custom })).toBe(
      'Split: Alex $15, Tristan $25',
    );
  });
});
