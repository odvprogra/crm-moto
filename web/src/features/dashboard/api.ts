import 'server-only';
import { apiFetch } from '@/lib/api/client';
import type { SalesSummary, WorkshopSummary } from './types';

export function getSalesSummary() {
  return apiFetch<SalesSummary>('/api/v1/sales/summary');
}

export function getWorkshopSummary() {
  return apiFetch<WorkshopSummary>('/api/v1/service-orders/summary');
}
