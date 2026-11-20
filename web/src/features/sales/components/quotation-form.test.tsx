import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { QuotationFormState } from '../types';
import { QuotationForm } from './quotation-form';

type Action = (state: QuotationFormState, data: FormData) => Promise<QuotationFormState>;

const customers = [
  { id: 'c1', fullName: 'Carlos Méndez', type: 'customer', documentId: '7654321' },
];
const units = [
  {
    id: 'u1',
    description: 'Kawasaki Ninja 400 ABS 2026',
    identifier: 'JKAEXK40ABN000101',
    color: 'Verde',
    price: 52900,
  },
];

describe('QuotationForm', () => {
  it('sends the customer, the unit, the accessories and the discount', async () => {
    const action = vi.fn<Action>(async () => ({}));
    render(<QuotationForm action={action} customers={customers} units={units} />);

    await userEvent.selectOptions(screen.getByLabelText('Cliente o prospecto'), 'c1');
    await userEvent.selectOptions(screen.getByLabelText('Unidad disponible'), 'u1');
    await userEvent.type(screen.getByLabelText('Accesorio 1'), 'Casco');
    await userEvent.type(screen.getAllByLabelText('Precio (Bs)')[0], '800');
    await userEvent.selectOptions(screen.getByLabelText('Descuento'), 'percentage');
    await userEvent.type(screen.getByLabelText('Porcentaje (%)'), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Crear cotización' }));

    expect(Object.fromEntries(action.mock.calls[0][1])).toMatchObject({
      customerId: 'c1',
      unitId: 'u1',
      itemDescription0: 'Casco',
      itemPrice0: '800',
      discountType: 'percentage',
      discountValue: '5',
    });
  });

  it('cannot be sent when there are no available units', () => {
    render(<QuotationForm action={vi.fn<Action>()} customers={customers} units={[]} />);

    expect(screen.getByRole('button', { name: 'Crear cotización' })).toBeDisabled();
  });
});
