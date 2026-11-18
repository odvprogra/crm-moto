'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import type { CustomerFormState, CustomerFormValues, CustomerKind } from '../types';

type CustomerFormProps = {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  allowProspects?: boolean;
  initialValues?: CustomerFormValues;
  mode?: 'create' | 'edit';
  cancelHref?: string;
};

const KIND_OPTIONS = [
  { value: 'customer', label: 'Cliente (con CI o NIT)' },
  { value: 'prospect', label: 'Prospecto (solo contacto e interés)' },
];

export function CustomerForm({
  action,
  allowProspects = false,
  initialValues,
  mode = 'create',
  cancelHref = '/clientes',
}: CustomerFormProps) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? initialValues ?? {};
  const [kind, setKind] = useState<CustomerKind>(values.kind ?? 'customer');

  return (
    <form
      {...formProps}
      className="flex max-w-xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      {mode === 'create' && allowProspects && (
        <SelectField
          label="Tipo de registro"
          name="kind"
          options={KIND_OPTIONS}
          value={kind}
          onChange={(event) => setKind(event.target.value === 'prospect' ? 'prospect' : 'customer')}
        />
      )}
      <TextField
        label="Nombre completo"
        name="fullName"
        required
        maxLength={120}
        autoComplete="name"
        defaultValue={values.fullName}
        error={errors.fullName}
      />
      {mode === 'create' && kind === 'customer' && (
        <TextField
          label="Documento (CI o NIT)"
          name="documentId"
          required
          minLength={5}
          maxLength={20}
          defaultValue={values.documentId ?? undefined}
          error={errors.documentId}
        />
      )}
      <TextField
        label="Teléfono"
        name="phone"
        type="tel"
        required
        autoComplete="tel"
        hint="Solo números, entre 7 y 15 dígitos."
        defaultValue={values.phone}
        error={errors.phone}
      />
      <TextField
        label="Correo electrónico"
        name="email"
        type="email"
        autoComplete="email"
        hint="Opcional. Se usa para enviar cotizaciones y avisos del taller."
        defaultValue={values.email ?? undefined}
        error={errors.email}
      />
      <TextField
        label="Interés"
        name="interest"
        maxLength={300}
        hint="Opcional. Modelo de interés o notas del asesor."
        defaultValue={values.interest ?? undefined}
        error={errors.interest}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : mode === 'create' ? 'Guardar cliente' : 'Guardar cambios'}
        </Button>
        <ButtonLink href={cancelHref} variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
