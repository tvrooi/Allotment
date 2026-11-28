import { and, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { db } from '../db/index.js';
import {
  accounts,
  householdClaimDismissals as dismissals,
  householdEntryClaims as claims,
  householdEvents as events,
  householdGroups as groups,
  transactions,
} from '../db/schema.js';
import { allPoolAccountIds } from './householdService.js';
import { DUPLICATE_WINDOW_DAYS, matchExistingRows, type ExistingRow } from './importDuplicates.js';
import { budgetCurrency } from './mainAmountService.js';
import { addDaysIso, daysBetweenIso } from '../utils/date.js';

// Partner links (docs/HOUSEHOLD-PARTNER-LINKS.md, option B). In a combined household the other
// person records "you paid" entries in their own budget; this budget's person claims their own
// bank payment for such an entry, so it is not shared a second time. The claim lives here, in
// the claimant's budget: the other budget never sees this payment beyond its payee name and
// logo (sharedExport). Suggestions reuse the file-import duplicate matcher, never a second one.

export class ClaimError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/** One of the other side's entries naming this budget's person as payer (or recipient) */
export interface RemoteClaimTarget {
  ownerId: string;
  eventId: string;
  kind: 'expense' | 'settlement';
  date: string;
  amount: number;
  description: string;
  /** 'out' = this person paid it (money out of their bank), 'in' = they received it */
  direction: 'out' | 'in';
}

export interface ClaimSuggestion {
  ownerId: string;
  ownerEventId: string;
  kind: 'expense' | 'settlement';
  date: string;
  amount: number;
  description: string;
  direction: 'out' | 'in';
  match: { transactionId: string; date: string; amount: number; payeeName: string | null } | null;
}

export type ClaimRow = typeof claims.$inferSelect;

function groupOf(groupId: string) {
  const group = db.select().from(groups).where(eq(groups.id, groupId)).get();
  if (!group) throw new ClaimError('Household not found', 404);
  return group;
}

export function isClaimedTransaction(transactionId: string): boolean {
  return Boolean(
    db
      .select({ id: claims.id })
      .from(claims)
      .where(eq(claims.transactionId, transactionId))
      .get(),
  );
}

export function listClaims(groupId: string): {
  claims: ClaimRow[];
  dismissed: Array<{ ownerId: string; ownerEventId: string }>;
} {
  groupOf(groupId);
  return {
    claims: db.select().from(claims).where(eq(claims.groupId, groupId)).all(),
    dismissed: db
      .select({ ownerId: dismissals.ownerId, ownerEventId: dismissals.ownerEventId })
      .from(dismissals)
      .where(eq(dismissals.groupId, groupId))
      .all(),
  };
}

/** Payments that are free to claim: single, not a transfer, not linked or claimed already */
const claimable = and(
  eq(transactions.isParent, 0),
  isNull(transactions.parentTransactionId),
  eq(transactions.isAdjustment, 0),
  isNull(transactions.transferTransactionId),
  isNull(accounts.closedAt),
  sql`not exists (select 1 from household_events he where he.transaction_id = ${transactions.id})`,
  sql`not exists (select 1 from household_entry_claims hc where hc.transaction_id = ${transactions.id})`,
);

/**
 * For each of the other side's entries not claimed or set aside here, this person's payment it
 * may be: equal amount in the right direction, dated within 3 days, from a personal account in
 * the household's currency. Each payment is offered at most once, nearest day first.
 */
export function suggestClaimMatches(
  groupId: string,
  remoteEntries: RemoteClaimTarget[],
): ClaimSuggestion[] {
  const group = groupOf(groupId);
  const { claims: taken, dismissed } = listClaims(groupId);
  const hidden = new Set([...taken, ...dismissed].map((c) => `${c.ownerId}:${c.ownerEventId}`));
  const open = remoteEntries.filter((e) => !hidden.has(`${e.ownerId}:${e.eventId}`));
  if (!open.length) return [];
  const dates = open.map((e) => e.date).sort();
  const pool = allPoolAccountIds();
  const currency = budgetCurrency() ?? 'AUD';
  const candidates = db
    .select({
      id: transactions.id,
      date: transactions.date,
      amount: transactions.amount,
      payeeName: transactions.payeeName,
      importedPayee: transactions.importedPayee,
      accountId: transactions.accountId,
      accountCurrency: accounts.currency,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .where(
      and(
        claimable,
        gte(transactions.date, addDaysIso(dates[0], -DUPLICATE_WINDOW_DAYS)),
        lte(transactions.date, addDaysIso(dates[dates.length - 1], DUPLICATE_WINDOW_DAYS)),
      ),
    )
    .all()
    .filter((t) => !pool.has(t.accountId) && (t.accountCurrency ?? currency) === group.currency);
  // Reuse the file-import duplicate matcher so a contradicting payee is never offered; existing
  // rows carry no import id, so none is taken for an exact duplicate of a file row.
  const existing: ExistingRow[] = candidates.map((t) => ({
    id: t.id,
    date: t.date,
    amount: t.amount,
    payeeName: t.payeeName,
    importedPayee: t.importedPayee,
    importedId: null,
  }));
  const matches = matchExistingRows(
    open.map((e) => ({
      date: e.date,
      amount: e.direction === 'out' ? -e.amount : e.amount,
      payeeName: e.description,
      importedId: `claim:${e.ownerId}:${e.eventId}`,
    })),
    existing,
  );
  const byId = new Map(candidates.map((t) => [t.id, t]));
  return open.map((e, i) => {
    const m = matches[i];
    const row = m && byId.get(m.transactionId);
    return {
      ownerId: e.ownerId,
      ownerEventId: e.eventId,
      kind: e.kind,
      date: e.date,
      amount: e.amount,
      description: e.description,
      direction: e.direction,
      match: row
        ? {
            transactionId: row.id,
            date: row.date,
            amount: row.amount,
            payeeName: row.payeeName ?? row.importedPayee,
          }
        : null,
    };
  });
}

export interface ClaimInput {
  ownerId: string;
  ownerEventId: string;
  transactionId: string;
  /** The entry as the other side has it now (the gateway reads it from their budget) */
  expectedAmount: number;
  expectedDate: string;
  expectedDirection: 'out' | 'in';
}

/**
 * Claims this person's payment for the other side's entry, with every refusal of the design.
 * `selfGatewayId` is this budget's own person: an entry's owner never claims for the other side.
 */
export function createClaim(
  groupId: string,
  input: ClaimInput,
  selfGatewayId?: string | null,
): ClaimRow {
  return db.transaction(() => {
    const group = groupOf(groupId);
    if (selfGatewayId && input.ownerId === selfGatewayId)
      throw new ClaimError('Only the other person can claim their payment for your entry', 403);
    const tx = db.select().from(transactions).where(eq(transactions.id, input.transactionId)).get();
    if (!tx) throw new ClaimError('Transaction not found', 404);
    if (db.select().from(events).where(eq(events.transactionId, tx.id)).get())
      throw new ClaimError('This payment is already linked to a household entry', 409);
    if (db.select().from(claims).where(eq(claims.transactionId, tx.id)).get())
      throw new ClaimError('This payment is already claimed', 409);
    if (
      db
        .select()
        .from(claims)
        .where(
          and(
            eq(claims.groupId, groupId),
            eq(claims.ownerId, input.ownerId),
            eq(claims.ownerEventId, input.ownerEventId),
          ),
        )
        .get()
    )
      throw new ClaimError('That entry is already claimed', 409);
    if (tx.isParent || tx.parentTransactionId || tx.isAdjustment || tx.transferTransactionId)
      throw new ClaimError('Choose a single bank payment');
    if (allPoolAccountIds().has(tx.accountId))
      throw new ClaimError('Choose a payment from a personal account');
    const account = db.select().from(accounts).where(eq(accounts.id, tx.accountId)).get()!;
    if ((account.currency ?? budgetCurrency() ?? 'AUD') !== group.currency)
      throw new ClaimError('The payment must be in the household currency');
    if (tx.amount < 0 !== (input.expectedDirection === 'out'))
      throw new ClaimError('Bank payment direction does not match this entry');
    if (Math.abs(tx.amount) !== input.expectedAmount)
      throw new ClaimError('Bank amount must match the entry exactly');
    if (Math.abs(daysBetweenIso(input.expectedDate, tx.date)) > DUPLICATE_WINDOW_DAYS)
      throw new ClaimError('The payment must be within 3 days of the entry');
    db.delete(dismissals)
      .where(
        and(
          eq(dismissals.groupId, groupId),
          eq(dismissals.ownerId, input.ownerId),
          eq(dismissals.ownerEventId, input.ownerEventId),
        ),
      )
      .run();
    const row: ClaimRow = {
      id: nanoid(),
      groupId,
      ownerId: input.ownerId,
      ownerEventId: input.ownerEventId,
      transactionId: tx.id,
      claimedAt: new Date().toISOString(),
      ownerAmount: input.expectedAmount,
      ownerDate: input.expectedDate,
    };
    db.insert(claims).values(row).run();
    return row;
  });
}

export function removeClaim(groupId: string, claimId: string): void {
  const done = db
    .delete(claims)
    .where(and(eq(claims.groupId, groupId), eq(claims.id, claimId)))
    .run();
  if (!done.changes) throw new ClaimError('Claim not found', 404);
}

/** "Not mine": the entry stops being suggested here (claiming it later clears this) */
export function dismissClaimSuggestion(groupId: string, ownerId: string, ownerEventId: string) {
  groupOf(groupId);
  db.insert(dismissals)
    .values({ groupId, ownerId, ownerEventId, dismissedAt: new Date().toISOString() })
    .onConflictDoNothing()
    .run();
}
