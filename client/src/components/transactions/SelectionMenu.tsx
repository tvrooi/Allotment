import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCheck, CircleDashed, UserPen, Users, X } from 'lucide-react';
import { useHouseholds } from '../../hooks/useHouseholds';
import {
  useBulkEdit,
  type BulkChanges,
  type BulkResult,
  type EditTarget,
} from '../../hooks/useTransactionEdits';
import { useUndoStore } from '../../store/undoStore';
import { HouseholdIcon } from '../household/HouseholdIcon';
import { splitText, useShareWithHousehold } from '../household/ShareWithHousehold';
import { ContextMenu, type MenuItem, type MenuPoint } from '../ui/ContextMenu';

// The register's right-click (long-press, Shift+F10, ⋯, More actions) menu for the selected
// transactions. Every action applies to all of them at once, with no dialog: edits go through the
// existing bulk route (the server checks the count and skips rows an edit can't reach) and a
// toast offers Undo. A write elsewhere in this menu goes through a hook, never a request here.

interface Props {
  /** The open menu: where it opens (null = closed) */
  menu: { at: MenuPoint } | null;
  /** The selected rows as the bulk route takes them: the register's params plus their ids */
  target: EditTarget;
  /** How many rows are selected: the count the server checks the edit against */
  count: number;
  /** The selected rows sharing with a household accepts */
  shareableIds: string[];
  onClose: () => void;
  /** Empties the selection */
  onClearSelection: () => void;
}

/**
 * Stays mounted while the menu opens and closes, so an edit started from it can still report
 * back (the toast, the refresh) once the menu has closed.
 */
export function SelectionMenu({
  menu,
  target,
  count,
  shareableIds,
  onClose,
  onClearSelection,
}: Props) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: households = [] } = useHouseholds();
  const edit = useBulkEdit();
  const share = useShareWithHousehold();
  const announce = useUndoStore((s) => s.announce);

  if (!menu) return null;

  /** The one way an edit from this menu is applied: all selected rows, then Undo in the toast */
  const apply = (changes: BulkChanges, message: (changed: number, result: BulkResult) => string) =>
    edit.mutate(
      { ...target, changes, expectedCount: count, message },
      {
        onError: (e: Error) => {
          // The server's own message (a changed or removed row, say); then the list catches up
          announce(e.message, false);
          void qc.invalidateQueries({ queryKey: ['transactions'] });
        },
      },
    );

  const shareWith = (h: (typeof households)[number]) =>
    share.mutate(
      { groupId: h.id, ids: shareableIds, householdName: h.name },
      { onError: (e: Error) => announce(e.message, false) },
    );

  const noun = (n: number) => `transaction${n === 1 ? '' : 's'}`;
  const payee: MenuItem = {
    key: 'payee',
    label: 'Payee…',
    icon: <UserPen size={14} />,
    prompt: {
      title: `Payee for ${count.toLocaleString()} ${noun(count)}`,
      label: 'New payee',
      submitLabel: 'Apply',
      // A free-text name, as the Edit dialog took it
      onSubmit: (payeeName) =>
        apply(
          { payeeName },
          (changed, result) =>
            `Changed ${changed.toLocaleString()} of ${result.matched.toLocaleString()} ${noun(result.matched)}.`,
        ),
    },
  };

  const review: MenuItem = {
    key: 'review',
    label: 'Review',
    icon: <CheckCheck size={14} />,
    submenu: [
      {
        key: 'reviewed',
        label: 'Mark reviewed',
        icon: <CheckCheck size={14} />,
        onSelect: () => apply({ reviewed: true }, (n) => `Marked ${n} reviewed.`),
      },
      {
        key: 'not-reviewed',
        label: 'Mark not reviewed',
        icon: <CircleDashed size={14} />,
        onSelect: () => apply({ reviewed: false }, (n) => `Marked ${n} not reviewed.`),
      },
    ],
  };

  const shareLabel = `Share ${shareableIds.length.toLocaleString()} selected with`;
  const shareItem: MenuItem = !households.length
    ? {
        key: 'share',
        label: 'Share with a household…',
        hint: 'Set up a household first',
        icon: <Users size={14} />,
        separatorBefore: true,
        onSelect: () => navigate('/household'),
      }
    : !shareableIds.length
      ? {
          key: 'share',
          label: 'Share selected with',
          hint: 'None of these can be shared',
          icon: <Users size={14} />,
          separatorBefore: true,
          disabled: true,
        }
      : {
          key: 'share',
          label: shareLabel,
          hint:
            shareableIds.length < count
              ? `${(count - shareableIds.length).toLocaleString()} can't be shared`
              : undefined,
          icon: <Users size={14} />,
          separatorBefore: true,
          submenu: households.map((h) => ({
            key: h.id,
            label: h.name,
            hint: splitText(h),
            icon: <HouseholdIcon name={h.name} logo={h.logo} size="sm" />,
            onSelect: () => shareWith(h),
          })),
        };

  // The items that write: one list, so a rule that holds them all (saving paused) is one place
  const writing: MenuItem[] = [payee, review, shareItem];
  const items: MenuItem[] = [
    ...writing,
    {
      key: 'clear',
      label: 'Clear selection',
      icon: <X size={14} />,
      separatorBefore: true,
      onSelect: onClearSelection,
    },
  ];

  return (
    <ContextMenu
      items={items}
      at={menu.at}
      onClose={onClose}
      label={`Actions for ${count.toLocaleString()} selected transaction${count === 1 ? '' : 's'}`}
    />
  );
}
