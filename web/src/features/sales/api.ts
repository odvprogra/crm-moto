import 'server-only';
import { apiFetch, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type {
  CustomerOption,
  Opportunity,
  OpportunitySummary,
  PipelineStage,
  Quotation,
  QuotationSummary,
  Reservation,
  Sale,
  Seller,
  UnitOption,
} from './types';

export const SALES_PAGE_SIZE = 20;
export const PIPELINE_PAGE_SIZE = 100;

type ListParams = { page: number; status?: string; search?: string; sellerId?: string };

export function listQuotations({ page, status, search, sellerId }: ListParams) {
  return apiFetch<Page<QuotationSummary>>(
    `/api/v1/quotations${query({ page, size: SALES_PAGE_SIZE, status, search, sellerId })}`,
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
  opportunityId: string | null;
  sellerId: string | null;
};

export function createQuotation(input: QuotationInput) {
  return apiFetch<Quotation>('/api/v1/quotations', { method: 'POST', body: JSON.stringify(input) });
}

export function changeQuotation(id: string, action: 'send' | 'accept' | 'reject') {
  return apiFetch<Quotation>(`/api/v1/quotations/${encodeURIComponent(id)}/${action}`, {
    method: 'POST',
  });
}

export function listReservations({ page, status, sellerId }: ListParams) {
  return apiFetch<Page<Reservation>>(
    `/api/v1/reservations${query({ page, size: SALES_PAGE_SIZE, status, sellerId })}`,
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

export function listSales({ page, status, search, sellerId }: ListParams) {
  return apiFetch<Page<Sale>>(
    `/api/v1/sales${query({ page, size: SALES_PAGE_SIZE, status, search, sellerId })}`,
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

export function listOpenOpportunities({
  sellerId,
  search,
}: {
  sellerId?: string;
  search?: string;
}) {
  return apiFetch<Page<OpportunitySummary>>(
    `/api/v1/opportunities${query({ open: true, size: PIPELINE_PAGE_SIZE, sellerId, search })}`,
  );
}

export function listClosedOpportunities({
  page,
  stage,
  sellerId,
  search,
}: {
  page: number;
  stage: 'won' | 'lost';
  sellerId?: string;
  search?: string;
}) {
  return apiFetch<Page<OpportunitySummary>>(
    `/api/v1/opportunities${query({ page, size: SALES_PAGE_SIZE, stage, sellerId, search })}`,
  );
}

export async function listCustomerOpenOpportunities(customerId: string) {
  const page = await apiFetch<Page<OpportunitySummary>>(
    `/api/v1/opportunities${query({ open: true, customerId, size: 20 })}`,
  );
  return page.items;
}

export function getOpportunity(id: string) {
  return apiFetchOrNull<Opportunity>(`/api/v1/opportunities/${encodeURIComponent(id)}`);
}

export function getPipeline(sellerId?: string) {
  return apiFetch<PipelineStage[]>(`/api/v1/opportunities/pipeline${query({ sellerId })}`);
}

export type OpportunityProfileInput = {
  source: string;
  interest: string;
  budget: number | null;
  paymentPreference: string;
};

export function openOpportunity(
  input: OpportunityProfileInput & { customerId: string; sellerId: string | null },
) {
  return apiFetch<Opportunity>('/api/v1/opportunities', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateOpportunity(id: string, input: OpportunityProfileInput) {
  return apiFetch<Opportunity>(`/api/v1/opportunities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function moveOpportunity(id: string, stage: string) {
  return apiFetch<Opportunity>(`/api/v1/opportunities/${encodeURIComponent(id)}/stage`, {
    method: 'POST',
    body: JSON.stringify({ stage }),
  });
}

export function logActivity(
  id: string,
  input: { type: string; notes: string; occurredAt: string | null },
) {
  return apiFetch<Opportunity>(`/api/v1/opportunities/${encodeURIComponent(id)}/activities`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function reassignOpportunity(id: string, sellerId: string) {
  return apiFetch<Opportunity>(`/api/v1/opportunities/${encodeURIComponent(id)}/reassign`, {
    method: 'POST',
    body: JSON.stringify({ sellerId }),
  });
}

export function loseOpportunity(id: string, reason: string) {
  return apiFetch<Opportunity>(`/api/v1/opportunities/${encodeURIComponent(id)}/lose`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function listSellers() {
  return apiFetch<Seller[]>('/api/v1/sellers');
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
