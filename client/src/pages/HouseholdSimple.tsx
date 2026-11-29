import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Settings } from 'lucide-react';
import { apiFetch } from '../api/client';
import {
  createHousehold,
  getHouseholdEvents,
  getSortPile,
  removeClaim,
  removeHouseholdEvent,
  updateSortStartDate,
  type HouseholdSummary,
} from '../api/households';
import { importConfirm } from '../api/transactions';
import {
  acceptCombine,
  dismissSharedClaim,
  getClaimSuggestions,
  getCombinedRegister,
  getSharing,
  saveSharedNote,
  type CombinedEntry,
  type CombinedRegister,
  type HouseholdLink,
  type StaleClaim,
} from '../api/sharedHouseholds';
import { useCanSave } from '../hooks/useConnection';
import { useHouseholds } from '../hooks/useHouseholds';
import { useAuthStatus } from '../hooks/useServer';
import { todayIso } from '../utils/calendarDay';
import { formatMoney } from '../utils/currency';
import { formatDay } from '../utils/dates';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Modal } from '../components/ui/Modal';
import { PAGE_GUTTER } from '../components/ui/pageGutter';
import { Textarea } from '../components/ui/Textarea';
import { PayeeIcon } from '../components/payees/PayeeIcon';
import { SavingPausedHint } from '../components/connection/SavingPausedHint';
import { EditEntry } from '../components/household/EditEntry';
import { refreshClaims, useClaim } from '../components/household/ClaimList';
import { SettleUp } from '../components/household/SettleUp';
import { ShowOlder } from '../components/household/ShowOlder';
import { mapCombinedSettlements } from '../components/household/combinedSettleUp';
import { simpleBalanceText } from '../components/household/simple/simpleBalance';
import { SimpleRepaymentClaims } from '../components/household/simple/SimpleRepaymentClaims';
import { SimpleStaleClaims } from '../components/household/simple/SimpleStaleClaims';
import {
  refreshSimple,
  SimpleExpenseSheet,
  type SimplePerson,
} from '../components/household/simple/SimpleExpenseSheet';
import { SimpleSortPile, sortPileKey } from '../components/household/simple/SimpleSortPile';
import { SimpleUpload, type UploadResult } from '../components/household/simple/SimpleUpload';
import { SimpleSettingsSheet } from '../components/household/simple/SimpleSettingsSheet';

// Household only mode (/split, docs/HOUSEHOLDS.md): the whole app for someone who only splits
// costs with one other person. Who owes whom, recent entries, add an expense, upload a bank
// file and sort its payments, settle up. Every write goes through the same household routes as
// the full Household page; nothing here uses a budgeting word.

export default function HouseholdSimplePage() {
  const { data: auth } = useAuthStatus();
  const { data: households = [], isLoading: loadingHouseholds } = useHouseholds();
  const { data: sharing, isLoading: loadingSharing } = useQuery({
    queryKey: ['shared-households'],
    queryFn: getSharing,
  });
  const connected = useCanSave();
  const [settings, setSettings] = useState(false);
  const active = sharing?.links.find((l) => l.status === 'active' && l.groupId);
  const group = active ? households.find((h) => h.id === active.groupId) : undefined;
  // The combined household is never in the offline copy (utils/offline.ts), so offline it waits
  // for the server rather than showing the join screen
  const unreachable = !sharing && !connected;

  return (
    <div className="max-w-md mx-auto min-h-full flex flex-col">
      <header className={`${PAGE_GUTTER} pt-4 pb-2 flex items-center gap-2`}>
        <h1 className="flex-1 min-w-0 text-lg font-semibold text-text truncate">
          {group?.name ?? 'Allotment'}
        </h1>
        <button
          type="button"
          aria-label="Settings"
          onClick={() => setSettings(true)}
          className="p-2 min-w-11 min-h-11 flex items-center justify-center rounded-md text-text-secondary hover:bg-hover"
        >
          <Settings size={20} aria-hidden />
        </button>
      </header>

      {unreachable ? (
        <p role="status" className={`${PAGE_GUTTER} py-8 text-sm text-text-secondary text-center`}>
          You’re offline. Reconnect to see who owes whom and your shared entries.
        </p>
      ) : loadingHouseholds || loadingSharing ? (
        <div className={`${PAGE_GUTTER} py-6`}>
          <div className="h-32 rounded-lg bg-surface-alt animate-pulse" />
        </div>
      ) : active && group ? (
        <Combined link={active} group={group} />
      ) : (
        <Join
          invite={sharing?.links.find((l) => l.role === 'invitee' && l.status === 'pending')}
          households={households}
          linkedGroups={
            new Set((sharing?.links ?? []).flatMap((l) => (l.groupId ? [l.groupId] : [])))
          }
          meName={auth?.person?.name ?? 'Me'}
        />
      )}

      <SimpleSettingsSheet
        isOpen={settings}
        onClose={() => setSettings(false)}
        groupId={group?.id ?? null}
        currency={group?.currency ?? 'AUD'}
      />
    </div>
  );
}

/**
 * Not combined yet: accept the other person's request in one step. Their household is made here
 * to match theirs (the two of you, split equally), or one made on an earlier try is reused.
 */
function Join({
  invite,
  households,
  linkedGroups,
  meName,
}: {
  invite: HouseholdLink | undefined;
  households: HouseholdSummary[];
  linkedGroups: Set<string>;
  meName: string;
}) {
  const qc = useQueryClient();
  const canSave = useCanSave();
  const [error, setError] = useState('');
  const join = useMutation({
    mutationFn: async (link: HouseholdLink) => {
      const partner = link.partner.name.trim().toLowerCase();
      // A retry after a failed accept: the household made last time, not combined with anyone
      const reuse = households.find(
        (h) =>
          !linkedGroups.has(h.id) &&
          h.people.length === 2 &&
          h.people.some((p) => !p.isSelf && p.name.trim().toLowerCase() === partner),
      );
      let groupId: string;
      let partnerPersonId: string;
      if (reuse) {
        groupId = reuse.id;
        partnerPersonId = reuse.people.find((p) => !p.isSelf)!.id;
        await updateSortStartDate(groupId, { sortStartDate: todayIso() });
      } else {
        const made = await createHousehold({
          name: link.partnerGroupName ?? `Home with ${link.partner.name}`,
          currency: 'AUD',
          people: [meName, link.partner.name],
          selfIndex: 0,
          includeBills: false,
          sortStartDate: todayIso(),
        });
        groupId = made.group.id;
        partnerPersonId = made.people.find((p) => !p.isSelf)!.id;
      }
      await acceptCombine(link.id, { groupId, partnerPersonId });
    },
    onSuccess: async () => {
      setError('');
      await qc.invalidateQueries({ queryKey: ['households'] });
      await qc.invalidateQueries({ queryKey: ['shared-households'] });
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <div className={`${PAGE_GUTTER} py-6`}>
      {invite ? (
        <div className="rounded-lg border border-border-light bg-surface p-4 space-y-3 shadow-card">
          <p className="text-base text-text">
            <strong>{invite.partner.name}</strong> wants to share expenses with you.
          </p>
          <Button
            className="w-full"
            disabled={!canSave || join.isPending}
            onClick={() => join.mutate(invite)}
          >
            Join {invite.partnerGroupName ?? invite.partner.name}
          </Button>
          {error && (
            <p role="alert" className="text-sm text-negative">
              {error}
            </p>
          )}
          <SavingPausedHint />
        </div>
      ) : (
        <p className="text-sm text-text-secondary text-center py-8">
          Nothing to share yet. When someone asks to share expenses with you, it shows up here.
        </p>
      )}
    </div>
  );
}

function Combined({ link, group }: { link: HouseholdLink; group: HouseholdSummary }) {
  const qc = useQueryClient();
  const canSave = useCanSave();
  const [adding, setAdding] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [settling, setSettling] = useState(false);
  const [lastUpload, setLastUpload] = useState<UploadResult | null>(null);
  const [lookalikeError, setLookalikeError] = useState('');
  const [shown, setShown] = useState(100);
  const [open, setOpen] = useState<CombinedEntry | null>(null);
  const [staleError, setStaleError] = useState('');
  const [repaymentClaimError, setRepaymentClaimError] = useState('');
  const { data: register } = useQuery({
    queryKey: ['shared-households', link.id, 'register'],
    queryFn: () => getCombinedRegister(link.id),
  });
  const { data: pile } = useQuery({
    queryKey: sortPileKey(group.id),
    queryFn: () => getSortPile(group.id),
  });
  const { data: claimSuggestions = [] } = useQuery({
    queryKey: ['shared-households', link.id, 'claim-suggestions'],
    queryFn: () => getClaimSuggestions(link.id),
  });
  const claimRepayment = useClaim(link.id, group.id);
  const dismissRepayment = useMutation({
    mutationFn: (s: { ownerId: string; ownerEventId: string }) => dismissSharedClaim(link.id, s),
    onSuccess: async () => {
      setRepaymentClaimError('');
      await refreshSimple(qc);
      await refreshClaims(qc);
    },
    onError: (err: Error) => setRepaymentClaimError(err.message),
  });
  const addLookalikes = useMutation({
    mutationFn: (u: UploadResult) => importConfirm(u.accountId, u.possibleDuplicates),
    onSuccess: async () => {
      setLookalikeError('');
      setLastUpload(null);
      await refreshSimple(qc);
    },
    onError: (err: Error) => setLookalikeError(err.message),
  });
  const clearStale = useMutation({
    mutationFn: (c: StaleClaim) => removeClaim(group.id, c.id),
    onSuccess: async () => {
      setStaleError('');
      await refreshSimple(qc);
      await refreshClaims(qc);
    },
    onError: (err: Error) => setStaleError(err.message),
  });

  const currency = register?.currency ?? group.currency;
  const people: SimplePerson[] = group.people.map((p) => ({ ...p, isSelf: !!p.isSelf }));
  const self = people.find((p) => p.isSelf);
  const partnerName = link.partner.name;
  const balance = register && simpleBalanceText(register.people, currency);
  const combined =
    register && self && link.partnerPersonId
      ? mapCombinedSettlements(register, { selfId: self.id, partnerPersonId: link.partnerPersonId })
      : null;
  const toSort = pile?.items.length ?? 0;

  return (
    <>
      <div className={`${PAGE_GUTTER} flex-1 space-y-5 pb-28`}>
        <section
          aria-label="Balance"
          className="rounded-lg border border-border-light bg-surface p-4 shadow-card"
        >
          {balance ? (
            <>
              <p className="text-sm text-text-secondary">{balance.headline}</p>
              {balance.amount && (
                <p
                  className={`text-3xl font-semibold tabular-nums ${balance.tone === 'owe' ? 'text-negative' : 'text-positive'}`}
                >
                  {balance.amount}
                </p>
              )}
              {combined && combined.settlements.length > 0 && (
                <Button className="mt-3" onClick={() => setSettling(true)} disabled={!canSave}>
                  Settle up
                </Button>
              )}
            </>
          ) : (
            <div className="h-16 rounded bg-surface-alt animate-pulse" />
          )}
        </section>

        {toSort > 0 && (
          <button
            type="button"
            onClick={() => setSorting(true)}
            className="w-full flex items-center justify-between rounded-lg bg-brand-100 px-4 py-3 text-sm font-medium text-brand-700 min-h-11"
          >
            <span>
              {toSort} {toSort === 1 ? 'payment' : 'payments'} to sort
            </span>
            <span aria-hidden>›</span>
          </button>
        )}

        {lastUpload && lastUpload.possibleDuplicates.length > 0 && (
          <div className="space-y-1">
            <p className="text-sm text-text-secondary flex flex-wrap items-center gap-2">
              {lastUpload.possibleDuplicates.length} looked like ones you already have, left out.
              <Button
                size="sm"
                variant="ghost"
                disabled={!canSave || addLookalikes.isPending}
                onClick={() => addLookalikes.mutate(lastUpload)}
              >
                Add them
              </Button>
            </p>
            {lookalikeError && (
              <p role="alert" className="text-xs text-negative">
                {lookalikeError}
              </p>
            )}
          </div>
        )}

        <SimpleRepaymentClaims
          suggestions={claimSuggestions}
          partnerName={partnerName}
          currency={currency}
          canSave={canSave}
          busy={claimRepayment.isPending || dismissRepayment.isPending}
          error={repaymentClaimError}
          onClaim={(s) =>
            claimRepayment.mutate(
              {
                ownerId: s.ownerId,
                ownerEventId: s.ownerEventId,
                transactionId: s.match.transactionId,
              },
              {
                onSuccess: () => {
                  setRepaymentClaimError('');
                  void refreshSimple(qc);
                },
                onError: (err: Error) => setRepaymentClaimError(err.message),
              },
            )
          }
          onDismiss={(s) =>
            dismissRepayment.mutate({ ownerId: s.ownerId, ownerEventId: s.ownerEventId })
          }
        />

        {register && (
          <SimpleStaleClaims
            staleClaims={register.staleClaims}
            partnerName={partnerName}
            currency={currency}
            canSave={canSave}
            clearingId={clearStale.isPending ? (clearStale.variables?.id ?? null) : null}
            error={staleError}
            onClear={(c) => clearStale.mutate(c)}
          />
        )}

        <section aria-labelledby="simple-recent">
          <h2 id="simple-recent" className="text-sm font-semibold text-text">
            Recent
          </h2>
          {!register ? (
            <div className="h-24 mt-2 rounded-lg bg-surface-alt animate-pulse" />
          ) : register.entries.length === 0 ? (
            <p className="text-sm text-text-tertiary mt-2">Nothing yet.</p>
          ) : (
            <>
              <ul className="mt-1 divide-y divide-border-light">
                {register.entries.slice(0, shown).map((e) => (
                  <li key={e.key}>
                    <button
                      type="button"
                      onClick={() => setOpen(e)}
                      className="w-full flex items-center gap-3 py-2.5 text-left min-h-11"
                    >
                      <PayeeIcon
                        name={e.merchant?.name ?? e.description}
                        logo={e.merchant?.logo ?? null}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-text truncate">
                          {e.kind === 'settlement'
                            ? 'Repayment'
                            : (e.merchant?.name ?? e.description)}
                        </span>
                        <span className="block text-xs text-text-tertiary">
                          {formatDay(e.date)} · {payerName(e, register)}
                        </span>
                      </span>
                      <span className="text-sm tabular-nums text-text shrink-0">
                        {formatMoney(e.amount, currency)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <ShowOlder
                older={register.entries.length - shown > 0 ? register.entries.length - shown : 0}
                onClick={() => setShown((n) => n + 100)}
              />
            </>
          )}
        </section>
      </div>

      <div className="sticky bottom-0 border-t border-border-light bg-page px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="relative flex gap-2">
          <Button className="flex-1" disabled={!canSave} onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden /> Add expense
          </Button>
          <SimpleUpload
            onDone={(u) => {
              setLookalikeError('');
              setLastUpload(u);
              if (u.outflows > 0) setSorting(true);
            }}
          />
        </div>
        <SavingPausedHint className="mt-1 text-center" />
      </div>

      <SimpleExpenseSheet
        isOpen={adding}
        onClose={() => setAdding(false)}
        groupId={group.id}
        currency={currency}
        people={people}
        defaultSplit={group.defaultSplit}
      />

      <Modal isOpen={sorting} onClose={() => setSorting(false)} title="Payments to sort">
        <SimpleSortPile
          groupId={group.id}
          linkId={link.id}
          currency={currency}
          partnerName={partnerName}
          people={people}
          defaultSplit={group.defaultSplit}
        />
      </Modal>

      <Modal isOpen={settling} onClose={() => setSettling(false)} title="Settle up">
        {combined && (
          <SettleUp
            bare
            groupId={group.id}
            currency={currency}
            people={people.map((p) => ({ ...p, isSelf: p.isSelf ? 1 : 0 }))}
            settlements={combined.settlements}
            poolOwed={[]}
            advance
            combinedDirect={combined.combinedDirect}
          />
        )}
      </Modal>

      {open && register && (
        <EntrySheet
          entry={open}
          register={register}
          link={link}
          group={group}
          people={people}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/** "You", the other person's name, or a housemate's (never "the household account") */
function payerName(e: CombinedEntry, register: CombinedRegister, of = e.payer) {
  const p = register.people.find((x) => x.key === of);
  return p ? (p.isMe ? 'You' : p.name) : 'Shared money';
}

/** One entry: its split, the shared note, who recorded it; Edit and Remove when it is yours */
function EntrySheet({
  entry: e,
  register,
  link,
  group,
  people,
  onClose,
}: {
  entry: CombinedEntry;
  register: CombinedRegister;
  link: HouseholdLink;
  group: HouseholdSummary;
  people: SimplePerson[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const canSave = useCanSave();
  const [note, setNote] = useState(e.note?.text ?? '');
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const money = (n: number) => formatMoney(n, register.currency);
  const { data: events } = useQuery({
    queryKey: ['households', group.id, 'events'],
    queryFn: () => getHouseholdEvents(group.id),
    enabled: editing,
  });
  const local = events?.find((x) => x.id === e.eventId);
  const done = async () => {
    setError('');
    await refreshSimple(qc);
  };
  const saveNote = useMutation({
    mutationFn: () =>
      saveSharedNote(link.id, { ownerId: e.ownerId, eventId: e.eventId, text: note }),
    onSuccess: done,
    onError: (err: Error) => setError(err.message),
  });
  const remove = useMutation({
    mutationFn: () => removeHouseholdEvent(group.id, e.eventId),
    onSuccess: async () => {
      await done();
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });
  const edit = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch(`/households/${group.id}/events/${e.eventId}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      setEditing(false);
      await done();
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  const clearMatch = useMutation({
    mutationFn: (claimId: string) => removeClaim(group.id, claimId),
    onSuccess: async () => {
      await done();
      await refreshClaims(qc);
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <>
      <Modal isOpen={!editing} onClose={onClose} title={e.description}>
        <div className="space-y-4 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-text-tertiary">Amount</dt>
            <dd className="text-text tabular-nums">{money(e.amount)}</dd>
            <dt className="text-text-tertiary">Date</dt>
            <dd className="text-text">{formatDay(e.date)}</dd>
            <dt className="text-text-tertiary">{e.kind === 'settlement' ? 'From' : 'Paid by'}</dt>
            <dd className="text-text">{payerName(e, register)}</dd>
            {e.recipient && (
              <>
                <dt className="text-text-tertiary">To</dt>
                <dd className="text-text">{payerName(e, register, e.recipient)}</dd>
              </>
            )}
            <dt className="text-text-tertiary">Added by</dt>
            <dd className="text-text">{e.mine ? 'You' : link.partner.name}</dd>
          </dl>
          {e.shares.length > 0 && (
            <table className="w-full">
              <caption className="text-left font-semibold text-text-secondary">Split</caption>
              <tbody>
                {e.shares.map((s) => (
                  <tr key={s.person}>
                    <td className="py-0.5 text-text">{payerName(e, register, s.person)}</td>
                    <td className="py-0.5 text-right tabular-nums">{money(s.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {e.claim && !e.claim.stale && (
            <p className="text-text-secondary">
              Matched to {e.claim.mine ? 'your' : `${e.claim.claimantName}'s`} payment
              {e.claim.merchant ? ` at ${e.claim.merchant.name}` : ''}.
            </p>
          )}
          {e.claim?.stale && (
            <div className="space-y-2">
              <p className="text-caution">This changed after it was matched: match it again.</p>
              {e.claim.mine && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!canSave || clearMatch.isPending}
                  onClick={() => clearMatch.mutate(e.claim!.id)}
                >
                  Clear match
                </Button>
              )}
            </div>
          )}
          <div>
            <label
              className="block font-semibold text-text-secondary"
              htmlFor={`simple-note-${e.key}`}
            >
              Note for you both
            </label>
            <Textarea
              id={`simple-note-${e.key}`}
              value={note}
              maxLength={2000}
              rows={2}
              onChange={(ev) => setNote(ev.target.value)}
              className="mt-1 w-full"
            />
            <Button
              size="sm"
              variant="secondary"
              className="mt-1"
              disabled={!canSave || saveNote.isPending || note.trim() === (e.note?.text ?? '')}
              onClick={() => saveNote.mutate()}
            >
              Save note
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-negative">
              {error}
            </p>
          )}
          {e.mine ? (
            <div className="flex gap-2">
              <Button variant="secondary" disabled={!canSave} onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button variant="ghost" disabled={!canSave} onClick={() => setRemoving(true)}>
                Remove
              </Button>
            </div>
          ) : (
            <p className="text-xs text-text-tertiary">Only {link.partner.name} can change this.</p>
          )}
          <SavingPausedHint />
        </div>
      </Modal>
      {editing && local && (
        <EditEntry
          entry={local}
          people={people}
          currency={register.currency}
          hasPool={false}
          descriptionOnly={(events ?? []).some((x) => x.reversesId === local.id)}
          saving={edit.isPending}
          error={error}
          onSave={(body) => edit.mutate(body)}
          onClose={() => setEditing(false)}
        />
      )}
      <ConfirmModal
        isOpen={removing}
        onClose={() => setRemoving(false)}
        onConfirm={() => {
          setRemoving(false);
          remove.mutate();
        }}
        title="Remove"
        message={`Remove “${e.description}”? ${link.partner.name} won’t see it any more.`}
        confirmLabel="Remove"
        danger
      />
    </>
  );
}
