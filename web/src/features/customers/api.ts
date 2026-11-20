import 'server-only';
import { apiFetch, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { Customer, CustomerHistory, CustomerInput, OwnedMotorcycle } from './types';

export const CUSTOMERS_PAGE_SIZE = 20;

export function listCustomers({
  page,
  search,
  type,
}: {
  page: number;
  search?: string;
  type?: string;
}) {
  return apiFetch<Page<Customer>>(
    `/api/v1/customers${query({ page, size: CUSTOMERS_PAGE_SIZE, search, type })}`,
  );
}

export function getCustomer(id: string) {
  return apiFetchOrNull<Customer>(`/api/v1/customers/${encodeURIComponent(id)}`);
}

export function getCustomerHistory(id: string) {
  return apiFetchOrNull<CustomerHistory>(`/api/v1/customers/${encodeURIComponent(id)}/history`);
}

export async function listOwnedMotorcycles(customerId: string) {
  const page = await apiFetch<Page<OwnedMotorcycle>>(
    `/api/v1/motorcycles${query({ ownerId: customerId, size: 50 })}`,
  );
  return page.items;
}

export function createCustomer(input: CustomerInput) {
  return apiFetch<Customer>('/api/v1/customers', { method: 'POST', body: JSON.stringify(input) });
}

export function createProspect(input: CustomerInput) {
  return apiFetch<Customer>('/api/v1/customers/prospects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateCustomerContact(id: string, input: CustomerInput) {
  return apiFetch<Customer>(`/api/v1/customers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function convertProspect(id: string, documentId: string) {
  return apiFetch<Customer>(`/api/v1/customers/${encodeURIComponent(id)}/convert`, {
    method: 'POST',
    body: JSON.stringify({ documentId }),
  });
}
