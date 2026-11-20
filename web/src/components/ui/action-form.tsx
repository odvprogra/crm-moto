'use client';

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import type { FormAction } from '@/lib/action-state';
import { Alert } from './alert';
import { Button, type ButtonVariant } from './button';
import { Icon } from './icon';
import { useFormAction } from './use-form-action';

type ActionFormProps = {
  action: FormAction;
  submitLabel: string;
  pendingLabel?: string;
  variant?: ButtonVariant;
  successMessage?: string;
  confirmation?: { title: string; description: string };
  children?: ReactNode;
  className?: string;
};

export function ActionForm({
  action,
  submitLabel,
  pendingLabel = 'Procesando…',
  variant = 'primary',
  successMessage,
  confirmation,
  children,
  className = '',
}: ActionFormProps) {
  const { state, pending, send, formProps } = useFormAction(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const fieldMessages = Object.values(state.fieldErrors ?? {});

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!confirmation) {
      formProps.onSubmit(event);
      return;
    }
    event.preventDefault();
    dialogRef.current?.showModal();
  }

  function confirm() {
    dialogRef.current?.close();
    if (formRef.current) {
      send(formRef.current);
    }
  }

  return (
    <form
      ref={formRef}
      action={formProps.action}
      onSubmit={handleSubmit}
      className={`flex flex-col gap-3 ${className}`}
    >
      {state.message && (
        <Alert>
          <p>{state.message}</p>
          {fieldMessages.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {fieldMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}
      {state.ok && successMessage && (
        <p role="status" className="flex items-center gap-1.5 font-medium text-accent">
          <Icon name="check" />
          {successMessage}
        </p>
      )}
      {children}
      <div>
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
      {confirmation && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              dialogRef.current?.close();
            }
          }}
          className="m-auto w-11/12 max-w-md rounded-md border border-line bg-canvas p-0 text-ink opacity-0 transition-all transition-discrete duration-180 ease-out backdrop:bg-transparent backdrop:transition-all backdrop:transition-discrete backdrop:duration-180 open:opacity-100 open:backdrop:bg-scrim starting:open:opacity-0 starting:open:backdrop:bg-transparent"
        >
          <div className="flex flex-col gap-4 p-5">
            <div>
              <h2 id={titleId} className="text-heading font-semibold">
                {confirmation.title}
              </h2>
              <p id={descriptionId} className="mt-1 text-muted">
                {confirmation.description}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => dialogRef.current?.close()}>
                No, volver
              </Button>
              <Button onClick={confirm}>{submitLabel}</Button>
            </div>
          </div>
        </dialog>
      )}
    </form>
  );
}
