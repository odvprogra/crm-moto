import 'server-only';
import { apiFetch, apiFetchFile, apiFetchOrNull, query } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { Brand, Datasheet, Model, TechnicalSpecs, Unit } from './types';

export const UNITS_PAGE_SIZE = 20;

export function listBrands() {
  return apiFetch<Brand[]>('/api/v1/brands');
}

export function listModels() {
  return apiFetch<Model[]>('/api/v1/models');
}

export function listUnits({
  page,
  status,
  search,
}: {
  page: number;
  status?: string;
  search?: string;
}) {
  return apiFetch<Page<Unit>>(
    `/api/v1/motorcycles${query({ page, size: UNITS_PAGE_SIZE, status, search })}`,
  );
}

export function createBrand(name: string) {
  return apiFetch<Brand>('/api/v1/brands', { method: 'POST', body: JSON.stringify({ name }) });
}

export function createModel(input: { brandId: string; name: string; category: string | null }) {
  return apiFetch<Model>('/api/v1/models', { method: 'POST', body: JSON.stringify(input) });
}

export function addVersion(
  modelId: string,
  input: { name: string; engineCc: number; basePrice: number },
) {
  return apiFetch<Model>(`/api/v1/models/${encodeURIComponent(modelId)}/versions`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function createUnit(input: {
  versionId: string;
  vin: string;
  color: string;
  year: number;
  price: number | null;
}) {
  return apiFetch<Unit>('/api/v1/motorcycles', { method: 'POST', body: JSON.stringify(input) });
}

export function getModel(id: string) {
  return apiFetchOrNull<Model>(`/api/v1/models/${encodeURIComponent(id)}`);
}

export function getUnitDatasheet(unitId: string) {
  return apiFetchOrNull<Datasheet>(`/api/v1/motorcycles/${encodeURIComponent(unitId)}/datasheet`);
}

export function getVersionDatasheet(modelId: string, versionId: string) {
  return apiFetchOrNull<Datasheet>(
    `/api/v1/models/${encodeURIComponent(modelId)}/versions/${encodeURIComponent(versionId)}/datasheet`,
  );
}

export function downloadUnitDatasheet(unitId: string) {
  return apiFetchFile(`/api/v1/motorcycles/${encodeURIComponent(unitId)}/datasheet.pdf`);
}

export function downloadVersionDatasheet(modelId: string, versionId: string) {
  return apiFetchFile(
    `/api/v1/models/${encodeURIComponent(modelId)}/versions/${encodeURIComponent(versionId)}/datasheet.pdf`,
  );
}

export function updateVersionSpecs(modelId: string, versionId: string, specs: TechnicalSpecs) {
  return apiFetch<Model>(
    `/api/v1/models/${encodeURIComponent(modelId)}/versions/${encodeURIComponent(versionId)}/specs`,
    { method: 'PUT', body: JSON.stringify(specs) },
  );
}
