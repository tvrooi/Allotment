import { formatMoney } from '../../../utils/currency';

// Household only mode speaks plainly: who owes whom, with none of the budgeting words.

/** Words the simple screen never shows (the e2e spec checks the page for them too) */
export const SIMPLE_FORBIDDEN_WORDS = [
  'envelope',
  'account',
  'category',
  'register',
  'reconcile',
  'pool',
] as const;

/** "You owe Tristan $42.10", "Tristan owes you $42.10" or "All square", from your own balance */
export function simpleBalanceText(
  people: { isMe: boolean; isPartner: boolean; name: string; balance: number }[],
  currency: string,
): { headline: string; amount: string | null; tone: 'owe' | 'owed' | 'square' } {
  const me = people.find((p) => p.isMe);
  const partner = people.find((p) => p.isPartner);
  const balance = me?.balance ?? 0;
  const name = partner?.name ?? 'them';
  if (balance < 0)
    return { headline: `You owe ${name}`, amount: formatMoney(-balance, currency), tone: 'owe' };
  if (balance > 0)
    return { headline: `${name} owes you`, amount: formatMoney(balance, currency), tone: 'owed' };
  return { headline: 'All square', amount: null, tone: 'square' };
}
