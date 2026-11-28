import express, { Router, type Request, type Response } from 'express';
import http from 'http';
import { z } from 'zod';
import { householdLedger } from '../services/householdLedger.js';
import type { SharedExport } from '../services/householdService.js';
import { GATEWAY_HEADER, GATEWAY_INTERNAL_HEADER } from '../config.js';
import type { Budgets } from './budgets.js';
import type { GatewayStore, HouseholdLink, HouseholdNote, Person } from './store.js';

// Combined households (docs/HOUSEHOLDS.md, "Combining with another person"). Two people who
// each keep a household in their own budget can join them: each sees the other's entries,
// their splits and merchants, and one note per entry that both can edit. Nothing is copied
// between budgets: the register is put together from both budgets' shared exports each time
// it's asked for, so stopping a link ends the other person's view at once. Only the gateway
// knows both people; each budget only answers for its own household.

const MAX_NOTE = 2000;
const id = z.string().min(1).max(64);

class Invalid extends Error {}
class Unavailable extends Error {}
class Forbidden extends Error {}
/** A household changed under the link (a person removed): it must be combined again */
export class Relink extends Error {}

export type Side = {
  /** The person whose budget this is */
  person: { id: string; name: string };
  /** Their household person who stands for the other person */
  partnerPersonId: string;
  data: SharedExport;
};

export interface CombinedEntry {
  /** `${ownerId}:${eventId}` */
  key: string;
  ownerId: string;
  eventId: string;
  mine: boolean;
  kind: string;
  date: string;
  description: string;
  amount: number;
  /** A person key, or null when the owner's household pool paid */
  payer: string | null;
  recipient: string | null;
  merchant: { name: string; logo: string | null } | null;
  fromBank: boolean;
  reviewReason: string | null;
  /** The entry this one refunds */
  reverses: string | null;
  shares: { person: string; amount: number }[];
  note: { text: string; updatedBy: string; updatedAt: string } | null;
  /** The other person recorded an expense on the same day for the same amount */
  possibleDuplicate: boolean;
  /**
   * A partner link: the person this entry names as payer (or in a repayment) claimed their own
   * bank payment for it. `stale` = the owner changed its amount or date since: claim again.
   */
  claim: {
    id: string;
    claimantId: string;
    claimantName: string;
    mine: boolean;
    merchant: { name: string; logo: string | null } | null;
    stale: boolean;
  } | null;
  /** Names the other person as payer (or in a repayment) and they haven't claimed it yet */
  unclaimedByPartner: boolean;
}

export interface StaleClaim {
  id: string;
  ownerId: string;
  ownerEventId: string;
  ownerAmount: number;
  ownerDate: string;
  merchant: { name: string; logo: string | null } | null;
  reason: 'changed' | 'removed';
}

/**
 * Whether `e` (in its owner's export) is claimable by `partnerPersonId` (their person id in
 * the owner's household), and in which direction ('out' = they paid, 'in' = they received).
 * Single source of truth used when suggesting/validating claims and when checking staleness.
 */
function claimDirectionOf(
  e: Pick<SharedExport['events'][number], 'kind' | 'payerId' | 'recipientId' | 'amount'>,
  partnerPersonId: string,
): 'out' | 'in' | null {
  if (e.kind === 'expense' && e.payerId === partnerPersonId && e.amount > 0) return 'out';
  if (e.kind === 'settlement' && e.payerId === partnerPersonId) return 'out';
  if (e.kind === 'settlement' && e.recipientId === partnerPersonId) return 'in';
  return null;
}

/** Whether a stored claim no longer matches its remote entry (removed, or amount/date/payer/direction changed) */
function claimStaleReason(
  c: SharedExport['claims'][number],
  ownerSide: Side,
  e: SharedExport['events'][number] | undefined,
): 'changed' | 'removed' | null {
  if (!e) return 'removed';
  if (e.amount !== c.ownerAmount || e.date !== c.ownerDate) return 'changed';
  const expected = claimDirectionOf(e, ownerSide.partnerPersonId);
  if (!expected) return 'changed';
  if (c.direction && c.direction !== expected) return 'changed';
  return null;
}

/**
 * The two households as one register, seen by `viewerId`. People who are the two linked
 * people in either household become one person each (their gateway id); everyone else keeps
 * their own household's entry (`${ownerId}:${householdPersonId}`). Balances add both ledgers.
 */
export function combine(viewerId: string, sides: [Side, Side], notes: HouseholdNote[]) {
  const people = new Map<
    string,
    { key: string; name: string; isMe: boolean; isPartner: boolean }
  >();
  const names = new Map(sides.map((s) => [s.person.id, s.person.name]));
  for (const s of sides)
    people.set(s.person.id, {
      key: s.person.id,
      name: s.person.name,
      isMe: s.person.id === viewerId,
      isPartner: s.person.id !== viewerId,
    });
  const keyOf = sides.map((s) => {
    const other = sides.find((o) => o !== s)!;
    const self = s.data.people.find((p) => p.isSelf);
    if (!self || !s.data.people.some((p) => p.id === s.partnerPersonId))
      throw new Relink(`${s.person.name}'s household has changed: combine it again`);
    const map = new Map<string, string>();
    for (const p of s.data.people) {
      if (p.id === self.id) map.set(p.id, s.person.id);
      else if (p.id === s.partnerPersonId) map.set(p.id, other.person.id);
      else {
        const key = `${s.person.id}:${p.id}`;
        map.set(p.id, key);
        people.set(key, { key, name: p.name, isMe: false, isPartner: false });
      }
    }
    return (personId: string | null) => (personId ? (map.get(personId) ?? null) : null);
  });
  const noteOf = new Map(notes.map((n) => [`${n.ownerId}:${n.eventId}`, n]));
  // Each side's claims on the other side's entries (older budgets send none)
  const claimOf = new Map<string, { c: SharedExport['claims'][number]; claimant: Side['person'] }>(
    sides.flatMap((s) => {
      const other = sides.find((o) => o !== s)!;
      return (s.data.claims ?? [])
        .filter((c) => c.ownerId === other.person.id)
        .map((c): [string, { c: typeof c; claimant: Side['person'] }] => [
          `${c.ownerId}:${c.ownerEventId}`,
          { c, claimant: s.person },
        ]);
    }),
  );
  const entries: CombinedEntry[] = sides.flatMap((s, i) =>
    s.data.events.map((e) => {
      const key = `${s.person.id}:${e.id}`;
      const note = noteOf.get(key);
      const found = claimOf.get(key);
      const claim = found
        ? {
            id: found.c.id,
            claimantId: found.claimant.id,
            claimantName: found.claimant.name,
            mine: found.claimant.id === viewerId,
            merchant: found.c.merchant,
            stale: claimStaleReason(found.c, s, e) !== null,
          }
        : null;
      const active = !!claim && !claim.stale;
      const payer = keyOf[i](e.payerId);
      const recipient = keyOf[i](e.recipientId);
      return {
        key,
        ownerId: s.person.id,
        eventId: e.id,
        mine: s.person.id === viewerId,
        kind: e.kind,
        date: e.date,
        description: e.description,
        amount: e.amount,
        payer,
        recipient,
        // A claimed entry shows the claimant's payee and logo ("Alex's payment")
        merchant: active ? (claim.merchant ?? e.merchant) : e.merchant,
        fromBank: e.fromBank,
        reviewReason: e.reviewReason,
        reverses: e.reversesId ? `${s.person.id}:${e.reversesId}` : null,
        shares: e.shares.map((sh) => ({ person: keyOf[i](sh.personId)!, amount: sh.amount })),
        note: note
          ? {
              text: note.text,
              updatedBy: names.get(note.updatedBy) ?? '',
              updatedAt: note.updatedAt,
            }
          : null,
        possibleDuplicate: false,
        claim,
        unclaimedByPartner:
          !active && !e.fromBank && claimDirectionOf(e, s.partnerPersonId) !== null,
      };
    }),
  );
  // The same expense recorded by both: same day and amount, one on each side. A claimed entry
  // is linked to the claimant's own payment, so it is not one recorded twice.
  const claimed = (e: CombinedEntry) => !!e.claim && !e.claim.stale;
  for (const e of entries)
    e.possibleDuplicate =
      e.kind === 'expense' &&
      !claimed(e) &&
      entries.some(
        (o) =>
          o.ownerId !== e.ownerId &&
          o.kind === 'expense' &&
          !claimed(o) &&
          o.date === e.date &&
          o.amount === e.amount,
      );
  // The viewer's own claims whose entry the owner changed or removed: claim again
  const viewerSide = sides.find((s) => s.person.id === viewerId);
  const otherSide = sides.find((s) => s.person.id !== viewerId);
  const staleClaims: StaleClaim[] = (viewerSide?.data.claims ?? [])
    .filter((c) => otherSide && c.ownerId === otherSide.person.id)
    .flatMap((c) => {
      const e = otherSide!.data.events.find((x) => x.id === c.ownerEventId);
      const reason = claimStaleReason(c, otherSide!, e);
      return reason
        ? [
            {
              id: c.id,
              ownerId: c.ownerId,
              ownerEventId: c.ownerEventId,
              ownerAmount: c.ownerAmount,
              ownerDate: c.ownerDate,
              merchant: c.merchant,
              reason,
            },
          ]
        : [];
    });
  entries.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
  // Each side's pool stays its own: a pool payment moves no one's balance
  const { balances, direct, settlements } = householdLedger(
    [...people.values()].map((p) => ({ id: p.key })),
    entries.map((e) => ({
      id: e.key,
      kind: e.kind,
      amount: e.amount,
      payerId: e.payer,
      recipientId: e.recipient,
    })),
    entries.flatMap((e) =>
      e.shares.map((s) => ({ eventId: e.key, personId: s.person, amount: s.amount })),
    ),
  );
  return {
    currency: sides[0].data.group.currency,
    households: sides.map((s) => ({ ownerId: s.person.id, name: s.data.group.name })),
    people: [...people.values()].map((p) => ({ ...p, balance: balances[p.key] ?? 0 })),
    // What people paid for each other, across both ledgers, and who pays whom to clear it (the
    // same suggestSettlements as one budget's settle-up, keyed by gateway person)
    direct,
    settlements,
    entries,
    staleClaims,
    // Each person's household log, merged: "Alex: Removed “Groceries” ($84.10)"
    activity: sides
      .flatMap((s) =>
        s.data.activity.map((a) => ({ ...a, by: s.person.name, mine: s.person.id === viewerId })),
      )
      .sort((a, b) => b.time.localeCompare(a.time))
      .slice(0, 50),
  };
}

/** The routes under /api/shared-households, for a signed-in person */
export function sharingRouter(o: {
  store: GatewayStore;
  budgets: Budgets;
  signedIn: (req: Request) => Person | undefined;
  personChanged: (req: Request, res: Response, person: Person) => boolean;
}) {
  const { store, budgets } = o;
  const router = Router();
  router.use(express.json({ limit: '20kb' }));
  router.use((req, res, next) => {
    const person = o.signedIn(req);
    if (!person) return void res.status(401).json({ error: 'Login required' });
    if (o.personChanged(req, res, person)) return;
    res.locals.person = person;
    next();
  });

  /** A person's budget port (the budget is started if needed) */
  async function portOf(person: Person): Promise<number> {
    if (person.disabled) throw new Unavailable(`${person.name}'s budget isn't available`);
    try {
      await budgets.start(person);
    } catch {
      throw new Unavailable(`${person.name}'s budget isn't available right now`);
    }
    const port = budgets.port(person.id);
    if (!port) throw new Unavailable(`${person.name}'s budget isn't available right now`);
    return port;
  }

  /** A person's shared export of one household, from their own budget (started if needed) */
  async function exportOf(person: Person, groupId: string): Promise<SharedExport> {
    const { status, body } = await requestBudget(
      await portOf(person),
      'GET',
      `/api/households/${encodeURIComponent(groupId)}/shared-export`,
      budgets.secret,
    );
    if (status !== 200) throw new Unavailable('That household no longer exists');
    return body as SharedExport;
  }

  /** The household and its person who stands for `other`, checked against the budget */
  async function checkGroup(person: Person, groupId: string, partnerPersonId: string) {
    const data = await exportOf(person, groupId);
    const partner = data.people.find((p) => p.id === partnerPersonId);
    if (!partner || partner.isSelf) throw new Invalid('Choose who they are in your household');
    return data;
  }

  const inUse = (personId: string, groupId: string, except?: string) =>
    store
      .householdLinks(personId)
      .some(
        (l) =>
          l.id !== except &&
          ((l.inviterId === personId && l.inviterGroup === groupId) ||
            (l.inviteeId === personId && l.inviteeGroup === groupId)),
      );

  const describe = (l: HouseholdLink, me: Person) => {
    const mineIsInviter = l.inviterId === me.id;
    const other = store.person(mineIsInviter ? l.inviteeId : l.inviterId);
    return {
      id: l.id,
      role: mineIsInviter ? 'inviter' : 'invitee',
      status: l.acceptedAt ? 'active' : 'pending',
      partner: { id: other?.id ?? '', name: other?.name ?? '' },
      groupId: mineIsInviter ? l.inviterGroup : l.inviteeGroup,
      partnerPersonId: mineIsInviter ? l.inviterPartner : l.inviteePartner,
    };
  };

  /** The link, if this person is in it */
  function linkFor(req: Request, res: Response) {
    const me = res.locals.person as Person;
    const link = store.householdLink(String(req.params.id));
    if (!link || (link.inviterId !== me.id && link.inviteeId !== me.id)) {
      res.status(404).json({ error: 'Not found' });
      return undefined;
    }
    return link;
  }

  router.get('/', (_req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      // A request waiting for this person names the inviter's household, so accepting it from
      // the simple screen can make a household to match (best effort: null if unavailable)
      const links = await Promise.all(
        store.householdLinks(me.id).map(async (l) => {
          const described = describe(l, me);
          if (l.acceptedAt || l.inviteeId !== me.id) return described;
          const inviter = store.person(l.inviterId);
          const theirs = inviter ? await exportOf(inviter, l.inviterGroup).catch(() => null) : null;
          return {
            ...described,
            partnerGroupName: theirs?.group.name ?? null,
            currency: theirs?.group.currency ?? null,
          };
        }),
      );
      return [
        200,
        {
          people: store
            .people()
            .filter((p) => p.id !== me.id && !p.disabled && p.hasPassword)
            .map((p) => ({ id: p.id, name: p.name })),
          links,
        },
      ];
    }),
  );

  // Ask someone to combine one of your households with one of theirs
  router.post('/', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const body = z.object({ partnerId: id, groupId: id, partnerPersonId: id }).parse(req.body);
      const partner = store.person(body.partnerId);
      if (!partner || partner.id === me.id || partner.disabled || !partner.hasPassword)
        throw new Invalid('Choose someone who uses Allotment on this server');
      if (inUse(me.id, body.groupId)) throw new Invalid('That household is already combined');
      await checkGroup(me, body.groupId, body.partnerPersonId);
      // Again after waiting on the budget, with nothing awaited before the write: two requests
      // at once can't both combine the same household
      if (inUse(me.id, body.groupId)) throw new Invalid('That household is already combined');
      const link = store.addHouseholdLink({
        inviterId: me.id,
        inviterGroup: body.groupId,
        inviterPartner: body.partnerPersonId,
        inviteeId: partner.id,
      });
      return [201, describe(link, me)];
    }),
  );

  // The other person accepts with one of their own households
  router.post('/:id/accept', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const link = linkFor(req, res);
      if (!link) return;
      if (link.inviteeId !== me.id || link.acceptedAt) throw new Invalid('Nothing to accept');
      const body = z.object({ groupId: id, partnerPersonId: id }).parse(req.body);
      if (inUse(me.id, body.groupId, link.id))
        throw new Invalid('That household is already combined');
      const mine = await checkGroup(me, body.groupId, body.partnerPersonId);
      const inviter = store.person(link.inviterId);
      if (!inviter) throw new Invalid('Nothing to accept');
      const theirs = await exportOf(inviter, link.inviterGroup);
      if (theirs.group.currency !== mine.group.currency)
        throw new Invalid(`Both households must use ${theirs.group.currency}`);
      // Again after waiting on both budgets, right before the write (see above): still asked,
      // and neither household combined elsewhere in the meantime
      const now = store.householdLink(link.id);
      if (!now || now.acceptedAt) throw new Invalid('Nothing to accept');
      if (inUse(me.id, body.groupId, link.id) || inUse(inviter.id, link.inviterGroup, link.id))
        throw new Invalid('That household is already combined');
      store.acceptHouseholdLink(link.id, body.groupId, body.partnerPersonId);
      return [200, describe(store.householdLink(link.id)!, me)];
    }),
  );

  // Declining, cancelling and stopping are the same: either person can, at any time
  router.delete('/:id', (req, res) => {
    const link = linkFor(req, res);
    if (!link) return;
    store.removeHouseholdLink(link.id);
    res.status(204).send();
  });

  /** Both sides of an active link, each from its owner's budget */
  async function sidesOf(link: HouseholdLink): Promise<[Side, Side]> {
    if (!link.acceptedAt || !link.inviteeGroup || !link.inviteePartner)
      throw new Invalid('Not combined yet');
    const inviter = store.person(link.inviterId);
    const invitee = store.person(link.inviteeId);
    if (!inviter || !invitee) throw new Unavailable('This household is no longer combined');
    const [a, b] = await Promise.all([
      exportOf(inviter, link.inviterGroup),
      exportOf(invitee, link.inviteeGroup),
    ]);
    return [
      {
        person: { id: inviter.id, name: inviter.name },
        partnerPersonId: link.inviterPartner,
        data: a,
      },
      {
        person: { id: invitee.id, name: invitee.name },
        partnerPersonId: link.inviteePartner,
        data: b,
      },
    ];
  }

  router.get('/:id/register', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const link = linkFor(req, res);
      if (!link) return;
      const sides = await sidesOf(link);
      return [
        200,
        { link: describe(link, me), ...combine(me.id, sides, store.householdNotes(link.id)) },
      ];
    }),
  );

  // The shared note on any entry in the combined register, by either person
  router.put('/:id/notes', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const link = linkFor(req, res);
      if (!link) return;
      const body = z
        .object({ ownerId: id, eventId: id, text: z.string().max(MAX_NOTE) })
        .parse(req.body);
      const sides = await sidesOf(link);
      const side = sides.find((s) => s.person.id === body.ownerId);
      if (!side || !side.data.events.some((e) => e.id === body.eventId))
        throw new Invalid('That entry is no longer in the household');
      store.setHouseholdNote(link.id, body.ownerId, body.eventId, body.text.trim(), me.id);
      return [204, undefined];
    }),
  );

  // ─── Partner links (docs/HOUSEHOLD-PARTNER-LINKS.md, option B) ───────────────
  // A claim lives in the claimant's own budget. The gateway reads the entry from its owner's
  // budget each time, so the amount, date and direction a claim is checked against are the
  // owner's, never the caller's word, and only the person an entry names can claim it.

  /** The caller's side and the other side of an active link */
  async function claimSides(link: HouseholdLink, me: Person) {
    const sides = await sidesOf(link);
    const mine = sides.find((s) => s.person.id === me.id)!;
    const theirs = sides.find((s) => s.person.id !== me.id)!;
    return { mine, theirs };
  }

  /** The other side's entries naming the caller as payer, or in a repayment */
  function claimTargets(theirs: Side) {
    return theirs.data.events.flatMap((e) => {
      const direction = claimDirectionOf(e, theirs.partnerPersonId);
      return direction
        ? [
            {
              ownerId: theirs.person.id,
              eventId: e.id,
              kind: e.kind as 'expense' | 'settlement',
              date: e.date,
              amount: e.amount,
              description: e.description,
              direction,
            },
          ]
        : [];
    });
  }

  /** The entry the caller asks about, refused unless it is the other side's and names them */
  function targetOf(theirs: Side, me: Person, ownerId: string, eventId: string) {
    if (ownerId !== theirs.person.id) throw new Forbidden('Only the other person’s entries');
    if (!theirs.data.events.some((e) => e.id === eventId))
      throw new Invalid('That entry is no longer in the household');
    const target = claimTargets(theirs).find((t) => t.eventId === eventId);
    if (!target) throw new Forbidden(`That entry doesn’t name ${me.name} as paying or paid`);
    return target;
  }

  async function forward(person: Person, groupId: string, sub: string, body: unknown) {
    const { status, body: answer } = await requestBudget(
      await portOf(person),
      'POST',
      `/api/households/${encodeURIComponent(groupId)}/claims${sub}`,
      budgets.secret,
      body,
    );
    return [status, status === 204 ? undefined : answer] as [number, unknown];
  }

  router.get('/:id/claim-suggestions', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const link = linkFor(req, res);
      if (!link) return;
      const { mine, theirs } = await claimSides(link, me);
      return forward(me, mine.data.group.id, '/suggestions', { entries: claimTargets(theirs) });
    }),
  );

  router.post('/:id/claims', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const link = linkFor(req, res);
      if (!link) return;
      const body = z
        .object({ ownerId: id, ownerEventId: id, transactionId: id })
        .strict()
        .parse(req.body);
      const { mine, theirs } = await claimSides(link, me);
      const target = targetOf(theirs, me, body.ownerId, body.ownerEventId);
      return forward(me, mine.data.group.id, '', {
        ...body,
        expectedAmount: target.amount,
        expectedDate: target.date,
        expectedDirection: target.direction,
      });
    }),
  );

  router.post('/:id/claims/dismiss', (req, res) =>
    handle(res, async () => {
      const me = res.locals.person as Person;
      const link = linkFor(req, res);
      if (!link) return;
      const body = z.object({ ownerId: id, ownerEventId: id }).strict().parse(req.body);
      const { mine, theirs } = await claimSides(link, me);
      targetOf(theirs, me, body.ownerId, body.ownerEventId);
      return forward(me, mine.data.group.id, '/dismiss', body);
    }),
  );

  return router;
}

async function handle(res: Response, fn: () => Promise<[number, unknown] | undefined>) {
  try {
    const result = await fn();
    if (!result || res.headersSent) return;
    const [status, body] = result;
    if (body === undefined) res.status(status).send();
    else res.status(status).json(body);
  } catch (e) {
    if (res.headersSent) return;
    if (e instanceof z.ZodError) res.status(400).json({ error: 'Invalid request' });
    else if (e instanceof Invalid) res.status(400).json({ error: e.message });
    else if (e instanceof Forbidden) res.status(403).json({ error: e.message });
    else if (e instanceof Unavailable) res.status(503).json({ error: e.message });
    else if (e instanceof Relink) res.status(409).json({ error: e.message });
    else res.status(500).json({ error: 'Something went wrong' });
  }
}

/** A request to a budget on loopback, with the gateway's secret */
function requestBudget(
  port: number,
  method: 'GET' | 'POST',
  path: string,
  secret: string,
  body?: unknown,
) {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise<{ status: number; body: unknown }>((resolve, reject) => {
    const call = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          [GATEWAY_HEADER]: secret,
          [GATEWAY_INTERNAL_HEADER]: '1',
          accept: 'application/json',
          ...(payload
            ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) }
            : {}),
        },
        timeout: 15_000,
      },
      (answer) => {
        const chunks: Buffer[] = [];
        answer.on('data', (c: Buffer) => chunks.push(c));
        answer.on('end', () => {
          try {
            resolve({
              status: answer.statusCode ?? 502,
              body: JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'),
            });
          } catch {
            resolve({ status: 502, body: null });
          }
        });
      },
    );
    call.on('timeout', () => call.destroy(new Error('timeout')));
    call.on('error', () => reject(new Unavailable("A budget didn't answer")));
    call.end(payload);
  });
}
