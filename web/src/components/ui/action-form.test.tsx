import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ActionState } from '@/lib/action-state';
import { ActionForm } from './action-form';
import { TextField } from './text-field';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

describe('ActionForm', () => {
  it('keeps what the user typed when the API rejects the action', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async (): Promise<ActionState> => ({
      message: 'La tarjeta fue rechazada.',
    }));
    render(
      <ActionForm action={action} submitLabel="Confirmar venta">
        <TextField label="Referencia de pago" name="paymentReference" />
      </ActionForm>,
    );

    await user.type(screen.getByLabelText('Referencia de pago'), '0000');
    await user.click(screen.getByRole('button', { name: 'Confirmar venta' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La tarjeta fue rechazada.');
    expect(screen.getByLabelText('Referencia de pago')).toHaveValue('0000');
  });

  it('clears the form after the action succeeds', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async (): Promise<ActionState> => ({ ok: true }));
    render(
      <ActionForm action={action} submitLabel="Agregar trabajo" successMessage="Trabajo agregado.">
        <TextField label="Trabajo realizado" name="description" />
      </ActionForm>,
    );

    await user.type(screen.getByLabelText('Trabajo realizado'), 'Cambio de aceite');
    await user.click(screen.getByRole('button', { name: 'Agregar trabajo' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Trabajo agregado.');
    expect(screen.getByLabelText('Trabajo realizado')).toHaveValue('');
  });

  it('asks before running a destructive action and does nothing if the user goes back', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async (): Promise<ActionState> => ({ ok: true }));
    render(
      <ActionForm
        action={action}
        submitLabel="Cancelar venta"
        variant="danger"
        confirmation={{
          title: '¿Cancelar la venta?',
          description: 'La unidad vuelve a estar disponible.',
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Cancelar venta' }));

    const dialog = screen.getByRole('dialog', { name: '¿Cancelar la venta?' });
    expect(dialog).toHaveAccessibleDescription('La unidad vuelve a estar disponible.');
    expect(action).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'No, volver' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(action).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancelar venta' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar venta' }),
    );

    expect(action).toHaveBeenCalledTimes(1);
  });
});
