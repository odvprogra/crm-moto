import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { OpportunityFormState } from '../types';
import { OpportunityForm } from './opportunity-form';

type Action = (state: OpportunityFormState, data: FormData) => Promise<OpportunityFormState>;

const customers = [{ id: 'c1', fullName: 'Lucía Pardo', type: 'prospect', documentId: null }];
const sellers = [{ id: 's2', fullName: 'Luis Vaca' }];

describe('OpportunityForm', () => {
  it('sends the customer, the channel, the interest, the budget and the payment preference', async () => {
    const action = vi.fn<Action>(async () => ({}));
    render(<OpportunityForm action={action} customers={customers} />);

    await userEvent.selectOptions(screen.getByLabelText('Cliente o prospecto'), 'c1');
    await userEvent.selectOptions(screen.getByLabelText('¿Cómo llegó?'), 'whatsapp');
    await userEvent.type(screen.getByLabelText('Moto de interés'), 'Yamaha MT-03 azul');
    await userEvent.type(screen.getByLabelText('Presupuesto (Bs)'), '45000');
    await userEvent.selectOptions(screen.getByLabelText('Forma de pago preferida'), 'financing');
    await userEvent.click(screen.getByRole('button', { name: 'Abrir oportunidad' }));

    expect(Object.fromEntries(action.mock.calls[0][1])).toMatchObject({
      customerId: 'c1',
      source: 'whatsapp',
      interest: 'Yamaha MT-03 azul',
      budget: '45000',
      paymentPreference: 'financing',
    });
  });

  it('lets only an administrator choose another seller', async () => {
    const { rerender } = render(<OpportunityForm action={vi.fn<Action>()} customers={customers} />);
    expect(screen.queryByLabelText('Vendedor responsable')).not.toBeInTheDocument();

    rerender(<OpportunityForm action={vi.fn<Action>()} customers={customers} sellers={sellers} />);
    expect(screen.getByRole('option', { name: 'Luis Vaca' })).toBeInTheDocument();
  });

  it('shows the message of the API when the opportunity cannot be opened', async () => {
    const action = vi.fn<Action>(async () => ({ message: 'El cliente no existe.' }));
    render(<OpportunityForm action={action} customers={customers} defaultCustomerId="c1" />);

    await userEvent.selectOptions(screen.getByLabelText('¿Cómo llegó?'), 'phone');
    await userEvent.type(screen.getByLabelText('Moto de interés'), 'XR150L');
    await userEvent.click(screen.getByRole('button', { name: 'Abrir oportunidad' }));

    expect(await screen.findByText('El cliente no existe.')).toBeInTheDocument();
  });
});
