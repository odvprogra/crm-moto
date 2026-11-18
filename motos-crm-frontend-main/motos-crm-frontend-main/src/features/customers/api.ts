import 'server-only';
import { apiFetch } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import { isApiError } from '@/lib/api/problem-details';
import type { Customer, CustomerInput } from './types';

export const CUSTOMERS_PAGE_SIZE = 20;

export function listCustomers({ page, search }: { page: number; search?: string }) {
  const params = new URLSearchParams({ page: String(page), size: String(CUSTOMERS_PAGE_SIZE) });
  if (search) {
    params.set('search', search);
  }
  return apiFetch<Page<Customer>>(`/api/v1/customers?${params}`);
}

export async function getCustomer(id: string): Promise<Customer | null> {
  try {
    return await apiFetch<Customer>(`/api/v1/customers/${encodeURIComponent(id)}`);
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function createCustomer(input: CustomerInput) {
  return apiFetch<Customer>('/api/v1/customers', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
