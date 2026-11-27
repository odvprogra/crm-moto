export const QUOTATION_ITEM_ROWS = 3;

export type UnitSnapshot = {
  unitId: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
};

export type SellerRef = {
  id: string;
  name: string;
};

export type QuotationSummary = {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  seller: SellerRef;
  opportunityId: string | null;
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
  seller: SellerRef;
  opportunityId: string | null;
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
  seller: SellerRef;
  opportunityId: string | null;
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
  seller: SellerRef;
  opportunityId: string | null;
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

export type OpportunitySummary = {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  seller: SellerRef;
  source: string;
  interest: string;
  budget: number | null;
  paymentPreference: string;
  stage: string;
  lastActivityAt: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};

export type OpportunityActivity = {
  id: string;
  type: string;
  notes: string;
  occurredAt: string;
  author: SellerRef;
  createdAt: string;
};

export type Opportunity = Omit<OpportunitySummary, 'lastActivityAt'> & {
  quotedAt: string | null;
  saleId: string | null;
  lostReason: string | null;
  activities: OpportunityActivity[];
  quotations: QuotationSummary[];
};

export type PipelineStage = {
  stage: string;
  count: number;
  budget: number;
};

export type Seller = {
  id: string;
  fullName: string;
  isActive: boolean;
  openOpportunities: number;
  wonThisMonth: number;
  lostThisMonth: number;
  salesThisMonth: number;
  revenueThisMonth: number;
};

export type SellerOption = {
  id: string;
  fullName: string;
};

export type OpportunityFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};

export type QuotationFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};
