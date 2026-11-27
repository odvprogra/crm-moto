'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { numberValue, optionalText, runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import { addVersion, createBrand, createModel, createUnit, updateVersionSpecs } from './api';
import type { CatalogFormState, TechnicalSpecs } from './types';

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

function optionalNumber(formData: FormData, name: string): number | null {
  const value = numberValue(formData, name);
  return Number.isNaN(value) ? null : value;
}

function readSpecs(formData: FormData): TechnicalSpecs {
  return {
    engineType: optionalText(formData, 'engineType'),
    powerHp: optionalNumber(formData, 'powerHp'),
    torqueNm: optionalNumber(formData, 'torqueNm'),
    transmission: optionalText(formData, 'transmission'),
    fuelSystem: optionalText(formData, 'fuelSystem'),
    cooling: optionalText(formData, 'cooling'),
    startSystem: optionalText(formData, 'startSystem'),
    frontBrake: optionalText(formData, 'frontBrake'),
    rearBrake: optionalText(formData, 'rearBrake'),
    tires: optionalText(formData, 'tires'),
    fuelCapacityLiters: optionalNumber(formData, 'fuelCapacityLiters'),
    weightKg: optionalNumber(formData, 'weightKg'),
    seatHeightMm: optionalNumber(formData, 'seatHeightMm'),
    topSpeedKmh: optionalNumber(formData, 'topSpeedKmh'),
    highlights: optionalText(formData, 'highlights'),
  };
}

export async function updateSpecsAction(
  modelId: string,
  versionId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => updateVersionSpecs(modelId, versionId, readSpecs(formData)));
}
