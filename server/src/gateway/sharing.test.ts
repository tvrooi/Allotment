import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { combine, Relink, sharingRouter, type Side } from './sharing.js';
import { suggestSettlements } from '../services/householdLedger.js';
import { GatewayStore } from './store.js';
import type { Budgets } from './budgets.js';

// Two households, one in each person's budget, as one register (gateway/sharing.ts)

const event = (e: Partial<Side['data']['events'][number]> & { id: string }) => ({
  kind: 'expense',
  date: '2026-10-01',
  description: 'Groceries',
  amount: 10_000,
  payerId: null,
  recipientId: null,
  reversesId: null,
  reviewReason: null,
  fromBank: false,
  merchant: null,
  shares: [],
  ...e,
});

const claim = (c: Partial<Side['data']['claims'][number]> & { ownerEventId: string }) => ({
  id: `c-${c.ownerEventId}`,
  ownerId: 'T',
  ownerAmount: 9_000,
  ownerDate: '2026-10-05',
  claimedAt: '2026-10-06T00:00:00.000Z',
  direction: 'out' as const,
  merchant: { name: 'Woolworths', logo: 'data:image/png;base64,AAAA' },
  ...c,
});

const tristan: Side = {
  person: { id: 'T', name: 'Tristan' },
  partnerPersonId: 't-partner',
  data: {
    group: { id: 'g1', name: 'Home', currency: 'AUD' },
    activity: [
      {
        time: '2026-10-03T01:00:00.000Z',
        kind: 'created',
        summary: 'Shared “Woolworths” ($90.00)',
      },
    ],
    claims: [],
    people: [
      { id: 't-self', name: 'Me', isSelf: true },
      { id: 't-partner', name: 'Partner', isSelf: false },
      { id: 't-sam', name: 'Sam', isSelf: false },
    ],
    events: [
      event({
        id: 'e1',
        payerId: 't-self',
        amount: 9_000,
        fromBank: true,
        merchant: { name: 'Woolworths', logo: null },
        shares: [
          { personId: 't-self', amount: 3_000 },
          { personId: 't-partner', amount: 3_000 },
          { personId: 't-sam', amount: 3_000 },
        ],
      }),
    ],
  },
};

const edward: Side = {
  person: { id: 'E', name: 'Edward' },
  partnerPersonId: 'e-tristan',
  data: {
    group: { id: 'g2', name: 'Our place', currency: 'AUD' },
    activity: [
      {
        time: '2026-10-04T01:00:00.000Z',
        kind: 'removed',
        summary: 'Removed “Groceries” ($84.10)',
      },
    ],
    claims: [],
    people: [
      { id: 'e-self', name: 'Edward', isSelf: true },
      { id: 'e-tristan', name: 'Tristan', isSelf: false },
    ],
    events: [
      event({
        id: 'e9',
        date: '2026-10-02',
        description: 'Electricity',
        payerId: 'e-self',
        amount: 20_000,
        shares: [
          { personId: 'e-self', amount: 10_000 },
          { personId: 'e-tristan', amount: 10_000 },
        ],
      }),
    ],
  },
};

describe('combine', () => {
  it("shows both people's entries with their splits, merchants and whose they are", () => {
    const r = combine('E', [tristan, edward], []);
    expect(r.entries.map((e) => [e.key, e.mine])).toEqual([
      ['E:e9', true],
      ['T:e1', false],
    ]);
    const groceries = r.entries.find((e) => e.key === 'T:e1')!;
    expect(groceries).toMatchObject({
      payer: 'T',
      merchant: { name: 'Woolworths', logo: null },
      fromBank: true,
      shares: [
        { person: 'T', amount: 3_000 },
        { person: 'E', amount: 3_000 },
        { person: 'T:t-sam', amount: 3_000 },
      ],
    });
  });

  it('makes the two linked people one person each, keeping everyone else separate', () => {
    const r = combine('T', [tristan, edward], []);
    expect(r.people.map((p) => [p.key, p.name, p.isMe, p.isPartner])).toEqual([
      ['T', 'Tristan', true, false],
      ['E', 'Edward', false, true],
      ['T:t-sam', 'Sam', false, false],
    ]);
  });

  it('adds both ledgers into one balance for each person', () => {
    const r = combine('T', [tristan, edward], []);
    const balance = Object.fromEntries(r.people.map((p) => [p.key, p.balance]));
    // Tristan paid $90 (his share $30) and owes Edward $100 of the $200 bill
    expect(balance).toEqual({
      T: 9_000 - 3_000 - 10_000,
      E: 20_000 - 10_000 - 3_000,
      'T:t-sam': -3_000,
    });
    expect(Object.values(balance).reduce((s, v) => s + v, 0)).toBe(0);
  });

  it('attaches the shared note to its entry, with who changed it last', () => {
    const r = combine(
      'E',
      [tristan, edward],
      [{ ownerId: 'T', eventId: 'e1', text: 'Dinner party', updatedBy: 'E', updatedAt: 'now' }],
    );
    expect(r.entries.find((e) => e.key === 'T:e1')!.note).toEqual({
      text: 'Dinner party',
      updatedBy: 'Edward',
      updatedAt: 'now',
    });
  });

  it('flags an expense both people recorded on the same day for the same amount', () => {
    const twice: Side = {
      ...edward,
      data: {
        ...edward.data,
        events: [event({ id: 'e5', payerId: 'e-self', amount: 9_000, shares: [] })],
      },
    };
    const r = combine('T', [tristan, twice], []);
    expect(r.entries.every((e) => e.possibleDuplicate)).toBe(true);
  });

  it('merges both households’ activity, newest first, naming whose it is', () => {
    const r = combine('T', [tristan, edward], []);
    expect(r.activity).toEqual([
      expect.objectContaining({ by: 'Edward', mine: false, kind: 'removed' }),
      expect.objectContaining({ by: 'Tristan', mine: true, kind: 'created' }),
    ]);
  });

  it('asks to combine again when a household no longer has the linked person', () => {
    const gone = { ...edward, partnerPersonId: 'deleted' };
    expect(() => combine('T', [tristan, gone], [])).toThrow(Relink);
  });
});

/** Tristan recorded $90 groceries Edward paid (e2), and a $42.10 repayment from Edward (s1) */
const withPartnerPaid = (
  claims: Side['data']['claims'] = [],
  e2: Partial<Side['data']['events'][number]> = {},
) => {
  const t: Side = {
    ...tristan,
    data: {
      ...tristan.data,
      events: [
        ...tristan.data.events,
        event({
          id: 'e2',
          date: '2026-10-05',
          payerId: 't-partner',
          amount: 9_000,
          shares: [
            { personId: 't-self', amount: 4_500 },
            { personId: 't-partner', amount: 4_500 },
          ],
          ...e2,
        }),
        event({
          id: 'e3',
          date: '2026-10-07',
          description: 'Takeaway',
          payerId: 't-partner',
          amount: 3_000,
          shares: [
            { personId: 't-self', amount: 1_500 },
            { personId: 't-partner', amount: 1_500 },
          ],
        }),
      ],
    },
  };
  const e: Side = { ...edward, data: { ...edward.data, claims } };
  return [t, e] as [Side, Side];
};

describe('combined settle-up', () => {
  it('suggests who pays whom from the combined direct balances', () => {
    const r = combine('E', [tristan, edward], []);
    expect(r.direct).toEqual({ T: -4_000, E: 7_000, 'T:t-sam': -3_000 });
    expect(r.settlements).toEqual(
      suggestSettlements(
        r.people.map((p) => ({ id: p.key })),
        r.direct,
      ),
    );
    expect(r.settlements.reduce((n, s) => n + s.amount, 0)).toBe(7_000);
    expect(r.settlements).toHaveLength(2);
  });
});

describe('partner links in the combined register', () => {
  it("shows Edward's claim on Tristan's entry with his payee and logo, and no duplicate flag", () => {
    const sides = withPartnerPaid([claim({ ownerEventId: 'e2' })]);
    // Edward also recorded the same amount the same day
    sides[1].data.events.push(
      event({ id: 'e8', date: '2026-10-05', payerId: 'e-self', amount: 9_000, shares: [] }),
    );
    const r = combine('E', sides, []);
    const e = r.entries.find((x) => x.key === 'T:e2')!;
    expect(e.merchant).toEqual({ name: 'Woolworths', logo: 'data:image/png;base64,AAAA' });
    expect(e.claim).toEqual({
      id: 'c-e2',
      claimantId: 'E',
      claimantName: 'Edward',
      mine: true,
      merchant: { name: 'Woolworths', logo: 'data:image/png;base64,AAAA' },
      stale: false,
    });
    expect(e.possibleDuplicate).toBe(false);
    expect(r.entries.find((x) => x.key === 'E:e8')!.possibleDuplicate).toBe(false);
    expect(e.unclaimedByPartner).toBe(false);
    // Tristan sees the same, not as his own claim
    expect(combine('T', sides, []).entries.find((x) => x.key === 'T:e2')!.claim).toMatchObject({
      mine: false,
      claimantName: 'Edward',
    });
  });

  it("works the other way: Tristan claims Edward's entry naming him as payer", () => {
    const t: Side = {
      ...tristan,
      data: { ...tristan.data, claims: [claim({ ownerId: 'E', ownerEventId: 'e10' })] },
    };
    const e: Side = {
      ...edward,
      data: {
        ...edward.data,
        events: [
          event({
            id: 'e10',
            date: '2026-10-05',
            description: 'Cinema',
            payerId: 'e-tristan',
            amount: 9_000,
          }),
        ],
      },
    };
    const entry = combine('T', [t, e], []).entries.find((x) => x.key === 'E:e10')!;
    expect(entry.claim).toMatchObject({ claimantId: 'T', mine: true, stale: false });
  });

  it('marks an entry naming the partner as payer that has no claim yet', () => {
    const r = combine('E', withPartnerPaid(), []);
    expect(r.entries.find((x) => x.key === 'T:e2')).toMatchObject({
      claim: null,
      unclaimedByPartner: true,
    });
    // Entries the owner paid are not the partner's to claim
    expect(r.entries.find((x) => x.key === 'T:e1')!.unclaimedByPartner).toBe(false);
  });

  it('sends only the payee name and logo of a claimed payment', () => {
    const keys = Object.keys(claim({ ownerEventId: 'e2' })).sort();
    expect(keys).toEqual(
      [
        'claimedAt',
        'direction',
        'id',
        'merchant',
        'ownerAmount',
        'ownerDate',
        'ownerEventId',
        'ownerId',
      ].sort(),
    );
  });

  it("says when the owner changed the entry's date by a day, or its amount, or removed it", () => {
    for (const change of [{ date: '2026-10-06' }, { amount: 9_100 }]) {
      const r = combine('E', withPartnerPaid([claim({ ownerEventId: 'e2' })], change), []);
      const e = r.entries.find((x) => x.key === 'T:e2')!;
      expect(e.claim?.stale).toBe(true);
      expect(e.merchant).toBeNull();
      expect(r.staleClaims).toEqual([expect.objectContaining({ id: 'c-e2', reason: 'changed' })]);
      // Tristan has no stale claims of his own
      expect(
        combine('T', withPartnerPaid([claim({ ownerEventId: 'e2' })], change), []).staleClaims,
      ).toEqual([]);
    }
    const removed = withPartnerPaid([claim({ ownerEventId: 'e2' })]);
    removed[0].data.events = removed[0].data.events.filter((x) => x.id !== 'e2');
    expect(combine('E', removed, []).staleClaims).toEqual([
      expect.objectContaining({ id: 'c-e2', reason: 'removed' }),
    ]);
  });

  it('marks a claim stale when the owner changes payer or flips a settlement direction', () => {
    // Expense: owner changes payer from partner (Edward) to self (Tristan), same amount & date
    const payerChanged = combine(
      'E',
      withPartnerPaid([claim({ ownerEventId: 'e2' })], { payerId: 't-self' }),
      [],
    );
    const exp = payerChanged.entries.find((x) => x.key === 'T:e2')!;
    expect(exp.payer).toBe('T');
    expect(exp.claim?.stale).toBe(true);
    expect(exp.merchant).toBeNull();
    expect(exp.unclaimedByPartner).toBe(false);
    expect(payerChanged.staleClaims).toEqual([
      expect.objectContaining({ id: 'c-e2', reason: 'changed' }),
    ]);

    // Settlement: claimed as Edward paying Tristan ('out'), owner flips to Tristan paying Edward ('in')
    const flippedSides = withPartnerPaid([
      claim({ ownerEventId: 's1', ownerAmount: 4_210, ownerDate: '2026-10-08', direction: 'out' }),
    ]);
    flippedSides[0].data.events.push(
      event({
        id: 's1',
        kind: 'settlement',
        date: '2026-10-08',
        description: 'Repayment',
        amount: 4_210,
        payerId: 't-self',
        recipientId: 't-partner',
      }),
    );
    const flipped = combine('E', flippedSides, []);
    const s = flipped.entries.find((x) => x.key === 'T:s1')!;
    expect(s.claim?.stale).toBe(true);
    expect(s.merchant).toBeNull();
    expect(flipped.staleClaims).toEqual([
      expect.objectContaining({ id: 'c-s1', reason: 'changed' }),
    ]);

    // Settlement edited so partner is no longer payer or recipient (Tristan -> Sam)
    const thirdPartySides = withPartnerPaid([
      claim({ ownerEventId: 's2', ownerAmount: 4_210, ownerDate: '2026-10-08', direction: 'out' }),
    ]);
    thirdPartySides[0].data.events.push(
      event({
        id: 's2',
        kind: 'settlement',
        date: '2026-10-08',
        description: 'Repayment',
        amount: 4_210,
        payerId: 't-self',
        recipientId: 't-sam',
      }),
    );
    const thirdParty = combine('E', thirdPartySides, []);
    expect(thirdParty.entries.find((x) => x.key === 'T:s2')!.claim?.stale).toBe(true);
    expect(thirdParty.staleClaims).toEqual([
      expect.objectContaining({ id: 'c-s2', reason: 'changed' }),
    ]);
  });

  it('keeps the claim through stop and combine again', () => {
    // Stopping ends the view; the claim stays in Edward's budget export and is shown again
    const sides = withPartnerPaid([claim({ ownerEventId: 'e2' })]);
    expect(sides[1].data.claims).toHaveLength(1);
    expect(combine('E', sides, []).entries.find((x) => x.key === 'T:e2')!.claim?.stale).toBe(false);
  });
});

// The claim routes, with two stand-in budgets on loopback answering as the real ones would
describe('claim routes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'allotment-sharing-'));
  const store = new GatewayStore(path.join(dir, 'people.db'));
  const servers: Server[] = [];
  const ports = new Map<string, number>();
  const received: { person: string; path: string; body: unknown }[] = [];
  let gateway: string;
  let T = '';
  let E = '';
  let linkId = '';

  const fakeBudget = async (who: () => string, exportOf: () => Side['data']) => {
    const app = express();
    app.use(express.json());
    app.get('/api/households/:g/shared-export', (_req, res) => res.json(exportOf()));
    app.post('/api/households/:g/claims/suggestions', (req, res) => {
      if (req.headers['x-flybudget-gateway-internal'] !== '1')
        return void res.status(403).json({ error: 'Internal only' });
      received.push({ person: who(), path: req.path, body: req.body });
      res.json(
        req.body.entries.map((e: { eventId: string }) => ({
          ownerEventId: e.eventId,
          match: null,
        })),
      );
    });
    app.post('/api/households/:g/claims/dismiss', (req, res) => {
      if (req.headers['x-flybudget-gateway-internal'] !== '1')
        return void res.status(403).json({ error: 'Internal only' });
      received.push({ person: who(), path: req.path, body: req.body });
      res.status(204).send();
    });
    app.post('/api/households/:g/claims', (req, res) => {
      if (req.headers['x-flybudget-gateway-internal'] !== '1')
        return void res.status(403).json({ error: 'Internal only' });
      received.push({ person: who(), path: req.path, body: req.body });
      res.status(201).json({ id: 'new-claim', ...req.body });
    });
    const s = await new Promise<Server>((r) => {
      const srv = app.listen(0, '127.0.0.1', () => r(srv));
    });
    servers.push(s);
    return (s.address() as AddressInfo).port;
  };

  beforeAll(async () => {
    const t = store.addPerson({ name: 'Tristan', isAdmin: true, dbPath: 'x', keyPath: 'x' });
    const e = store.addPerson({ name: 'Edward', isAdmin: false, dbPath: 'y', keyPath: 'y' });
    T = t.id;
    E = e.id;
    const [tSide, eSide] = withPartnerPaid();
    // A repayment Edward made to Tristan, recorded by Tristan
    tSide.data.events.push(
      event({
        id: 's1',
        kind: 'settlement',
        date: '2026-10-08',
        payerId: 't-partner',
        recipientId: 't-self',
        amount: 4_210,
      }),
    );
    ports.set(
      T,
      await fakeBudget(
        () => T,
        () => tSide.data,
      ),
    );
    ports.set(
      E,
      await fakeBudget(
        () => E,
        () => eSide.data,
      ),
    );
    const link = store.addHouseholdLink({
      inviterId: T,
      inviterGroup: 'g1',
      inviterPartner: 't-partner',
      inviteeId: E,
    });
    store.acceptHouseholdLink(link.id, 'g2', 'e-tristan');
    linkId = link.id;
    const budgets = {
      secret: 'test-secret',
      start: async () => {},
      port: (id: string) => ports.get(id),
    } as unknown as Budgets;
    const app = express();
    app.use(
      '/api/shared-households',
      sharingRouter({
        store,
        budgets,
        signedIn: (req) => store.person(String(req.headers['x-person'] ?? '')),
        personChanged: () => false,
      }),
    );
    const s = await new Promise<Server>((r) => {
      const srv = app.listen(0, '127.0.0.1', () => r(srv));
    });
    servers.push(s);
    gateway = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/shared-households`;
  });
  afterAll(() => {
    for (const s of servers) s.close();
    store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const as = async (person: string, method: string, p: string, body?: unknown) => {
    const res = await fetch(gateway + p, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-person': person },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };

  it("suggests the other side's entries naming this person, with what their budget has now", async () => {
    received.length = 0;
    const r = await as(E, 'GET', `/${linkId}/claim-suggestions`);
    expect(r.status).toBe(200);
    expect(received).toEqual([
      {
        person: E,
        path: '/api/households/g2/claims/suggestions',
        body: {
          entries: [
            expect.objectContaining({
              ownerId: T,
              eventId: 'e2',
              kind: 'expense',
              amount: 9_000,
              direction: 'out',
            }),
            expect.objectContaining({ ownerId: T, eventId: 'e3', amount: 3_000, direction: 'out' }),
            expect.objectContaining({
              ownerId: T,
              eventId: 's1',
              kind: 'settlement',
              amount: 4_210,
              direction: 'out',
            }),
          ],
        },
      },
    ]);
  });

  it("lets the payer claim the owner's entry, with the entry's amount and date from the owner's budget", async () => {
    received.length = 0;
    const r = await as(E, 'POST', `/${linkId}/claims`, {
      ownerId: T,
      ownerEventId: 'e2',
      transactionId: 'bank-1',
    });
    expect(r.status).toBe(201);
    expect(received).toEqual([
      {
        person: E,
        path: '/api/households/g2/claims',
        body: {
          ownerId: T,
          ownerEventId: 'e2',
          transactionId: 'bank-1',
          expectedAmount: 9_000,
          expectedDate: '2026-10-05',
          expectedDirection: 'out',
        },
      },
    ]);
  });

  it("refuses the entry's owner claiming on the partner's behalf, and claims of entries the claimant didn't pay", async () => {
    received.length = 0;
    expect(
      (
        await as(T, 'POST', `/${linkId}/claims`, {
          ownerId: T,
          ownerEventId: 'e2',
          transactionId: 'x',
        })
      ).status,
    ).toBe(403);
    // e1: Tristan paid it, not Edward
    expect(
      (
        await as(E, 'POST', `/${linkId}/claims`, {
          ownerId: T,
          ownerEventId: 'e1',
          transactionId: 'x',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await as(E, 'POST', `/${linkId}/claims`, {
          ownerId: E,
          ownerEventId: 'e9',
          transactionId: 'x',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await as(E, 'POST', `/${linkId}/claims`, {
          ownerId: T,
          ownerEventId: 'gone',
          transactionId: 'x',
        })
      ).status,
    ).toBe(400);
    expect(received).toEqual([]);
  });

  it('records "Not mine" in the claimant\'s own budget', async () => {
    received.length = 0;
    expect(
      (await as(E, 'POST', `/${linkId}/claims/dismiss`, { ownerId: T, ownerEventId: 'e3' })).status,
    ).toBe(204);
    expect(
      (await as(T, 'POST', `/${linkId}/claims/dismiss`, { ownerId: T, ownerEventId: 'e3' })).status,
    ).toBe(403);
    expect(received).toEqual([
      {
        person: E,
        path: '/api/households/g2/claims/dismiss',
        body: { ownerId: T, ownerEventId: 'e3' },
      },
    ]);
  });

  it("gives a pending invitee the inviter's household name and currency", async () => {
    const third = store.addPerson({ name: 'Alex', isAdmin: false, dbPath: 'z', keyPath: 'z' });
    ports.set(third.id, ports.get(E)!);
    store.addHouseholdLink({
      inviterId: T,
      inviterGroup: 'g1',
      inviterPartner: 't-partner',
      inviteeId: third.id,
    });
    const r = await as(third.id, 'GET', '/');
    expect(r.body.links).toEqual([
      expect.objectContaining({ status: 'pending', partnerGroupName: 'Home', currency: 'AUD' }),
    ]);
  });
});
