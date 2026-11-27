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

const OPPORTUNITY_STAGE: StatusMap = {
  new: { label: 'Nueva', tone: 'pending' },
  contacted: { label: 'Contactada', tone: 'active' },
  qualified: { label: 'Calificada', tone: 'active' },
  test_drive: { label: 'Prueba de manejo', tone: 'active' },
  quoted: { label: 'Cotizada', tone: 'attention' },
  negotiation: { label: 'Negociación', tone: 'attention' },
  won: { label: 'Ganada', tone: 'done' },
  lost: { label: 'Perdida', tone: 'cancelled' },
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
export const opportunityStage = (stage: string) => lookup(OPPORTUNITY_STAGE, stage);

export const ORDER_STATUS_OPTIONS = options(ORDER);
export const UNIT_STATUS_OPTIONS = options(UNIT);
export const QUOTATION_STATUS_OPTIONS = options(QUOTATION);
export const RESERVATION_STATUS_OPTIONS = options(RESERVATION);
export const SALE_STATUS_OPTIONS = options(SALE);
export const CUSTOMER_TYPE_OPTIONS = options(CUSTOMER_TYPE);
export const OPPORTUNITY_STAGE_OPTIONS = options(OPPORTUNITY_STAGE);

export const OPEN_OPPORTUNITY_STAGES = [
  'new',
  'contacted',
  'qualified',
  'test_drive',
  'quoted',
  'negotiation',
] as const;

export const MANUAL_OPPORTUNITY_STAGES = [
  'new',
  'contacted',
  'qualified',
  'test_drive',
  'negotiation',
] as const;

export const LEAD_SOURCES: Record<string, string> = {
  walk_in: 'Visita al local',
  phone: 'Llamada',
  whatsapp: 'WhatsApp',
  social_media: 'Redes sociales',
  website: 'Sitio web',
  referral: 'Referido',
  event: 'Feria o evento',
  other: 'Otro',
};

export const PAYMENT_PREFERENCES: Record<string, string> = {
  undecided: 'Por definir',
  cash: 'Contado',
  financing: 'Financiamiento',
};

export const ACTIVITY_TYPES: Record<string, string> = {
  call: 'Llamada',
  whatsapp: 'WhatsApp',
  email: 'Correo',
  visit: 'Visita',
  test_drive: 'Prueba de manejo',
  note: 'Nota',
};

export function labelOptions(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

export const PAYMENT_METHODS: Record<string, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
};
