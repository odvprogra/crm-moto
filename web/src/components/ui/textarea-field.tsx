import { useId, type ComponentProps } from 'react';
import { CONTROL } from './control';

type TextAreaFieldProps = ComponentProps<'textarea'> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
};

export function TextAreaField({
  label,
  error,
  hint,
  className = '',
  ...props
}: TextAreaFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-label font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={`${CONTROL} py-1.5`}
        {...props}
      />
      {message && (
        <p id={messageId} className={`text-caption ${error ? 'text-danger' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}
