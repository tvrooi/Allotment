import type { ReactNode } from 'react';
import { FieldError, Text, TextField } from 'react-aria-components';
import { errorClass, helpClass } from './fieldClasses';
import { Label } from './Label';

/** Help text under a control, tied to it through aria-describedby by the surrounding field */
export function FieldDescription({ children }: { children: ReactNode }) {
  return (
    <Text slot="description" className={`${helpClass} break-words`}>
      {children}
    </Text>
  );
}

/** The error line under a control; it shows only while the surrounding field is invalid */
export function FieldErrorText({ children }: { children: ReactNode }) {
  return <FieldError className={`${errorClass} break-words`}>{children}</FieldError>;
}

/** Whether there is something to show: an absent part renders nothing, so it leaves no gap */
const present = (node: ReactNode) => node != null && node !== false && node !== '';

type Props = {
  /** Required: a Field always names its control with a visible label (E-03) */
  label: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  isRequired?: boolean;
  /** Invalid. Defaults to whether there is an error message to show */
  isInvalid?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  className?: string;
  /** One Input (or, later, a Textarea) */
  children: ReactNode;
};

/**
 * A label, one text control, optional help text and an optional error line, stacked 4 px apart.
 * Built on React Aria's TextField: it gives the child its label, aria-describedby for the help
 * and the error, aria-invalid, required, disabled and readOnly, while the child keeps its own
 * value and onChange. Help and error render only when there is one, so an absent one leaves no gap.
 */
export function Field({
  label,
  description,
  errorMessage,
  isRequired = false,
  isInvalid = present(errorMessage),
  isDisabled = false,
  isReadOnly = false,
  className = '',
  children,
}: Props) {
  return (
    <TextField
      isRequired={isRequired}
      isInvalid={isInvalid}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      className={`flex flex-col gap-1 ${className}`}
    >
      <Label isRequired={isRequired}>{label}</Label>
      {children}
      {present(description) && <FieldDescription>{description}</FieldDescription>}
      {isInvalid && present(errorMessage) && <FieldErrorText>{errorMessage}</FieldErrorText>}
    </TextField>
  );
}
