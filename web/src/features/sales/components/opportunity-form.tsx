'use client';

import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { useFormAction } from '@/components/ui/use-form-action';
import { LEAD_SOURCES, PAYMENT_PREFERENCES, labelOptions } from '@/lib/labels';
import type { CustomerOption, OpportunityFormState, SellerOption } from '../types';

type OpportunityFormProps = {
  action: (state: OpportunityFormState, formData: FormData) => Promise<OpportunityFormState>;
  customers: CustomerOption[];
  sellers?: SellerOption[];
  defaultCustomerId?: string;
};

export function OpportunityForm({
  action,
  customers,
  sellers,
  defaultCustomerId,
}: OpportunityFormProps) {
  const { state, pending, formProps } = useFormAction(action, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form
      {...formProps}
      className="flex max-w-3xl flex-col gap-5 rounded-sm border border-line bg-surface p-5"
    >
      {state.message && <Alert>{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Cliente o prospecto"
          name="customerId"
          required
          placeholder="Elige a quién atiendes"
          defaultValue={defaultCustomerId ?? ''}
          options={customers.map((customer) => ({
            value: customer.id,
            label: `${customer.fullName}${customer.documentId ? ` · ${customer.documentId}` : ' · prospecto'}`,
          }))}
          error={errors.customerId}
        />
        {sellers && (
          <SelectField
            label="Vendedor responsable"
            name="sellerId"
            placeholder="Yo mismo"
            options={sellers.map((seller) => ({ value: seller.id, label: seller.fullName }))}
            hint="El vendedor acompaña la oportunidad hasta la entrega de la moto."
            error={errors.sellerId}
          />
        )}
        <SelectField
          label="¿Cómo llegó?"
          name="source"
          required
          placeholder="Elige el canal"
          options={labelOptions(LEAD_SOURCES)}
          error={errors['profile.source'] ?? errors.source}
        />
        <TextField
          label="Moto de interés"
          name="interest"
          required
          maxLength={200}
          placeholder="Yamaha MT-03 azul, algo para ciudad…"
          error={errors['profile.interest'] ?? errors.interest}
        />
        <TextField
          label="Presupuesto (Bs)"
          name="budget"
          type="number"
          min={0}
          step="0.01"
          error={errors['profile.budget'] ?? errors.budget}
        />
        <SelectField
          label="Forma de pago preferida"
          name="paymentPreference"
          defaultValue="undecided"
          options={labelOptions(PAYMENT_PREFERENCES)}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Abrir oportunidad'}
        </Button>
        <ButtonLink href="/ventas/oportunidades" variant="secondary">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}
