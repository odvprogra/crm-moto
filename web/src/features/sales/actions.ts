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
  logActivity,
  loseOpportunity,
  moveOpportunity,
  openOpportunity,
  reassignOpportunity,
  updateOpportunity,
  type OpportunityProfileInput,
  type QuotationInput,
} from './api';
import { QUOTATION_ITEM_ROWS, type OpportunityFormState, type QuotationFormState } from './types';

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
    opportunityId: optionalText(formData, 'opportunityId'),
    sellerId: optionalText(formData, 'sellerId'),
  };
}

function readProfile(formData: FormData): OpportunityProfileInput {
  const budget = numberValue(formData, 'budget');
  return {
    source: text(formData, 'source'),
    interest: text(formData, 'interest'),
    budget: Number.isNaN(budget) ? null : budget,
    paymentPreference: text(formData, 'paymentPreference') || 'undecided',
  };
}

function formFailure(error: unknown) {
  if (!isApiError(error)) {
    throw error;
  }
  return { message: error.problem.detail, fieldErrors: fieldErrorsOf(error.problem) };
}

export async function createQuotationAction(
  _state: QuotationFormState,
  formData: FormData,
): Promise<QuotationFormState> {
  let id: string;
  try {
    id = (await createQuotation(readQuotation(formData))).id;
  } catch (error) {
    return formFailure(error);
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

export async function openOpportunityAction(
  _state: OpportunityFormState,
  formData: FormData,
): Promise<OpportunityFormState> {
  let id: string;
  try {
    const opportunity = await openOpportunity({
      ...readProfile(formData),
      customerId: text(formData, 'customerId'),
      sellerId: optionalText(formData, 'sellerId'),
    });
    id = opportunity.id;
  } catch (error) {
    return formFailure(error);
  }

  redirect(`/ventas/oportunidades/${id}`);
}

export async function updateOpportunityAction(
  opportunityId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => updateOpportunity(opportunityId, readProfile(formData)));
}

export async function moveOpportunityAction(
  opportunityId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => moveOpportunity(opportunityId, text(formData, 'stage')));
}

export async function logActivityAction(
  opportunityId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const occurredAt = optionalText(formData, 'occurredAt');
  return runAction(() =>
    logActivity(opportunityId, {
      type: text(formData, 'type'),
      notes: text(formData, 'notes'),
      occurredAt: occurredAt ? new Date(`${occurredAt}-04:00`).toISOString() : null,
    }),
  );
}

export async function reassignOpportunityAction(
  opportunityId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => reassignOpportunity(opportunityId, text(formData, 'sellerId')));
}

export async function loseOpportunityAction(
  opportunityId: string,
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(() => loseOpportunity(opportunityId, text(formData, 'reason')));
}
