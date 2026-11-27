import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ui/action-form';
import { Notice } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { quotationAction } from '@/features/sales/actions';
import { getQuotation } from '@/features/sales/api';
import { QuotationDetails } from '@/features/sales/components/sales-details';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function QuotationPage({ params }: PageProps<'/ventas/cotizaciones/[id]'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const { id } = await params;
  const quotation = await getQuotation(id);

  if (!quotation) {
    notFound();
  }

  const open = quotation.status === 'created' || quotation.status === 'sent';
  const canManage =
    hasAnyRole(session.roles, PERMISSIONS.salesAdmin) || quotation.seller.id === session.userId;

  return (
    <div className="flex flex-col gap-5">
      <title>{`Cotización ${quotation.number} · MotoFlow`}</title>
      <PageHeader
        title={`Cotización ${quotation.number}`}
        description={quotation.customerName}
        actions={
          <>
            {quotation.reservationId && (
              <ButtonLink href={`/ventas/reservas/${quotation.reservationId}`}>
                Ver reserva
              </ButtonLink>
            )}
            <ButtonLink href="/ventas/cotizaciones" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <QuotationDetails quotation={quotation} />
      {open && !canManage && (
        <Notice>
          Esta cotización pertenece a {quotation.seller.name}. Solo el vendedor asignado o un
          administrador pueden enviarla, aceptarla o rechazarla.
        </Notice>
      )}
      {open && canManage && (
        <Section
          title="Acciones"
          description="Al aceptar se reserva la unidad por 48 horas para este cliente."
        >
          <div className="flex flex-wrap gap-4">
            {quotation.status === 'created' && (
              <ActionForm
                action={quotationAction.bind(null, quotation.id, 'send')}
                submitLabel="Enviar al cliente"
                pendingLabel="Enviando…"
                variant="secondary"
              />
            )}
            <ActionForm
              action={quotationAction.bind(null, quotation.id, 'accept')}
              submitLabel="Aceptar y reservar"
              pendingLabel="Reservando…"
            />
            <ActionForm
              action={quotationAction.bind(null, quotation.id, 'reject')}
              submitLabel="Rechazar"
              pendingLabel="Rechazando…"
              variant="danger"
              confirmation={{
                title: `¿Rechazar la cotización ${quotation.number}?`,
                description:
                  'La cotización queda cerrada y ya no se podrá aceptar. Para retomarla hay que crear una nueva.',
              }}
            />
          </div>
        </Section>
      )}
    </div>
  );
}
