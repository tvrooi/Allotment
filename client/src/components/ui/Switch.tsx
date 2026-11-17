import type { ReactNode } from 'react';
import { SwitchButton, SwitchField } from 'react-aria-components';
import { toggleDisabled, toggleFocusRing, toggleInvalid, toggleReadOnly } from './fieldClasses';

type Common = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Focusable and announced, but the value does not change */
  readOnly?: boolean;
  isInvalid?: boolean;
  /** Added to the label, the 44 px target that holds the track and any visible text */
  className?: string;
  /** Which side of the track a visible label sits on */
  labelSide?: 'start' | 'end';
};

/** A visible label, or an aria-label when there is none: a switch is never left unnamed */
type Props = Common &
  (
    | { children: NonNullable<ReactNode>; 'aria-label'?: string }
    | { children?: undefined; 'aria-label': string }
  );

const track =
  'relative block h-6 w-10 shrink-0 rounded-full transition-colors motion-reduce:transition-none';
const thumb =
  'absolute left-1 top-1 size-4 rounded-full transition-transform motion-reduce:transition-none';

/**
 * The shared on/off switch on React Aria's SwitchField and SwitchButton: a hidden checkbox with
 * role switch inside a label, toggled by click, tap or Space. Disabled, read-only and invalid
 * each have their own look (02-UI-SPEC.md, per-control item 9); a disabled switch never shows the
 * brand colour, and its thumb still shows whether it is on (#264).
 */
export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  readOnly = false,
  isInvalid = false,
  className = '',
  labelSide = 'end',
  children,
  'aria-label': ariaLabel,
}: Props) {
  const fill = disabled
    ? toggleDisabled
    : readOnly
      ? checked
        ? 'bg-text-secondary cursor-default'
        : toggleReadOnly
      : `${checked ? 'bg-brand-600' : 'bg-text-tertiary'} ${isInvalid ? toggleInvalid : ''}`;
  const knob = disabled
    ? 'bg-text-disabled'
    : readOnly
      ? checked
        ? 'bg-surface'
        : 'bg-text-secondary'
      : checked
        ? 'bg-brand-contrast'
        : 'bg-surface';
  const cursor = disabled ? 'cursor-not-allowed' : readOnly ? 'cursor-default' : 'cursor-pointer';
  const label = children != null ? <span className="min-w-0">{children}</span> : null;
  return (
    <SwitchField
      isSelected={checked}
      onChange={onCheckedChange}
      isDisabled={disabled}
      isReadOnly={readOnly}
      isInvalid={isInvalid}
      aria-label={ariaLabel}
      className="contents"
    >
      <SwitchButton
        className={`group inline-flex min-h-11 min-w-11 items-center gap-2 [&_input]:outline-none ${label ? '' : 'justify-center'} ${cursor} ${className}`}
      >
        {labelSide === 'start' && label}
        <span aria-hidden="true" className={`${track} ${fill} ${toggleFocusRing}`}>
          <span className={`${thumb} ${knob} ${checked ? 'translate-x-4' : ''}`} />
        </span>
        {labelSide === 'end' && label}
      </SwitchButton>
    </SwitchField>
  );
}
