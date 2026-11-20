export type Tone = 'pending' | 'active' | 'done' | 'closed' | 'attention' | 'cancelled';

export type StatusInfo = { label: string; tone: Tone };

type StatusMap = Record<string, StatusInfo>;

const ORDER: StatusMap = {
  received: { label: 'Recibida', tone: 'pending' },
  diagnosis: { label: 'Diagnóstico', tone: 'active' },
  in_progress: { label: 'En proceso', tone: 'active' },
  waiting_for_parts: { label: 'Espera de repuesto', tone: 'attention' },
  quality_control: { label: 'Control', tone: 'active' },
  ready: { label: 'Lista', tone: 'done' },
  delivered: { label: 'Entregada', tone: 'closed' },
  cancelled: { label: 'Cancelada', tone: 'cancelled' },
};

const UNIT: StatusMap = {
  available: { label: 'Disponible', tone: 'done' },
  reserved: { label: 'Reservada', tone: 'active' },
  sold: { label: 'Vendida', tone: 'closed' },
  delivered: { label: 'Entregada', tone: 'closed' },
  external: { label: 'Externa', tone: 'pending' },
};

const QUOTATION: StatusMap = {
  created: { label: 'Creada', tone: 'pending' },
  sent: { label: 'Enviada', tone: 'active' },
  accepted: { label: 'Aceptada', tone: 'done' },
  rejected: { label: 'Rechazada', tone: 'cancelled' },
  expired: { label: 'Vencida', tone: 'cancelled' },
};

const RESERVATION: StatusMap = {
  pending: { label: 'Pendiente', tone: 'attention' },
  active: { label: 'Activa', tone: 'done' },
  rejected: { label: 'Rechazada', tone: 'cancelled' },
  converted: { label: 'Vendida', tone: 'closed' },
  expired: { label: 'Vencida', tone: 'cancelled' },
  cancelled: { label: 'Cancelada', tone: 'cancelled' },
};

const SALE: StatusMap = {
  confirmed: { label: 'Confirmada', tone: 'active' },
  ready_for_delivery: { label: 'Lista para entrega', tone: 'done' },
  delivered: { label: 'Entregada', tone: 'closed' },
  cancelled: { label: 'Cancelada', tone: 'cancelled' },
};

const PART_USAGE: StatusMap = {
  requested: { label: 'Solicitado', tone: 'pending' },
  reserved: { label: 'Reservado', tone: 'done' },
  pending: { label: 'Sin stock', tone: 'attention' },
  consumed: { label: 'Descontado', tone: 'closed' },
  released: { label: 'Liberado', tone: 'cancelled' },
};

const CUSTOMER_TYPE: StatusMap = {
  prospect: { label: 'Prospecto', tone: 'pending' },
  customer: { label: 'Cliente', tone: 'done' },
};

function lookup(map: StatusMap, status: string): StatusInfo {
  return map[status] ?? { label: status, tone: 'pending' };
}

function options(map: StatusMap) {
  return Object.entries(map).map(([value, info]) => ({ value, label: info.label }));
}

export const orderStatus = (status: string) => lookup(ORDER, status);
export const unitStatus = (status: string) => lookup(UNIT, status);
export const quotationStatus = (status: string) => lookup(QUOTATION, status);
export const reservationStatus = (status: string) => lookup(RESERVATION, status);
export const saleStatus = (status: string) => lookup(SALE, status);
export const partUsageStatus = (status: string) => lookup(PART_USAGE, status);
export const customerType = (type: string) => lookup(CUSTOMER_TYPE, type);

export const ORDER_STATUS_OPTIONS = options(ORDER);
export const UNIT_STATUS_OPTIONS = options(UNIT);
export const QUOTATION_STATUS_OPTIONS = options(QUOTATION);
export const RESERVATION_STATUS_OPTIONS = options(RESERVATION);
export const SALE_STATUS_OPTIONS = options(SALE);
export const CUSTOMER_TYPE_OPTIONS = options(CUSTOMER_TYPE);

export const PAYMENT_METHODS: Record<string, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
};
