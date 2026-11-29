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

  it('omits Weights in simple mode unless the current split is already weights, and keeps it by default', () => {
    const simpleProps = simpleSplitEditorProps({
      people: PEOPLE,
      split: null,
      amount: 10_000,
      currency: 'AUD',
      onSave: () => {},
      onCancel: () => {},
    });
    expect(simpleProps.allowWeights).toBe(false);
    const simpleHtml = renderToStaticMarkup(createElement(SplitEditor, simpleProps));
    expect(simpleHtml).not.toContain('Weights');

    const defaultHtml = renderToStaticMarkup(
      createElement(SplitEditor, { people: PEOPLE, current: null, onSave: () => {} }),
    );
    expect(defaultHtml).toContain('Weights');

    const existingWeight = renderToStaticMarkup(
      createElement(
        SplitEditor,
        simpleSplitEditorProps({
          people: PEOPLE,
          split: {
            mode: 'weight',
            shares: [
              { personId: 'me', value: 2 },
              { personId: 'partner', value: 1 },
            ],
          },
          amount: 10_000,
          currency: 'AUD',
          onSave: () => {},
          onCancel: () => {},
        }),
      ),
    );
    expect(existingWeight).toContain('Weights');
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
