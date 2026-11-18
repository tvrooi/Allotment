import { useState } from 'react';
import { Checkbox } from '../../components/ui/Checkbox';
import { GalleryCard, Specimen } from './Specimen';

/**
 * The shared Checkbox in its five states (02-UI-SPEC.md), plus the cases its tests measure: no
 * visible label (still a 44 px target on phones), a label that wraps, indeterminate, and help
 * text. Invalid is required, so it shows the default "Turn on … to continue" line.
 */
export function CheckboxCard() {
  const [pending, setPending] = useState(true);
  const [focus, setFocus] = useState(false);
  const [terms, setTerms] = useState(false);
  const [row, setRow] = useState(false);
  const [long, setLong] = useState(false);
  const [all, setAll] = useState(false);
  const [help, setHelp] = useState(false);
  return (
    <GalleryCard title="Checkbox">
      <Specimen control="Checkbox" state="Default">
        <Checkbox checked={pending} onCheckedChange={setPending}>
          Include pending transactions
        </Checkbox>
      </Specimen>
      <Specimen control="Checkbox" state="Focus">
        <Checkbox checked={focus} onCheckedChange={setFocus}>
          Hide reconciled
        </Checkbox>
      </Specimen>
      <Specimen control="Checkbox" state="Disabled">
        <div className="flex flex-wrap gap-x-6">
          <Checkbox checked={false} onCheckedChange={() => {}} disabled>
            Bank sync, off
          </Checkbox>
          <Checkbox checked onCheckedChange={() => {}} disabled>
            Bank sync, on
          </Checkbox>
        </div>
      </Specimen>
      <Specimen control="Checkbox" state="Invalid">
        <Checkbox checked={terms} onCheckedChange={setTerms} isInvalid={!terms} isRequired>
          Household rules
        </Checkbox>
      </Specimen>
      <Specimen control="Checkbox" state="Read-only">
        <div className="flex flex-wrap gap-x-6">
          <Checkbox checked={false} onCheckedChange={() => {}} readOnly>
            Shared budget, off
          </Checkbox>
          <Checkbox checked onCheckedChange={() => {}} readOnly>
            Shared budget, on
          </Checkbox>
        </div>
      </Specimen>
      <Specimen control="Checkbox" state="No label">
        <Checkbox checked={row} onCheckedChange={setRow} aria-label="Select Corner Grocery" />
      </Specimen>
      <Specimen control="Checkbox" state="Long label">
        <div className="max-w-60">
          <Checkbox checked={long} onCheckedChange={setLong}>
            Count transfers between my own accounts as spending when they leave a budget account
          </Checkbox>
        </div>
      </Specimen>
      <Specimen control="Checkbox" state="Indeterminate">
        <Checkbox checked={all} isIndeterminate={!all} onCheckedChange={(on) => setAll(on)}>
          All accounts
        </Checkbox>
      </Specimen>
      <Specimen control="Checkbox" state="Help text">
        <Checkbox
          checked={help}
          onCheckedChange={setHelp}
          description="Rows you have reconciled stay as they are"
        >
          Apply to past transactions
        </Checkbox>
      </Specimen>
    </GalleryCard>
  );
}
