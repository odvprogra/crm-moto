import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ui/action-form';
import { Notice } from '@/components/ui/alert';
import { AutoRefresh } from '@/components/ui/auto-refresh';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Section } from '@/components/ui/section';
import { TextField } from '@/components/ui/text-field';
import { cancelSaleAction, deliverSaleAction } from '@/features/sales/actions';
import { getSale } from '@/features/sales/api';
import { SaleDetails } from '@/features/sales/components/sales-details';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function SalePage({ params }: PageProps<'/ventas/[id]'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const { id } = await params;
  const sale = await getSale(id);

  if (!sale) {
    notFound();
  }

  const cancellable = sale.status === 'confirmed' || sale.status === 'ready_for_delivery';
  const canManage =
    hasAnyRole(session.roles, PERMISSIONS.salesAdmin) || sale.seller.id === session.userId;

  return (
    <div className="flex flex-col gap-5">
      <title>{`Venta ${sale.number} · MotoFlow`}</title>
      <PageHeader
        title={`Venta ${sale.number}`}
        description={sale.customerName}
        actions={
          <ButtonLink href="/ventas" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      <SaleDetails sale={sale} />

      {sale.status === 'confirmed' && (
        <Section
          title="Esperando que la unidad figure como vendida"
          description="El servicio de motos está registrando la venta. Suele tardar uno o dos segundos."
        >
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href={`/ventas/${sale.id}`} variant="secondary">
              Actualizar
            </ButtonLink>
            <AutoRefresh />
          </div>
        </Section>
      )}

      {cancellable && !canManage && (
        <Notice>
          Esta venta pertenece a {sale.seller.name}. Solo el vendedor asignado o un administrador
          pueden registrar la entrega o cancelarla.
        </Notice>
      )}

      {cancellable && canManage && (
        <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
          {sale.status === 'ready_for_delivery' && (
            <Section
              title="Registrar la entrega"
              description="La moto queda registrada a nombre del cliente."
            >
              <ActionForm
                action={deliverSaleAction.bind(null, sale.id)}
                submitLabel="Registrar entrega"
                pendingLabel="Registrando…"
              >
                <TextField label="Notas de entrega (opcional)" name="notes" maxLength={300} />
              </ActionForm>
            </Section>
          )}
          <Section
            title="Cancelar la venta"
            description="Solo antes de la entrega; la unidad vuelve a estar disponible."
          >
            <ActionForm
              action={cancelSaleAction.bind(null, sale.id)}
              submitLabel="Cancelar venta"
              pendingLabel="Cancelando…"
              variant="danger"
              confirmation={{
                title: `¿Cancelar la venta ${sale.number}?`,
                description: `La venta queda anulada y ${sale.unit.description} vuelve a estar disponible.`,
              }}
            >
              <TextField label="Motivo" name="reason" required maxLength={300} />
            </ActionForm>
          </Section>
        </div>
      )}
    </div>
  );
}
