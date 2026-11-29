import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCurrencyStore } from '../../../store/currencyStore';
import { SIMPLE_FORBIDDEN_WORDS } from './simpleBalance';
import { SimpleSortPile, sortPileKey } from './SimpleSortPile';

vi.mock('../../../api/base', () => ({ API_BASE: '/api' }));
vi.mock('../../../api/households', () => ({
  getSortPile: vi.fn(),
  removeSharedEntries: vi.fn(),
  setSortDismissed: vi.fn(),
  shareTransactions: vi.fn(),
  updateSortStartDate: vi.fn(),
}));
vi.mock('../../../api/sharedHouseholds', () => ({
  getClaimSuggestions: vi.fn(),
}));
vi.mock('../../ui/Modal', () => ({
  Modal: () => null,
}));

const TWO = [
  { id: 'me', name: 'Alex', isSelf: true },
  { id: 'partner', name: 'Tristan', isSelf: false },
];
const THREE = [...TWO, { id: 'third', name: 'Juno', isSelf: false }];

function renderPile(people = TWO) {
  const qc = new QueryClient();
  qc.setQueryData(sortPileKey('g1'), {
    items: [
      {
        id: 'tx1',
        date: '2026-11-29',
        amount: 2500,
        payeeName: 'BOOKSHOP',
        importedPayee: 'BOOKSHOP',
      },
    ],
    sortStartDate: '2026-11-01',
    sortEarlierOffered: true,
    hasEarlierPayments: false,
  });
  qc.setQueryData(['shared-households', 'l1', 'claim-suggestions'], []);
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: qc },
      createElement(SimpleSortPile, {
        groupId: 'g1',
        linkId: 'l1',
        currency: 'AUD',
        partnerName: 'Tristan',
        people,
        defaultSplit: null,
      }),
    ),
  );
}

beforeEach(() => {
  useCurrencyStore.getState().setBudgetCurrency('AUD');
});
afterEach(() => {
  useCurrencyStore.getState().setBudgetCurrency(null);
});

describe('SimpleSortPile', () => {
  it('shows For {partnerName} beside Share and Not shared for two people', () => {
    const html = renderPile(TWO);
    expect(html).toContain('Share 50/50');
    expect(html).toContain('For Tristan');
    expect(html).toContain('Not shared');
    for (const word of SIMPLE_FORBIDDEN_WORDS) expect(html.toLowerCase()).not.toContain(word);
  });

  it('hides For {partnerName} when the household has more than two people', () => {
    const html = renderPile(THREE);
    expect(html).toContain('Share');
    expect(html).not.toContain('For Tristan');
    expect(html).toContain('Not shared');
  });
});
