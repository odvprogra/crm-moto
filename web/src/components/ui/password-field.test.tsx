import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PasswordField } from './password-field';

describe('PasswordField', () => {
  it('hides what is typed until the user asks to see it, and hides it again', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Contraseña" name="password" />);

    const field = screen.getByLabelText('Contraseña');
    await user.type(field, 'MotoFlow2026!');
    expect(field).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));

    expect(field).toHaveAttribute('type', 'text');
    expect(field).toHaveValue('MotoFlow2026!');

    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));

    expect(field).toHaveAttribute('type', 'password');
  });

  it('keeps the hint and the error tied to the field', () => {
    render(<PasswordField label="Contraseña nueva" name="newPassword" error="Es muy corta." />);

    const field = screen.getByLabelText('Contraseña nueva');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('Es muy corta.');
  });
});
