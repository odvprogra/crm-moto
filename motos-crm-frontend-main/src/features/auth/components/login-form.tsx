'use client';

import { useActionState } from 'react';
import { Alert, Notice } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';
import type { LoginFormState } from '../types';

type LoginFormProps = {
  action: (state: LoginFormState, formData: FormData) => Promise<LoginFormState>;
  next?: string;
  notice?: string;
};

export function LoginForm({ action, next, notice }: LoginFormProps) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      className="flex w-full max-w-sm flex-col gap-4 rounded-sm border border-line bg-surface p-6"
    >
      <div>
        <h1 className="text-title font-semibold">Iniciar sesión</h1>
        <p className="mt-0.5 text-muted">Ingresa con tu cuenta de la concesionaria.</p>
      </div>
      {notice && !state.message && <Notice>{notice}</Notice>}
      {state.message && <Alert>{state.message}</Alert>}
      <input type="hidden" name="next" value={next ?? ''} />
      <TextField
        label="Correo electrónico"
        name="email"
        type="email"
        required
        autoFocus
        autoComplete="email"
        defaultValue={state.values?.email}
      />
      <PasswordField label="Contraseña" name="password" required autoComplete="current-password" />
      <Button type="submit" disabled={pending}>
        {pending ? 'Ingresando…' : 'Ingresar'}
      </Button>
    </form>
  );
}
