'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { numberValue, optionalText, runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { createPart, replenishPart, updatePart } from './api';
import type { PartFormState } from './types';

export async function createPartAction(
  _state: PartFormState,
  formData: FormData,
): Promise<PartFormState> {
  let id: string;
  try {
    const detail = await createPart({
      code: text(formData, 'code'),
      name: text(formData, 'name'),
      unitPrice: numberValue(formData, 'unitPrice'),
      minimumStock: numberValue(formData, 'minimumStock'),
      initialStock: numberValue(formData, 'initialStock') || 0,
    });
    id = detail.part.id;
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
  }

  redirect(`/repuestos/${id}`);
}

export async function replenishPartAction(
  partId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() =>
    replenishPart(partId, numberValue(formData, 'quantity'), optionalText(formData, 'reference')),
  );
}

export async function updatePartAction(
  partId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() =>
    updatePart(partId, {
      name: text(formData, 'name'),
      unitPrice: numberValue(formData, 'unitPrice'),
      minimumStock: numberValue(formData, 'minimumStock'),
    }),
  );
}
