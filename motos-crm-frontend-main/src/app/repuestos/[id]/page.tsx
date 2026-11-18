import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ui/action-form';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { DetailsList, Section } from '@/components/ui/section';
import { StatusBadge } from '@/components/ui/status-badge';
import { TextField } from '@/components/ui/text-field';
import { replenishPartAction, updatePartAction } from '@/features/parts/actions';
import { getPart } from '@/features/parts/api';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { formatDateTime, formatMoney } from '@/lib/format';
import { partUsageStatus } from '@/lib/labels';

export default async function PartPage({ params }: PageProps<'/repuestos/[id]'>) {
  const session = await requireSession(PERMISSIONS.parts);
  const { id } = await params;
  const detail = await getPart(id);

  if (!detail) {
    notFound();
  }

  const { part } = detail;
  const canReplenish = hasAnyRole(session.roles, PERMISSIONS.partsReplenish);
  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.partsAdmin);

  return (
    <div className="flex flex-col gap-5">
      <title>{`${part.name} · MotoFlow`}</title>
      <PageHeader
        title={part.name}
        description={part.code}
        actions={
          <ButtonLink href="/repuestos" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      <Section title="Stock">
        <DetailsList
          items={[
            { label: 'Stock', value: part.stock },
            { label: 'Reservado', value: part.reserved },
            { label: 'Disponible', value: <span className="font-semibold">{part.available}</span> },
            { label: 'Mínimo', value: part.minimumStock },
            { label: 'Precio', value: formatMoney(part.unitPrice) },
            {
              label: 'Alerta',
              value: part.isLowStock ? (
                <StatusBadge label="Bajo mínimo" tone="attention" />
              ) : (
                'Stock suficiente'
              ),
            },
          ]}
        />
      </Section>

      {(canReplenish || isAdmin) && (
        <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
          {canReplenish && (
            <Section
              title="Reponer stock"
              description="Las solicitudes pendientes se reservan solas en orden de llegada."
            >
              <ActionForm
                action={replenishPartAction.bind(null, part.id)}
                submitLabel="Reponer"
                pendingLabel="Reponiendo…"
                successMessage="Stock repuesto."
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Cantidad" name="quantity" type="number" min={1} required />
                  <TextField
                    label="Referencia"
                    name="reference"
                    maxLength={120}
                    placeholder="Compra, proveedor…"
                  />
                </div>
              </ActionForm>
            </Section>
          )}
          {isAdmin && (
            <Section title="Editar repuesto">
              <ActionForm
                action={updatePartAction.bind(null, part.id)}
                submitLabel="Guardar cambios"
                variant="secondary"
                successMessage="Cambios guardados."
              >
                <TextField
                  label="Nombre"
                  name="name"
                  required
                  maxLength={120}
                  defaultValue={part.name}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField
                    label="Precio (Bs)"
                    name="unitPrice"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    defaultValue={part.unitPrice}
                  />
                  <TextField
                    label="Stock mínimo"
                    name="minimumStock"
                    type="number"
                    min={0}
                    required
                    defaultValue={part.minimumStock}
                  />
                </div>
              </ActionForm>
            </Section>
          )}
        </div>
      )}

      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
        <Section title="Reservas abiertas">
          {detail.openReservations.length === 0 ? (
            <p className="text-muted">Sin reservas abiertas.</p>
          ) : (
            <ul className="divide-y divide-line">
              {detail.openReservations.map((reservation) => (
                <li key={reservation.id} className="flex items-center justify-between gap-2 py-2">
                  <Link
                    href={`/taller/${reservation.serviceOrderId}`}
                    className="text-accent hover:underline"
                  >
                    {reservation.quantity} u. · ver orden
                  </Link>
                  <StatusBadge
                    {...partUsageStatus(
                      reservation.status === 'active' ? 'reserved' : reservation.status,
                    )}
                  />
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Últimos movimientos">
          {detail.recentMovements.length === 0 ? (
            <p className="text-muted">Sin movimientos.</p>
          ) : (
            <ul className="divide-y divide-line">
              {detail.recentMovements.map((movement) => (
                <li key={movement.id} className="flex justify-between gap-2 py-2">
                  <span>
                    {movement.reference}
                    <span className="block text-caption text-muted">
                      {formatDateTime(movement.createdAt)}
                    </span>
                  </span>
                  <span
                    className={`tabular-nums ${movement.type === 'in' ? 'font-semibold text-ink' : 'text-muted'}`}
                  >
                    {movement.type === 'in' ? '+' : '−'}
                    {movement.quantity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
