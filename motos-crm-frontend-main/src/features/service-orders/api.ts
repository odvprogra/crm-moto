import 'server-only';
import { apiFetch, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type {
  CustomerOption,
  MaintenanceRecord,
  PartOption,
  ServiceOrder,
  ServiceOrderSummary,
  Technician,
  WorkshopMotorcycle,
} from './types';

export const ORDERS_PAGE_SIZE = 20;

type ListParams = {
  page: number;
  status?: string;
  technicianId?: string;
  active?: boolean;
  search?: string;
};

export function listServiceOrders({ page, status, technicianId, active, search }: ListParams) {
  return apiFetch<Page<ServiceOrderSummary>>(
    `/api/v1/service-orders${query({ page, size: ORDERS_PAGE_SIZE, status, technicianId, active, search })}`,
  );
}

export function getServiceOrder(id: string) {
  return apiFetchOrNull<ServiceOrder>(`/api/v1/service-orders/${encodeURIComponent(id)}`);
}

export function searchWorkshopMotorcycles(search?: string) {
  return apiFetch<WorkshopMotorcycle[]>(
    `/api/v1/service-orders/eligible-motorcycles${query({ search })}`,
  );
}

export function listTechnicians() {
  return apiFetch<Technician[]>('/api/v1/technicians');
}

export async function listPartOptions() {
  const page = await apiFetch<Page<PartOption>>(`/api/v1/parts${query({ size: 100 })}`);
  return page.items;
}

export async function listCustomerOptions() {
  const page = await apiFetch<Page<CustomerOption>>(`/api/v1/customers${query({ size: 100 })}`);
  return page.items;
}

export function listMaintenanceRecords(identifier: string) {
  return apiFetch<Page<MaintenanceRecord>>(
    `/api/v1/maintenance-records${query({ identifier, size: 50 })}`,
  );
}

export function createServiceOrder(input: {
  motorcycleId: string;
  reason: string;
  mileageKm: number;
}) {
  return apiFetch<ServiceOrder>('/api/v1/service-orders', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function orderCommand(id: string, path: string, body?: unknown) {
  return apiFetch<ServiceOrder>(`/api/v1/service-orders/${encodeURIComponent(id)}/${path}`, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function registerExternalMotorcycle(input: {
  vin: string | null;
  serialNumber: string | null;
  brand: string;
  model: string;
  year: number;
  color: string;
  ownerId: string;
  ownerName: string;
}) {
  return apiFetch<{ id: string; identifier: string }>('/api/v1/motorcycles/external', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
