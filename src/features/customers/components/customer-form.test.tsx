import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CustomerFormState } from '../types';
import { CustomerForm } from './customer-form';

describe('CustomerForm', () => {
  it('sends the typed values to the action', async () => {
    const action = vi.fn<(state: CustomerFormState, data: FormData) => Promise<CustomerFormState>>(
      async () => ({}),
    );
    render(<CustomerForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Rojas');
    await userEvent.type(screen.getByLabelText('Documento (CI o NIT)'), '7654321');
    await userEvent.type(screen.getByLabelText('Teléfono'), '76543210');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cliente' }));

    expect(action).toHaveBeenCalledOnce();
    const data = action.mock.calls[0][1];
    expect(Object.fromEntries(data)).toMatchObject({
      fullName: 'Ana Rojas',
      documentId: '7654321',
      phone: '76543210',
    });
  });

  it('shows the backend errors next to each field and keeps the values', async () => {
    const action = vi.fn(async () => ({
      message: 'Datos inválidos',
      fieldErrors: { phone: 'El teléfono debe tener entre 7 y 15 dígitos' },
      values: { fullName: 'Ana Rojas', documentId: '7654321', phone: '12' },
    }));
    render(<CustomerForm action={action} />);

    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Ana Rojas');
    await userEvent.type(screen.getByLabelText('Documento (CI o NIT)'), '7654321');
    await userEvent.type(screen.getByLabelText('Teléfono'), '1234567');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cliente' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Datos inválidos');
    const phone = screen.getByLabelText('Teléfono');
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(phone).toHaveAccessibleDescription('El teléfono debe tener entre 7 y 15 dígitos');
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Rojas');
  });
});
