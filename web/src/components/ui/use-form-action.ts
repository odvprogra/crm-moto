'use client';

import { startTransition, useActionState, type FormEvent } from 'react';

export function useFormAction<State>(
  action: (state: Awaited<State>, formData: FormData) => State | Promise<State>,
  initialState: Awaited<State>,
) {
  const [state, formAction, pending] = useActionState(action, initialState);

  function send(form: HTMLFormElement) {
    const formData = new FormData(form);
    startTransition(() => formAction(formData));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(event.currentTarget);
  }

  return { state, pending, send, formProps: { action: formAction, onSubmit } };
}
