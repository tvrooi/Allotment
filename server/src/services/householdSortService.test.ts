import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db } from '../db/index.js';
import { accounts, householdEntryClaims, transactions } from '../db/schema.js';
import { householdsRouter } from '../routes/households.js';
import { sharePayments } from './householdService.js';
import {
  getSortPile,
  SortError,
  setSortDismissed,
  updateSortStartDate,
} from './householdSortService.js';
import { updateBudgetSettings } from './mainAmountService.js';

// The household sorting pile (docs/HOUSEHOLDS.md, simple mode): money out from the sorting
// start date on, not yet shared, claimed or set aside. Mock data only.

let server: Server;
let base: string;
let groupId: string;
const ids: Record<string, string> = {};

beforeAll(async () => {
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  updateBudgetSettings({ currency: 'AUD' });
  db.insert(accounts)
    .values([
      { id: 'ing', name: 'Mock ING', type: 'checking' },
      { id: 'savings', name: 'Mock savings', type: 'savings' },
      { id: 'pool', name: 'Mock joint', type: 'checking' },
    ])
    .run();
  const app = express();
  app.use(express.json());
  app.use('/api/households', householdsRouter);
  server = await new Promise<Server>((r) => {
    const s = app.listen(0, '127.0.0.1', () => r(s));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/households`;
  const made = await send('POST', '', {
    name: 'Home with Tristan',
    currency: 'AUD',
    accountId: 'pool',
    people: ['Edward', 'Tristan'],
    selfIndex: 0,
    sortStartDate: '2026-11-20',
  });
  expect(made.status).toBe(201);
  groupId = made.body.group.id;
  expect(made.body.group.sortStartDate).toBe('2026-11-20');

  const tx = (key: string, amount: number, date: string, extra = {}) => {
    ids[key] = `tx-${key}`;
    db.insert(transactions)
      .values({
        id: ids[key],
        accountId: 'ing',
        payeeName: key.toUpperCase(),
        amount,
        date,
        ...extra,
      })
      .run();
  };
  tx('a', -9000, '2026-11-24');
  tx('b', -2500, '2026-11-20');
  tx('c', -1500, '2026-11-19');
  tx('d', 5000, '2026-11-22');
  tx('e', -3000, '2026-11-23', { transferTransactionId: 'other-leg' });
  tx('f', -4000, '2026-11-23', { isParent: 1 });
  tx('g', -6000, '2026-11-23', { accountId: 'pool' });
  tx('h', -1200, '2026-11-22');
  tx('i', -3500, '2026-11-22');
  expect(sharePayments(groupId, [ids.h], { source: 'manual' })[0].ok).toBe(true);
  db.insert(householdEntryClaims)
    .values({
      id: 'claim-i',
      groupId,
      ownerId: 'T',
      ownerEventId: 'e1',
      transactionId: ids.i,
      claimedAt: '2026-11-25T00:00:00.000Z',
      ownerAmount: 3500,
      ownerDate: '2026-11-22',
    })
    .run();
});
afterAll(() => server.close());

async function send(method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

describe('the sorting pile', () => {
  it('holds money out from the start date, newest first, and nothing spoken for', () => {
    const pile = getSortPile(groupId);
    expect(pile.items.map((i) => [i.id, i.amount])).toEqual([
      [ids.a, 9000],
      [ids.b, 2500],
    ]);
    expect(pile).toMatchObject({
      sortStartDate: '2026-11-20',
      sortEarlierOffered: false,
      hasEarlierPayments: true,
    });
  });

  it('moves the start date earlier once offered', () => {
    expect(
      updateSortStartDate(groupId, { sortStartDate: '2026-11-15', markOffered: true }),
    ).toEqual({ sortStartDate: '2026-11-15', sortEarlierOffered: true });
    const pile = getSortPile(groupId);
    expect(pile.items.map((i) => i.id)).toEqual([ids.a, ids.b, ids.c]);
    expect(pile).toMatchObject({ sortEarlierOffered: true, hasEarlierPayments: false });
  });

  it('sets a payment aside as not shared, and puts it back', () => {
    expect(setSortDismissed(groupId, ids.a, true)).toEqual({
      transactionId: ids.a,
      dismissed: true,
    });
    expect(getSortPile(groupId).items.map((i) => i.id)).not.toContain(ids.a);
    expect(getSortPile(groupId, { dismissed: true }).items.map((i) => i.id)).toEqual([ids.a]);
    setSortDismissed(groupId, ids.a, false);
    expect(getSortPile(groupId).items.map((i) => i.id)).toContain(ids.a);
    expect(getSortPile(groupId, { dismissed: true }).items).toEqual([]);
  });

  it('refuses an impossible date or an unknown payment', () => {
    expect(() => updateSortStartDate(groupId, { sortStartDate: '2026-02-30' })).toThrow(SortError);
    expect(() => setSortDismissed(groupId, 'nope', true)).toThrow(
      expect.objectContaining({ status: 404 }),
    );
    expect(() => getSortPile('nope')).toThrow(expect.objectContaining({ status: 404 }));
  });

  it('answers through /api/households', async () => {
    expect((await send('GET', `/${groupId}/sort-pile`)).body.items).toHaveLength(3);
    expect(
      (
        await send('POST', `/${groupId}/sort-pile/dismiss`, {
          transactionId: ids.b,
          dismissed: true,
        })
      ).body,
    ).toEqual({ transactionId: ids.b, dismissed: true });
    expect((await send('GET', `/${groupId}/sort-pile?dismissed=1`)).body.items).toHaveLength(1);
    expect(
      (await send('PUT', `/${groupId}/sort-pile/start-date`, { sortStartDate: '2026-11-21' })).body,
    ).toEqual({ sortStartDate: '2026-11-21', sortEarlierOffered: true });
    expect(
      (await send('PUT', `/${groupId}/sort-pile/start-date`, { sortStartDate: '2026-02-30' }))
        .status,
    ).toBe(400);
    expect(
      (
        await send('POST', `/${groupId}/sort-pile/dismiss`, {
          transactionId: 'nope',
          dismissed: true,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await send('POST', '', {
          name: 'Bad',
          currency: 'AUD',
          people: ['A', 'B'],
          selfIndex: 0,
          sortStartDate: '2026-13-01',
        })
      ).status,
    ).toBe(400);
  });
});
