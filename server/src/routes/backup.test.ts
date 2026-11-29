import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import express from 'express';
import type { AddressInfo } from 'net';
import type { Server } from 'http';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  householdClaimDismissals,
  householdEntryClaims,
  householdGroups,
  transactions,
} from '../db/schema.js';
import { errorHandler } from '../middleware/security.js';
import { BACKUP_TABLES } from '../services/backupService.js';
import { getBudgetSettings, updateBudgetSettings } from '../services/mainAmountService.js';
import { accountsRouter } from './accounts.js';
import { dashboardsRouter } from './dashboards.js';
import { exportRouter } from './export.js';
import { goalsRouter } from './goals.js';
import { schedulesRouter } from './schedules.js';
import { transactionsRouter } from './transactions.js';

let server: Server;
let base: string;

beforeAll(async () => {
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  const app = express();
  app.use((req, res, next) =>
    req.path === '/api/export/restore' ? next() : express.json()(req, res, next),
  );
  app.use('/api/accounts', accountsRouter);
  app.use('/api/dashboards', dashboardsRouter);
  app.use('/api/export', exportRouter);
  app.use('/api/goals', goalsRouter);
  app.use('/api/schedules', schedulesRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use(errorHandler);
  server = await new Promise<Server>((r) => {
    const s = app.listen(0, '127.0.0.1', () => r(s));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});
afterAll(() => server.close());

const send = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
};

const backup = async () => {
  const { body } = await send('GET', '/export/backup');
  delete body.exportedAt;
  return body;
};

describe('backup and restore', () => {
  it('backs up every table', async () => {
    const data = await backup();
    expect(data).toMatchObject({ format: 'flybudget-backup', version: 35 });
    for (const table of BACKUP_TABLES) expect(Array.isArray(data[table])).toBe(true);
  });

  it('restores exactly what was backed up (property-based)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            amount: fc.integer({ min: -100_000, max: 100_000 }).filter((a) => a !== 0),
            day: fc.integer({ min: 1, max: 28 }),
            split: fc.boolean(),
          }),
          { maxLength: 8 },
        ),
        async (entries) => {
          const { body: account } = await send('POST', '/accounts', {
            name: 'Checking',
            type: 'checking',
            startingBalance: 1000,
          });
          for (const e of entries) {
            const date = `2025-04-${String(e.day).padStart(2, '0')}`;
            await send('POST', '/transactions', {
              accountId: account.id,
              date,
              amount: e.amount,
              payeeName: 'Shop',
              ...(e.split ? { splits: [{ categoryId: null, amount: e.amount }] } : {}),
            });
          }
          await send('POST', '/schedules', {
            name: 'Rent',
            amount: -100_000,
            recurrenceType: 'monthly',
            startDate: '2025-01-01',
            accountId: account.id,
          });
          await send('POST', '/goals', {
            name: 'Trip',
            targetAmount: 50_000,
            accountId: account.id,
          });
          await send('GET', '/dashboards');

          const before = await backup();
          // Change things, then restore
          await send('POST', '/accounts', { name: 'Extra', type: 'savings' });
          await send('DELETE', `/transactions/${before.transactions[0]?.id ?? 'none'}`);
          const restore = await send('POST', '/export/restore', before);
          expect(restore.status).toBe(200);
          expect(await backup()).toEqual(before);
        },
      ),
      { numRuns: 10 },
    );
  });

  it.each([
    ['not a backup', { hello: 'world' }],
    ['a newer version', { format: 'flybudget-backup', version: 99 }],
    ['a table that is not a list', { format: 'flybudget-backup', version: 2, accounts: {} }],
    [
      'a wrongly typed column',
      {
        format: 'flybudget-backup',
        version: 2,
        accounts: [{ id: 'a', name: 'A', type: 'checking', startingBalance: 'lots' }],
      },
    ],
    [
      'a row pointing at a missing account',
      {
        format: 'flybudget-backup',
        version: 2,
        transactions: [{ id: 't', accountId: 'missing', date: '2025-01-01', amount: 5 }],
      },
    ],
  ])('rejects %s and changes nothing', async (_label, file) => {
    const before = await backup();
    const res = await send('POST', '/export/restore', file);
    expect(res.status).toBe(400);
    expect(await backup()).toEqual(before);
  });

  it('keeps which file import added each row (SEC-01), and restores a backup from before that', async () => {
    const { body: account } = await send('POST', '/accounts', {
      name: 'Imported',
      type: 'checking',
      startingBalance: 0,
    });
    const imported = await send('POST', '/transactions/import/confirm', {
      accountId: account.id,
      fileName: 'statement.csv',
      rows: [{ date: '2026-10-01', amount: -500, payeeName: 'Cafe', importedId: 'backup-1' }],
    });
    const before = await backup();
    expect(before.importBatches).toEqual([
      expect.objectContaining({ id: imported.body.importBatchId, fileName: 'statement.csv' }),
    ]);
    expect(before.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          importedId: 'backup-1',
          importBatchId: imported.body.importBatchId,
        }),
      ]),
    );
    expect((await send('POST', '/export/restore', before)).status).toBe(200);
    expect(await backup()).toEqual(before);

    // A backup made before import history has neither the table nor the column
    const old = structuredClone(before);
    delete old.importBatches;
    for (const t of old.transactions) delete t.importBatchId;
    expect((await send('POST', '/export/restore', old)).status).toBe(200);
    const after = await backup();
    expect(after.importBatches).toEqual([]);
    expect(after.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ importedId: 'backup-1', importBatchId: null }),
      ]),
    );
  });

  it('keeps whether reminders go through the gateway (D2b), and restores a backup from before it', async () => {
    updateBudgetSettings({ remindersViaGateway: 1 });
    const before = await backup();
    expect(before.budgetSettings).toEqual([expect.objectContaining({ remindersViaGateway: 1 })]);
    updateBudgetSettings({ remindersViaGateway: 0 });
    expect((await send('POST', '/export/restore', before)).status).toBe(200);
    expect(getBudgetSettings().remindersViaGateway).toBe(1);
    // A backup from before the setting has no such field: reminders stay off
    const old = structuredClone(before);
    delete old.budgetSettings[0].remindersViaGateway;
    expect((await send('POST', '/export/restore', old)).status).toBe(200);
    expect(getBudgetSettings().remindersViaGateway).toBe(0);
  });

  it('keeps household simple mode and partner claims (format 35), and restores a backup from before them', async () => {
    const { body: account } = await send('POST', '/accounts', {
      name: 'Mock ING',
      type: 'checking',
      startingBalance: 0,
    });
    const { body: payment } = await send('POST', '/transactions', {
      accountId: account.id,
      date: '2026-11-24',
      amount: -9000,
      payeeName: 'Mock grocer',
    });
    updateBudgetSettings({ householdOnly: 1 });
    db.insert(householdGroups)
      .values({ id: 'g-simple', name: 'Home', currency: 'AUD', sortStartDate: '2026-11-26' })
      .run();
    db.update(transactions)
      .set({ householdSortDismissed: 1 })
      .where(eq(transactions.id, payment.id))
      .run();
    db.insert(householdEntryClaims)
      .values({
        id: 'claim-1',
        groupId: 'g-simple',
        ownerId: 'T',
        ownerEventId: 'e1',
        transactionId: payment.id,
        claimedAt: '2026-11-26T01:00:00.000Z',
        ownerAmount: 9000,
        ownerDate: '2026-11-24',
      })
      .run();
    db.insert(householdClaimDismissals)
      .values({
        groupId: 'g-simple',
        ownerId: 'T',
        ownerEventId: 'e2',
        dismissedAt: '2026-11-26T02:00:00.000Z',
      })
      .run();

    const before = await backup();
    expect(before.version).toBe(35);
    expect(before.householdEntryClaims).toHaveLength(1);
    expect(before.householdClaimDismissals).toHaveLength(1);

    updateBudgetSettings({ householdOnly: 0 });
    db.delete(householdEntryClaims).run();
    expect((await send('POST', '/export/restore', before)).status).toBe(200);
    const after = await backup();
    expect(after).toEqual(before);
    expect(getBudgetSettings().householdOnly).toBe(1);

    // A backup from before format 35 has neither the tables nor the columns
    const old = structuredClone(before);
    old.version = 34;
    delete old.householdEntryClaims;
    delete old.householdClaimDismissals;
    for (const s of old.budgetSettings) delete s.householdOnly;
    for (const g of old.householdGroups) {
      delete g.sortStartDate;
      delete g.sortEarlierOffered;
    }
    for (const t of old.transactions) delete t.householdSortDismissed;
    expect((await send('POST', '/export/restore', old)).status).toBe(200);
    const restored = await backup();
    expect(getBudgetSettings().householdOnly).toBeNull();
    expect(restored.householdEntryClaims).toEqual([]);
    expect(restored.householdClaimDismissals).toEqual([]);
    expect(restored.transactions.find((t: { id: string }) => t.id === payment.id)).toMatchObject({
      householdSortDismissed: 0,
    });
    expect(restored.householdGroups.find((g: { id: string }) => g.id === 'g-simple')).toMatchObject(
      { sortStartDate: null, sortEarlierOffered: 0 },
    );

    // Clean up so later tests see no household rows
    db.delete(householdGroups).where(eq(householdGroups.id, 'g-simple')).run();
    updateBudgetSettings({ householdOnly: null });
  });

  it('refuses a claim on a payment the backup does not have', async () => {
    const data = await backup();
    data.householdGroups = [{ id: 'g-x', name: 'X', currency: 'AUD' }];
    data.householdEntryClaims = [
      {
        id: 'c-x',
        groupId: 'g-x',
        ownerId: 'T',
        ownerEventId: 'e1',
        transactionId: 'missing',
        claimedAt: '2026-11-26T00:00:00.000Z',
        ownerAmount: 100,
        ownerDate: '2026-11-24',
      },
    ];
    expect((await send('POST', '/export/restore', data)).status).toBe(400);
  });

  it('accepts backups made before the format was versioned', async () => {
    const res = await send('POST', '/export/restore', {
      exportedAt: '2025-01-01T00:00:00.000Z',
      accounts: [{ id: 'old', name: 'Old', type: 'checking', startingBalance: 5 }],
      categoryGroups: [],
      categories: [],
      payees: [],
      transactions: [],
      budgetMonths: [],
      rules: [],
    });
    expect(res.status).toBe(200);
    const { body } = await send('GET', '/accounts');
    expect(body.map((a: { id: string }) => a.id)).toEqual(['old']);
  });

  it('restores a backup that still names the legacy recurring items (migration 0078)', async () => {
    const res = await send('POST', '/export/restore', {
      format: 'flybudget-backup',
      version: 2,
      accounts: [{ id: 'old', name: 'Old', type: 'checking', startingBalance: 0 }],
      recurringTransactions: [{ id: 'r', title: 'Rent', amount: -50000, frequency: 'monthly' }],
      transactions: [
        {
          id: 't',
          accountId: 'old',
          date: '2026-01-01',
          amount: -50000,
          payeeName: 'Landlord',
          recurringTransactionId: 'r',
        },
      ],
    });
    expect(res.status).toBe(200);
    const data = await backup();
    expect(data.recurringTransactions).toBeUndefined();
    expect(data.transactions).toEqual([
      expect.objectContaining({ id: 't', amount: -50000, scheduleId: null }),
    ]);
    expect(data.transactions[0]).not.toHaveProperty('recurringTransactionId');
  });
});
