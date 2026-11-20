import { useId, type ComponentProps, type ReactNode } from 'react';
import { CONTROL } from './control';

export type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
};

export function TextField({
  label,
  error,
  hint,
  trailing,
  className = '',
  ...props
}: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-label font-medium">
        {label}
      </label>
      <div className="relative flex">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`${CONTROL} w-full ${trailing ? 'pr-10' : ''}`}
          {...props}
        />
        {trailing}
      </div>
      {message && (
        <p id={messageId} className={`text-caption ${error ? 'text-danger' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
