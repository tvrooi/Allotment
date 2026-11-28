import type { ClaimSuggestion } from '../../../api/sharedHouseholds';
import { formatMoney } from '../../../utils/currency';
import { formatDay } from '../../../utils/dates';
import { Button } from '../../ui/Button';

// Pending repayment claims on the Household only screen: incoming repayments (money in) never
// appear in the sorting pile, and once the other person records the repayment the combined
// balance may already be square (hiding Settle up). Expose matched settlement claims directly.

export type MatchedSettlementSuggestion = ClaimSuggestion & {
  match: NonNullable<ClaimSuggestion['match']>;
};

export function incomingSettlementMatches(
  suggestions: readonly ClaimSuggestion[],
): MatchedSettlementSuggestion[] {
  return suggestions.filter(
    (s): s is MatchedSettlementSuggestion => s.kind === 'settlement' && s.match !== null,
  );
}

interface Props {
  suggestions: readonly ClaimSuggestion[];
  partnerName: string;
  currency: string;
  canSave: boolean;
  busy: boolean;
  error: string;
  onClaim: (suggestion: MatchedSettlementSuggestion) => void;
  onDismiss: (suggestion: MatchedSettlementSuggestion) => void;
}

export function SimpleRepaymentClaims({
  suggestions,
  partnerName,
  currency,
  canSave,
  busy,
  error,
  onClaim,
  onDismiss,
}: Props) {
  const matches = incomingSettlementMatches(suggestions);
  if (!matches.length) return null;

  return (
    <section
      aria-label="Repayments to match"
      className="rounded-lg border border-border-light bg-surface p-4 space-y-2 shadow-card"
    >
      <h2 className="text-sm font-semibold text-text">
        {matches.length === 1 ? 'Repayment to match' : 'Repayments to match'}
      </h2>
      {error && (
        <p role="alert" className="text-xs text-negative">
          {error}
        </p>
      )}
      <ul className="divide-y divide-border-light" aria-label="Repayment matches">
        {matches.map((s) => {
          const amount = formatMoney(s.amount, currency);
          return (
            <li key={`${s.ownerId}:${s.ownerEventId}`} className="py-2 space-y-2 text-sm">
              <div>
                <p className="text-text">
                  {s.direction === 'in'
                    ? `${partnerName} recorded paying you ${amount} — is it this?`
                    : `${partnerName} recorded you paying ${amount} — is it this?`}
                </p>
                <p className="text-xs text-text-tertiary">
                  {formatDay(s.match.date)} · {s.match.payeeName ?? 'Bank payment'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={!canSave || busy}
                  aria-label={`Yes, that’s it: repayment of ${amount}`}
                  onClick={() => onClaim(s)}
                >
                  Yes, that’s it
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canSave || busy}
                  aria-label={`Not mine: repayment of ${amount}`}
                  onClick={() => onDismiss(s)}
                >
                  Not mine
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
