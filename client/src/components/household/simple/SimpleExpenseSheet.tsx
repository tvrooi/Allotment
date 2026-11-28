import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  recordSettleUp,
  recordSharedExpense,
  shareTransactions,
  type HouseholdSplit,
} from '../../../api/households';
import { useCanSave } from '../../../hooks/useConnection';
import { todayIso } from '../../../utils/calendarDay';
import { formatDay } from '../../../utils/dates';
import { formatMoney } from '../../../utils/currency';
import { Modal } from '../../ui/Modal';
import { Button } from '../../ui/Button';
import { CurrencyInput } from '../../ui/CurrencyInput';
import { DatePicker } from '../../ui/DatePicker';
import { Field } from '../../ui/Field';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { SavingPausedHint } from '../../connection/SavingPausedHint';
import { describeSplit, SplitEditor } from '../SplitEditor';
import { simpleSplitEditorProps, simpleSplitError } from './simpleSplit';

// Household only mode's one sheet for adding: an expense (amount, what, who paid, split) or a
// repayment. From the sorting pile it shares that bank payment with a chosen split instead.

export interface SimplePerson {
  id: string;
  name: string;
  isSelf: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  currency: string;
  people: SimplePerson[];
  defaultSplit: HouseholdSplit | null;
  /** A payment from the sorting pile: its amount, day and payer (you) are fixed */
  payment?: { transactionId: string; amount: number; date: string; description: string } | null;
  /** After saving, with the shared entry when it was a bank payment (for Undo) */
  onSaved?: (shared?: { transactionId: string; eventId: string }) => void;
}

type Kind = 'expense' | 'repayment';

/** What adding anything changes on the simple screen */
export async function refreshSimple(qc: ReturnType<typeof useQueryClient>) {
  for (const key of ['households', 'shared-households', 'household-sort-pile', 'transactions'])
    await qc.invalidateQueries({ queryKey: [key] });
}

export function SimpleExpenseSheet(props: Props) {
  const { isOpen, onClose, groupId, currency, people, defaultSplit, payment, onSaved } = props;
  const qc = useQueryClient();
  const canSave = useCanSave();
  const self = people.find((p) => p.isSelf);
  const partner = people.find((p) => !p.isSelf);
  const [kind, setKind] = useState<Kind>('expense');
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState('');
  const [payerId, setPayerId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [split, setSplit] = useState<HouseholdSplit | null>(defaultSplit);
  const [changingSplit, setChangingSplit] = useState(false);
  const [direction, setDirection] = useState<'paid' | 'received'>('paid');
  const [error, setError] = useState('');

  // Fresh each time it opens, from the payment when there is one
  useEffect(() => {
    if (!isOpen) return;
    setKind('expense');
    setAmount(payment?.amount ?? 0);
    setDescription(payment?.description ?? '');
    setPayerId(self?.id ?? '');
    setDate(payment?.date ?? todayIso());
    setSplit(defaultSplit);
    setChangingSplit(!!payment);
    setDirection('paid');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on open only
  }, [isOpen, payment?.transactionId]);

  const save = useMutation({
    mutationFn: async () => {
      if (payment) {
        const result = await shareTransactions(
          groupId,
          [payment.transactionId],
          split ?? undefined,
        );
        const r = result.results[0];
        if (!r?.ok) throw new Error(r?.error ?? 'Could not share this payment');
        return { transactionId: payment.transactionId, eventId: r.eventId! };
      }
      if (kind === 'repayment') {
        if (!self || !partner) throw new Error('Nobody to repay yet');
        const [from, to] = direction === 'paid' ? [self, partner] : [partner, self];
        await recordSettleUp(
          groupId,
          { fromId: from.id, toId: to.id, amount },
          { from: from.name, to: to.name },
          date,
          // What is owed may be in the other person's records
          true,
        );
        return undefined;
      }
      await recordSharedExpense(groupId, {
        description: description.trim(),
        amount,
        payerId,
        date,
        people,
        split,
      });
      return undefined;
    },
    onSuccess: async (shared) => {
      await refreshSimple(qc);
      onSaved?.(shared);
      onClose();
    },
    onError: (e: Error) => setError(e.message),
  });

  const splitError =
    payment || kind === 'expense' ? simpleSplitError(split, amount, currency) : null;
  const ready =
    canSave &&
    amount > 0 &&
    !!date &&
    !splitError &&
    !changingSplit &&
    (payment || kind === 'repayment' || (description.trim() && payerId));
  const dirty = !payment && (amount > 0 || description.trim() !== '');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={payment ? 'Share this payment' : 'Add'}
      dirty={dirty}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) save.mutate();
        }}
      >
        {!payment && (
          <SegmentedControl
            label="What to add"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'expense', label: 'Expense' },
              { value: 'repayment', label: 'Repayment' },
            ]}
          />
        )}
        {payment ? (
          <p className="text-sm text-text">
            {payment.description} · {formatMoney(payment.amount, currency)} ·{' '}
            {formatDay(payment.date)} · you paid
          </p>
        ) : (
          <div>
            <label
              className="block text-sm font-medium text-text-secondary mb-1"
              htmlFor="simple-amount"
            >
              Amount
            </label>
            <CurrencyInput
              id="simple-amount"
              value={amount}
              onChange={setAmount}
              currency={currency}
            />
          </div>
        )}
        {!payment && kind === 'expense' && (
          <>
            <Field label="What">
              <Input
                value={description}
                maxLength={200}
                placeholder="Groceries"
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Select
              label="Paid by"
              value={payerId}
              onChange={setPayerId}
              options={people.map((p) => ({ value: p.id, label: p.isSelf ? 'You' : p.name }))}
            />
          </>
        )}
        {!payment && kind === 'repayment' && partner && (
          <SegmentedControl
            label="Who paid"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'paid', label: `You paid ${partner.name}` },
              { value: 'received', label: `${partner.name} paid you` },
            ]}
          />
        )}
        {!payment && <DatePicker label="Date" value={date} onChange={setDate} />}
        {(payment || kind === 'expense') && (
          <div className="space-y-1">
            {changingSplit ? (
              <SplitEditor
                {...simpleSplitEditorProps({
                  people,
                  split,
                  amount,
                  currency,
                  onSave: (s) => {
                    setSplit(s);
                    setChangingSplit(false);
                  },
                  onCancel: () => setChangingSplit(false),
                })}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {split && (
                  <span className="text-xs text-text-secondary">
                    Split: {describeSplit(split, people, currency)}
                  </span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setChangingSplit(true)}
                >
                  Change split
                </Button>
              </div>
            )}
            {splitError && !changingSplit && (
              <p role="alert" className="text-xs text-negative">
                {splitError}
              </p>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-negative">
            {error}
          </p>
        )}
        <SavingPausedHint />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready || save.isPending}>
            {payment ? 'Share' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
