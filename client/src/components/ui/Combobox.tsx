import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  ComboBox as AriaComboBox,
  Group,
  Header,
  Input as AriaInput,
  ListBox,
  ListBoxItem,
  ListBoxSection,
  Popover,
  useFilter,
} from 'react-aria-components';
import { pickerIconButton } from './DatePicker';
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
import type { SelectGroup, SelectOption } from './Select';

/** A visible label, or an aria-label when there is none: a Combobox is never left unnamed */
type Names = { label: string; 'aria-label'?: string } | { label?: undefined; 'aria-label': string };

type Props = Names & {
  /** Flat options, headed groups, or both, in the order given (the Select's option shapes) */
  items: readonly (SelectOption | SelectGroup)[];
  /** The chosen option's value, or '' for none */
  value: string;
  /** An option's own value, or '' when the field is emptied */
  onChange: (value: string) => void;
  /** The field's text, for a caller that owns it; React Aria keeps it otherwise */
  inputValue?: string;
  onInputChange?: (text: string) => void;
  placeholder?: string;
  description?: ReactNode;
  errorMessage?: ReactNode;
  /** Names the subject of the default required line instead of the label */
  errorLabel?: string;
  isDisabled?: boolean;
  isInvalid?: boolean;
  /** Focusable and announced, but the text cannot be typed and the list does not open */
  isReadOnly?: boolean;
  isRequired?: boolean;
  /** md (40 px) beside a md Button, sm (32 px) beside a sm one; 44 px on phones either way */
  fieldSize?: keyof typeof fieldHeights;
  /** Added to the field's outer box; full width unless the caller gives its own */
  className?: string;
  id?: string;
};

const isGroup = (item: SelectOption | SelectGroup): item is SelectGroup => 'options' in item;

/** The focused field's ring on the group, which holds the input and its buttons */
const groupFocus =
  'focus-within:border-brand-600 focus-within:ring-1 focus-within:ring-brand-600 data-[invalid]:focus-within:border-negative data-[invalid]:focus-within:ring-negative';

/** A Combobox's icon button: the picker's, with a 44 px target on phones */
const iconButton = `${pickerIconButton} max-md:min-h-11 max-md:min-w-11`;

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
 * The shared Combobox (02-UI-SPEC.md, per-control item 6; D-06): a text field with a listbox
 * popover for user-grown lists, on React Aria's ComboBox at every width. Typing filters the
 * options (letter case ignored), the arrows move through them, Enter chooses the highlighted
 * one and Escape closes the list; focus stays in the field throughout. A single option is
 * never chosen for the person.
 */
export function Combobox(props: Props) {
  const {
    items,
    value,
    onChange,
    inputValue,
    onInputChange,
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
  } = props;
  const { contains } = useFilter({ sensitivity: 'base' });
  const names: FieldNames =
    props.label !== undefined
      ? { errorLabel, label: props.label }
      : { errorLabel, ariaLabel: props['aria-label'] };
  const subject = fieldSubject(names);
  const error = errorMessage ?? (isRequired ? requiredMessage('choice', subject) : undefined);

  return (
    <AriaComboBox
      id={id}
      aria-label={props['aria-label']}
      selectedKey={value === '' ? null : value}
      onSelectionChange={(key) => onChange(key == null ? '' : String(key))}
      inputValue={inputValue}
      onInputChange={onInputChange}
      defaultFilter={contains}
      isDisabled={isDisabled}
      isInvalid={isInvalid}
      isReadOnly={isReadOnly}
      isRequired={isRequired}
      validationBehavior="aria"
      className={`flex flex-col gap-1 ${className}`}
    >
      {props.label !== undefined && <Label isRequired={isRequired}>{props.label}</Label>}
      <Group
        isDisabled={isDisabled}
        isInvalid={isInvalid}
        isReadOnly={isReadOnly}
        className={`${fieldBase} ${fieldHeights[fieldSize]} ${fieldStates} ${groupFocus} w-full`}
      >
        <span className="flex h-full min-w-0 items-center gap-1">
          <AriaInput
            placeholder={placeholder}
            className="h-full min-w-0 flex-1 bg-transparent outline-none cursor-[inherit] placeholder:text-text-tertiary"
          />
          {/* -mr-2 sets the buttons 4 px from the border, as the pickers' are */}
          <span className="-mr-2 flex shrink-0 items-center">
            <AriaButton className={iconButton}>
              <ChevronDown size={16} aria-hidden="true" />
            </AriaButton>
          </span>
        </span>
      </Group>
      {description != null && <FieldDescription>{description}</FieldDescription>}
      {error != null && <FieldErrorText>{error}</FieldErrorText>}
      <Popover offset={4} className={popoverClass}>
        <ListBox className={listClass}>
          {items.map((item) =>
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
    </AriaComboBox>
  );
}
