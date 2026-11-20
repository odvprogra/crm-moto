'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import type { Brand, CatalogFormState, Model } from '../types';

type Action = (state: CatalogFormState, formData: FormData) => Promise<CatalogFormState>;

function FormShell({
  state,
  pending,
  formProps,
  submitLabel,
  children,
}: {
  state: CatalogFormState;
  pending: boolean;
  formProps: Pick<ComponentProps<'form'>, 'action' | 'onSubmit'>;
  submitLabel: string;
  children: ReactNode;
}) {
  return (
    <form
      {...formProps}
      className="flex max-w-xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      {children}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : submitLabel}
        </Button>
        <ButtonLink href="/catalogo" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}

export function ModelForm({ action, brands }: { action: Action; brands: Brand[] }) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};

  return (
    <FormShell state={state} pending={pending} formProps={formProps} submitLabel="Guardar modelo">
      <SelectField
        label="Marca"
        name="brandId"
        placeholder="Elige una marca existente"
        options={brands.map((brand) => ({ value: brand.id, label: brand.name }))}
      />
      <TextField
        label="O registra una marca nueva"
        name="newBrand"
        maxLength={60}
        hint="Déjalo vacío si elegiste una marca."
      />
      <TextField label="Modelo" name="name" required maxLength={80} error={errors.name} />
      <TextField
        label="Categoría"
        name="category"
        maxLength={40}
        hint="Deportiva, naked, adventure, trabajo…"
      />
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-label font-semibold">Primera versión</legend>
        <TextField label="Versión" name="versionName" required maxLength={60} />
        <TextField label="Cilindrada (cc)" name="engineCc" type="number" min={1} required />
        <TextField
          label="Precio base (Bs)"
          name="basePrice"
          type="number"
          min={0}
          step="0.01"
          required
        />
      </fieldset>
    </FormShell>
  );
}

export function UnitForm({ action, models }: { action: Action; models: Model[] }) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};
  const versions = models.flatMap((model) =>
    model.versions.map((version) => ({
      value: version.id,
      label: `${model.brandName} ${model.name} ${version.name}`,
    })),
  );

  return (
    <FormShell state={state} pending={pending} formProps={formProps} submitLabel="Registrar unidad">
      <SelectField
        label="Versión"
        name="versionId"
        required
        placeholder="Elige la versión"
        options={versions}
        error={errors.versionId}
      />
      <TextField
        label="VIN"
        name="vin"
        required
        minLength={17}
        maxLength={17}
        hint="17 caracteres, sin las letras I, O ni Q."
        error={errors.vin}
      />
      <TextField label="Color" name="color" required maxLength={40} error={errors.color} />
      <TextField
        label="Año"
        name="year"
        type="number"
        min={1950}
        max={2100}
        defaultValue={new Date().getFullYear()}
        required
      />
      <TextField
        label="Precio (Bs)"
        name="price"
        type="number"
        min={0}
        step="0.01"
        hint="Opcional. Si lo dejas vacío se usa el precio base."
      />
    </FormShell>
  );
}
