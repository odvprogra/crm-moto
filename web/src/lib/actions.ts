import 'server-only';
import { refresh } from 'next/cache';
import type { ActionState } from './action-state';
import { fieldErrorsOf, isApiError } from './api/problem-details';

export async function runAction(task: () => Promise<unknown>): Promise<ActionState> {
  try {
    await task();
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
  }

  refresh();
  return { ok: true };
}

export function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

export function optionalText(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

export function numberValue(formData: FormData, name: string): number {
  const raw = text(formData, name).replace(',', '.');
  return raw === '' ? Number.NaN : Number(raw);
}
