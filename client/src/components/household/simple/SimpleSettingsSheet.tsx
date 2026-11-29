import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import * as authApi from '../../../api/auth';
import { getSortPile, setSortDismissed } from '../../../api/households';
import { useCanSave } from '../../../hooks/useConnection';
import { useSetHouseholdMode } from '../../../hooks/useHouseholdMode';
import { useSignOut } from '../../../hooks/useServer';
import { formatMoney } from '../../../utils/currency';
import { formatDay } from '../../../utils/dates';
import { MIN_PASSWORD_LENGTH } from '../../auth/passwordRules';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Input } from '../../ui/Input';
import { Modal } from '../../ui/Modal';
import { SavingPausedHint } from '../../connection/SavingPausedHint';
import { refreshSimple } from './SimpleExpenseSheet';
import { sortPileKey } from './SimpleSortPile';

// The simple screen's Settings: payments set aside as not shared, the password, switching to
// the full app (everything done here is already in place there), and signing out.

interface Props {
  isOpen: boolean;
  onClose: () => void;
  groupId: string | null;
  currency: string;
}

export function SimpleSettingsSheet({ isOpen, onClose, groupId, currency }: Props) {
  const qc = useQueryClient();
  const canSave = useCanSave();
  const navigate = useNavigate();
  const setMode = useSetHouseholdMode();
  const signOut = useSignOut();
  const [showDismissed, setShowDismissed] = useState(false);
  const { data: dismissed } = useQuery({
    queryKey: [...sortPileKey(groupId ?? ''), 'dismissed'],
    queryFn: () => getSortPile(groupId!, { dismissed: true }),
    enabled: isOpen && !!groupId,
  });
  const putBack = useMutation({
    mutationFn: (id: string) => setSortDismissed(groupId!, id, false),
    onSuccess: () => refreshSimple(qc),
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settings">
      <div className="space-y-6">
        {groupId && (
          <section>
            <button
              type="button"
              aria-expanded={showDismissed}
              onClick={() => setShowDismissed(!showDismissed)}
              className="text-sm font-semibold text-text min-h-11"
            >
              Payments you didn’t share ({dismissed?.items.length ?? 0})
            </button>
            {showDismissed && (
              <ul className="divide-y divide-border-light border-t border-border-light">
                {(dismissed?.items ?? []).map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block text-text break-words">
                        {t.payeeName ?? t.importedPayee ?? 'Payment'}
                      </span>
                      <span className="block text-xs text-text-tertiary">
                        {formatDay(t.date)} · {formatMoney(t.amount, currency)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!canSave || putBack.isPending}
                      onClick={() => putBack.mutate(t.id)}
                    >
                      Put back to sort
                    </Button>
                  </li>
                ))}
                {dismissed?.items.length === 0 && (
                  <li className="py-2 text-xs text-text-tertiary">None.</li>
                )}
              </ul>
            )}
          </section>
        )}

        <ChangePassword />

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-text">Use the full Allotment</h3>
          <p className="text-xs text-text-tertiary">
            Budgets, reports and the rest of the app, with everything you did here already in place.
            You can come back to this screen from Settings.
          </p>
          <Button
            variant="secondary"
            disabled={!canSave || setMode.isPending}
            onClick={async () => {
              await setMode.mutateAsync(false);
              onClose();
              navigate('/dashboard', { replace: true });
            }}
          >
            Use the full Allotment
          </Button>
        </section>

        <section>
          <Button variant="ghost" onClick={() => void signOut()}>
            Sign out
          </Button>
        </section>
        <SavingPausedHint />
      </div>
    </Modal>
  );
}

function ChangePassword() {
  const id = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const change = useMutation({
    mutationFn: () => authApi.changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
      setMessage({ ok: true, text: 'Password changed. Other devices have been signed out.' });
    },
    onError: (e: Error) => setMessage({ ok: false, text: e.message }),
  });
  return (
    <section>
      <h3 className="text-sm font-semibold text-text">Change password</h3>
      <form
        className="space-y-3 mt-2"
        onSubmit={(e) => {
          e.preventDefault();
          setMessage(null);
          if (next.length < MIN_PASSWORD_LENGTH)
            return setMessage({
              ok: false,
              text: `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
            });
          if (next !== confirm)
            return setMessage({ ok: false, text: "The new passwords don't match." });
          change.mutate();
        }}
      >
        <Field label="Current password">
          <Input
            id={`${id}-current`}
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="New password">
          <Input
            id={`${id}-new`}
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <Field label="Confirm new password">
          <Input
            id={`${id}-confirm`}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        <Button type="submit" variant="secondary" disabled={change.isPending || !current || !next}>
          Change password
        </Button>
        {message && (
          <p
            role="status"
            className={`text-xs ${message.ok ? 'text-text-secondary' : 'text-negative'}`}
          >
            {message.text}
          </p>
        )}
      </form>
    </section>
  );
}
