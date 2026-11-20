'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { numberValue, optionalText, runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { createServiceOrder, orderCommand, registerExternalMotorcycle } from './api';
import type { WorkshopFormState } from './types';

function failure(error: unknown): WorkshopFormState {
  if (!isApiError(error)) {
    throw error;
  }
  return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
}

export async function createServiceOrderAction(
  _state: WorkshopFormState,
  formData: FormData,
): Promise<WorkshopFormState> {
  let id: string;
  try {
    const order = await createServiceOrder({
      motorcycleId: text(formData, 'motorcycleId'),
      reason: text(formData, 'reason'),
      mileageKm: numberValue(formData, 'mileageKm'),
    });
    id = order.id;
  } catch (error) {
    return failure(error);
  }

  redirect(`/taller/${id}`);
}

export async function registerExternalMotorcycleAction(
  _state: WorkshopFormState,
  formData: FormData,
): Promise<WorkshopFormState> {
  let identifier: string;
  try {
    const [ownerId, ownerName] = text(formData, 'owner').split('|');
    const motorcycle = await registerExternalMotorcycle({
      vin: optionalText(formData, 'vin'),
      serialNumber: optionalText(formData, 'serialNumber'),
      brand: text(formData, 'brand'),
      model: text(formData, 'model'),
      year: numberValue(formData, 'year'),
      color: text(formData, 'color'),
      ownerId: ownerId ?? '',
      ownerName: ownerName ?? '',
    });
    identifier = motorcycle.identifier;
  } catch (error) {
    return failure(error);
  }

  redirect(`/taller/nueva?buscar=${encodeURIComponent(identifier)}&registrada=1`);
}

type Command =
  | 'assign-technician'
  | 'diagnosis'
  | 'start'
  | 'work-items'
  | 'observations'
  | 'parts'
  | 'send-to-quality-control'
  | 'approve-quality-control'
  | 'reject-quality-control'
  | 'deliver'
  | 'cancel';

function bodyFor(command: Command, formData: FormData): unknown {
  switch (command) {
    case 'assign-technician':
      return { technicianId: text(formData, 'technicianId') };
    case 'diagnosis':
      return { description: text(formData, 'description') };
    case 'work-items':
      return {
        description: text(formData, 'description'),
        laborCost: numberValue(formData, 'laborCost') || 0,
      };
    case 'observations':
      return { text: text(formData, 'text') };
    case 'parts':
      return { partId: text(formData, 'partId'), quantity: numberValue(formData, 'quantity') };
    case 'approve-quality-control':
    case 'reject-quality-control':
      return { notes: optionalText(formData, 'notes') };
    case 'cancel':
      return { reason: text(formData, 'reason') };
    default:
      return undefined;
  }
}

export async function orderCommandAction(
  orderId: string,
  command: Command,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => orderCommand(orderId, command, bodyFor(command, formData)));
}

export async function registerPartUsageAction(
  orderId: string,
  partUsageId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() =>
    orderCommand(orderId, `parts/${encodeURIComponent(partUsageId)}/usage`, {
      quantityUsed: numberValue(formData, 'quantityUsed'),
    }),
  );
}
