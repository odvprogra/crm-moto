'use client';

import { useActionState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import type { CustomerFormState } from '../types';

type CustomerFormProps = {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
};

export function CustomerForm({ action }: CustomerFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};

  return (
    <form
      action={formAction}
      className="flex max-w-xl flex-col gap-4 rounded-lg border border-line bg-surface p-6"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <TextField
        label="Nombre completo"
        name="fullName"
        required
        maxLength={120}
        autoComplete="name"
        defaultValue={values.fullName}
        error={errors.fullName}
      />
      <TextField
        label="Documento (CI o NIT)"
        name="documentId"
        required
        minLength={5}
        maxLength={20}
        defaultValue={values.documentId}
        error={errors.documentId}
      />
      <TextField
        label="Teléfono"
        name="phone"
        type="tel"
        required
        autoComplete="tel"
        defaultValue={values.phone}
        error={errors.phone}
      />
      <TextField
        label="Correo electrónico"
        name="email"
        type="email"
        autoComplete="email"
        hint="Opcional. Se usa para enviar recordatorios de mantenimiento."
        defaultValue={values.email ?? undefined}
        error={errors.email}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar cliente'}
        </Button>
        <ButtonLink href="/clientes" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
