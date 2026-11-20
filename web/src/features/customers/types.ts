export type Customer = {
  id: string;
  type: 'prospect' | 'customer';
  fullName: string;
  documentId: string | null;
  phone: string;
  email: string | null;
  interest: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerInput = {
  fullName: string;
  documentId: string | null;
  phone: string;
  email: string | null;
  interest: string | null;
};

export type CustomerKind = 'customer' | 'prospect';

export type CustomerFormValues = Partial<CustomerInput> & { kind?: CustomerKind };

export type CustomerFormState = {
  message?: string;
  fieldErrors?: Partial<Record<keyof CustomerInput, string>>;
  values?: CustomerFormValues;
};

type UnitSnapshot = {
  unitId: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
};

export type QuotationSummary = {
  id: string;
  number: string;
  motorcycleDescription: string;
  total: number;
  status: string;
  validUntil: string;
  createdAt: string;
};

export type ReservationSummary = {
  id: string;
  unit: UnitSnapshot;
  status: string;
  requestedAt: string;
  expiresAt: string | null;
};

export type SaleSummary = {
  id: string;
  number: string;
  unit: UnitSnapshot;
  total: number;
  status: string;
  confirmedAt: string;
};

export type CustomerHistory = {
  customer: Customer;
  quotations: QuotationSummary[];
  reservations: ReservationSummary[];
  sales: SaleSummary[];
};

export type OwnedMotorcycle = {
  id: string;
  identifier: string;
  description: string;
  color: string;
  origin: string;
  status: string;
};
