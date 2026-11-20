'use client';

import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import type { CustomerOption, WorkshopFormState, WorkshopMotorcycle } from '../types';

type Action = (state: WorkshopFormState, formData: FormData) => Promise<WorkshopFormState>;

export function NewOrderForm({
  action,
  motorcycles,
}: {
  action: Action;
  motorcycles: WorkshopMotorcycle[];
}) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form
      {...formProps}
      className="flex max-w-2xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-label font-semibold">Motocicleta</legend>
        {motorcycles.map((motorcycle, index) => (
          <label
            key={motorcycle.id}
            className="flex cursor-pointer items-start gap-3 rounded-sm border border-line bg-canvas p-3 has-checked:border-accent has-checked:bg-accent-subtle"
          >
            <input
              type="radio"
              name="motorcycleId"
              value={motorcycle.id}
              required
              defaultChecked={index === 0}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">{motorcycle.description}</span>
              <span className="block text-muted">
                {motorcycle.identifier} · {motorcycle.color} · {motorcycle.ownerName}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <TextAreaField
        label="Motivo de ingreso"
        name="reason"
        required
        maxLength={500}
        error={errors.reason}
      />
      <TextField
        label="Kilometraje de ingreso"
        name="mileageKm"
        type="number"
        min={0}
        required
        error={errors.mileageKm}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Creando…' : 'Crear orden'}
        </Button>
        <ButtonLink href="/taller" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}

export function ExternalMotorcycleForm({
  action,
  customers,
}: {
  action: Action;
  customers: CustomerOption[];
}) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form
      {...formProps}
      className="flex max-w-xl flex-col gap-4 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <SelectField
        label="Propietario"
        name="owner"
        required
        placeholder="Elige el cliente"
        hint="Si no está registrado, créalo primero en Clientes."
        options={customers.map((customer) => ({
          value: `${customer.id}|${customer.fullName}`,
          label: `${customer.fullName}${customer.documentId ? ` · ${customer.documentId}` : ''}`,
        }))}
        error={errors.ownerId}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="VIN"
          name="vin"
          maxLength={17}
          hint="17 caracteres, si lo tiene."
          error={errors.vin}
        />
        <TextField
          label="Número de serie"
          name="serialNumber"
          maxLength={30}
          hint="Si no tiene VIN."
          error={errors.serialNumber}
        />
        <TextField label="Marca" name="brand" required maxLength={60} error={errors.brand} />
        <TextField label="Modelo" name="model" required maxLength={80} error={errors.model} />
        <TextField
          label="Año"
          name="year"
          type="number"
          min={1950}
          max={2100}
          required
          error={errors.year}
        />
        <TextField label="Color" name="color" required maxLength={40} error={errors.color} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Registrando…' : 'Registrar moto'}
        </Button>
        <ButtonLink href="/taller/nueva" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
