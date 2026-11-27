'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import { formatMoney } from '@/lib/format';
import {
  QUOTATION_ITEM_ROWS,
  type CustomerOption,
  type QuotationFormState,
  type SellerOption,
  type UnitOption,
} from '../types';

type QuotationFormProps = {
  action: (state: QuotationFormState, formData: FormData) => Promise<QuotationFormState>;
  customers: CustomerOption[];
  units: UnitOption[];
  defaultCustomerId?: string;
  opportunity?: { id: string; number: string; customerId: string; sellerName: string };
  sellers?: SellerOption[];
};

const DISCOUNT_OPTIONS = [
  { value: 'none', label: 'Sin descuento' },
  { value: 'percentage', label: 'Porcentaje' },
  { value: 'amount', label: 'Monto fijo (Bs)' },
];

export function QuotationForm({
  action,
  customers,
  units,
  defaultCustomerId,
  opportunity,
  sellers,
}: QuotationFormProps) {
  const { state, pending, formProps } = useFormAction(action, {});
  const [discountType, setDiscountType] = useState('none');
  const errors = state.fieldErrors ?? {};

  return (
    <form
      {...formProps}
      className="flex max-w-3xl flex-col gap-5 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      {opportunity && (
        <>
          <input type="hidden" name="opportunityId" value={opportunity.id} />
          <p className="text-muted">
            Cotización de la oportunidad {opportunity.number}. Vendedor: {opportunity.sellerName}.
          </p>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {!opportunity && sellers && (
          <SelectField
            label="Vendedor responsable"
            name="sellerId"
            placeholder="Yo mismo"
            options={sellers.map((seller) => ({ value: seller.id, label: seller.fullName }))}
            className="sm:col-span-2"
            error={errors.sellerId}
          />
        )}
        <SelectField
          label="Cliente o prospecto"
          name="customerId"
          required
          placeholder="Elige a quién cotizar"
          defaultValue={opportunity?.customerId ?? defaultCustomerId ?? ''}
          options={customers.map((customer) => ({
            value: customer.id,
            label: `${customer.fullName}${customer.documentId ? ` · ${customer.documentId}` : ' · prospecto'}`,
          }))}
          error={errors.customerId}
        />
        <SelectField
          label="Unidad disponible"
          name="unitId"
          required
          placeholder={units.length === 0 ? 'No hay unidades disponibles' : 'Elige la moto'}
          options={units.map((unit) => ({
            value: unit.id,
            label: `${unit.description} · ${unit.color} · ${formatMoney(unit.price ?? 0)}`,
          }))}
          error={errors.unitId}
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-label font-semibold">Ítems adicionales (opcional)</legend>
        {Array.from({ length: QUOTATION_ITEM_ROWS }, (_, row) => (
          <div key={row} className="grid gap-3 sm:grid-cols-[1fr_6rem_9rem]">
            <TextField
              label={`Accesorio ${row + 1}`}
              name={`itemDescription${row}`}
              maxLength={120}
              placeholder="Casco, guantes…"
            />
            <TextField
              label="Cantidad"
              name={`itemQuantity${row}`}
              type="number"
              min={1}
              defaultValue={1}
            />
            <TextField
              label="Precio (Bs)"
              name={`itemPrice${row}`}
              type="number"
              min={0}
              step="0.01"
            />
          </div>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Descuento"
          name="discountType"
          options={DISCOUNT_OPTIONS}
          value={discountType}
          onChange={(event) => setDiscountType(event.target.value)}
        />
        {discountType !== 'none' && (
          <TextField
            label={discountType === 'percentage' ? 'Porcentaje (%)' : 'Monto (Bs)'}
            name="discountValue"
            type="number"
            min={0}
            step="0.01"
            required
          />
        )}
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={pending || units.length === 0}>
          {pending ? 'Guardando…' : 'Crear cotización'}
        </Button>
        <ButtonLink href="/ventas/cotizaciones" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
