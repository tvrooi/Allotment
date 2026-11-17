import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { CategoryIcon } from '../ui/CategoryIcon';
import { createPortal } from 'react-dom';
import { Search, Check, Plus, X } from 'lucide-react';
import { useCreateCategory } from '../../hooks/useCategories';
import { usePreferencesStore } from '../../store/preferencesStore';
import type { SearchListSection } from '../ui/Combobox';
import type { BudgetType, CategoryGroup } from '../../types';

/** The value a "Transfer: name" row picks */
const transferValue = (accountId: string) => `transfer:${accountId}`;

/**
 * The category list's sections for a search, in SearchList's section shape: each group that has
 * a match, in the order given, then a "Transfer" section of "Transfer: name" rows when one
 * matches. Matching is a lower-cased substring of the category's name or of "Transfer: name".
 * Hidden categories are left out, except the chosen one.
 */
export function categorySections(
  groups: readonly CategoryGroup[],
  transferAccounts: readonly { id: string; name: string }[],
  query: string,
  value: string | null | undefined,
): SearchListSection[] {
  const text = query.toLowerCase();
  const sections: SearchListSection[] = groups
    .map((g) => ({
      id: g.id,
      heading: g.name,
      options: g.categories
        .filter((c) => (!c.hidden || c.id === value) && c.name.toLowerCase().includes(text))
        .map((c) => ({ value: c.id, label: c.name })),
    }))
    .filter((section) => section.options.length > 0);
  const transfers = transferAccounts
    .map((a) => ({ value: transferValue(a.id), label: `Transfer: ${a.name}` }))
    .filter((o) => o.label.toLowerCase().includes(text));
  return transfers.length > 0
    ? [...sections, { id: 'transfers', heading: 'Transfer', options: transfers }]
    : sections;
}

/**
 * Everything the arrow keys walk, in the order listed: the no-category row (null) only when it
 * is offered and nothing is typed, then every category, then every transfer. While searching
 * the no-category row still shows, but out of this order, so Enter on a search never picks it.
 */
export function categoryKeyboardOrder(
  sections: readonly SearchListSection[],
  query: string,
  allowNone: boolean,
): (string | null)[] {
  return [
    ...(allowNone && !query ? [null] : []),
    ...sections.flatMap((section) => section.options.map((o) => o.value)),
  ];
}

/** Whether "No categories found" shows: no category and no transfer matches */
export function categoryListEmpty(sections: readonly SearchListSection[]): boolean {
  return sections.every((section) => section.options.length === 0);
}

interface Props {
  value?: string | null;
  onChange: (id: string | null) => void;
  groups: CategoryGroup[];
  onClose: () => void;
  position?: 'below' | 'above';
  /** Accounts offered as "Transfer: name" at the bottom (picked as `transfer:<accountId>`) */
  transferAccounts?: { id: string; name: string }[];
  /** Fill the width of the field it opens from (phones) instead of a fixed 16rem */
  fullWidth?: boolean;
  /** Open as a floating list beside this element, so a scrolling parent can't clip it */
  anchor?: HTMLElement | null;
  /** Offer "Uncategorised" (default). A sorting step that must pick a category turns it off. */
  allowNone?: boolean;
  /** What the no-category choice says (a payee's default: "No default category") */
  noneLabel?: string;
}

export function CategoryPicker({
  value,
  onChange,
  groups,
  onClose,
  position = 'below',
  transferAccounts = [],
  fullWidth = false,
  anchor = null,
  allowNone = true,
  noneLabel = 'Uncategorised',
}: Props) {
  const [query, setQuery] = useState('');
  // The option the keyboard is on. With a search typed it starts on the first match, so Enter
  // picks it; with nothing typed it starts on nothing, so Enter never picks "Uncategorised" by accident.
  const [active, setActive] = useState(-1);
  const [floatPos, setFloatPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroupId, setNewGroupId] = useState(groups[0]?.id ?? '');
  const [newBudgetType, setNewBudgetType] = useState<BudgetType>('flexible');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const createCategory = useCreateCategory();
  const showCategoryIcons = usePreferencesStore((s) => s.showCategoryIcons);

  // A floating list draws one render later, once it knows where to go
  const placed = !anchor || floatPos !== null;
  useEffect(() => {
    if (placed) searchRef.current?.focus();
  }, [placed]);

  useLayoutEffect(() => {
    if (!anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, 256), window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom;
      setFloatPos(
        below < 340 && r.top > below
          ? {
              bottom: window.innerHeight - r.top + 4,
              left,
              width,
              maxHeight: Math.max(0, r.top - 12),
            }
          : { top: r.bottom + 4, left, width, maxHeight: Math.max(0, below - 12) },
      );
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const sections = categorySections(groups, transferAccounts, query, value);
  // Everything the keyboard can land on, in the order it is listed
  const options = categoryKeyboardOrder(sections, query, allowNone);
  const iconOf = new Map(groups.flatMap((g) => g.categories.map((c) => [c.id, c.icon])));
  const optionIndex = (id: string | null) => options.indexOf(id);

  // Typing a filter highlights its first match without any arrow key, so Enter alone picks it.
  // (Derived, not set from an effect, so it is right on the very render the filter changes.)
  const activeIndex = Math.min(active >= 0 ? active : query ? 0 : -1, options.length - 1);

  useEffect(() => {
    setActive(-1);
  }, [query]);
  useEffect(() => {
    containerRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  function handleSearchKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      // Close the list only, not the dialog or sheet it opened from
      e.stopPropagation();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(Math.min(options.length - 1, activeIndex + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(0, activeIndex - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      onChange(options[activeIndex]);
    }
  }
  const rowCls = (id: string | null) =>
    `${optionIndex(id) === activeIndex ? 'bg-hover ' : ''}${value === id ? 'bg-brand-50 text-brand-700' : 'text-text'}`;

  const selectedGroup = groups.find((g) => g.id === newGroupId);
  const isIncomeGroup = selectedGroup?.isIncome === 1;

  function handleCreate() {
    if (!newName.trim() || !newGroupId) return;
    createCategory.mutate(
      {
        groupId: newGroupId,
        name: newName.trim(),
        budgetType: isIncomeGroup ? null : newBudgetType,
      },
      {
        onSuccess: (created: { id: string }) => {
          onChange(created.id);
        },
      },
    );
  }

  if (anchor && !floatPos) return null;
  const picker = (
    <div
      ref={containerRef}
      style={anchor && floatPos ? { position: 'fixed', ...floatPos } : undefined}
      className={`z-50 flex flex-col overflow-y-auto bg-surface border border-border rounded-lg shadow-lg animate-menu-in ${
        anchor
          ? ''
          : `absolute left-0 ${fullWidth ? 'w-64 max-md:w-full' : 'w-64'} ${position === 'above' ? 'bottom-full mb-1 origin-bottom-left' : 'top-full mt-1 origin-top-left'}`
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="p-2 border-b border-border-light shrink-0">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"
          />
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearchKey}
            placeholder="Search categories..."
            aria-label="Search categories"
            className="w-full pl-8 pr-3 py-1.5 text-sm max-md:text-base max-md:min-h-11 border border-border rounded-md bg-surface text-text focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
          />
        </div>
      </div>

      <div className="overflow-y-auto max-h-72 min-h-0">
        {allowNone && (
          <button
            type="button"
            onClick={() => onChange(null)}
            data-active={optionIndex(null) === activeIndex}
            className={`w-full text-left px-3 py-2 text-sm max-md:min-h-11 flex items-center justify-between hover:bg-hover ${optionIndex(null) === activeIndex ? 'bg-hover ' : ''}${value === null ? 'bg-brand-50 text-brand-700' : 'text-text-secondary'}`}
          >
            <span className="italic">{noneLabel}</span>
            {value === null && <Check size={14} className="text-brand-600 shrink-0" />}
          </button>
        )}

        {sections.map((section) => (
          <div key={section.id}>
            <div className="px-3 py-1.5 text-xs font-medium text-text-tertiary bg-surface-alt">
              {section.heading}
            </div>
            {section.options.map((option) => {
              const icon = iconOf.get(option.value);
              return (
                <button
                  type="button"
                  key={option.value}
                  onClick={() => onChange(option.value)}
                  data-active={optionIndex(option.value) === activeIndex}
                  className={`w-full text-left px-3 py-2 text-sm max-md:min-h-11 flex items-center gap-2 hover:bg-hover ${rowCls(option.value)}`}
                >
                  {showCategoryIcons && icon && <CategoryIcon icon={icon} size={16} />}
                  <span className="truncate flex-1">{option.label}</span>
                  {value === option.value && (
                    <Check size={14} className="text-brand-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {categoryListEmpty(sections) && (
          <div className="px-3 py-4 text-sm text-text-tertiary text-center">
            No categories found
          </div>
        )}
      </div>

      <div className="border-t border-border-light shrink-0">
        {showCreate ? (
          <div className="p-3 space-y-2">
            <select
              value={newGroupId}
              onChange={(e) => setNewGroupId(e.target.value)}
              className="w-full text-sm border border-border rounded px-2 py-1.5 bg-surface text-text focus:border-brand-600 focus:outline-none"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            {!isIncomeGroup && (
              <div className="flex gap-1">
                {(
                  [
                    ['fixed', 'Fixed'],
                    ['flexible', 'Flexible'],
                    ['non_monthly', 'Non-Monthly'],
                  ] as [BudgetType, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setNewBudgetType(key)}
                    className={`flex-1 text-xs py-1 rounded border transition-colors ${
                      newBudgetType === key
                        ? 'bg-brand-600 text-brand-contrast border-brand-600'
                        : 'bg-surface text-text-secondary border-border hover:border-brand-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Category name"
              aria-label="New category name"
              className="w-full text-sm border border-border rounded px-2 py-1.5 bg-surface text-text focus:border-brand-600 focus:outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
              }}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreate}
                disabled={!newName.trim() || createCategory.isPending}
                className="flex-1 text-xs font-medium text-brand-contrast bg-brand-600 hover:bg-brand-700 rounded px-2 py-1.5 disabled:opacity-50"
              >
                {createCategory.isPending ? 'Creating...' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setNewName('');
                }}
                aria-label="Cancel new category"
                className="p-1.5 text-text-tertiary hover:text-text-secondary"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="w-full px-3 py-2.5 text-sm text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1.5 hover:bg-hover"
          >
            <Plus size={14} />
            Create new category
          </button>
        )}
      </div>
    </div>
  );
  return anchor ? createPortal(picker, document.body) : picker;
}
