import { useState } from 'react';
import { Combobox } from '../../components/ui/Combobox';
import type { SelectOption } from '../../components/ui/Select';
import { GalleryCard, Specimen } from './Specimen';

/** Sample account names: a user-grown list, which is what a Combobox is for (D-06) */
const ACCOUNTS: SelectOption[] = [
  { value: 'everyday', label: 'Everyday' },
  { value: 'savings', label: 'Savings' },
  { value: 'joint', label: 'Joint bills' },
  { value: 'holiday', label: 'Holiday savings' },
  { value: 'credit', label: 'Credit card' },
  { value: 'offset', label: 'Home loan offset' },
];

/** A controlled value, so each specimen keeps what is chosen in it */
function useChoice(initial = '') {
  const [value, setValue] = useState(initial);
  return { value, onChange: setValue };
}

/**
 * The shared Combobox in its states (02-UI-SPEC.md, per-control item 6). Focus is the specimen
 * the keyboard tests Tab onto.
 */
export function ComboboxCard() {
  const def = useChoice();
  const focus = useChoice();
  const invalid = useChoice();
  return (
    <GalleryCard title="Combobox">
      <Specimen control="Combobox" state="Default">
        <Combobox label="Account" placeholder="Choose an account" items={ACCOUNTS} {...def} />
      </Specimen>
      <Specimen control="Combobox" state="Focus">
        <Combobox
          aria-label="Paid from"
          placeholder="Choose an account"
          items={ACCOUNTS}
          {...focus}
        />
      </Specimen>
      <Specimen control="Combobox" state="Disabled">
        <Combobox
          label="Imported into"
          items={ACCOUNTS}
          isDisabled
          value="everyday"
          onChange={() => {}}
        />
      </Specimen>
      <Specimen control="Combobox" state="Invalid">
        <Combobox
          label="Transfer to"
          items={ACCOUNTS}
          isInvalid
          errorMessage="Choose a different account from the one it came from."
          {...invalid}
        />
      </Specimen>
      <Specimen control="Combobox" state="Read-only">
        <Combobox
          label="Set by the bank"
          items={ACCOUNTS}
          isReadOnly
          value="joint"
          onChange={() => {}}
        />
      </Specimen>
    </GalleryCard>
  );
}
