import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SimpleStaleClaims } from './SimpleStaleClaims';
import type { StaleClaim } from '../../../api/sharedHouseholds';

const BUDGET_WORDS = ['envelope', 'account', 'category', 'register', 'reconcile', 'pool'];

describe('SimpleStaleClaims', () => {
  it('renders nothing when there are no stale claims', () => {
    const html = renderToStaticMarkup(
      createElement(SimpleStaleClaims, {
        staleClaims: [],
        partnerName: 'Tristan',
        currency: 'AUD',
        canSave: true,
        clearingId: null,
        error: '',
        onClear: () => {},
      }),
    );
    expect(html).toBe('');
  });

  it('renders accessible Clear actions for changed and removed entries without budgeting words', () => {
    const staleClaims: StaleClaim[] = [
      {
        id: 'c1',
        ownerId: 'T',
        ownerEventId: 'e1',
        ownerAmount: 9000,
        ownerDate: '2026-10-05',
        merchant: { name: 'WOOLWORTHS 1234', logo: null },
        reason: 'changed',
      },
      {
        id: 'c2',
        ownerId: 'T',
        ownerEventId: 'e2',
        ownerAmount: 4210,
        ownerDate: '2026-10-08',
        merchant: null,
        reason: 'removed',
      },
    ];
    const html = renderToStaticMarkup(
      createElement(SimpleStaleClaims, {
        staleClaims,
        partnerName: 'Tristan',
        currency: 'AUD',
        canSave: true,
        clearingId: null,
        error: '',
        onClear: () => {},
      }),
    );
    expect(html).toContain('Tristan changed an entry matched to your payment');
    expect(html).toContain('Tristan removed an entry matched to your payment');
    expect(html).toContain('WOOLWORTHS 1234');
    expect(html).toContain('Clear match for WOOLWORTHS 1234');
    expect(html).toContain('>Clear</button>');
    for (const word of BUDGET_WORDS) expect(html.toLowerCase()).not.toContain(word);
  });
});
