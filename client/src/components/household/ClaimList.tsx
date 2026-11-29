import { useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { removeClaim } from '../../api/households';
import {
  createSharedClaim,
  dismissSharedClaim,
  getClaimSuggestions,
  type ClaimSuggestion,
  type StaleClaim,
} from '../../api/sharedHouseholds';
import { useCanSave } from '../../hooks/useConnection';
import { useUndoStore } from '../../store/undoStore';
import { formatMoney } from '../../utils/currency';
import { formatDay } from '../../utils/dates';
import { Button } from '../ui/Button';
import { SavingPausedHint } from '../connection/SavingPausedHint';

// Partner links (docs/HOUSEHOLD-PARTNER-LINKS.md): entries the other person recorded that name
// you as paying (or in a repayment), each with your bank payment it may be. Claiming links your
// payment to their entry, so it is never shared a second time.

/** What a claim or unclaim changes: the combined view, the register, the sorting pile */
export async function refreshClaims(qc: QueryClient) {
  for (const key of ['shared-households', 'transactions', 'household-sort-pile', 'repayments'])
    await qc.invalidateQueries({ queryKey: [key] });
}

/**
 * Claims a payment with Undo (unclaim) and Redo (claim again, with a new id). Shared by the
 * Household page's list and the simple screen's sorting pile.
 */
export function useClaim(linkId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: { ownerId: string; ownerEventId: string; transactionId: string }) =>
      createSharedClaim(linkId, s),
    onSuccess: async (made, s) => {
      await refreshClaims(qc);
      let claimId = made.id;
      useUndoStore.getState().push({
        description: 'Claim the payment',
        undo: async () => {
          await removeClaim(groupId, claimId);
          await refreshClaims(qc);
        },
        redo: async () => {
          claimId = (await createSharedClaim(linkId, s)).id;
          await refreshClaims(qc);
        },
      });
    },
  });
}

interface Props {
  linkId: string;
  groupId: string;
  currency: string;
  partnerName: string;
  staleClaims: StaleClaim[];
}

export function ClaimList({ linkId, groupId, currency, partnerName, staleClaims }: Props) {
  const qc = useQueryClient();
  const canSave = useCanSave();
  const [error, setError] = useState('');
  const money = (n: number) => formatMoney(n, currency);
  const { data: suggestions = [] } = useQuery({
    queryKey: ['shared-households', linkId, 'claim-suggestions'],
    queryFn: () => getClaimSuggestions(linkId),
  });
  const onError = (e: Error) => setError(e.message);
  const claim = useClaim(linkId, groupId);
  const dismiss = useMutation({
    mutationFn: (s: ClaimSuggestion) =>
      dismissSharedClaim(linkId, { ownerId: s.ownerId, ownerEventId: s.ownerEventId }),
    onSuccess: () => refreshClaims(qc),
    onError,
  });
  const clear = useMutation({
    mutationFn: (c: StaleClaim) => removeClaim(groupId, c.id),
    onSuccess: () => refreshClaims(qc),
    onError,
  });
  if (!suggestions.length && !staleClaims.length) return null;

  const what = (s: ClaimSuggestion) =>
    s.kind === 'expense'
      ? `${s.description}, ${money(s.amount)}, you paid`
      : s.direction === 'out'
        ? `You repaid ${partnerName} ${money(s.amount)}`
        : `${partnerName} repaid you ${money(s.amount)}`;

  return (
    <div>
      <h3 className="text-sm font-semibold text-text">Claim</h3>
      <p className="text-xs text-text-tertiary">
        {partnerName} recorded these as paid by you. Claim your bank payment so it isn’t shared
        twice.
      </p>
      {error && (
        <p role="alert" className="text-xs text-negative mt-1">
          {error}
        </p>
      )}
      <ul
        className="mt-1 divide-y divide-border-light border-t border-border-light"
        aria-label="Entries to claim"
      >
        {staleClaims.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-48 flex-1 text-caution">
              {partnerName}’s entry changed or was removed — claim again
              <span className="block text-xs text-text-tertiary">
                {formatDay(c.ownerDate)} · {money(c.ownerAmount)}
              </span>
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canSave || clear.isPending}
              onClick={() => clear.mutate(c)}
            >
              Clear
            </Button>
          </li>
        ))}
        {suggestions.map((s) => (
          <li
            key={`${s.ownerId}:${s.ownerEventId}`}
            className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
          >
            <span className="min-w-48 flex-1">
              {what(s)}
              <span className="block text-xs text-text-tertiary">
                {formatDay(s.date)}
                {s.match
                  ? ` · Your payment: ${formatDay(s.match.date)} · ${s.match.payeeName ?? 'Bank payment'}`
                  : ' · No matching payment of yours yet'}
              </span>
            </span>
            <span className="flex gap-1">
              {s.match && (
                <Button
                  size="sm"
                  disabled={!canSave || claim.isPending}
                  aria-label={`Claim your payment for ${s.description}`}
                  onClick={() =>
                    claim.mutate(
                      {
                        ownerId: s.ownerId,
                        ownerEventId: s.ownerEventId,
                        transactionId: s.match!.transactionId,
                      },
                      { onError },
                    )
                  }
                >
                  Claim
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                disabled={!canSave || dismiss.isPending}
                aria-label={`Not mine: ${s.description}`}
                onClick={() => dismiss.mutate(s)}
              >
                Not mine
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <SavingPausedHint className="mt-1" />
    </div>
  );
}
