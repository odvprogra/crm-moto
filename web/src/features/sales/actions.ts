'use server';

import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/action-state';
import { numberValue, optionalText, runAction, text } from '@/lib/actions';
import { fieldErrorsOf, isApiError } from '@/lib/api/problem-details';
import {
  cancelReservation,
  cancelSale,
  changeQuotation,
  confirmSale,
  createQuotation,
  deliverSale,
  type QuotationInput,
} from './api';
import { QUOTATION_ITEM_ROWS, type QuotationFormState } from './types';

function readQuotation(formData: FormData): QuotationInput {
  const items: QuotationInput['items'] = [];
  for (let row = 0; row < QUOTATION_ITEM_ROWS; row++) {
    const description = text(formData, `itemDescription${row}`);
    if (description) {
      items.push({
        description,
        quantity: numberValue(formData, `itemQuantity${row}`) || 1,
        unitPrice: numberValue(formData, `itemPrice${row}`) || 0,
      });
    }
  }

  const discountType = text(formData, 'discountType');
  const type = discountType === 'percentage' || discountType === 'amount' ? discountType : 'none';
  return {
    customerId: text(formData, 'customerId'),
    unitId: text(formData, 'unitId'),
    items,
    discount: { type, value: type === 'none' ? 0 : numberValue(formData, 'discountValue') || 0 },
  };
}

export async function createQuotationAction(
  _state: QuotationFormState,
  formData: FormData,
): Promise<QuotationFormState> {
  let id: string;
  try {
    id = (await createQuotation(readQuotation(formData))).id;
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
  }

  redirect(`/ventas/cotizaciones/${id}`);
}

export async function quotationAction(
  quotationId: string,
  action: 'send' | 'accept' | 'reject',
): Promise<ActionState> {
  return runAction(() => changeQuotation(quotationId, action));
}

export async function cancelReservationAction(
  reservationId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => cancelReservation(reservationId, optionalText(formData, 'reason')));
}

export async function confirmSaleAction(
  reservationId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let saleId: string;
  try {
    const sale = await confirmSale({
      reservationId,
      paymentMethod: text(formData, 'paymentMethod'),
      paymentReference: optionalText(formData, 'paymentReference'),
    });
    saleId = sale.id;
  } catch (error) {
    if (!isApiError(error)) {
      throw error;
    }
    return { message: error.problem.detail };
  }

  redirect(`/ventas/${saleId}`);
}

export async function deliverSaleAction(
  saleId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => deliverSale(saleId, optionalText(formData, 'notes')));
}

export async function cancelSaleAction(
  saleId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => cancelSale(saleId, text(formData, 'reason')));
}
