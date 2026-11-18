import { useRef, useState } from 'react';
import { format } from 'date-fns';
import { CalendarRange } from 'lucide-react';
import { Button as AriaButton, Dialog, DialogTrigger, Group, Popover } from 'react-aria-components';
import { formatMonthRange, pickRangeMonth, type MonthRange } from '../../utils/dateRange';
import { Button } from './Button';
import { pickerGroupClass, pickerPopoverClass } from './DatePicker';
import { fieldHeights } from './fieldClasses';
import { MonthGrid } from './MonthPicker';

interface Props {
  /** 'yyyy-MM' */
  from: string;
  /** 'yyyy-MM' */
  to: string;
  onChange: (from: string, to: string) => void;
  /** Latest selectable month, 'yyyy-MM' (defaults to the current month) */
  max?: string;
  /** Open the popover on mount, e.g. right after choosing the "Custom" preset */
  defaultOpen?: boolean;
}

/**
 * MonthPicker's trigger group at the small control height (32 px, beside `sm` buttons): its
 * three users sit in toolbars, so it is as wide as its text rather than the whole row
 */
const rangeGroupClass = [
  ...pickerGroupClass.split(' ').filter((c) => !['w-full', 'h-10', 'pr-1', 'text-sm'].includes(c)),
  'w-fit max-w-full pr-3 text-xs',
  fieldHeights.sm,
].join(' ');

/**
 * A month range: a compact "Jan 2025 – Nov 2026" trigger opening two of MonthPicker's month
 * grids, From and To (D-11), so the two controls cannot drift apart. Picks are a draft until
 * Done; every pick goes through pickRangeMonth, so the range never ends before it starts.
 */
export function MonthRangePicker({
  from,
  to,
  onChange,
  max = format(new Date(), 'yyyy-MM'),
  defaultOpen = false,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [draft, setDraft] = useState<MonthRange>({ from, to });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  // Back to the trigger, unless the person pressed outside onto something that took focus
  function refocus() {
    const active = document.activeElement;
    if (!active || active === document.body || dialogRef.current?.contains(active))
      triggerRef.current?.focus();
  }

  function openChange(next: boolean) {
    // The draft starts from the saved months each time it opens
    if (next) setDraft({ from, to });
    else refocus();
    setOpen(next);
  }

  function apply() {
    if (draft.from !== from || draft.to !== to) onChange(draft.from, draft.to);
    openChange(false);
  }

  const pick = (side: 'from' | 'to') => (month: string) =>
    setDraft((range) => pickRangeMonth(range, side, month, max));

  return (
    <Group className={rangeGroupClass}>
      <DialogTrigger isOpen={open} onOpenChange={openChange}>
        <AriaButton
          ref={triggerRef}
          className="flex min-w-0 h-full items-center gap-2 font-medium text-text-secondary outline-none"
        >
          <CalendarRange size={14} aria-hidden="true" className="shrink-0 text-text-tertiary" />
          <span className="tabular-nums whitespace-nowrap">{formatMonthRange(from, to)}</span>
        </AriaButton>
        <Popover placement="bottom start" offset={4} className={pickerPopoverClass}>
          <Dialog ref={dialogRef} aria-label="Choose months" className="p-3 outline-none">
            <div className="flex gap-4">
              <div className="w-[200px]">
                <MonthGrid
                  label="From"
                  value={draft.from}
                  onPick={pick('from')}
                  isDisabled={(month) => month > max}
                  focusOnOpen
                />
              </div>
              <div className="w-[200px]">
                <MonthGrid
                  label="To"
                  value={draft.to}
                  onPick={pick('to')}
                  isDisabled={(month) => month < draft.from || month > max}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-border-light">
              <span className="text-xs text-text-tertiary tabular-nums">
                {formatMonthRange(draft.from, draft.to)}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => openChange(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={apply}>
                  Done
                </Button>
              </div>
            </div>
          </Dialog>
        </Popover>
      </DialogTrigger>
    </Group>
  );
}
