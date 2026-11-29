import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db } from '../db/index.js';
import {
  accounts,
  householdEntryClaims,
  householdGroups,
  householdPeople,
  plaidAccountMappings,
  plaidItems,
  transactions,
} from '../db/schema.js';
import { createClaim, listClaims } from './householdClaimService.js';
import { updateBudgetSettings } from './mainAmountService.js';

const mockSyncTransactions = vi.fn();

vi.mock('./plaidService.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./plaidService.js')>();
  return {
    ...actual,
    syncTransactions: (...args: unknown[]) => mockSyncTransactions(...args),
  };
});

const { syncPlaidItem } = await import('./plaidSyncService.js');

const GROUP_ID = 'g-plaid';

beforeAll(() => {
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  updateBudgetSettings({ currency: 'AUD' });
  db.insert(accounts).values({ id: 'checking', name: 'Mock everyday', type: 'checking' }).run();
  db.insert(householdGroups).values({ id: GROUP_ID, name: 'Home', currency: 'AUD' }).run();
  db.insert(householdPeople)
    .values([
      { id: 'p-self', groupId: GROUP_ID, name: 'Alex', isSelf: 1 },
      { id: 'p-other', groupId: GROUP_ID, name: 'Tristan', isSelf: 0 },
    ])
    .run();
  db.insert(plaidItems)
    .values({
      id: 'item-1',
      plaidItemId: 'plaid-item-1',
      institutionId: 'ins_mock',
      accessToken: 'mock-token',
      institutionName: 'Mock Bank',
    })
    .run();
  db.insert(plaidAccountMappings)
    .values({
      id: 'map-1',
      plaidItemId: 'item-1',
      plaidAccountId: 'plaid-acc-1',
      plaidAccountName: 'Everyday',
      plaidAccountType: 'depository',
      accountId: 'checking',
      currency: 'AUD',
      isEnabled: 1,
    })
    .run();
});

beforeEach(() => {
  mockSyncTransactions.mockReset();
  db.delete(householdEntryClaims).run();
  db.delete(transactions).run();
});

describe('syncPlaidItem with claimed household payments', () => {
  it('does not overwrite amount or date on a claimed payment while updating unclaimed rows', async () => {
    db.insert(transactions)
      .values([
        {
          id: 'tx-claimed',
          accountId: 'checking',
          date: '2026-10-05',
          amount: -9000,
          payeeName: 'WOOLWORTHS',
          importedPayee: 'WOOLWORTHS',
          importedId: 'plaid:p1',
          reconciled: 0,
        },
        {
          id: 'tx-unclaimed',
          accountId: 'checking',
          date: '2026-10-05',
          amount: -5000,
          payeeName: 'COLES',
          importedPayee: 'COLES',
          importedId: 'plaid:p2',
          reconciled: 0,
        },
      ])
      .run();

    createClaim(
      GROUP_ID,
      {
        ownerId: 'T',
        ownerEventId: 'e1',
        transactionId: 'tx-claimed',
        expectedAmount: 9000,
        expectedDate: '2026-10-05',
        expectedDirection: 'out',
      },
      'A',
    );

    mockSyncTransactions.mockResolvedValue({
      added: [],
      modified: [
        {
          transactionId: 'p1',
          accountId: 'plaid-acc-1',
          amount: 95,
          date: '2026-10-06',
          name: 'WOOLWORTHS UPDATED',
          merchantName: 'Woolworths',
          currency: 'AUD',
        },
        {
          transactionId: 'p2',
          accountId: 'plaid-acc-1',
          amount: 55,
          date: '2026-10-06',
          name: 'COLES UPDATED',
          merchantName: 'Coles',
          currency: 'AUD',
        },
      ],
      removed: [],
      nextCursor: 'cursor-2',
      accountBalances: [],
    });

    const result = await syncPlaidItem('item-1');
    expect(result.errors).toEqual([]);
    expect(result.modified).toBe(1);

    const claimedRow = db
      .select()
      .from(transactions)
      .where(eq(transactions.id, 'tx-claimed'))
      .get()!;
    expect(claimedRow.amount).toBe(-9000);
    expect(claimedRow.date).toBe('2026-10-05');
    expect(listClaims(GROUP_ID).claims).toHaveLength(1);

    const unclaimedRow = db
      .select()
      .from(transactions)
      .where(eq(transactions.id, 'tx-unclaimed'))
      .get()!;
    expect(unclaimedRow.amount).toBe(-5500);
    expect(unclaimedRow.date).toBe('2026-10-06');
  });

  it('removes the claim when Plaid removes an unreconciled claimed payment', async () => {
    db.insert(transactions)
      .values({
        id: 'tx-removed',
        accountId: 'checking',
        date: '2026-10-05',
        amount: -9000,
        payeeName: 'WOOLWORTHS',
        importedPayee: 'WOOLWORTHS',
        importedId: 'plaid:p3',
        reconciled: 0,
      })
      .run();

    createClaim(
      GROUP_ID,
      {
        ownerId: 'T',
        ownerEventId: 'e3',
        transactionId: 'tx-removed',
        expectedAmount: 9000,
        expectedDate: '2026-10-05',
        expectedDirection: 'out',
      },
      'A',
    );

    mockSyncTransactions.mockResolvedValue({
      added: [],
      modified: [],
      removed: [{ transactionId: 'p3' }],
      nextCursor: 'cursor-3',
      accountBalances: [],
    });

    const result = await syncPlaidItem('item-1');
    expect(result.removed).toBe(1);
    expect(
      db.select().from(transactions).where(eq(transactions.id, 'tx-removed')).get(),
    ).toBeUndefined();
    expect(listClaims(GROUP_ID).claims).toEqual([]);
  });
});
