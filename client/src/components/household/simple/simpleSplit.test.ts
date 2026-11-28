import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SplitEditor } from '../SplitEditor';
import { simpleSplitEditorProps, simpleSplitError } from './simpleSplit';
import { useCurrencyStore } from '../../../store/currencyStore';

const BUDGET_WORDS = ['envelope', 'account', 'category', 'register', 'reconcile', 'pool'];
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

describe('simpleSplit', () => {
  it('offers exact amounts on a newly joined household with no default split', () => {
    const props = simpleSplitEditorProps({
      people: PEOPLE,
      split: null,
      amount: 10_000,
      currency: 'AUD',
      onSave: () => {},
      onCancel: () => {},
    });
    expect(props.allowFixed).toBe(true);
    expect(props.expected).toBe(10_000);
    const html = renderToStaticMarkup(createElement(SplitEditor, props));
    expect(html).toContain('value="exact"');
    for (const word of BUDGET_WORDS) expect(html.toLowerCase()).not.toContain(word);
  });

  it('validates that exact split shares equal the expense amount', () => {
    expect(
      simpleSplitError(
        {
          mode: 'exact',
          shares: [
            { personId: 'me', value: 3_000 },
            { personId: 'partner', value: 6_000 },
          ],
        },
        10_000,
        'AUD',
      ),
    ).toBe('Exact amounts add up to $90, not $100.');

    expect(
      simpleSplitError(
        {
          mode: 'exact',
          shares: [
            { personId: 'me', value: 3_000 },
            { personId: 'partner', value: 7_000 },
          ],
        },
        10_000,
        'AUD',
      ),
    ).toBeNull();

    expect(
      simpleSplitError(
        {
          mode: 'percentage',
          shares: [
            { personId: 'me', value: 3_000 },
            { personId: 'partner', value: 6_000 },
          ],
        },
        10_000,
        'AUD',
      ),
    ).toBe('Percentages must add up to 100%.');
  });
});
