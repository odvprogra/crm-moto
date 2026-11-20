export type ServiceOrderSummary = {
  id: string;
  number: string;
  motorcycleId: string;
  motorcycleIdentifier: string;
  motorcycleDescription: string;
  ownerId: string;
  ownerName: string;
  reason: string;
  status: string;
  technicianId: string | null;
  technicianName: string | null;
  createdAt: string;
};

export type WorkItem = {
  id: string;
  description: string;
  laborCost: number;
  createdBy: string;
  createdAt: string;
};

export type PartUsage = {
  id: string;
  partId: string;
  partCode: string | null;
  partName: string | null;
  quantityRequested: number;
  quantityUsed: number | null;
  unitPrice: number | null;
  status: string;
  requestedAt: string;
};

export type Observation = { id: string; text: string; authorName: string; createdAt: string };

export type StatusChange = {
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  note: string | null;
  changedAt: string;
};

export type ServiceOrder = ServiceOrderSummary & {
  mileageKm: number;
  diagnosis: string | null;
  diagnosedAt: string | null;
  qualityNotes: string | null;
  laborTotal: number;
  partsTotal: number;
  total: number;
  completedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  workItems: WorkItem[];
  parts: PartUsage[];
  observations: Observation[];
  history: StatusChange[];
};

export type Technician = {
  id: string;
  fullName: string;
  isActive: boolean;
  ordersInProgress: number;
  activeOrders: number;
  maxOrdersInProgress: number;
};

export type WorkshopMotorcycle = {
  id: string;
  identifier: string;
  origin: string;
  description: string;
  color: string;
  ownerName: string;
};

export type PartOption = {
  id: string;
  code: string;
  name: string;
  available: number;
  unitPrice: number;
};

export type CustomerOption = { id: string; fullName: string; documentId: string | null };

export type MaintenanceRecord = {
  id: string;
  serviceOrderId: string;
  orderNumber: string;
  motorcycleIdentifier: string;
  motorcycleDescription: string;
  ownerName: string;
  mileageKm: number;
  reason: string;
  diagnosis: string;
  works: string[];
  parts: string[];
  technicianName: string | null;
  total: number;
  deliveredAt: string;
};

export type WorkshopFormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
};
