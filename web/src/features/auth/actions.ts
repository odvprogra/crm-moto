'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { startSession } from '@/lib/auth/session';
import { changePassword, login } from './api';
import type { LoginFormState } from './types';

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === 'string' ? value : '';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

async function clientAddress(): Promise<string | undefined> {
  const forwarded = (await headers()).get('x-forwarded-for') ?? '';
  return forwarded.split(',')[0].trim() || undefined;
}

export async function loginAction(
  _state: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  try {
    const response = await login(email, password, await clientAddress());
    const session = await startSession(response.accessToken);
    if (!session) {
      return { message: 'No pudimos iniciar la sesión. Inténtalo de nuevo.', values: { email } };
    }
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail, values: { email } };
  }

  redirect(safeNext(formData.get('next')));
}

export async function changePasswordAction(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');

  if (newPassword !== String(formData.get('confirmation') ?? '')) {
    return {
      message: 'Las contraseñas no coinciden.',
      fieldErrors: { confirmation: 'Escribe la misma contraseña nueva en los dos campos.' },
    };
  }

  try {
    await changePassword(currentPassword, newPassword, await clientAddress());
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    const fieldErrors = fieldErrorsOf(error.problem);
    if (error.code === 'user.current_password_invalid') {
      fieldErrors.currentPassword = error.problem.detail;
    }
    return { message: error.problem.detail, fieldErrors };
  }

  return { ok: true };
}
