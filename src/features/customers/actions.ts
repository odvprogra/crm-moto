'use server';

import { redirect } from 'next/navigation';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { createCustomer } from './api';
import type { Customer, CustomerFormState, CustomerInput } from './types';

function readInput(formData: FormData): CustomerInput {
  const text = (name: string) => String(formData.get(name) ?? '').trim();
  return {
    fullName: text('fullName'),
    documentId: text('documentId'),
    phone: text('phone'),
    email: text('email') || null,
  };
}

export async function createCustomerAction(
  _state: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const input = readInput(formData);
  let customer: Customer;

  try {
    customer = await createCustomer(input);
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    const fieldErrors = fieldErrorsOf(error.problem);
    if (error.code === 'customer.document_taken') {
      fieldErrors.documentId = error.problem.detail;
    }
    return { message: error.problem.detail, fieldErrors, values: input };
  }

  redirect(`/clientes/${customer.id}`);
}
