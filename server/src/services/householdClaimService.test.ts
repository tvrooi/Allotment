import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import express from 'express';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db } from '../db/index.js';
import {
  accounts,
  householdClaimDismissals,
  householdEntryClaims,
  householdEvents,
  householdPeople,
  householdShares,
  importBatches,
  rules,
  transactions,
} from '../db/schema.js';
import { householdsRouter } from '../routes/households.js';
import { transactionsRouter } from '../routes/transactions.js';
import { errorHandler } from '../middleware/security.js';
import {
  ClaimError,
  createClaim,
  dismissClaimSuggestion,
  listClaims,
  removeClaim,
  suggestClaimMatches,
  type RemoteClaimTarget,
} from './householdClaimService.js';
import { recordEvent, repaymentSuggestions, sharePayments } from './householdService.js';
import { updateBudgetSettings } from './mainAmountService.js';
import { splitTransaction } from './transactionEdits.js';
import { linkTransfer, listTransferSuggestions } from './transferService.js';
import { planRules } from './ruleService.js';
import { undoImportBatch } from './importBatches.js';
import { addDaysIso, daysBetweenIso } from '../utils/date.js';

// Partner links (docs/HOUSEHOLD-PARTNER-LINKS.md, option B): this budget's person claims their
// own bank payment for an entry the other person recorded. Edward's budget; Tristan ('T') is the
// other side. Mock data only.

const SELF = 'E';
const OTHER = 'T';
let server: Server;
let base: string;
let groupId: string;
let partnerPersonId: string;

beforeAll(async () => {
  migrate(db, { migrationsFolder: 'src/db/migrations' });
  updateBudgetSettings({ currency: 'AUD' });
  db.insert(accounts)
    .values([
      { id: 'mine', name: 'Mock everyday', type: 'checking' },
      { id: 'savings', name: 'Mock savings', type: 'savings' },
      { id: 'usd', name: 'Mock USD', type: 'checking', currency: 'USD' },
      { id: 'pool', name: 'Mock joint', type: 'checking' },
    ])
    .run();
  const app = express();
  app.use(express.json());
  app.use('/api/households', householdsRouter);
  app.use(
    '/api/internal/households',
    (_req, res, next) => {
      res.locals.gatewayInternal = true;
      next();
    },
    householdsRouter,
  );
  app.use('/api/transactions', transactionsRouter);
  app.use(errorHandler);
  server = await new Promise<Server>((r) => {
    const s = app.listen(0, '127.0.0.1', () => r(s));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const made = await send('POST', '/households', {
    name: 'Home with Tristan',
    currency: 'AUD',
    accountId: 'pool',
    people: ['Edward', 'Tristan'],
    selfIndex: 0,
  });
  expect(made.status).toBe(201);
  groupId = made.body.group.id;
  partnerPersonId = made.body.people.find((p: { isSelf: number }) => !p.isSelf).id;
});
afterAll(() => server.close());

beforeEach(() => {
  db.delete(householdEntryClaims).run();
  db.delete(householdClaimDismissals).run();
  db.delete(householdShares).run();
  db.delete(householdEvents).run();
  db.delete(rules).run();
  db.delete(transactions).run();
});

async function send(method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

let n = 0;
function tx(
  amount: number,
  date: string,
  extra: Partial<typeof transactions.$inferInsert> = {},
): string {
  const id = extra.id ?? `t${++n}`;
  db.insert(transactions)
    .values({ accountId: 'mine', payeeName: 'WOOLWORTHS 1234', ...extra, id, amount, date })
    .run();
  return id;
}

const claimInput = (transactionId: string, over: Record<string, unknown> = {}) => ({
  ownerId: OTHER,
  ownerEventId: 'e1',
  transactionId,
  expectedAmount: 9000,
  expectedDate: '2026-10-05',
  expectedDirection: 'out' as const,
  ...over,
});

function refused(fn: () => unknown, status: number) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ClaimError);
    expect((e as ClaimError).status).toBe(status);
    return;
  }
  throw new Error('Expected a refusal');
}

describe('claiming', () => {
  it('links a matching personal payment within 3 days, lists it and removes it', () => {
    for (const offset of [-3, 0, 3]) {
      db.delete(householdEntryClaims).run();
      const id = tx(-9000, addDaysIso('2026-10-05', offset));
      const claim = createClaim(groupId, claimInput(id), SELF);
      expect(claim).toMatchObject({
        groupId,
        ownerId: OTHER,
        ownerEventId: 'e1',
        transactionId: id,
        ownerAmount: 9000,
        ownerDate: '2026-10-05',
      });
      expect(listClaims(groupId).claims.map((c) => c.id)).toEqual([claim.id]);
      removeClaim(groupId, claim.id);
      expect(listClaims(groupId).claims).toEqual([]);
    }
  });

  it('matches money in for a repayment the other side paid this person', () => {
    const id = tx(4210, '2026-10-05');
    expect(
      createClaim(groupId, claimInput(id, { expectedAmount: 4210, expectedDirection: 'in' }), SELF),
    ).toMatchObject({ transactionId: id });
  });

  it('refuses everything the partner-links design refuses', () => {
    const ok = tx(-9000, '2026-10-05');
    // The entry's owner can never claim on the other person's behalf
    refused(() => createClaim(groupId, claimInput(ok, { ownerId: SELF }), SELF), 403);
    // Already linked to a household entry here
    const shared = tx(-9000, '2026-10-05');
    expect(sharePayments(groupId, [shared], { source: 'manual' })[0].ok).toBe(true);
    refused(() => createClaim(groupId, claimInput(shared), SELF), 409);
    // Already claimed for another entry, and that entry already claimed
    createClaim(groupId, claimInput(ok), SELF);
    refused(() => createClaim(groupId, claimInput(ok, { ownerEventId: 'e2' }), SELF), 409);
    const second = tx(-9000, '2026-10-05');
    refused(() => createClaim(groupId, claimInput(second), SELF), 409);
    // Amount, direction and date
    const cents = tx(-8999, '2026-10-05');
    refused(() => createClaim(groupId, claimInput(cents, { ownerEventId: 'e3' }), SELF), 400);
    const credit = tx(9000, '2026-10-05');
    refused(() => createClaim(groupId, claimInput(credit, { ownerEventId: 'e3' }), SELF), 400);
    const debit = tx(-9000, '2026-10-05');
    refused(
      () =>
        createClaim(
          groupId,
          claimInput(debit, { ownerEventId: 'e3', expectedDirection: 'in' }),
          SELF,
        ),
      400,
    );
    const late = tx(-9000, '2026-10-09');
    refused(() => createClaim(groupId, claimInput(late, { ownerEventId: 'e3' }), SELF), 400);
    // A household account, another currency
    const pool = tx(-9000, '2026-10-05', { accountId: 'pool' });
    refused(() => createClaim(groupId, claimInput(pool, { ownerEventId: 'e3' }), SELF), 400);
    const usd = tx(-9000, '2026-10-05', { accountId: 'usd' });
    refused(() => createClaim(groupId, claimInput(usd, { ownerEventId: 'e3' }), SELF), 400);
    // Transfers, splits and balance corrections
    const leg = tx(-9000, '2026-10-05', { transferTransactionId: 'x' });
    const parent = tx(-9000, '2026-10-05', { isParent: 1 });
    const child = tx(-9000, '2026-10-05', { parentTransactionId: parent });
    const adjustment = tx(-9000, '2026-10-05', { isAdjustment: 1 });
    for (const id of [leg, parent, child, adjustment])
      refused(() => createClaim(groupId, claimInput(id, { ownerEventId: 'e3' }), SELF), 400);
    // Unknown payment or household
    refused(() => createClaim(groupId, claimInput('nope', { ownerEventId: 'e3' }), SELF), 404);
    refused(() => createClaim('nope', claimInput(debit, { ownerEventId: 'e3' }), SELF), 404);
  });
});

const entry = (over: Partial<RemoteClaimTarget> = {}): RemoteClaimTarget => ({
  ownerId: OTHER,
  eventId: 'e1',
  kind: 'expense',
  date: '2026-10-05',
  amount: 9000,
  description: 'Woolworths groceries',
  direction: 'out',
  ...over,
});

describe('suggestions', () => {
  it('offers the nearest matching payment, and "Not mine" hides the entry until claimed', () => {
    const far = tx(-9000, '2026-10-07');
    const near = tx(-9000, '2026-10-05');
    tx(-9000, '2026-10-05', { accountId: 'pool' });
    expect(suggestClaimMatches(groupId, [entry()])).toEqual([
      expect.objectContaining({
        ownerId: OTHER,
        ownerEventId: 'e1',
        match: expect.objectContaining({ transactionId: near, date: '2026-10-05', amount: -9000 }),
      }),
    ]);
    dismissClaimSuggestion(groupId, OTHER, 'e1');
    expect(suggestClaimMatches(groupId, [entry()])).toEqual([]);
    expect(listClaims(groupId).dismissed).toEqual([{ ownerId: OTHER, ownerEventId: 'e1' }]);
    // Claiming it anyway clears the "Not mine"
    createClaim(groupId, claimInput(far), SELF);
    expect(listClaims(groupId).dismissed).toEqual([]);
    // A claimed entry is no longer suggested
    expect(suggestClaimMatches(groupId, [entry()])).toEqual([]);
  });

  it('lists an entry with no matching payment, so it can still be seen', () => {
    expect(suggestClaimMatches(groupId, [entry()])).toEqual([
      expect.objectContaining({ ownerEventId: 'e1', match: null }),
    ]);
  });

  it('refuses a contradicting payee and picks a compatible merchant within 3 days', () => {
    tx(-9000, '2026-10-05', { payeeName: 'NETFLIX' });
    const woolies = tx(-9000, '2026-10-06', { payeeName: 'WOOLWORTHS 1234' });
    expect(suggestClaimMatches(groupId, [entry({ description: 'WOOLWORTHS' })])).toEqual([
      expect.objectContaining({
        ownerEventId: 'e1',
        match: expect.objectContaining({ transactionId: woolies, date: '2026-10-06' }),
      }),
    ]);
    // With only a contradicting merchant on the same day, offers nothing
    db.delete(transactions).where(eq(transactions.id, woolies)).run();
    expect(suggestClaimMatches(groupId, [entry({ description: 'WOOLWORTHS' })])).toEqual([
      expect.objectContaining({ ownerEventId: 'e1', match: null }),
    ]);
  });

  it('pairs each payment at most once, exactly, within 3 days (property-based)', () => {
    const day = fc.integer({ min: 0, max: 20 }).map((d) => addDaysIso('2026-10-01', d));
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            kind: fc.constantFrom('expense' as const, 'settlement' as const),
            date: day,
            amount: fc.constantFrom(1000, 2500, 9000),
            direction: fc.constantFrom('out' as const, 'in' as const),
            description: fc.constantFrom('WOOLWORTHS', 'COLES', 'CAFE', ''),
          }),
          { maxLength: 8 },
        ),
        fc.array(
          fc.record({
            date: day,
            amount: fc.constantFrom(-1000, -2500, -9000, 1000, 2500, 9000),
            payee: fc.constantFrom('WOOLWORTHS', 'COLES', 'CAFE'),
          }),
          { maxLength: 10 },
        ),
        (remote, payments) => {
          db.delete(transactions).run();
          for (const p of payments) tx(p.amount, p.date, { payeeName: p.payee });
          const entries = remote.map((r, i) =>
            entry({
              ...r,
              eventId: `p${i}`,
              direction: r.kind === 'expense' ? 'out' : r.direction,
            }),
          );
          const suggestions = suggestClaimMatches(groupId, entries);
          const matched = suggestions.flatMap((s) => (s.match ? [s.match.transactionId] : []));
          expect(new Set(matched).size).toBe(matched.length);
          for (const s of suggestions) {
            if (!s.match) continue;
            const row = db
              .select()
              .from(transactions)
              .where(eq(transactions.id, s.match.transactionId))
              .get()!;
            expect(row.amount).toBe(s.direction === 'out' ? -s.amount : s.amount);
            expect(Math.abs(daysBetweenIso(s.date, row.date))).toBeLessThanOrEqual(3);
          }
        },
      ),
      { numRuns: 40 },
    );
  });

  it('always takes the nearest day between equal payments (property-based)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }), fc.boolean(), (d, nearFirst) => {
        db.delete(transactions).run();
        const date = addDaysIso('2026-10-01', d);
        const insert = (offset: number) =>
          tx(-9000, addDaysIso(date, offset), { payeeName: 'SHOP' });
        const [near] = nearFirst ? [insert(0), insert(2)] : [insert(2), insert(0)].reverse();
        const [s] = suggestClaimMatches(groupId, [entry({ date, description: 'SHOP' })]);
        expect(s.match?.transactionId).toBe(near);
      }),
      { numRuns: 25 },
    );
  });
});

describe('a claimed payment elsewhere in the app', () => {
  let claimed: string;
  let claimId: string;
  beforeEach(() => {
    claimed = tx(-9000, '2026-10-05');
    claimId = createClaim(groupId, claimInput(claimed), SELF).id;
  });

  it('cannot also be shared with the household', () => {
    const [result] = sharePayments(groupId, [claimed], { source: 'manual' });
    expect(result.ok).toBe(false);
  });

  it('keeps its amount, date and account, while its category, notes and payee can change', async () => {
    for (const body of [{ amount: -100 }, { date: '2026-10-06' }, { accountId: 'savings' }])
      expect((await send('PUT', `/transactions/${claimed}`, body)).status).toBe(409);
    expect(
      (await send('PUT', `/transactions/${claimed}`, { notes: 'mine', payeeName: 'Woolies' }))
        .status,
    ).toBe(200);
  });

  it('cannot be split or made a transfer', () => {
    expect(() =>
      splitTransaction(claimed, [
        { amount: -4500, categoryId: null, notes: null },
        { amount: -4500, categoryId: null, notes: null },
      ]),
    ).toThrow(expect.objectContaining({ status: 409 }));
    const other = tx(9000, '2026-10-05', { accountId: 'savings' });
    // Refused like a payment linked to a household entry (400)
    expect(() => linkTransfer(claimed, other)).toThrow(expect.objectContaining({ status: 400 }));
    expect(
      listTransferSuggestions().some((s) => s.outflow.id === claimed || s.inflow.id === claimed),
    ).toBe(false);
  });

  it('is never a repayment suggestion', () => {
    // Tristan paid $200 split equally: Edward owes him $100, so Edward's payments to Tristan are offered
    const self = db
      .select()
      .from(householdPeople)
      .all()
      .find((p) => p.isSelf)!.id;
    recordEvent(groupId, {
      kind: 'expense',
      date: '2026-10-01',
      description: 'Mock rent',
      amount: 20000,
      payerId: partnerPersonId,
      shares: [
        { personId: self, value: 1 },
        { personId: partnerPersonId, value: 1 },
      ],
    });
    db.update(transactions)
      .set({ payeeName: 'Transfer to Tristan' })
      .where(eq(transactions.id, claimed))
      .run();
    const open = tx(-9000, '2026-10-06', { payeeName: 'Transfer to Tristan' });
    const offered = repaymentSuggestions(groupId, '2026-10-10').map((s) => s.transactionId);
    expect(offered).toContain(open);
    expect(offered).not.toContain(claimed);
  });

  it('is skipped by a share rule', () => {
    db.insert(rules)
      .values({
        id: 'r-share',
        conditions: JSON.stringify([{ field: 'payee_name', op: 'contains', value: 'WOOLWORTHS' }]),
        actions: JSON.stringify([{ type: 'share_with_household', value: groupId }]),
      })
      .run();
    const unclaimed = tx(-3000, '2026-10-05');
    const plan = planRules({ ruleIds: ['r-share'], scope: 'all' });
    expect(plan.find((p) => p.transactionId === unclaimed)?.changes.share).toBe(groupId);
    expect(plan.find((p) => p.transactionId === claimed)?.changes.share).toBeUndefined();
  });

  it('is kept when its file import is undone', () => {
    db.insert(importBatches)
      .values({
        id: 'b1',
        accountId: 'mine',
        fileName: 'mock.csv',
        rowCount: 1,
      })
      .run();
    db.update(transactions)
      .set({ importBatchId: 'b1', importedId: 'csv-1' })
      .where(eq(transactions.id, claimed))
      .run();
    const result = undoImportBatch('b1');
    expect(result.removed.map((r) => r.importedId)).not.toContain('csv-1');
    expect(db.select().from(transactions).where(eq(transactions.id, claimed)).get()).toBeTruthy();
  });

  it('shows its claim in the register, and deleting it unlinks the entry again', async () => {
    const plain = tx(-500, '2026-10-05');
    const list = (await send('GET', '/transactions?limit=50')).body;
    const rows = Array.isArray(list) ? list : list.transactions;
    expect(rows.find((r: { id: string }) => r.id === claimed).householdClaim).toEqual({
      id: claimId,
      groupId,
      ownerId: OTHER,
      ownerEventId: 'e1',
    });
    expect(rows.find((r: { id: string }) => r.id === plain).householdClaim).toBeNull();
    expect((await send('DELETE', `/transactions/${claimed}`)).status).toBe(204);
    expect(listClaims(groupId).claims).toEqual([]);
  });
});

describe('routes', () => {
  it('refuses direct browser/unvalidated POSTs to claim creation, suggestions and dismiss', async () => {
    const id = tx(-9000, '2026-10-05');
    expect(
      (await send('POST', `/households/${groupId}/claims/suggestions`, { entries: [entry()] }))
        .status,
    ).toBe(403);
    expect((await send('POST', `/households/${groupId}/claims`, claimInput(id))).status).toBe(403);
    expect(
      (
        await send('POST', `/households/${groupId}/claims/dismiss`, {
          ownerId: OTHER,
          ownerEventId: 'e5',
        })
      ).status,
    ).toBe(403);
    expect(listClaims(groupId).claims).toEqual([]);
  });

  it('allows gateway-validated internal claim routes, plus owner GET and DELETE', async () => {
    const id = tx(-9000, '2026-10-05');
    const suggested = await send('POST', `/internal/households/${groupId}/claims/suggestions`, {
      entries: [entry()],
    });
    expect(suggested.status).toBe(200);
    expect(suggested.body[0].match.transactionId).toBe(id);
    const made = await send('POST', `/internal/households/${groupId}/claims`, claimInput(id));
    expect(made.status).toBe(201);
    expect((await send('GET', `/households/${groupId}/claims`)).body.claims).toHaveLength(1);
    expect(
      (
        await send(
          'POST',
          `/internal/households/${groupId}/claims`,
          claimInput(id, { ownerEventId: 'e9' }),
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await send('POST', `/internal/households/${groupId}/claims/dismiss`, {
          ownerId: OTHER,
          ownerEventId: 'e5',
        })
      ).status,
    ).toBe(204);
    expect((await send('DELETE', `/households/${groupId}/claims/${made.body.id}`)).status).toBe(
      204,
    );
    expect((await send('DELETE', `/households/${groupId}/claims/${made.body.id}`)).status).toBe(
      404,
    );
    expect(
      (
        await send('POST', `/internal/households/${groupId}/claims`, {
          ...claimInput(id),
          expectedAmount: -1,
        })
      ).status,
    ).toBe(400);
  });
});
