import 'server-only';
import { apiFetch, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type {
  CustomerOption,
  Quotation,
  QuotationSummary,
  Reservation,
  Sale,
  UnitOption,
} from './types';

export const SALES_PAGE_SIZE = 20;

type ListParams = { page: number; status?: string; search?: string };

export function listQuotations({ page, status, search }: ListParams) {
  return apiFetch<Page<QuotationSummary>>(
    `/api/v1/quotations${query({ page, size: SALES_PAGE_SIZE, status, search })}`,
  );
}

export function getQuotation(id: string) {
  return apiFetchOrNull<Quotation>(`/api/v1/quotations/${encodeURIComponent(id)}`);
}

export type QuotationInput = {
  customerId: string;
  unitId: string;
  items: { description: string; quantity: number; unitPrice: number }[];
  discount: { type: 'none' | 'percentage' | 'amount'; value: number };
};

export function createQuotation(input: QuotationInput) {
  return apiFetch<Quotation>('/api/v1/quotations', { method: 'POST', body: JSON.stringify(input) });
}

export function changeQuotation(id: string, action: 'send' | 'accept' | 'reject') {
  return apiFetch<Quotation>(`/api/v1/quotations/${encodeURIComponent(id)}/${action}`, {
    method: 'POST',
  });
}

export function listReservations({ page, status }: ListParams) {
  return apiFetch<Page<Reservation>>(
    `/api/v1/reservations${query({ page, size: SALES_PAGE_SIZE, status })}`,
  );
}

export function getReservation(id: string) {
  return apiFetchOrNull<Reservation>(`/api/v1/reservations/${encodeURIComponent(id)}`);
}

export function cancelReservation(id: string, reason: string | null) {
  return apiFetch<Reservation>(`/api/v1/reservations/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function listSales({ page, status, search }: ListParams) {
  return apiFetch<Page<Sale>>(
    `/api/v1/sales${query({ page, size: SALES_PAGE_SIZE, status, search })}`,
  );
}

export function getSale(id: string) {
  return apiFetchOrNull<Sale>(`/api/v1/sales/${encodeURIComponent(id)}`);
}

export function confirmSale(input: {
  reservationId: string;
  paymentMethod: string;
  paymentReference: string | null;
}) {
  return apiFetch<Sale>('/api/v1/sales', { method: 'POST', body: JSON.stringify(input) });
}

export function deliverSale(id: string, notes: string | null) {
  return apiFetch<Sale>(`/api/v1/sales/${encodeURIComponent(id)}/deliver`, {
    method: 'POST',
    body: JSON.stringify({ notes }),
  });
}

export function cancelSale(id: string, reason: string) {
  return apiFetch<Sale>(`/api/v1/sales/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function listCustomerOptions() {
  const page = await apiFetch<Page<CustomerOption>>(`/api/v1/customers${query({ size: 100 })}`);
  return page.items;
}

export async function listAvailableUnits() {
  const page = await apiFetch<Page<UnitOption>>(
    `/api/v1/motorcycles${query({ status: 'available', size: 100 })}`,
  );
  return page.items;
}
