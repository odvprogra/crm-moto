'use client';

import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import type { PartFormState } from '../types';

export function PartForm({
  action,
}: {
  action: (state: PartFormState, formData: FormData) => Promise<PartFormState>;
}) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form
      {...formProps}
      className="flex max-w-xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <TextField
        label="Código"
        name="code"
        required
        maxLength={30}
        hint="Letras, números y guiones. Ej.: FIL-ACE-01"
        error={errors.code}
      />
      <TextField label="Nombre" name="name" required maxLength={120} error={errors.name} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label="Precio (Bs)"
          name="unitPrice"
          type="number"
          min={0}
          step="0.01"
          required
          error={errors.unitPrice}
        />
        <TextField
          label="Stock mínimo"
          name="minimumStock"
          type="number"
          min={0}
          required
          error={errors.minimumStock}
        />
        <TextField
          label="Stock inicial"
          name="initialStock"
          type="number"
          min={0}
          defaultValue={0}
          error={errors.initialStock}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Registrar repuesto'}
        </Button>
        <ButtonLink href="/repuestos" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
