'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { convertProspect, createCustomer, createProspect, updateCustomerContact } from './api';
import type { Customer, CustomerFormState, CustomerInput, CustomerKind } from './types';

function readInput(formData: FormData): CustomerInput {
  return {
    fullName: text(formData, 'fullName'),
    documentId: text(formData, 'documentId') || null,
    phone: text(formData, 'phone'),
    email: text(formData, 'email') || null,
    interest: text(formData, 'interest') || null,
  };
}

function failure(error: unknown, values: CustomerFormState['values']): CustomerFormState {
  if (!isApiError(error)) {
    throw error;
  }
  const fieldErrors = fieldErrorsOf(error.problem);
  if (error.code === 'customer.document_taken' || error.code === 'customer.invalid_document') {
    fieldErrors.documentId = error.problem.detail;
  }
  if (error.code === 'customer.invalid_phone') {
    fieldErrors.phone = error.problem.detail;
  }
  if (error.code === 'customer.invalid_email') {
    fieldErrors.email = error.problem.detail;
  }
  return { message: error.problem.detail, fieldErrors, values };
}

export async function createCustomerAction(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const input = readInput(formData);
  const kind: CustomerKind = formData.get('kind') === 'prospect' ? 'prospect' : 'customer';
  let customer: Customer;

  try {
    customer = kind === 'prospect' ? await createProspect(input) : await createCustomer(input);
  } catch (error) {
    return failure(error, { ...input, kind });
  }

  redirect(`/clientes/${customer.id}`);
}

export async function updateCustomerAction(
  customerId: string,
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const input = readInput(formData);

  try {
    await updateCustomerContact(customerId, input);
  } catch (error) {
    return failure(error, input);
  }

  redirect(`/clientes/${customerId}`);
}

export async function convertProspectAction(
  customerId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => convertProspect(customerId, text(formData, 'documentId')));
}
