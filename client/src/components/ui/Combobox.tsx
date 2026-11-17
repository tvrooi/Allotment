import { Check, ChevronDown, X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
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
  /** Text that matches no option stays in the field on blur; otherwise it returns to the label */
  allowsCustomValue?: boolean;
  /** 'input' opens the list on typing (and the chevron); 'focus' also opens it on focus */
  menuTrigger?: 'input' | 'focus';
  /**
   * How typing narrows the options: by default a contains match ignoring letter case; a
   * function of the option's label and the text; or false for a caller that passes the
   * already-narrowed items itself
   */
  filter?: false | ((label: string, text: string) => boolean);
  /** Offers a Clear button while there is a value (or caller-owned text) */
  optional?: boolean;
  /** Replaces the "No matching options" lines; null shows nothing and lets an empty list close */
  emptyState?: ReactNode;
  /** Shown below the list inside the popover, even when the list is empty */
  footer?: ReactNode;
  /** Added to the input, for a wrapper that needs its own text size */
  inputClassName?: string;
  /**
   * Replaces the field's box and its buttons (the chevron, and Clear, so it does not combine
   * with `optional`): the input alone takes these classes, for a
   * wrapper that keeps an existing screen's own field look (PayeeCombobox in the register row,
   * the detail panel and the phone sheet)
   */
  fieldClassName?: string;
  /** Added to the popover, for a wrapper that fixes its width */
  popoverClassName?: string;
  placeholder?: string;
  description?: ReactNode;
  errorMessage?: ReactNode;
  /** Names the subject of the Clear button and the default required line instead of the label */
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

/** The empty list's lines (02-UI-SPEC.md, Copywriting Contract) */
function NoMatches() {
  return (
    <div className="px-3 py-2">
      <p className="text-sm text-text">No matching options</p>
      <p className="text-xs text-text-tertiary">
        Type a different search term or clear the filter to see all choices.
      </p>
    </div>
  );
}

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
 * one and Escape closes only the list, never a dialog or sheet around it (D-12); focus stays
 * in the field throughout. A single option is
 * never chosen for the person.
 */
export function Combobox(props: Props) {
  const {
    items,
    value,
    onChange,
    inputValue,
    onInputChange,
    allowsCustomValue = false,
    menuTrigger = 'input',
    filter,
    optional = false,
    emptyState,
    footer,
    inputClassName = '',
    fieldClassName,
    popoverClassName = '',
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
  const inputRef = useRef<HTMLInputElement>(null);
  // D-12: whether the list was open when a key came in, read before React Aria handles the key
  const isOpen = useRef(false);
  const wasOpen = useRef(false);
  const names: FieldNames =
    props.label !== undefined
      ? { errorLabel, label: props.label }
      : { errorLabel, ariaLabel: props['aria-label'] };
  const subject = fieldSubject(names);
  const error = errorMessage ?? (isRequired ? requiredMessage('choice', subject) : undefined);
  const canClear =
    optional && !isDisabled && !isReadOnly && (value !== '' || (inputValue ?? '') !== '');
  const ownField = fieldClassName !== undefined;
  const clear = () => {
    onChange('');
    onInputChange?.('');
    inputRef.current?.focus();
  };

  return (
    <AriaComboBox
      id={id}
      aria-label={props['aria-label']}
      selectedKey={value === '' ? null : value}
      onSelectionChange={(key) => onChange(key == null ? '' : String(key))}
      inputValue={inputValue}
      onInputChange={onInputChange}
      onOpenChange={(open) => {
        isOpen.current = open;
      }}
      defaultFilter={filter === false ? () => true : (filter ?? contains)}
      allowsCustomValue={allowsCustomValue}
      menuTrigger={menuTrigger}
      // The empty lines and the footer show in an open, empty list
      allowsEmptyCollection={emptyState !== null || footer != null}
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
        className={
          ownField
            ? 'w-full'
            : `${fieldBase} ${fieldHeights[fieldSize]} ${fieldStates} ${groupFocus} w-full`
        }
      >
        <span className={`flex min-w-0 items-center gap-1 ${ownField ? '' : 'h-full'}`}>
          <AriaInput
            ref={inputRef}
            onKeyDownCapture={() => {
              wasOpen.current = isOpen.current;
            }}
            // D-12: Escape that closed the list is marked handled, so a dialog or sheet around
            // the field (Modal.tsx closes unless the event was handled) stays open; with the
            // list closed, Escape is left to it
            onKeyDown={(e) => {
              if (e.key === 'Escape' && wasOpen.current) e.preventDefault();
            }}
            placeholder={placeholder}
            className={
              ownField
                ? `min-w-0 flex-1 ${fieldClassName}`
                : `h-full min-w-0 flex-1 truncate bg-transparent outline-none cursor-[inherit] placeholder:text-text-tertiary ${inputClassName}`
            }
          />
          {/* -mr-2 sets the buttons 4 px from the border, as the pickers' are */}
          {!ownField && (
            <span className="-mr-2 flex shrink-0 items-center">
              {canClear && (
                <AriaButton
                  aria-label={`Clear ${subject}`}
                  // Not the ComboBox's trigger slot: it empties the field instead of opening the list
                  slot={null}
                  onPress={clear}
                  className={iconButton}
                >
                  <X size={14} aria-hidden="true" />
                </AriaButton>
              )}
              <AriaButton className={iconButton}>
                <ChevronDown size={16} aria-hidden="true" />
              </AriaButton>
            </span>
          )}
        </span>
      </Group>
      {description != null && <FieldDescription>{description}</FieldDescription>}
      {error != null && <FieldErrorText>{error}</FieldErrorText>}
      <Popover offset={4} className={`${popoverClass} ${popoverClassName}`}>
        <ListBox
          className={listClass}
          renderEmptyState={() => (emptyState === undefined ? <NoMatches /> : emptyState)}
        >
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
        {footer != null && <div className="border-t border-border-light">{footer}</div>}
      </Popover>
    </AriaComboBox>
  );
}
