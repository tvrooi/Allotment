import { apiFetch } from './client';

// Combined households (multi-user mode; server: gateway/sharing.ts, docs/HOUSEHOLDS.md): one
// person's household joined with another's, each kept in its owner's budget.

export interface HouseholdLink {
  id: string;
  /** inviter asked; invitee was asked */
  role: 'inviter' | 'invitee';
  status: 'pending' | 'active';
  partner: { id: string; name: string };
  /** This person's household in the link (null until an invitee accepts) */
  groupId: string | null;
  /** Their household person who stands for the partner */
  partnerPersonId: string | null;
  /** A request waiting for you: the inviter's household name and currency (null if unknown) */
  partnerGroupName?: string | null;
  currency?: string | null;
}

export interface SharingState {
  /** Others with a budget on this server, who can be asked */
  people: { id: string; name: string }[];
  links: HouseholdLink[];
}

export interface CombinedEntry {
  key: string;
  ownerId: string;
  eventId: string;
  mine: boolean;
  kind:
    'expense' | 'contribution' | 'settlement' | 'refund' | 'pool_adjustment' | 'balance_adjustment';
  date: string;
  description: string;
  amount: number;
  /** A person key; null when the owner's household pool paid */
  payer: string | null;
  recipient: string | null;
  merchant: { name: string; logo: string | null } | null;
  fromBank: boolean;
  reviewReason: string | null;
  reverses: string | null;
  shares: { person: string; amount: number }[];
  note: { text: string; updatedBy: string; updatedAt: string } | null;
  possibleDuplicate: boolean;
  /** Partner links: the payer claimed their own bank payment for this entry */
  claim: {
    id: string;
    claimantId: string;
    claimantName: string;
    mine: boolean;
    merchant: { name: string; logo: string | null } | null;
    /** The owner changed its amount or date since: claim again */
    stale: boolean;
  } | null;
  /** Names the other person as payer (or in a repayment) and they haven't claimed it */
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

export interface ClaimSuggestion {
  ownerId: string;
  ownerEventId: string;
  kind: 'expense' | 'settlement';
  date: string;
  amount: number;
  description: string;
  direction: 'out' | 'in';
  /** Your payment it may be (amount signed as the bank has it), or null */
  match: { transactionId: string; date: string; amount: number; payeeName: string | null } | null;
}

export interface CombinedRegister {
  link: HouseholdLink;
  currency: string;
  households: { ownerId: string; name: string }[];
  people: { key: string; name: string; isMe: boolean; isPartner: boolean; balance: number }[];
  entries: CombinedEntry[];
  /** What people paid for each other across both ledgers (gateway person keys) */
  direct: Record<string, number>;
  /** Who pays whom to clear `direct` */
  settlements: { fromId: string; toId: string; amount: number }[];
  /** Your claims whose entry the other person changed or removed */
  staleClaims: StaleClaim[];
  /** Both households' activity logs, newest first */
  activity: { time: string; kind: string; summary: string; by: string; mine: boolean }[];
}

export const getSharing = () => apiFetch<SharingState>('/shared-households');

export const askToCombine = (body: {
  partnerId: string;
  groupId: string;
  partnerPersonId: string;
}) => apiFetch<HouseholdLink>('/shared-households', { method: 'POST', body: JSON.stringify(body) });

export const acceptCombine = (id: string, body: { groupId: string; partnerPersonId: string }) =>
  apiFetch<HouseholdLink>(`/shared-households/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

/** Declines, cancels or stops a link */
export const endCombine = (id: string) =>
  apiFetch<void>(`/shared-households/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const getCombinedRegister = (id: string) =>
  apiFetch<CombinedRegister>(`/shared-households/${encodeURIComponent(id)}/register`);

export const saveSharedNote = (
  id: string,
  body: { ownerId: string; eventId: string; text: string },
) =>
  apiFetch<void>(`/shared-households/${encodeURIComponent(id)}/notes`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });

export const getClaimSuggestions = (id: string) =>
  apiFetch<ClaimSuggestion[]>(`/shared-households/${encodeURIComponent(id)}/claim-suggestions`);

/** Claims your payment for the other person's entry (checked against their budget) */
export const createSharedClaim = (
  id: string,
  body: { ownerId: string; ownerEventId: string; transactionId: string },
) =>
  apiFetch<{ id: string; groupId: string }>(`/shared-households/${encodeURIComponent(id)}/claims`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

/** "Not mine": stop suggesting the entry */
export const dismissSharedClaim = (id: string, body: { ownerId: string; ownerEventId: string }) =>
  apiFetch<void>(`/shared-households/${encodeURIComponent(id)}/claims/dismiss`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
