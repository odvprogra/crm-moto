'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { changeRoles, createUser, deactivateUser, resetPassword } from './api';
import type { UserFormState } from './types';

function roles(formData: FormData): string[] {
  return formData.getAll('roles').map(String);
}

export async function createUserAction(
  _state: UserFormState,
  formData: FormData,
): Promise<UserFormState> {
  try {
    await createUser({
      fullName: text(formData, 'fullName'),
      email: text(formData, 'email'),
      password: String(formData.get('password') ?? ''),
      roles: roles(formData),
    });
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
  }

  redirect('/administracion');
}

export async function changeRolesAction(
  userId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => changeRoles(userId, roles(formData)));
}

export async function resetPasswordAction(
  userId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => resetPassword(userId, String(formData.get('newPassword') ?? '')));
}

export async function deactivateUserAction(userId: string): Promise<ActionState> {
  return runAction(() => deactivateUser(userId));
}
