import { useMemo, useState } from 'react';
import { CategoryIcon } from '../ui/CategoryIcon';
import { ChevronDown } from 'lucide-react';
import { useCategories } from '../../hooks/useCategories';
import { usePreferencesStore } from '../../store/preferencesStore';
import { CategoryPicker } from './CategoryPicker';
import { fieldBase, fieldHeights, fieldStates } from '../ui/fieldClasses';
import type { CategoryGroup } from '../../types';

interface Props {
  value: string | null;
  onChange: (id: string | null) => void;
  position?: 'below' | 'above';
  placeholder?: string;
  /** Also offer "Transfer: name" for these accounts (picked as `transfer:<accountId>`) */
  transferAccounts?: { id: string; name: string }[];
  /** For a visible <label htmlFor> beside the button */
  id?: string;
}

/** Category field from the Add transaction workflow: a button that opens the searchable CategoryPicker. */
export function CategorySelectButton({
  value,
  onChange,
  position = 'below',
  placeholder = 'Search categories...',
  transferAccounts,
  id,
}: Props) {
  const showCategoryIcons = usePreferencesStore((s) => s.showCategoryIcons);
  const { data: groups = [] } = useCategories();
  const [open, setOpen] = useState(false);

  const entry = useMemo(() => {
    if (!value) return null;
    if (value.startsWith('transfer:')) {
      const account = transferAccounts?.find((a) => `transfer:${a.id}` === value);
      return account ? { name: `Transfer: ${account.name}`, icon: null } : null;
    }
    for (const g of groups as CategoryGroup[]) {
      const cat = g.categories.find((c) => c.id === value);
      if (cat) return { name: cat.name, icon: cat.icon };
    }
    return null;
  }, [value, groups, transferAccounts]);

  return (
    <div className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={`Category: ${entry?.name ?? placeholder}`}
        aria-expanded={open}
        className={`${fieldBase} ${fieldHeights.md} ${fieldStates} w-full text-left flex items-center justify-between cursor-pointer`}
      >
        <span className="flex items-center gap-2 truncate">
          {entry ? (
            <>
              {showCategoryIcons && <CategoryIcon icon={entry.icon} size={15} />}
              <span className="text-text">{entry.name}</span>
            </>
          ) : (
            <span className="text-text-tertiary">{placeholder}</span>
          )}
        </span>
        <ChevronDown size={14} className="text-text-tertiary shrink-0" />
      </button>
      {open && (
        <CategoryPicker
          value={value}
          onChange={(id) => {
            onChange(id);
            setOpen(false);
          }}
          groups={groups as CategoryGroup[]}
          onClose={() => setOpen(false)}
          position={position}
          fullWidth
          transferAccounts={transferAccounts}
        />
      )}
    </div>
  );
}
