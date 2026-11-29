import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SimpleRepaymentClaims, incomingSettlementMatches } from './SimpleRepaymentClaims';
import type { ClaimSuggestion } from '../../../api/sharedHouseholds';

const BUDGET_WORDS = ['envelope', 'account', 'category', 'register', 'reconcile', 'pool'];

const suggestions: ClaimSuggestion[] = [
  {
    ownerId: 'T',
    ownerEventId: 'e1',
    kind: 'expense',
    date: '2026-10-05',
    amount: 9000,
    description: 'Woolworths',
    direction: 'out',
    match: { transactionId: 'tx-exp', date: '2026-10-05', amount: -9000, payeeName: 'WOOLWORTHS' },
  },
  {
    ownerId: 'T',
    ownerEventId: 's1',
    kind: 'settlement',
    date: '2026-10-06',
    amount: 5000,
    description: 'Repayment to Alex',
    direction: 'in',
    match: {
      transactionId: 'tx-in',
      date: '2026-10-06',
      amount: 5000,
      payeeName: 'TRISTAN REPAYMENT',
    },
  },
  {
    ownerId: 'T',
    ownerEventId: 's2',
    kind: 'settlement',
    date: '2026-10-06',
    amount: 2500,
    description: 'Repayment to Alex',
    direction: 'in',
    match: null,
  },
];

describe('SimpleRepaymentClaims', () => {
  it('selects only matched settlement suggestions', () => {
    expect(incomingSettlementMatches(suggestions).map((s) => s.ownerEventId)).toEqual(['s1']);
  });

  it('renders nothing when there are no matched settlement claims', () => {
    const html = renderToStaticMarkup(
      createElement(SimpleRepaymentClaims, {
        suggestions: suggestions.filter((s) => s.ownerEventId !== 's1'),
        partnerName: 'Tristan',
        currency: 'AUD',
        canSave: true,
        busy: false,
        error: '',
        onClaim: () => {},
        onDismiss: () => {},
      }),
    );
    expect(html).toBe('');
  });

  it('renders accessible match and dismiss actions for an incoming settlement without budgeting words', () => {
    const html = renderToStaticMarkup(
      createElement(SimpleRepaymentClaims, {
        suggestions,
        partnerName: 'Tristan',
        currency: 'AUD',
        canSave: true,
        busy: false,
        error: '',
        onClaim: () => {},
        onDismiss: () => {},
      }),
    );
    expect(html).toContain('Repayment to match');
    expect(html).toContain('Tristan recorded paying you');
    expect(html).toContain('TRISTAN REPAYMENT');
    expect(html).toContain('Yes, that’s it');
    expect(html).toContain('Not mine');
    for (const word of BUDGET_WORDS) expect(html.toLowerCase()).not.toContain(word);
  });
});
