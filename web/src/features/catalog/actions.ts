'use server';

import { redirect } from 'next/navigation';
import { numberValue, optionalText, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { addVersion, createBrand, createModel, createUnit } from './api';
import type { CatalogFormState } from './types';

function failure(error: unknown): CatalogFormState {
  if (!isApiError(error)) {
    throw error;
  }
  return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
}

export async function createModelAction(
  _state: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  try {
    const newBrand = text(formData, 'newBrand');
    const brandId = newBrand ? (await createBrand(newBrand)).id : text(formData, 'brandId');
    const model = await createModel({
      brandId,
      name: text(formData, 'name'),
      category: optionalText(formData, 'category'),
    });
    await addVersion(model.id, {
      name: text(formData, 'versionName'),
      engineCc: numberValue(formData, 'engineCc'),
      basePrice: numberValue(formData, 'basePrice'),
    });
  } catch (error) {
    return failure(error);
  }

  redirect('/catalogo');
}

export async function addVersionAction(
  modelId: string,
  _state: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  try {
    await addVersion(modelId, {
      name: text(formData, 'versionName'),
      engineCc: numberValue(formData, 'engineCc'),
      basePrice: numberValue(formData, 'basePrice'),
    });
  } catch (error) {
    return failure(error);
  }

  redirect('/catalogo');
}

export async function createUnitAction(
  _state: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  try {
    const price = numberValue(formData, 'price');
    await createUnit({
      versionId: text(formData, 'versionId'),
      vin: text(formData, 'vin'),
      color: text(formData, 'color'),
      year: numberValue(formData, 'year'),
      price: Number.isNaN(price) ? null : price,
    });
  } catch (error) {
    return failure(error);
  }

  redirect('/catalogo?status=available');
}
