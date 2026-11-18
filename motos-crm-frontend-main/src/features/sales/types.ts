export const QUOTATION_ITEM_ROWS = 3;

export type UnitSnapshot = {
  unitId: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
};

export type QuotationSummary = {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  motorcycleDescription: string;
  total: number;
  status: string;
  validUntil: string;
  createdAt: string;
};

export type QuotationItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type Quotation = {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  unit: UnitSnapshot;
  items: QuotationItem[];
  discountType: 'none' | 'percentage' | 'amount';
  discountValue: number;
  subtotal: number;
  discountAmount: number;
  total: number;
  status: string;
  validUntil: string;
  createdAt: string;
  sentAt: string | null;
  acceptedAt: string | null;
  closedAt: string | null;
  reservationId: string | null;
};

export type Reservation = {
  id: string;
  quotationId: string;
  customerId: string;
  customerName: string;
  unit: UnitSnapshot;
  status: string;
  requestedAt: string;
  activatedAt: string | null;
  expiresAt: string | null;
  closedAt: string | null;
  reason: string | null;
  unitReleasedAt: string | null;
};

export type Sale = {
  id: string;
  number: string;
  reservationId: string;
  quotationId: string;
  customerId: string;
  customerName: string;
  unit: UnitSnapshot;
  total: number;
  paymentMethod: string;
  paymentReference: string;
  status: string;
  confirmedAt: string;
  readyForDeliveryAt: string | null;
  deliveredAt: string | null;
  deliveryNotes: string | null;
  ownerAssignedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  unitReleasedAt: string | null;
};

export type CustomerOption = {
  id: string;
  fullName: string;
  type: string;
  documentId: string | null;
};

export type UnitOption = {
  id: string;
  description: string;
  identifier: string;
  color: string;
  price: number | null;
};

export type QuotationFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};
