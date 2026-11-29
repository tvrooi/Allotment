import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getSortPile,
  removeSharedEntries,
  setSortDismissed,
  shareTransactions,
  updateSortStartDate,
  type HouseholdSplit,
  type SortPileItem,
} from '../../../api/households';
import { getClaimSuggestions } from '../../../api/sharedHouseholds';
import { useCanSave } from '../../../hooks/useConnection';
import { useUndoStore } from '../../../store/undoStore';
import { formatMoney } from '../../../utils/currency';
import { formatDay } from '../../../utils/dates';
import { Button } from '../../ui/Button';
import { DatePicker } from '../../ui/DatePicker';
import { SavingPausedHint } from '../../connection/SavingPausedHint';
import { useClaim } from '../ClaimList';
import { splitLabel } from '../splitLabel';
import { forChoiceSplit } from './forChoice';
import { refreshSimple, SimpleExpenseSheet, type SimplePerson } from './SimpleExpenseSheet';

// The sorting pile: each new payment out, one card at a time, newest first. Share it, say it
// wasn't shared, or (when the other person already recorded it as paid by you) claim it.

interface Props {
  groupId: string;
  linkId: string;
  currency: string;
  partnerName: string;
  people: SimplePerson[];
  defaultSplit: HouseholdSplit | null;
}

export const sortPileKey = (groupId: string) => ['household-sort-pile', groupId];

export function SimpleSortPile(props: Props) {
  const { groupId, linkId, currency, partnerName, people, defaultSplit } = props;
  const qc = useQueryClient();
  const canSave = useCanSave();
  const push = useUndoStore((s) => s.push);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState<SortPileItem | null>(null);
  const [earlier, setEarlier] = useState('');
  const { data: pile } = useQuery({
    queryKey: sortPileKey(groupId),
    queryFn: () => getSortPile(groupId),
  });
  const { data: suggestions = [] } = useQuery({
    queryKey: ['shared-households', linkId, 'claim-suggestions'],
    queryFn: () => getClaimSuggestions(linkId),
  });
  const onError = (e: Error) => setError(e.message);
  const done = () => {
    setError('');
    return refreshSimple(qc);
  };
  const claim = useClaim(linkId, groupId);
  const share = useMutation({
    mutationFn: async ({
      item,
      split,
    }: {
      item: SortPileItem;
      split?: HouseholdSplit | null;
    }) => {
      const r = (await shareTransactions(groupId, [item.id], split ?? undefined)).results[0];
      if (!r?.ok) throw new Error(r?.error ?? 'Could not share this payment');
      return { item, split };
    },
    onSuccess: async ({ item, split }) => {
      await done();
      push({
        description: 'Share the payment',
        undo: async () => {
          await removeSharedEntries(groupId, [item.id]);
          await refreshSimple(qc);
        },
        redo: async () => {
          await shareTransactions(groupId, [item.id], split ?? undefined);
          await refreshSimple(qc);
        },
      });
    },
    onError,
  });
  const notShared = useMutation({
    mutationFn: (item: SortPileItem) => setSortDismissed(groupId, item.id, true),
    onSuccess: async (_r, item) => {
      await done();
      push({
        description: 'Mark it not shared',
        undo: async () => {
          await setSortDismissed(groupId, item.id, false);
          await refreshSimple(qc);
        },
        redo: async () => {
          await setSortDismissed(groupId, item.id, true);
          await refreshSimple(qc);
        },
      });
    },
    onError,
  });
  const offer = useMutation({
    mutationFn: (sortStartDate?: string) =>
      updateSortStartDate(groupId, { sortStartDate, markOffered: true }),
    onSuccess: done,
    onError,
  });

  if (!pile) return <div className="h-40 rounded-lg bg-surface-alt animate-pulse" />;
  const item = pile.items[0];
  const busy = share.isPending || notShared.isPending || claim.isPending;
  const match = item && suggestions.find((s) => s.match?.transactionId === item.id);

  return (
    <div className="space-y-3">
      {!pile.sortEarlierOffered && pile.hasEarlierPayments && pile.sortStartDate && (
        <div className="rounded-lg border border-border-light bg-surface p-3 space-y-2">
          <p className="text-sm text-text">
            Also sort payments from before {formatDay(pile.sortStartDate)}?
          </p>
          <DatePicker
            label="From"
            value={earlier}
            maxValue={pile.sortStartDate}
            onChange={setEarlier}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!canSave || !earlier || offer.isPending}
              onClick={() => offer.mutate(earlier)}
            >
              Apply
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canSave || offer.isPending}
              onClick={() => offer.mutate(undefined)}
            >
              No thanks
            </Button>
          </div>
        </div>
      )}

      {!item ? (
        <p className="text-sm text-text-secondary py-6 text-center">All sorted.</p>
      ) : (
        <article
          aria-label={`Payment ${1} of ${pile.items.length}`}
          className="rounded-lg border border-border-light bg-surface p-4 space-y-3 shadow-card"
        >
          <p className="text-xs text-text-tertiary">1 of {pile.items.length}</p>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-base font-semibold text-text break-words min-w-0">
              {item.payeeName ?? item.importedPayee ?? 'Payment'}
            </h3>
            <span className="text-base font-semibold tabular-nums text-text shrink-0">
              {formatMoney(item.amount, currency)}
            </span>
          </div>
          <p className="text-sm text-text-secondary">{formatDay(item.date)}</p>

          {match && (
            <div className="rounded-md bg-surface-alt p-3 space-y-2">
              <p className="text-sm text-text">
                {partnerName} recorded “{match.description} {formatMoney(match.amount, currency)},
                you paid” — is it this?
              </p>
              <Button
                size="sm"
                disabled={!canSave || busy}
                onClick={() =>
                  claim.mutate(
                    {
                      ownerId: match.ownerId,
                      ownerEventId: match.ownerEventId,
                      transactionId: item.id,
                    },
                    { onSuccess: done, onError },
                  )
                }
              >
                Yes, that’s it
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              className="flex-1 min-w-[7rem]"
              disabled={!canSave || busy}
              onClick={() => share.mutate({ item })}
            >
              {splitLabel(defaultSplit, people) === '50/50' ? 'Share 50/50' : 'Share'}
            </Button>
            {people.length === 2 && (
              <Button
                className="flex-1 min-w-[7rem]"
                variant="secondary"
                disabled={!canSave || busy}
                onClick={() =>
                  share.mutate({
                    item,
                    split: forChoiceSplit('partner', { people, defaultSplit, other: null }),
                  })
                }
              >
                For {partnerName}
              </Button>
            )}
            <Button
              className="flex-1 min-w-[7rem]"
              variant="secondary"
              disabled={!canSave || busy}
              onClick={() => notShared.mutate(item)}
            >
              Not shared
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            disabled={!canSave || busy}
            onClick={() => setChanging(item)}
          >
            Change split…
          </Button>
        </article>
      )}
      {error && (
        <p role="alert" className="text-sm text-negative">
          {error}
        </p>
      )}
      <SavingPausedHint />

      <SimpleExpenseSheet
        isOpen={changing !== null}
        onClose={() => setChanging(null)}
        groupId={groupId}
        currency={currency}
        people={people}
        defaultSplit={defaultSplit}
        payment={
          changing && {
            transactionId: changing.id,
            amount: changing.amount,
            date: changing.date,
            description: changing.payeeName ?? changing.importedPayee ?? 'Payment',
          }
        }
        onSaved={(shared) => {
          if (!shared) return;
          push({
            description: 'Share the payment',
            undo: async () => {
              await removeSharedEntries(groupId, [shared.transactionId]);
              await refreshSimple(qc);
            },
            redo: async () => {
              await shareTransactions(groupId, [shared.transactionId]);
              await refreshSimple(qc);
            },
          });
        }}
      />
    </div>
  );
}
