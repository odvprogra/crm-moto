import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ui/action-form';
import { Alert, Notice } from '@/components/ui/alert';
import { AutoRefresh } from '@/components/ui/auto-refresh';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { cancelReservationAction, confirmSaleAction } from '@/features/sales/actions';
import { getReservation } from '@/features/sales/api';
import { ReservationDetails } from '@/features/sales/components/sales-details';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { PAYMENT_METHODS } from '@/lib/labels';

const PAYMENT_OPTIONS = Object.entries(PAYMENT_METHODS).map(([value, label]) => ({ value, label }));

export default async function ReservationPage({ params }: PageProps<'/ventas/reservas/[id]'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const { id } = await params;
  const reservation = await getReservation(id);

  if (!reservation) {
    notFound();
  }

  const canManage =
    hasAnyRole(session.roles, PERMISSIONS.salesAdmin) || reservation.seller.id === session.userId;
  const requoteHref = reservation.opportunityId
    ? `/ventas/cotizaciones/nueva?oportunidad=${reservation.opportunityId}`
    : `/ventas/cotizaciones/nueva?cliente=${reservation.customerId}`;

  return (
    <div className="flex flex-col gap-5">
      <title>{`Reserva de ${reservation.customerName} · MotoFlow`}</title>
      <PageHeader
        title="Reserva"
        description={reservation.unit.description}
        actions={
          <ButtonLink href="/ventas/reservas" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      <ReservationDetails reservation={reservation} />

      {reservation.status === 'rejected' && (
        <Section
          title="No se pudo reservar esta unidad"
          description="La cotización volvió a quedar disponible para que puedas elegir otra motocicleta."
        >
          <Alert>
            {reservation.reason ??
              'La unidad dejó de estar disponible antes de completar la reserva.'}
          </Alert>
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink href={requoteHref}>Cotizar otra unidad</ButtonLink>
            <ButtonLink
              href={`/ventas/cotizaciones/${reservation.quotationId}`}
              variant="secondary"
            >
              Ver cotización
            </ButtonLink>
          </div>
        </Section>
      )}

      {reservation.status === 'pending' && (
        <Section
          title="Esperando la confirmación de la unidad"
          description="El servicio de motos está bloqueando la unidad. Suele tardar uno o dos segundos."
        >
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href={`/ventas/reservas/${reservation.id}`} variant="secondary">
              Actualizar
            </ButtonLink>
            <AutoRefresh />
          </div>
        </Section>
      )}

      {reservation.status === 'active' && !canManage && (
        <Notice>
          Esta reserva pertenece a {reservation.seller.name}. Solo el vendedor asignado o un
          administrador pueden confirmar la venta o cancelarla.
        </Notice>
      )}

      {reservation.status === 'active' && canManage && (
        <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
          <Section
            title="Confirmar la venta"
            description="Pago simulado: una tarjeta terminada en 0000 se rechaza para probar el error."
          >
            <ActionForm
              action={confirmSaleAction.bind(null, reservation.id)}
              submitLabel="Confirmar venta"
              pendingLabel="Confirmando…"
            >
              <SelectField
                label="Método de pago"
                name="paymentMethod"
                options={PAYMENT_OPTIONS}
                required
              />
              <TextField
                label="Referencia de pago"
                name="paymentReference"
                maxLength={60}
                hint="Transferencia: número de operación. Tarjeta: 4 últimos dígitos. Efectivo: opcional."
              />
            </ActionForm>
          </Section>
          <Section title="Cancelar la reserva" description="La unidad vuelve a quedar disponible.">
            <ActionForm
              action={cancelReservationAction.bind(null, reservation.id)}
              submitLabel="Cancelar reserva"
              pendingLabel="Cancelando…"
              variant="danger"
              confirmation={{
                title: '¿Cancelar la reserva?',
                description: `${reservation.unit.description} vuelve a quedar disponible para otros clientes.`,
              }}
            >
              <TextField label="Motivo (opcional)" name="reason" maxLength={300} />
            </ActionForm>
          </Section>
        </div>
      )}
    </div>
  );
}
