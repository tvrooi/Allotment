import type { StaleClaim } from '../../../api/sharedHouseholds';
import { formatMoney } from '../../../utils/currency';
import { formatDay } from '../../../utils/dates';
import { Button } from '../../ui/Button';

// Stale partner-link claims on the Household only screen: when the other person changes or
// removes an entry you matched to a payment, clearing frees that payment to be matched or sorted.

interface Props {
  staleClaims: StaleClaim[];
  partnerName: string;
  currency: string;
  canSave: boolean;
  clearingId: string | null;
  error: string;
  onClear: (claim: StaleClaim) => void;
}

export function SimpleStaleClaims({
  staleClaims,
  partnerName,
  currency,
  canSave,
  clearingId,
  error,
  onClear,
}: Props) {
  if (!staleClaims.length) return null;

  return (
    <section
      aria-label="Matches to clear"
      className="rounded-lg border border-caution/40 bg-surface p-4 space-y-2 shadow-card"
    >
      <h2 className="text-sm font-semibold text-caution">
        {staleClaims.length === 1 ? 'Match needs clearing' : 'Matches to clear'}
      </h2>
      {error && (
        <p role="alert" className="text-xs text-negative">
          {error}
        </p>
      )}
      <ul className="divide-y divide-border-light" aria-label="Changed or removed matches">
        {staleClaims.map((c) => {
          const amount = formatMoney(c.ownerAmount, currency);
          const label = c.merchant?.name ?? amount;
          return (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="text-text">
                  {partnerName} {c.reason === 'removed' ? 'removed' : 'changed'} an entry matched to
                  your payment.
                </p>
                <p className="text-xs text-text-tertiary">
                  {c.merchant?.name ? `${c.merchant.name} · ` : ''}
                  {formatDay(c.ownerDate)} · {amount}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={!canSave || clearingId === c.id}
                aria-label={`Clear match for ${label}`}
                onClick={() => onClear(c)}
              >
                Clear
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
