export type Customer = {
  id: string;
  fullName: string;
  documentId: string;
  phone: string;
  email: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerInput = Pick<Customer, 'fullName' | 'documentId' | 'phone' | 'email'>;

export type CustomerFormState = {
  message?: string;
  fieldErrors?: Partial<Record<keyof CustomerInput, string>>;
  values?: Partial<CustomerInput>;
};
