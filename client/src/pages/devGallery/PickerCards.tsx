import { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { SearchList, type SearchListSection } from '../../components/ui/Combobox';
import { GalleryCard, Specimen } from './Specimen';

/** Two sample sections, in the order they are listed */
const SECTIONS: SearchListSection[] = [
  {
    id: 'everyday',
    heading: 'Everyday',
    options: [
      { value: 'groceries', label: 'Groceries' },
      { value: 'dining', label: 'Dining out' },
      { value: 'fuel', label: 'Fuel' },
    ],
  },
  {
    id: 'bills',
    heading: 'Bills',
    options: [
      { value: 'rent', label: 'Rent' },
      { value: 'power', label: 'Power and gas' },
    ],
  },
];

const LABELS = new Map(SECTIONS.flatMap((s) => s.options.map((o) => [o.value, o.label])));

/**
 * The searchable list as a caller drives it: it owns the search and filters by a lower-cased
 * substring, and the pinned "No envelope" row joins the arrow keys only while nothing is typed.
 */
function SearchListSpecimen() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [value, setValue] = useState<string | null>(null);
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const pick = (next: string | null) => {
    setValue(next);
    close();
  };
  const text = query.toLowerCase();
  const sections = SECTIONS.map((s) => ({
    ...s,
    options: s.options.filter((o) => o.label.toLowerCase().includes(text)),
  }));
  return (
    <div>
      <Button ref={trigger} variant="secondary" onClick={() => setOpen(!open)}>
        Envelope: {value ? LABELS.get(value) : 'none'}
      </Button>
      {open && (
        <SearchList
          triggerRef={trigger}
          onClose={close}
          searchLabel="Search envelopes"
          searchPlaceholder="Search envelopes..."
          query={query}
          onQueryChange={setQuery}
          sections={sections}
          value={value}
          onPick={pick}
          pinned={{
            label: 'No envelope',
            isSelected: value === null,
            onPick: () => pick(null),
            inKeyboardOrder: !query,
          }}
          emptyText="No envelopes found"
          width="w-64"
        />
      )}
      <p data-testid="search-list-readout" className="mt-1 text-xs text-text-tertiary">
        Chosen: {value ?? 'none'}
      </p>
    </div>
  );
}

/** The pickers built on the shared searchable list (02-UI-SPEC.md, the CategoryPicker bullet) */
export function PickerCards() {
  return (
    <GalleryCard title="Searchable list">
      <Specimen control="Searchable list" state="Default">
        <SearchListSpecimen />
      </Specimen>
    </GalleryCard>
  );
}
