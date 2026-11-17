import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  Header,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
  Select as AriaSelect,
  SelectValue,
} from 'react-aria-components';
import { FieldDescription, FieldErrorText } from './Field';
import {
  fieldBase,
  fieldHeights,
  fieldStates,
  listClass,
  optionClass,
  popoverClass,
} from './fieldClasses';
import { fieldSubject, requiredMessage, type FieldNames } from './fieldMessages';
import { Label } from './Label';

/** One choice: `value` is what onChange receives, `label` what the person reads */
export type SelectOption = { value: string; label: string; isDisabled?: boolean };
/** A headed group of choices (a native optgroup on phones) */
export type SelectGroup = { label: string; options: SelectOption[] };

/** A visible label, or an aria-label when there is none: a Select is never left unnamed */
type Names = { label: string; 'aria-label'?: string } | { label?: undefined; 'aria-label': string };

type Props = Names & {
  /** The chosen option's value, or '' for none */
  value: string;
  /** Always one of the options' own values, or '' only if the caller clears it */
  onChange: (value: string) => void;
  /** Flat options, headed groups, or both, shown in the order given */
  options: readonly (SelectOption | SelectGroup)[];
  placeholder?: string;
  description?: ReactNode;
  errorMessage?: ReactNode;
  /** Names the subject of the default required line instead of the label */
  errorLabel?: string;
  isDisabled?: boolean;
  isInvalid?: boolean;
  /** Focusable and announced, but it does not open and the value does not change */
  isReadOnly?: boolean;
  isRequired?: boolean;
  /** md (40 px) beside a md Button, sm (32 px) beside a sm one; 44 px on phones either way */
  fieldSize?: keyof typeof fieldHeights;
  /** Added to the field's outer box; full width unless the caller gives its own */
  className?: string;
  id?: string;
  name?: string;
};

const isGroup = (item: SelectOption | SelectGroup): item is SelectGroup => 'options' in item;

function OptionItem({ option }: { option: SelectOption }) {
  return (
    <ListBoxItem
      id={option.value}
      textValue={option.label}
      isDisabled={option.isDisabled}
      className={optionClass}
    >
      {({ isSelected }) => (
        <>
          <span className="min-w-0 truncate">{option.label}</span>
          {isSelected && <Check size={16} aria-hidden="true" className="shrink-0" />}
        </>
      )}
    </ListBoxItem>
  );
}

/**
 * The shared Select (02-UI-SPEC.md, per-control item 5). On desktop it is React Aria's Select: a
 * button trigger with the field look, opening a listbox popover that follows the WAI-ARIA
 * listbox keyboard pattern (arrows, Enter or Space, Escape, typeahead). It takes and gives the
 * option's value string, '' for none. A single option is never chosen for the person.
 */
export function Select(props: Props) {
  const {
    value,
    onChange,
    options,
    placeholder,
    description,
    errorMessage,
    errorLabel,
    isDisabled = false,
    isInvalid = false,
    isReadOnly = false,
    isRequired = false,
    fieldSize = 'md',
    className = 'w-full',
    id,
    name,
  } = props;
  const names: FieldNames =
    props.label !== undefined
      ? { errorLabel, label: props.label }
      : { errorLabel, ariaLabel: props['aria-label'] };
  const error =
    errorMessage ?? (isRequired ? requiredMessage('choice', fieldSubject(names)) : undefined);

  return (
    <AriaSelect
      id={id}
      name={name}
      aria-label={props['aria-label']}
      value={value === '' ? null : value}
      // Read-only: the trigger still takes focus, but typeahead on it must not change the value
      onChange={(key) => {
        if (!isReadOnly) onChange(key == null ? '' : String(key));
      }}
      placeholder={placeholder}
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      isRequired={isRequired}
      validationBehavior="aria"
      // Read-only never opens (02-RESEARCH.md, Open Question 3)
      isOpen={isReadOnly ? false : undefined}
      allowsEmptyCollection
      className={`flex flex-col gap-1 ${className}`}
    >
      {props.label !== undefined && (
        <Label elementType="span" isRequired={isRequired}>
          {props.label}
        </Label>
      )}
      <AriaButton
        data-invalid={isInvalid || undefined}
        data-readonly={isReadOnly || undefined}
        render={(buttonProps) => (
          <button {...buttonProps} aria-readonly={isReadOnly || undefined} />
        )}
        className={`${fieldBase} ${fieldHeights[fieldSize]} ${fieldStates} w-full text-left`}
      >
        <span className="flex h-full min-w-0 items-center justify-between gap-2">
          <SelectValue
            className={({ isPlaceholder }) =>
              `min-w-0 truncate ${isPlaceholder ? 'text-text-tertiary' : ''}`
            }
          />
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-text-tertiary" />
        </span>
      </AriaButton>
      {description != null && <FieldDescription>{description}</FieldDescription>}
      {error != null && <FieldErrorText>{error}</FieldErrorText>}
      <Popover offset={4} className={popoverClass}>
        <ListBox
          className={listClass}
          renderEmptyState={() => (
            <p className="px-3 py-2 text-sm text-text-tertiary">No matching options</p>
          )}
        >
          {options.map((item) =>
            isGroup(item) ? (
              <ListBoxSection key={`group:${item.label}`} id={`group:${item.label}`}>
                <Header className="px-3 pt-2 pb-1 text-xs font-medium text-text-tertiary">
                  {item.label}
                </Header>
                {item.options.map((option) => (
                  <OptionItem key={option.value} option={option} />
                ))}
              </ListBoxSection>
            ) : (
              <OptionItem key={item.value} option={item} />
            ),
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
