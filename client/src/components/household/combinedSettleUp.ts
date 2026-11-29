import type { CombinedDirect, SettleUpTransfer } from '../../api/households';
import type { CombinedRegister } from '../../api/sharedHouseholds';

/**
 * A combined household's settle-up (the gateway's suggestSettlements over both ledgers), in the
 * viewer's own budget's terms: the viewer and the partner become this household's people, and a
 * transfer involving anyone else (the other side's housemates) is that side's to record.
 * `combinedDirect` is what the viewer and partner owe each other (negative = the viewer owes),
 * so the viewer's own bank payment can be offered as the repayment.
 */
export function mapCombinedSettlements(
  register: Pick<CombinedRegister, 'people' | 'settlements'>,
  local: { selfId: string; partnerPersonId: string },
): { settlements: SettleUpTransfer[]; combinedDirect: CombinedDirect | null } {
  const me = register.people.find((p) => p.isMe)?.key;
  const partner = register.people.find((p) => p.isPartner)?.key;
  const localId = (key: string) =>
    key === me ? local.selfId : key === partner ? local.partnerPersonId : null;
  const settlements = register.settlements.flatMap((t) => {
    const fromId = localId(t.fromId);
    const toId = localId(t.toId);
    return fromId && toId ? [{ fromId, toId, amount: t.amount }] : [];
  });
  const owed = settlements.reduce(
    (n, t) => n + (t.fromId === local.selfId ? -t.amount : t.amount),
    0,
  );
  return {
    settlements,
    combinedDirect: owed ? { partnerPersonId: local.partnerPersonId, owed } : null,
  };
}
