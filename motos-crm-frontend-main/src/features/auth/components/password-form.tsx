'use client';

import { useEffect, useRef } from 'react';
import { Alert, Notice } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { useFormAction } from '@/components/ui/use-form-action';
import type { FormAction } from '@/lib/action-state';

export function PasswordForm({ action }: { action: FormAction }) {
  const { state, pending, formProps } = useFormAction(action, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
    }
  }, [state]);
  const errors = state.fieldErrors ?? {};

  return (
    <form ref={formRef} {...formProps} className="flex max-w-sm flex-col gap-4">
      {state.message && <Alert>{state.message}</Alert>}
      {state.ok && (
        <Notice tone="success">Tu contraseña se cambió. Úsala la próxima vez que ingreses.</Notice>
      )}
      <PasswordField
        label="Contraseña actual"
        name="currentPassword"
        required
        autoComplete="current-password"
        error={errors.currentPassword}
      />
      <PasswordField
        label="Contraseña nueva"
        name="newPassword"
        required
        minLength={8}
        autoComplete="new-password"
        hint="Al menos 8 caracteres."
        error={errors.newPassword}
      />
      <PasswordField
        label="Repite la contraseña nueva"
        name="confirmation"
        required
        minLength={8}
        autoComplete="new-password"
        error={errors.confirmation}
      />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Cambiar contraseña'}
        </Button>
      </div>
    </form>
  );
}
