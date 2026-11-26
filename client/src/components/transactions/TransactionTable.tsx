import { listedAmount } from './RoundUp';
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Receipt, SearchX, Upload, Link2, MoreHorizontal } from 'lucide-react';
import { ShareWithHousehold } from '../household/ShareWithHousehold';
import { MenuTarget, type MenuPoint } from '../ui/ContextMenu';
import { TransactionContextMenu, whyNotShareable } from './TransactionContextMenu';
import { SelectionMenu } from './SelectionMenu';
import { useTransactions } from '../../hooks/useTransactions';
import {
  SelectionSummary,
  canSelectAll,
  SELECT_ALL_TITLE,
  selectAllLabel,
} from './SelectionSummary';
import { SaveViewModal } from './SavedViews';
import { useCategories } from '../../hooks/useCategories';
import { usePayees } from '../../hooks/usePayees';
import { useAccounts } from '../../hooks/useAccounts';
import { TransactionFilters } from './TransactionFilters';
import {
  activeFilterCount,
  DEFAULT_FILTERS,
  registerParams,
  type FilterState,
  type ScopeDimension,
} from '../../utils/transactionFilters';
import { TransactionFormRow } from './TransactionFormRow';
import { BankFedNotice } from './BankFedNotice';
import { TransactionRow, type RowSelection } from './TransactionRow';
import { TransactionCard } from './TransactionCard';
import { WaitingTransactions } from './WaitingTransactions';
import { TransferSuggestions } from './TransferSuggestions';
import { Modal } from '../ui/Modal';
import { useIsPhone } from '../../hooks/useIsPhone';
import { TransactionDetailPanel } from './TransactionDetailPanel';
import { ImportModal } from './ImportModal';
import { Button, ButtonLink } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { useOpenFromLink } from '../../hooks/useOpenFromLink';
import { useScrollMemory } from '../../hooks/useScrollMemory';
import { useAddTransaction } from '../../hooks/useOffline';
import { formatCurrency } from '../../utils/currency';
import { transactionValue } from '../../utils/accountMoney';
import { formatMoney } from '../../utils/currency';
import { useAccountCurrency, useBudgetCurrency } from '../../hooks/useCurrency';
import type { CategoryGroup, Transaction } from '../../types';
import { transferTargets } from '../../utils/addTransaction';
import type { CreateTransactionData } from '../../api/transactions';
import { formatDay, formatDayLong } from '../../utils/dates';
import { connectedBanksLink } from '../../utils/movedSections';
import {
  emptySelection,
  selectAll,
  isSelected,
  prune,
  selectedIds,
  selectionTarget,
  selectRange,
  toggle,
  type RegisterSelection,
} from '../../utils/registerSelection';

/** Rows drawn at a time: every match is loaded, but drawing thousands at once is slow */
const ROWS_PER_PAGE = 300;

/** A register row or phone card, found by its transaction (rows carry data-tx-id) */
const rowElement = (id: string) =>
  document.querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(id)}"]`);

interface Props {
  budgetReport?: boolean;
  accountId?: string;
  categoryId?: string;
  categoryIds?: string[];
  categoryGroupId?: string;
  uncategorized?: boolean;
  /** A merchant drill-down: its payee record, or its stored name ('' = no payee) */
  payeeIds?: string[];
  payeeName?: string;
  from?: string;
  to?: string;
  month?: string;
  onClearMonth?: () => void;
  overlayDetail?: boolean;
  /** All Transactions: opens the add-transaction dialog from the empty state */
  onAddTransaction?: () => void;
  /** Filters to start with (All Transactions reads them from its URL) */
  initialFilters?: FilterState;
  /** A palette destination, consumed once when this register mounts */
  initialDetailId?: string;
  /** Called whenever the filters change (All Transactions writes them to its URL) */
  onFiltersChange?: (filters: FilterState) => void;
  /** All Transactions: the filters can be saved as a view */
  canSaveView?: boolean;
}

export function TransactionTable({
  budgetReport,
  accountId,
  categoryId,
  categoryIds,
  categoryGroupId,
  uncategorized,
  payeeIds,
  payeeName,
  from,
  to,
  month,
  onClearMonth,
  overlayDetail,
  onAddTransaction,
  initialFilters,
  initialDetailId,
  onFiltersChange,
  canSaveView,
}: Props) {
  const [filters, setFilters] = useState<FilterState>(
    () =>
      initialFilters ?? {
        ...DEFAULT_FILTERS,
        // A category's or payee's list shows all of its history
        datePreset:
          categoryId || categoryIds?.length || categoryGroupId || payeeIds?.length
            ? 'all'
            : DEFAULT_FILTERS.datePreset,
      },
  );
  // Report changes after render, so the URL follows the filters (and back/forward restore them)
  const reported = useRef(filters);
  useEffect(() => {
    if (reported.current === filters) return;
    reported.current = filters;
    onFiltersChange?.(filters);
  }, [filters, onFiltersChange]);
  const [showAdd, setShowAdd] = useState(false);
  // The account a new entry goes to: the register's own unless moved to Cash
  const [addTo, setAddTo] = useState<string | null>(null);
  const target = addTo ?? accountId;
  const [savingView, setSavingView] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(initialDetailId ?? null);
  // Back and Forward return to where the list was (#245)
  const scrollMemory = useScrollMemory('register');
  const [showImport, setShowImport] = useState(false);
  // The rows selected to act on together: null when not selecting
  const [selected, setSelected] = useState<RegisterSelection | null>(null);
  const selectionBarRef = useRef<HTMLDivElement>(null);
  const selectTriggerRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const focusBarOnSelect = useRef(false);
  const restoreFocusOnDone = useRef(false);
  const startSelecting = (next: RegisterSelection, trigger?: HTMLElement | null) => {
    if (trigger !== undefined) returnFocusRef.current = trigger;
    focusBarOnSelect.current = true;
    setSelected(next);
  };
  const finishSelecting = () => {
    restoreFocusOnDone.current = true;
    setSelected(null);
  };
  useEffect(() => {
    if (selected) {
      if (focusBarOnSelect.current) {
        focusBarOnSelect.current = false;
        selectionBarRef.current?.focus();
      }
      return;
    }
    if (restoreFocusOnDone.current) {
      restoreFocusOnDone.current = false;
      const target =
        returnFocusRef.current?.isConnected && !returnFocusRef.current.closest('[inert]')
          ? returnFocusRef.current
          : selectTriggerRef.current;
      returnFocusRef.current = null;
      target?.focus();
    }
  }, [selected]);
  // The right-click (long-press, Shift+F10, ⋯) menu: which transaction, and where
  const [menu, setMenu] = useState<{ tx: Transaction; at: MenuPoint } | null>(null);
  // The same gestures on a selected row (and the bar's More actions) open the selection's menu
  const [selectionMenu, setSelectionMenu] = useState<{ at: MenuPoint } | null>(null);

  const showAccountCol = !accountId;

  // What this page fixes the register to: not offered as a filter
  const scopes = useMemo(() => {
    const fixed: ScopeDimension[] = [];
    if (accountId) fixed.push('account');
    if (categoryId || categoryIds?.length || categoryGroupId || uncategorized)
      fixed.push('category');
    if (payeeIds?.length || payeeName !== undefined) fixed.push('payee');
    return fixed;
  }, [accountId, categoryId, categoryIds, categoryGroupId, uncategorized, payeeIds, payeeName]);
  const params = useMemo(
    () =>
      registerParams(filters, {
        accountId,
        budgetReport,
        categoryId,
        categoryIds,
        categoryGroupId,
        uncategorized,
        payeeIds,
        payeeName,
        from,
        to,
        month,
      }),
    [
      budgetReport,
      filters,
      accountId,
      categoryId,
      categoryIds,
      categoryGroupId,
      uncategorized,
      payeeIds,
      payeeName,
      from,
      to,
      month,
    ],
  );
  const { data: transactions = [], isLoading, isSuccess } = useTransactions(params);
  // Whether there are any transactions at all here, to tell "nothing yet" from "filtered out"
  const scoped = Boolean(
    categoryId ||
    categoryIds?.length ||
    categoryGroupId ||
    uncategorized ||
    payeeIds?.length ||
    payeeName !== undefined ||
    month ||
    from ||
    to,
  );
  const { data: anyTransactions = [] } = useTransactions(
    accountId ? { accountId, limit: 1 } : { limit: 1 },
  );
  const isFirstRun = !scoped && anyTransactions.length === 0;
  const filtersChanged = activeFilterCount(filters) > 0;
  const { data: groups = [] } = useCategories();
  const { data: payees = [] } = usePayees();
  const { data: accounts = [] } = useAccounts();

  const newTx = useAddTransaction();
  const startAdd = () => {
    setAddTo(null);
    setShowAdd(true);
    setDetailId(null);
  };
  useOpenFromLink('import', () => accountId && setShowImport(true));
  useOpenFromLink('add', () => accountId && startAdd());
  // Phones: cards instead of rows, the entry form in a sheet, and details full screen
  const isPhone = useIsPhone();
  const overlay = overlayDetail || isPhone;

  const categoryMap = useMemo(() => {
    const map = new Map<string, { name: string; icon: string | null }>();
    for (const g of groups as CategoryGroup[]) {
      for (const c of g.categories) map.set(c.id, { name: c.name, icon: c.icon });
    }
    return map;
  }, [groups]);

  // Offered as "Transfer: name" when categorizing a transaction
  const transferAccounts = useMemo(() => transferTargets(accounts), [accounts]);

  const accountInfoMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, { name: a.name, type: a.type, logo: a.logo }])),
    [accounts],
  );

  const selectedTx = useMemo(
    () => (detailId ? (transactions.find((tx) => tx.id === detailId) ?? null) : null),
    [detailId, transactions],
  );

  const [panelMounted, setPanelMounted] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const panelTxRef = useRef<typeof selectedTx>(null);

  if (selectedTx) panelTxRef.current = selectedTx;
  const panelTx = selectedTx ?? panelTxRef.current;

  const hasSelectedTx = !!selectedTx;
  useEffect(() => {
    if (hasSelectedTx) {
      setPanelMounted(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setPanelVisible(true));
      });
    } else {
      setPanelVisible(false);
    }
  }, [hasSelectedTx]);

  const handlePanelTransitionEnd = useCallback(() => {
    if (!panelVisible) {
      setPanelMounted(false);
      panelTxRef.current = null;
    }
  }, [panelVisible]);

  // Day totals: one account's register adds its own amounts (in its currency); all accounts
  // together add their values in the budget's currency
  const ownCurrency = useAccountCurrency()(accountId);
  const budgetCurrency = useBudgetCurrency();
  const dayAmount = (t: (typeof transactions)[number]) => {
    const value = accountId ? t.amount : transactionValue(t);
    // A purchase counts at its listed total (RoundUp.tsx); the round-up is in the account's
    // currency, so it is added only when the value is too
    return value === t.amount ? listedAmount(t) : value;
  };
  const groupedByDate = useMemo(() => {
    const result: Array<{ date: string; txs: typeof transactions; total: number }> = [];
    let currentDate = '';
    let currentTxs: typeof transactions = [];

    for (const tx of transactions) {
      if (tx.date !== currentDate) {
        if (currentTxs.length > 0) {
          result.push({
            date: currentDate,
            txs: currentTxs,
            total: currentTxs.reduce((sum, t) => sum + Math.abs(dayAmount(t)), 0),
          });
        }
        currentDate = tx.date;
        currentTxs = [tx];
      } else {
        currentTxs.push(tx);
      }
    }

    if (currentTxs.length > 0) {
      result.push({
        date: currentDate,
        txs: currentTxs,
        total: currentTxs.reduce((sum, t) => sum + Math.abs(dayAmount(t)), 0),
      });
    }

    return result;
  }, [transactions, accountId]);

  // How many rows to draw, back to one page whenever the filters change
  const [shown, setShown] = useState({ params, rows: ROWS_PER_PAGE });
  const shownRows = shown.params === params ? shown.rows : ROWS_PER_PAGE;
  // Whole days only, so a day's total always matches the rows under it
  const visibleGroups = useMemo(() => {
    const result: typeof groupedByDate = [];
    let rows = 0;
    for (const group of groupedByDate) {
      if (rows >= shownRows) break;
      result.push(group);
      rows += group.txs.length;
    }
    return result;
  }, [groupedByDate, shownRows]);
  const hiddenRows = transactions.length - visibleGroups.reduce((sum, g) => sum + g.txs.length, 0);

  // Previous and next walk the same rows the register lists, in its order (filters and search
  // included), drawing more rows when the next one isn't shown yet. Opening a row writes nothing.
  const detailIndex = selectedTx ? transactions.indexOf(selectedTx) : -1;
  const stepTo = (index: number) => {
    const target = transactions[index];
    if (!target) return undefined;
    return () => {
      if (index >= shownRows) setShown({ params, rows: index + 1 });
      setDetailId(target.id);
    };
  };
  const openPrevious = detailIndex > 0 ? stepTo(detailIndex - 1) : undefined;
  const openNext = detailIndex >= 0 ? stepTo(detailIndex + 1) : undefined;
  // Keep the open row in sight beside the panel
  useEffect(() => {
    if (detailId && !overlay) rowElement(detailId)?.scrollIntoView({ block: 'nearest' });
  }, [detailId, overlay]);
  // Closing returns the keyboard to the row whose details were open
  const closeDetail = () => {
    const id = detailId;
    setDetailId(null);
    if (id) rowElement(id)?.focus();
  };
  // What sharing accepts, as the row's own menu decides (whyNotShareable), and not already
  // linked to a household entry (the server leaves those alone)
  // (whyNotShareable also leaves out a payment claimed for the other person's entry)
  const shareable = (t: (typeof transactions)[number]) =>
    !whyNotShareable(t) && !t.household && !t.householdClaim;
  // The listed rows' ids, in the register's order: what a selection is read against
  const listedIds = useMemo(() => transactions.map((t) => t.id), [transactions]);
  // A filter, a refresh or an edit that moves rows out of the list drops them from the selection,
  // so a row that isn't listed is never acted on (prune hands back the same selection if nothing
  // went, so this settles). Not while the list is still loading: it is empty then.
  useEffect(() => {
    if (!isSuccess) return;
    // Nothing is listed, so nothing can be selected: selecting ends
    setSelected((p) => (p && listedIds.length > 0 ? prune(p, listedIds) : null));
  }, [listedIds, isSuccess]);
  // A whole-list selection is of the list as filtered when it was made: another list is chosen by
  // another Select all, so a whole-list action never carries over to rows the owner has not
  // seen. By value (a JSON key), so a re-render with equal params keeps it. Hand-picked rows stay,
  // pruned to what is still listed.
  const paramsKey = JSON.stringify(params);
  useEffect(() => {
    setSelected((p) => (p?.kind === 'all' ? emptySelection : p));
  }, [paramsKey]);
  // The selected rows, in the list's order (the order the bulk request carries them in)
  const ticked = selected ? selectedIds(selected, listedIds) : [];
  // Select all, with no row unticked since: the bar says so and shares the list by its filters
  const wholeList = selected?.kind === 'all' && selected.except.size === 0;
  const shareableTicked = selected
    ? transactions.filter((t) => isSelected(selected, t.id) && shareable(t)).map((t) => t.id)
    : [];
  // A selected row opens the selection's menu; any other row opens its own
  const openMenu = (tx: Transaction, at: MenuPoint) =>
    selected && isSelected(selected, tx.id) ? setSelectionMenu({ at }) : setMenu({ tx, at });
  // Cmd or Ctrl+click toggles a row, Shift+click selects the range from the last one toggled;
  // neither opens the details (a plain click does outside select mode). Captured, so modifier
  // gestures work before the row or card handles a click.
  const modifierClick = (e: React.MouseEvent, id: string) => {
    if (!e.shiftKey && !e.metaKey && !e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    const range = e.shiftKey;
    if (!selected) returnFocusRef.current = selectTriggerRef.current;
    setSelected((p) =>
      range ? selectRange(p ?? emptySelection, listedIds, id) : toggle(p ?? emptySelection, id),
    );
  };
  const rowSelection = (tx: Transaction): RowSelection | undefined =>
    selected
      ? {
          selected: isSelected(selected, tx.id),
          onToggle: () => setSelected((p) => toggle(p ?? emptySelection, tx.id)),
        }
      : undefined;
  const withSelectGestures = (tx: (typeof transactions)[number], row: React.ReactNode) => (
    <div
      key={tx.id}
      className="contents"
      // A Shift press would also select text between the two rows
      onMouseDownCapture={(e) => e.shiftKey && e.preventDefault()}
      onClickCapture={(e) => modifierClick(e, tx.id)}
    >
      {row}
    </div>
  );

  function handleCreate(data: CreateTransactionData) {
    if (data.categoryId?.startsWith('transfer:') && target) {
      const otherId = data.categoryId.slice('transfer:'.length);
      // An outflow sends money to the other account, an inflow brings it in from there
      const outflow = data.amount < 0;
      newTx.add(
        {
          kind: 'transfer',
          data: {
            fromAccountId: outflow ? target! : otherId,
            toAccountId: outflow ? otherId : target!,
            date: data.date,
            amount: Math.abs(data.amount),
            notes: data.notes,
          },
        },
        () => setShowAdd(false),
      );
      return;
    }
    newTx.add({ kind: 'transaction', data }, () => setShowAdd(false));
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <TransactionFilters
        state={filters}
        onChange={(f) => {
          if (month && onClearMonth) onClearMonth();
          setFilters(f);
        }}
        scopes={scopes}
        onSaveView={canSaveView ? () => setSavingView(true) : undefined}
        externalMonth={month}
        externalRange={from && to ? `${formatDay(from)} – ${formatDay(to)}` : undefined}
      />
      {savingView && <SaveViewModal filters={filters} onClose={() => setSavingView(false)} />}
      <div className="relative">
        <div
          inert={Boolean(selected)}
          className={`px-6 max-md:px-4 py-4 max-md:py-3 border-b border-border-light bg-page flex flex-wrap gap-2 justify-between items-center ${transactions.length > 0 || selected ? 'min-h-24 max-md:min-h-36' : ''} ${selected ? 'invisible' : ''}`}
        >
          <SelectionSummary
            params={params}
            loadedCount={transactions.length}
            fixedAccount={Boolean(accountId)}
            selectRef={selectTriggerRef}
            onSelect={(trigger) => startSelecting(emptySelection, trigger)}
            onSelectAll={(trigger) => startSelecting(selectAll(), trigger)}
          />
          {accountId && (
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setShowImport(true)}>
                <Upload size={13} /> Import CSV
              </Button>
              <Button size="sm" disabled={!newTx.allowed} title={newTx.hint} onClick={startAdd}>
                <Plus size={13} /> Add Transaction
              </Button>
            </div>
          )}
        </div>

        {selected && (
          <div
            ref={selectionBarRef}
            tabIndex={-1}
            role="region"
            aria-label="Selected transactions"
            className="absolute inset-0 z-10 content-center overflow-y-auto px-4 py-2 border-b border-border-light bg-brand-50 flex flex-wrap gap-2 items-center text-sm"
          >
            <span className="text-text-secondary max-md:w-full max-md:text-xs">
              {isPhone
                ? 'Tap transactions to select them.'
                : 'Click transactions to select them, then right-click one of them to change them all. Shift+click to select a range.'}
            </span>
            <span
              className="inline-grid font-medium text-text tabular-nums before:content-[attr(data-max)] before:col-start-1 before:row-start-1 before:invisible before:h-0 before:overflow-hidden"
              data-max={
                transactions.length > 0
                  ? `All ${transactions.length.toLocaleString()} selected`
                  : '0 selected'
              }
            >
              <span className="col-start-1 row-start-1">
                {wholeList ? 'All ' : ''}
                {ticked.length.toLocaleString()} selected
              </span>
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="More actions"
              aria-haspopup="menu"
              disabled={ticked.length === 0}
              className="w-8 px-0 max-md:w-11"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setSelectionMenu({ at: { x: r.right - 240, y: r.bottom } });
              }}
            >
              <MoreHorizontal size={16} />
            </Button>
            <div className="flex-1" />
            {canSelectAll(transactions.length, wholeList) && (
              <Button
                variant="ghost"
                size="sm"
                title={SELECT_ALL_TITLE}
                onClick={() => startSelecting(selectAll())}
              >
                {selectAllLabel(transactions.length)}
              </Button>
            )}
            <span className="max-md:order-last empty:hidden">
              {wholeList ? (
                <ShareWithHousehold params={params} variant="link" />
              ) : (
                <ShareWithHousehold
                  transactionIds={shareableTicked}
                  variant="compact"
                  onShared={(sent) => {
                    // What was sent is done; anything a failed batch didn't reach stays selected
                    setSelected(
                      (p) =>
                        p && sent.reduce((s, id) => (isSelected(s, id) ? toggle(s, id) : s), p),
                    );
                  }}
                />
              )}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Clear selection"
              className="max-md:order-last"
              onClick={() => setSelected(emptySelection)}
            >
              Clear
            </Button>
            <Button variant="ghost" size="sm" onClick={finishSelecting}>
              Done
            </Button>
          </div>
        )}
      </div>
      {/* Short Safari viewports can scroll the surrounding page instead of collapsing the ledger. */}
      <div className="flex-1 flex overflow-hidden min-h-40">
        <div ref={scrollMemory} className="flex-1 overflow-y-auto">
          {/* Not in a category, payee or month view: they may not belong there */}
          {!categoryId &&
            !categoryIds?.length &&
            !categoryGroupId &&
            !payeeIds?.length &&
            payeeName === undefined &&
            !month && (
              <>
                <WaitingTransactions
                  accountId={accountId}
                  categoryName={(id) => categoryMap.get(id)?.name}
                  accountName={(id) => accountInfoMap.get(id)?.name}
                />
                <TransferSuggestions
                  accountId={accountId}
                  accountName={(id) => accountInfoMap.get(id)?.name}
                />
              </>
            )}
          {showAdd && accountId && !isPhone && (
            <>
              <BankFedNotice
                accountId={target!}
                switched={target !== accountId}
                onUseAccount={setAddTo}
              />
              <TransactionFormRow
                accountId={target!}
                groups={groups as CategoryGroup[]}
                payees={payees}
                accounts={accounts}
                onSave={handleCreate}
                onCancel={() => setShowAdd(false)}
              />
            </>
          )}

          {isLoading ? (
            <div className="px-4 py-10 text-center text-sm text-text-tertiary">Loading...</div>
          ) : transactions.length === 0 && (!showAdd || isPhone) ? (
            isFirstRun ? (
              <EmptyState
                icon={<Receipt size={26} />}
                title="No transactions yet"
                description={
                  accountId
                    ? 'Import a CSV file downloaded from your bank, or add transactions by hand as you spend.'
                    : 'Add transactions by hand, import a CSV file from an account page, or connect a bank to bring them in automatically.'
                }
                learnMore="transactions"
                actions={
                  accountId ? (
                    <>
                      <Button variant="secondary" onClick={() => setShowImport(true)}>
                        <Upload size={14} /> Import a CSV file
                      </Button>
                      <Button disabled={!newTx.allowed} onClick={startAdd}>
                        <Plus size={14} /> Add a transaction
                      </Button>
                    </>
                  ) : (
                    <>
                      <ButtonLink variant="secondary" to={connectedBanksLink()}>
                        <Link2 size={14} /> Connect a bank
                      </ButtonLink>
                      {onAddTransaction && (
                        <Button disabled={!newTx.allowed} onClick={onAddTransaction}>
                          <Plus size={14} /> Add a transaction
                        </Button>
                      )}
                    </>
                  )
                }
              />
            ) : (
              <EmptyState
                compact
                icon={<SearchX size={20} />}
                title="No transactions found"
                description={
                  filtersChanged
                    ? 'Nothing matches your search and filters.'
                    : filters.datePreset === 'all'
                      ? 'There are no transactions here.'
                      : 'There are no transactions in this date range.'
                }
                actions={
                  (filtersChanged || filters.datePreset !== 'all') && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setFilters({ ...DEFAULT_FILTERS, datePreset: 'all' })}
                    >
                      {filtersChanged ? 'Clear filters' : 'Show all dates'}
                    </Button>
                  )
                }
              />
            )
          ) : (
            <>
              {visibleGroups.map((group) => (
                <div key={group.date}>
                  <div className="flex items-center justify-between gap-3 px-4 py-2 bg-surface-alt border-b border-border-light">
                    <span className="text-sm font-medium text-text-secondary">
                      {formatDayLong(group.date)}
                    </span>
                    <span
                      className="text-xs font-medium text-text-secondary tabular-nums whitespace-nowrap"
                      title={
                        !accountId && budgetCurrency
                          ? `In ${budgetCurrency}, at each day's rate`
                          : undefined
                      }
                    >
                      <span className="mr-2 font-normal">Total moved</span>
                      {accountId
                        ? formatMoney(group.total, ownCurrency)
                        : formatCurrency(group.total)}
                    </span>
                  </div>

                  {group.txs.map((tx) => (
                    <MenuTarget key={tx.id} onOpen={(at) => openMenu(tx, at)}>
                      {withSelectGestures(
                        tx,
                        isPhone ? (
                          <TransactionCard
                            key={tx.id}
                            tx={tx}
                            categoryEntry={
                              tx.categoryId ? (categoryMap.get(tx.categoryId) ?? null) : null
                            }
                            payees={payees}
                            accountName={
                              showAccountCol ? accountInfoMap.get(tx.accountId)?.name : undefined
                            }
                            isSelected={detailId === tx.id}
                            selection={rowSelection(tx)}
                            onOpenDetail={setDetailId}
                            onMenu={(at) => openMenu(tx, at)}
                          />
                        ) : (
                          <TransactionRow
                            key={tx.id}
                            tx={tx}
                            categoryEntry={
                              tx.categoryId ? (categoryMap.get(tx.categoryId) ?? null) : null
                            }
                            categoryMap={categoryMap}
                            groups={groups as CategoryGroup[]}
                            payees={payees}
                            accountName={
                              showAccountCol ? accountInfoMap.get(tx.accountId)?.name : undefined
                            }
                            accountType={
                              showAccountCol ? accountInfoMap.get(tx.accountId)?.type : undefined
                            }
                            accountLogo={
                              showAccountCol ? accountInfoMap.get(tx.accountId)?.logo : undefined
                            }
                            showAccountCol={showAccountCol}
                            isSelected={detailId === tx.id}
                            selection={rowSelection(tx)}
                            onOpenDetail={setDetailId}
                            transferAccounts={transferAccounts}
                          />
                        ),
                      )}
                    </MenuTarget>
                  ))}
                </div>
              ))}
              {hiddenRows > 0 && (
                <div className="flex flex-col items-center gap-2 px-4 py-6">
                  <span className="text-xs text-text-tertiary">
                    Showing {transactions.length - hiddenRows} of {transactions.length} transactions
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShown({ params, rows: shownRows + ROWS_PER_PAGE })}
                  >
                    Show {Math.min(hiddenRows, ROWS_PER_PAGE)} more
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        {panelMounted && panelTx && !overlay && (
          // overflow-clip, not hidden: a hidden box still scrolls, so focusing ⋮ mid-slide
          // scrolled it and the slide's scroll events closed the ⋮ menu (as in the Sidebar)
          <div className="w-96 shrink-0 overflow-clip">
            <div
              className={`h-full transition-transform duration-200 ease-out ${panelVisible ? 'translate-x-0' : 'translate-x-full'}`}
              onTransitionEnd={handlePanelTransitionEnd}
            >
              <TransactionDetailPanel
                transaction={panelTx}
                categoryMap={categoryMap}
                groups={groups as CategoryGroup[]}
                payees={payees}
                accounts={accounts}
                accountName={accountInfoMap.get(panelTx.accountId)?.name}
                accountType={accountInfoMap.get(panelTx.accountId)?.type}
                accountLogo={accountInfoMap.get(panelTx.accountId)?.logo}
                onPrevious={openPrevious}
                onNext={openNext}
                onClose={closeDetail}
              />
            </div>
          </div>
        )}
      </div>

      <TransactionContextMenu
        menu={menu}
        onOpenDetail={setDetailId}
        onClose={() => setMenu(null)}
      />
      <SelectionMenu
        menu={selectionMenu}
        target={selected ? selectionTarget(selected, params, listedIds) : null}
        count={ticked.length}
        shareableIds={shareableTicked}
        onClose={() => setSelectionMenu(null)}
        onClearSelection={() => setSelected(emptySelection)}
      />

      {/* Phones: the entry form in a sheet (splits and transfers included) */}
      {accountId && isPhone && (
        <Modal isOpen={showAdd} onClose={() => setShowAdd(false)} title="New transaction">
          <BankFedNotice
            accountId={target!}
            switched={target !== accountId}
            onUseAccount={setAddTo}
          />
          <TransactionFormRow
            layout="sheet"
            accountId={target!}
            groups={groups as CategoryGroup[]}
            payees={payees}
            accounts={accounts}
            onSave={handleCreate}
            onCancel={() => setShowAdd(false)}
          />
        </Modal>
      )}

      {accountId && (
        <ImportModal
          isOpen={showImport}
          onClose={() => setShowImport(false)}
          accountId={accountId}
          // Show what came in, not an empty "This month"
          onImported={({ from, to }) =>
            setFilters((f) => ({ ...f, datePreset: 'custom', from, to }))
          }
        />
      )}

      {panelMounted &&
        panelTx &&
        overlay &&
        createPortal(
          <div className="fixed inset-0 z-50 flex justify-end cursor-pointer" onClick={closeDetail}>
            <div
              className={`absolute inset-0 bg-black/20 transition-opacity duration-200 ${panelVisible ? 'opacity-100' : 'opacity-0'}`}
            />
            <div
              className={`relative h-full transition-transform duration-200 ease-out ${panelVisible ? 'translate-x-0' : 'translate-x-full'}`}
              onClick={(e) => e.stopPropagation()}
              onTransitionEnd={handlePanelTransitionEnd}
            >
              <TransactionDetailPanel
                transaction={panelTx}
                categoryMap={categoryMap}
                groups={groups as CategoryGroup[]}
                payees={payees}
                accounts={accounts}
                accountName={accountInfoMap.get(panelTx.accountId)?.name}
                accountType={accountInfoMap.get(panelTx.accountId)?.type}
                accountLogo={accountInfoMap.get(panelTx.accountId)?.logo}
                onPrevious={openPrevious}
                onNext={openNext}
                onClose={closeDetail}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
