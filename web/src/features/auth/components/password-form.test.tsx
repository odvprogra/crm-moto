import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FormAction } from '@/lib/action-state';
import { PasswordForm } from './password-form';

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText('Contraseña actual'), 'MotoFlow2026!');
  await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'OtraClave2027!');
  await userEvent.type(screen.getByLabelText('Repite la contraseña nueva'), 'OtraClave2027!');
  await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

describe('PasswordForm', () => {
  it('sends the current and the new password and confirms the change', async () => {
    const action = vi.fn<FormAction>(async () => ({ ok: true }));
    render(<PasswordForm action={action} />);

    await fillAndSubmit();

    expect(Object.fromEntries(action.mock.calls[0][1])).toMatchObject({
      currentPassword: 'MotoFlow2026!',
      newPassword: 'OtraClave2027!',
      confirmation: 'OtraClave2027!',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Tu contraseña se cambió');
  });

  it('shows the api error next to the current password', async () => {
    const action = vi.fn<FormAction>(async () => ({
      message: 'La contraseña actual no es correcta.',
      fieldErrors: { currentPassword: 'La contraseña actual no es correcta.' },
    }));
    render(<PasswordForm action={action} />);

    await fillAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent('no es correcta');
    const current = screen.getByLabelText('Contraseña actual');
    expect(current).toHaveAttribute('aria-invalid', 'true');
    expect(current).toHaveAccessibleDescription('La contraseña actual no es correcta.');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
