import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCurrencyStore } from '../store/currencyStore';
import { sortPileKey } from '../components/household/simple/SimpleSortPile';
import HouseholdSimplePage from './HouseholdSimple';

vi.mock('../api/base', () => ({ API_BASE: '/api' }));
vi.mock('../api/households', () => ({
  createHousehold: vi.fn(),
  getHouseholdEvents: vi.fn(),
  getHouseholds: vi.fn(),
  getSortPile: vi.fn(),
  removeClaim: vi.fn(),
  removeHouseholdEvent: vi.fn(),
  updateSortStartDate: vi.fn(),
}));
vi.mock('../api/sharedHouseholds', () => ({
  acceptCombine: vi.fn(),
  dismissSharedClaim: vi.fn(),
  getClaimSuggestions: vi.fn(),
  getCombinedRegister: vi.fn(),
  getSharing: vi.fn(),
  saveSharedNote: vi.fn(),
}));
vi.mock('../api/accounts', () => ({
  createAccount: vi.fn(),
  getAccounts: vi.fn(),
  saveImportSettings: vi.fn(),
}));
vi.mock('../api/transactions', () => ({
  importConfirm: vi.fn(),
  importPreview: vi.fn(),
}));
vi.mock('../api/server', () => ({
  getAuthStatus: vi.fn(),
}));
vi.mock('../components/ui/Modal', () => ({
  Modal: () => null,
}));

beforeEach(() => {
  useCurrencyStore.getState().setBudgetCurrency('AUD');
});
afterEach(() => {
  useCurrencyStore.getState().setBudgetCurrency(null);
});

describe('HouseholdSimplePage', () => {
  it('shows the first 100 Recent entries and a Show older button for the rest', () => {
    const qc = new QueryClient();
    qc.setQueryData(['auth-status'], { authenticated: true, person: { id: 'u1', name: 'Alex' } });
    qc.setQueryData(
      ['households'],
      [
        {
          id: 'g1',
          name: 'Home with Tristan',
          currency: 'AUD',
          accountId: null,
          poolAccountIds: [],
          defaultSplit: null,
          people: [
            { id: 'me', name: 'Alex', isSelf: 1 },
            { id: 'partner', name: 'Tristan', isSelf: 0 },
          ],
        },
      ],
    );
    qc.setQueryData(['shared-households'], {
      links: [
        {
          id: 'l1',
          status: 'active',
          role: 'invitee',
          groupId: 'g1',
          partnerGroupName: 'Home with Alex',
          partnerPersonId: 'partner',
          partner: { id: 'u2', name: 'Tristan' },
        },
      ],
      people: [],
    });
    qc.setQueryData(['shared-households', 'l1', 'register'], {
      currency: 'AUD',
      people: [
        { key: 'me', name: 'Alex', isMe: true, balance: 0 },
        { key: 'partner', name: 'Tristan', isMe: false, balance: 0 },
      ],
      entries: Array.from({ length: 105 }, (_, i) => ({
        key: `e-${i}`,
        eventId: `ev-${i}`,
        ownerId: 'u1',
        mine: true,
        kind: 'expense',
        date: '2026-11-29',
        description: `Item ${i + 1}`,
        amount: 1000,
        payer: 'me',
        recipient: null,
        shares: [],
        merchant: null,
        claim: null,
        note: null,
      })),
      direct: [],
      settlements: [],
      staleClaims: [],
      activity: [],
    });
    qc.setQueryData(sortPileKey('g1'), {
      items: [],
      sortStartDate: '2026-11-01',
      sortEarlierOffered: true,
      hasEarlierPayments: false,
    });
    qc.setQueryData(['shared-households', 'l1', 'claim-suggestions'], []);
    qc.setQueryData(['accounts'], []);

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(QueryClientProvider, { client: qc }, createElement(HouseholdSimplePage)),
      ),
    );
    expect(html.match(/<li>/g)?.length).toBe(100);
    expect(html).toContain('Show older (5)');
    expect(html).not.toContain('Item 101');
  });
});
