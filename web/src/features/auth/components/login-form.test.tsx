import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { LoginFormState } from '../types';
import { LoginForm } from './login-form';

describe('LoginForm', () => {
  it('sends the credentials and the page to return to', async () => {
    const action = vi.fn<(state: LoginFormState, data: FormData) => Promise<LoginFormState>>(
      async () => ({}),
    );
    render(<LoginForm action={action} next="/taller" />);

    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'jefe@motoflow.local');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'MotoFlow2026!');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(Object.fromEntries(action.mock.calls[0][1])).toMatchObject({
      email: 'jefe@motoflow.local',
      password: 'MotoFlow2026!',
      next: '/taller',
    });
  });

  it('shows the error from the api and keeps the email', async () => {
    const action = vi.fn(async () => ({
      message: 'El correo o la contraseña no son correctos.',
      values: { email: 'jefe@motoflow.local' },
    }));
    render(<LoginForm action={action} />);

    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'jefe@motoflow.local');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'mala');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('no son correctos');
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('jefe@motoflow.local');
  });
});
