import Link from 'next/link';
import { ActionForm } from '@/components/ui/action-form';
import { Notice } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { DetailsList, Section } from '@/components/ui/section';
import { SelectField } from '@/components/ui/select-field';
import { StatusBadge } from '@/components/ui/status-badge';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import { formatDateTime, formatMoney } from '@/lib/format';
import { orderStatus, partUsageStatus } from '@/lib/labels';
import { orderCommandAction, registerPartUsageAction } from '../actions';
import type { PartOption, ServiceOrder, Technician } from '../types';

export type OrderPermissions = {
  canWork: boolean;
  isSupervisor: boolean;
  isFrontDesk: boolean;
};

const CLOSED = ['delivered', 'cancelled'];
const CANCELLABLE = ['received', 'diagnosis', 'in_progress', 'waiting_for_parts'];

export function OrderSummary({ order }: { order: ServiceOrder }) {
  return (
    <Section title="Orden de servicio">
      <DetailsList
        items={[
          { label: 'Estado', value: <StatusBadge {...orderStatus(order.status)} /> },
          {
            label: 'Cliente',
            value: order.ownerName,
          },
          {
            label: 'Motocicleta',
            value: (
              <Link
                href={`/taller/historial?identificador=${encodeURIComponent(order.motorcycleIdentifier)}`}
                className="text-accent hover:underline"
              >
                {order.motorcycleDescription} · {order.motorcycleIdentifier}
              </Link>
            ),
          },
          { label: 'Motivo de ingreso', value: order.reason },
          { label: 'Kilometraje', value: `${order.mileageKm} km` },
          { label: 'Técnico', value: order.technicianName ?? 'Sin asignar' },
          { label: 'Ingreso', value: formatDateTime(order.createdAt) },
          { label: 'Mano de obra', value: formatMoney(order.laborTotal) },
          { label: 'Repuestos', value: formatMoney(order.partsTotal) },
          {
            label: 'Total estimado',
            value: <span className="font-semibold">{formatMoney(order.total)}</span>,
          },
          ...(order.qualityNotes
            ? [{ label: 'Control de calidad', value: order.qualityNotes }]
            : []),
          ...(order.cancelReason
            ? [{ label: 'Motivo de cancelación', value: order.cancelReason }]
            : []),
        ]}
      />
    </Section>
  );
}

type OrderActionsProps = {
  order: ServiceOrder;
  permissions: OrderPermissions;
  technicians: Technician[];
};

export function OrderActions({ order, permissions, technicians }: OrderActionsProps) {
  const { canWork, isSupervisor, isFrontDesk } = permissions;
  const command = (name: Parameters<typeof orderCommandAction>[1]) =>
    orderCommandAction.bind(null, order.id, name);
  const status = order.status;
  const activeTechnicians = technicians.filter((technician) => technician.isActive);
  const canAssign =
    isSupervisor && ['received', 'diagnosis', 'in_progress', 'waiting_for_parts'].includes(status);

  const blocks = [
    canAssign && (
      <ActionForm
        key="assign"
        action={command('assign-technician')}
        submitLabel={order.technicianId ? 'Reasignar técnico' : 'Asignar técnico'}
        pendingLabel="Asignando…"
      >
        <SelectField
          label="Técnico"
          name="technicianId"
          required
          placeholder="Elige un técnico"
          defaultValue={order.technicianId ?? ''}
          options={activeTechnicians.map((technician) => ({
            value: technician.id,
            label: `${technician.fullName} · ${technician.ordersInProgress}/${technician.maxOrdersInProgress} en proceso`,
          }))}
        />
      </ActionForm>
    ),
    canWork && status === 'diagnosis' && (
      <ActionForm
        key="diagnosis"
        action={command('diagnosis')}
        submitLabel="Guardar diagnóstico"
        pendingLabel="Guardando…"
      >
        <TextAreaField
          label="Diagnóstico"
          name="description"
          required
          maxLength={2000}
          defaultValue={order.diagnosis ?? ''}
        />
      </ActionForm>
    ),
    canWork && status === 'diagnosis' && order.diagnosis && (
      <ActionForm
        key="start"
        action={command('start')}
        submitLabel="Iniciar trabajo"
        pendingLabel="Iniciando…"
      >
        <p className="text-muted">
          Pasa la orden a EN PROCESO. Un técnico puede tener hasta 3 órdenes en proceso.
        </p>
      </ActionForm>
    ),
    canWork && status === 'in_progress' && (
      <ActionForm
        key="qc"
        action={command('send-to-quality-control')}
        submitLabel="Enviar a control"
        pendingLabel="Enviando…"
      >
        <p className="text-muted">
          Necesita al menos un trabajo, ningún repuesto pendiente y el uso registrado de cada
          repuesto.
        </p>
      </ActionForm>
    ),
    isSupervisor && status === 'quality_control' && (
      <ActionForm
        key="approve"
        action={command('approve-quality-control')}
        submitLabel="Aprobar control"
        pendingLabel="Aprobando…"
      >
        <TextField label="Notas (opcional)" name="notes" maxLength={1000} />
      </ActionForm>
    ),
    isSupervisor && status === 'quality_control' && (
      <ActionForm
        key="reject"
        action={command('reject-quality-control')}
        submitLabel="Rechazar control"
        pendingLabel="Rechazando…"
        variant="danger"
      >
        <TextField label="Qué hay que corregir" name="notes" required maxLength={1000} />
      </ActionForm>
    ),
    isFrontDesk && status === 'ready' && (
      <ActionForm
        key="deliver"
        action={command('deliver')}
        submitLabel="Entregar moto"
        pendingLabel="Entregando…"
      >
        <p className="text-muted">El servicio queda registrado en el historial de la moto.</p>
      </ActionForm>
    ),
    isSupervisor && CANCELLABLE.includes(status) && (
      <ActionForm
        key="cancel"
        action={command('cancel')}
        submitLabel="Cancelar orden"
        pendingLabel="Cancelando…"
        variant="danger"
        confirmation={{
          title: `¿Cancelar la orden ${order.number}?`,
          description:
            'La orden queda cerrada y no se puede reabrir. Los repuestos que tenía reservados se liberan.',
        }}
      >
        <TextField label="Motivo de cancelación" name="reason" required maxLength={300} />
      </ActionForm>
    ),
  ].filter(Boolean);

  if (status === 'waiting_for_parts') {
    blocks.unshift(
      <Notice key="waiting">
        La orden espera repuestos sin stock. Vuelve a EN PROCESO sola cuando se repongan.
      </Notice>,
    );
  }

  if (blocks.length === 0) {
    return null;
  }

  return (
    <Section title="Acciones">
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">{blocks}</div>
    </Section>
  );
}

type WorkSectionProps = {
  order: ServiceOrder;
  canWork: boolean;
  parts: PartOption[];
};

export function WorkSection({ order, canWork, parts }: WorkSectionProps) {
  const working = order.status === 'in_progress' || order.status === 'waiting_for_parts';

  return (
    <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
      <Section title="Diagnóstico y trabajos">
        <p className="mb-4">
          {order.diagnosis ?? <span className="text-muted">Todavía no hay diagnóstico.</span>}
        </p>
        {order.workItems.length === 0 ? (
          <p className="text-muted">Sin trabajos registrados.</p>
        ) : (
          <ul className="mb-4 divide-y divide-line">
            {order.workItems.map((item) => (
              <li key={item.id} className="flex justify-between gap-2 py-2">
                <span>
                  {item.description}
                  <span className="block text-caption text-muted">{item.createdBy}</span>
                </span>
                <span className="font-medium">{formatMoney(item.laborCost)}</span>
              </li>
            ))}
          </ul>
        )}
        {canWork && working && (
          <ActionForm
            action={orderCommandAction.bind(null, order.id, 'work-items')}
            submitLabel="Agregar trabajo"
            pendingLabel="Agregando…"
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
              <TextField label="Trabajo realizado" name="description" required maxLength={300} />
              <TextField
                label="Mano de obra (Bs)"
                name="laborCost"
                type="number"
                min={0}
                step="0.01"
                required
              />
            </div>
          </ActionForm>
        )}
      </Section>

      <Section title="Repuestos">
        {order.parts.length === 0 ? (
          <p className="mb-4 text-muted">Sin repuestos solicitados.</p>
        ) : (
          <ul className="mb-4 divide-y divide-line">
            {order.parts.map((part) => (
              <li key={part.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-medium">{part.partName ?? 'Repuesto solicitado'}</span>
                    {part.partCode && <span className="text-muted"> · {part.partCode}</span>}
                    <span className="block text-caption text-muted">
                      Pedido: {part.quantityRequested}
                      {part.quantityUsed !== null && ` · Usado: ${part.quantityUsed}`}
                      {part.unitPrice !== null && ` · ${formatMoney(part.unitPrice)} c/u`}
                    </span>
                  </span>
                  <StatusBadge {...partUsageStatus(part.status)} />
                </div>
                {canWork && working && part.status === 'reserved' && (
                  <ActionForm
                    action={registerPartUsageAction.bind(null, order.id, part.id)}
                    submitLabel="Registrar uso"
                    pendingLabel="Guardando…"
                    variant="secondary"
                    className="sm:flex-row sm:items-end"
                  >
                    <TextField
                      label="Cantidad usada"
                      name="quantityUsed"
                      type="number"
                      min={0}
                      max={part.quantityRequested}
                      defaultValue={part.quantityUsed ?? part.quantityRequested}
                      required
                    />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
        {canWork && order.status === 'in_progress' && (
          <ActionForm
            action={orderCommandAction.bind(null, order.id, 'parts')}
            submitLabel="Pedir repuesto"
            pendingLabel="Pidiendo…"
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
              <SelectField
                label="Repuesto"
                name="partId"
                required
                placeholder="Elige un repuesto"
                options={parts.map((part) => ({
                  value: part.id,
                  label: `${part.name} · ${part.code} · ${part.available} disponibles`,
                }))}
              />
              <TextField
                label="Cantidad"
                name="quantity"
                type="number"
                min={1}
                defaultValue={1}
                required
              />
            </div>
          </ActionForm>
        )}
      </Section>
    </div>
  );
}

export function ObservationsSection({ order }: { order: ServiceOrder }) {
  return (
    <Section title="Observaciones">
      {order.observations.length === 0 ? (
        <p className="mb-4 text-muted">Sin observaciones.</p>
      ) : (
        <ul className="mb-4 divide-y divide-line">
          {order.observations.map((observation) => (
            <li key={observation.id} className="py-2">
              <p>{observation.text}</p>
              <p className="text-caption text-muted">
                {observation.authorName} · {formatDateTime(observation.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {!CLOSED.includes(order.status) && (
        <ActionForm
          action={orderCommandAction.bind(null, order.id, 'observations')}
          submitLabel="Agregar observación"
          variant="secondary"
        >
          <TextAreaField label="Observación" name="text" required maxLength={1000} />
        </ActionForm>
      )}
    </Section>
  );
}

export function HistorySection({ order }: { order: ServiceOrder }) {
  if (order.history.length === 0) {
    return <EmptyState title="Sin historial" description="Los cambios de estado aparecen aquí." />;
  }

  return (
    <Section title="Historial de estados">
      <ol className="flex flex-col gap-3">
        {order.history.map((change, index) => (
          <li key={`${change.changedAt}-${index}`} className="flex flex-wrap items-center gap-3">
            <StatusBadge {...orderStatus(change.toStatus)} />
            <span className="text-muted">
              {formatDateTime(change.changedAt)} · {change.changedBy}
            </span>
            {change.note && <span>{change.note}</span>}
          </li>
        ))}
      </ol>
    </Section>
  );
}
