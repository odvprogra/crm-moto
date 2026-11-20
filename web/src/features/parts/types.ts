export type Part = {
  id: string;
  code: string;
  name: string;
  unitPrice: number;
  stock: number;
  reserved: number;
  available: number;
  minimumStock: number;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PartDetail = {
  part: Part;
  openReservations: {
    id: string;
    serviceOrderId: string;
    quantity: number;
    status: string;
    createdAt: string;
  }[];
  recentMovements: {
    id: string;
    type: 'in' | 'out';
    quantity: number;
    reference: string;
    createdAt: string;
  }[];
};

export type PartFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};
