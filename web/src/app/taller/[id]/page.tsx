import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getServiceOrder, listPartOptions, listTechnicians } from '@/features/service-orders/api';
import {
  HistorySection,
  ObservationsSection,
  OrderActions,
  OrderSummary,
  WorkSection,
} from '@/features/service-orders/components/order-detail';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export default async function ServiceOrderPage({ params }: PageProps<'/taller/[id]'>) {
  const session = await requireSession(PERMISSIONS.workshop);
  const { id } = await params;
  const isSupervisor = hasAnyRole(session.roles, PERMISSIONS.workshopSupervisor);
  const isTechnical = hasAnyRole(session.roles, PERMISSIONS.workshopTechnical);
  const isFrontDesk = hasAnyRole(session.roles, PERMISSIONS.workshopFrontDesk);

  const [order, technicians, parts] = await Promise.all([
    getServiceOrder(id),
    isSupervisor ? listTechnicians() : [],
    isTechnical ? listPartOptions() : [],
  ]);

  if (!order) {
    notFound();
  }

  const canWork = isSupervisor || (isTechnical && order.technicianId === session.userId);

  return (
    <div className="flex flex-col gap-5">
      <title>{`Orden ${order.number} · MotoFlow`}</title>
      <PageHeader
        title={`Orden ${order.number}`}
        description={`${order.motorcycleDescription} · ${order.ownerName}`}
        actions={
          <>
            <ButtonLink href={`/taller/${order.id}`} variant="secondary">
              Actualizar
            </ButtonLink>
            <ButtonLink href="/taller" variant="secondary">
              Volver
            </ButtonLink>
          </>
        }
      />
      <OrderSummary order={order} />
      <OrderActions
        order={order}
        permissions={{ canWork, isSupervisor, isFrontDesk }}
        technicians={technicians}
      />
      <WorkSection order={order} canWork={canWork} parts={parts} />
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
        <ObservationsSection order={order} />
        <HistorySection order={order} />
      </div>
    </div>
  );
}
