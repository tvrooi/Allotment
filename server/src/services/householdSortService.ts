import { and, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { accounts, householdGroups as groups, transactions } from '../db/schema.js';
import { allPoolAccountIds } from './householdService.js';
import { budgetCurrency } from './mainAmountService.js';
import { isoDate } from '../utils/validation.js';

// The household sorting pile (Household only mode, docs/HOUSEHOLDS.md): this person's money
// out from the household's sorting start date on, one card each, until it is shared, claimed
// for the other person's entry, or set aside as "Not shared". Money in is never in it:
// repayments are settle up's. The start date is the day they joined; it can move earlier once.

export class SortError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export interface SortPileItem {
  id: string;
  date: string;
  /** What was paid, as a positive amount in minor units */
  amount: number;
  payeeName: string | null;
  importedPayee: string | null;
  notes: string | null;
}

export interface SortPileResponse {
  sortStartDate: string | null;
  sortEarlierOffered: boolean;
  /** Payments before the start date that would be in the pile (for the one-time offer) */
  hasEarlierPayments: boolean;
  items: SortPileItem[];
}

/** The most cards a pile holds at once: older ones wait until these are sorted */
const PILE_CAP = 500;

function groupOf(groupId: string) {
  const group = db.select().from(groups).where(eq(groups.id, groupId)).get();
  if (!group) throw new SortError('Household not found', 404);
  return group;
}

/** Money out from a personal account in the household's currency, not yet spoken for */
function sortable(currency: string) {
  const pool = [...allPoolAccountIds()];
  const budget = budgetCurrency() ?? 'AUD';
  return and(
    lt(transactions.amount, 0),
    eq(transactions.isParent, 0),
    isNull(transactions.parentTransactionId),
    eq(transactions.isAdjustment, 0),
    isNull(transactions.transferTransactionId),
    isNull(accounts.closedAt),
    sql`coalesce(${accounts.currency}, ${budget}) = ${currency}`,
    pool.length ? sql`${transactions.accountId} not in ${pool}` : undefined,
    sql`not exists (select 1 from household_events he where he.transaction_id = ${transactions.id})`,
    sql`not exists (select 1 from household_entry_claims hc where hc.transaction_id = ${transactions.id})`,
  );
}

export function getSortPile(groupId: string, opts: { dismissed?: boolean } = {}): SortPileResponse {
  const group = groupOf(groupId);
  const base = sortable(group.currency);
  const start = group.sortStartDate;
  const where = opts.dismissed
    ? and(base, eq(transactions.householdSortDismissed, 1))
    : start
      ? and(base, eq(transactions.householdSortDismissed, 0), gte(transactions.date, start))
      : undefined;
  const items = where
    ? db
        .select({
          id: transactions.id,
          date: transactions.date,
          amount: transactions.amount,
          payeeName: transactions.payeeName,
          importedPayee: transactions.importedPayee,
          notes: transactions.notes,
        })
        .from(transactions)
        .innerJoin(accounts, eq(accounts.id, transactions.accountId))
        .where(where)
        .orderBy(desc(transactions.date), desc(transactions.createdAt), transactions.id)
        .limit(PILE_CAP)
        .all()
        .map((t) => ({ ...t, amount: -t.amount }))
    : [];
  const earlier =
    !!start &&
    !!db
      .select({ id: transactions.id })
      .from(transactions)
      .innerJoin(accounts, eq(accounts.id, transactions.accountId))
      .where(and(base, eq(transactions.householdSortDismissed, 0), lt(transactions.date, start)))
      .limit(1)
      .get();
  return {
    sortStartDate: start,
    sortEarlierOffered: group.sortEarlierOffered === 1,
    hasEarlierPayments: earlier,
    items,
  };
}

export function updateSortStartDate(
  groupId: string,
  input: { sortStartDate?: string; markOffered?: boolean },
): { sortStartDate: string | null; sortEarlierOffered: boolean } {
  const group = groupOf(groupId);
  if (input.sortStartDate !== undefined && !isoDate.safeParse(input.sortStartDate).success)
    throw new SortError('Choose a real date');
  const next = {
    sortStartDate: input.sortStartDate ?? group.sortStartDate,
    sortEarlierOffered: input.markOffered ? 1 : group.sortEarlierOffered,
  };
  db.update(groups).set(next).where(eq(groups.id, groupId)).run();
  return { sortStartDate: next.sortStartDate, sortEarlierOffered: next.sortEarlierOffered === 1 };
}

/** "Not shared" (or put back to sort): the payment stays in this budget, the other side never sees it */
export function setSortDismissed(
  groupId: string,
  transactionId: string,
  dismissed: boolean,
): { transactionId: string; dismissed: boolean } {
  groupOf(groupId);
  const done = db
    .update(transactions)
    .set({ householdSortDismissed: dismissed ? 1 : 0 })
    .where(eq(transactions.id, transactionId))
    .run();
  if (!done.changes) throw new SortError('Transaction not found', 404);
  return { transactionId, dismissed };
}
