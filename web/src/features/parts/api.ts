import 'server-only';
import { apiFetch, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { Part, PartDetail } from './types';

export const PARTS_PAGE_SIZE = 20;

export function listParts({
  page,
  search,
  lowStock,
}: {
  page: number;
  search?: string;
  lowStock?: boolean;
}) {
  return apiFetch<Page<Part>>(
    `/api/v1/parts${query({ page, size: PARTS_PAGE_SIZE, search, lowStock })}`,
  );
}

export function getPart(id: string) {
  return apiFetchOrNull<PartDetail>(`/api/v1/parts/${encodeURIComponent(id)}`);
}

export function createPart(input: {
  code: string;
  name: string;
  unitPrice: number;
  minimumStock: number;
  initialStock: number;
}) {
  return apiFetch<PartDetail>('/api/v1/parts', { method: 'POST', body: JSON.stringify(input) });
}

export function replenishPart(id: string, quantity: number, reference: string | null) {
  return apiFetch<PartDetail>(`/api/v1/parts/${encodeURIComponent(id)}/replenish`, {
    method: 'POST',
    body: JSON.stringify({ quantity, reference }),
  });
}

export function updatePart(
  id: string,
  input: { name: string; unitPrice: number; minimumStock: number },
) {
  return apiFetch<PartDetail>(`/api/v1/parts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
