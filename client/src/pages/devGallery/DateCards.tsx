import { useState } from 'react';
import { DatePicker } from '../../components/ui/DatePicker';
import { formatDay } from '../../utils/dates';
import { GalleryCard, Specimen } from './Specimen';

/** The pinned day the specimens start on, so screenshots never depend on the day they run */
const DAY = '2026-11-16';

/** A controlled value, so each specimen keeps what is typed or picked in it */
function useDay(initial = '') {
  const [value, setValue] = useState(initial);
  return { value, onChange: setValue };
}

/** The specimen's value as the person reads it, for specs to read back */
function Shown({ value }: { value: string }) {
  return (
    <p className="mt-1 text-xs text-text-tertiary">
      Value: <output>{value ? formatDay(value) : 'none'}</output>
    </p>
  );
}

/**
 * The shared DatePicker in its five states, an empty optional one and a ranged one
 * (02-UI-SPEC.md, per-control item 10), each starting on the pinned day.
 */
export function DatePickerCard() {
  const def = useDay(DAY);
  const focus = useDay(DAY);
  const optional = useDay();
  const ranged = useDay(DAY);
  return (
    <GalleryCard title="DatePicker">
      <Specimen control="DatePicker" state="Default">
        <DatePicker label="Date" {...def} />
        <Shown value={def.value} />
      </Specimen>
      <Specimen control="DatePicker" state="Focus">
        <DatePicker label="Paid on" {...focus} />
      </Specimen>
      <Specimen control="DatePicker" state="Disabled">
        <DatePicker label="Imported on" isDisabled value={DAY} onChange={() => {}} />
      </Specimen>
      <Specimen control="DatePicker" state="Invalid">
        <DatePicker
          label="Due date"
          isInvalid
          errorMessage="Choose a day the bill is due."
          value={DAY}
          onChange={() => {}}
        />
      </Specimen>
      <Specimen control="DatePicker" state="Read-only">
        <DatePicker label="Settled on" isReadOnly value={DAY} onChange={() => {}} />
      </Specimen>
      <Specimen control="DatePicker" state="Optional">
        <DatePicker
          label="Target date (optional)"
          errorLabel="target date"
          optional
          description="Leave it empty for no deadline"
          {...optional}
        />
        <Shown value={optional.value} />
      </Specimen>
      <Specimen control="DatePicker" state="Ranged">
        <DatePicker
          label="Start date"
          minValue="2026-11-01"
          maxValue="2026-11-30"
          description="A day in November 2026"
          {...ranged}
        />
        <Shown value={ranged.value} />
      </Specimen>
    </GalleryCard>
  );
}
