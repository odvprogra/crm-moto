import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { ListFilters, pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { SectionNav } from '@/components/ui/section-nav';
import { listServiceOrders } from '@/features/service-orders/api';
import { OrderTable } from '@/features/service-orders/components/order-table';
import { hasAnyRole, PERMISSIONS, ROLES } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';
import { ORDER_STATUS_OPTIONS } from '@/lib/labels';

export const metadata: Metadata = { title: 'Taller' };

export default async function WorkshopPage({ searchParams }: PageProps<'/taller'>) {
  const session = await requireSession(PERMISSIONS.workshop);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const status = single(params.status) || undefined;
  const view = single(params.vista);
  const isTechnicianOnly =
    session.roles.includes(ROLES.technician) &&
    !hasAnyRole(session.roles, PERMISSIONS.workshopSupervisor);
  const mine = view === 'mias' || (view === undefined && isTechnicianOnly);
  const all = view === 'todas';

  const orders = await listServiceOrders({
    page: pageNumber(params.page),
    status,
    search,
    technicianId: mine ? session.userId : undefined,
    active: !all && !status,
  });

  const filters = { search, status, vista: view };

  return (
    <>
      <PageHeader
        title="Taller"
        description="Órdenes de servicio, técnicos, repuestos e historial por VIN."
        actions={
          <>
            {hasAnyRole(session.roles, PERMISSIONS.workshopFrontDesk) && (
              <ButtonLink href="/taller/nueva">Nueva orden</ButtonLink>
            )}
            <ButtonLink href="/taller/historial" variant="secondary">
              Historial por VIN
            </ButtonLink>
          </>
        }
      />
      <SectionNav
        label="Vistas del taller"
        items={[
          { href: '/taller?vista=activas', label: 'Activas', active: !mine && !all },
          ...(session.roles.includes(ROLES.technician)
            ? [{ href: '/taller?vista=mias', label: 'Mis órdenes', active: mine }]
            : []),
          { href: '/taller?vista=todas', label: 'Todas', active: all },
        ]}
      />
      <ListFilters
        action="/taller"
        label="Filtrar órdenes"
        search={search}
        searchPlaceholder="Buscar por número, VIN, cliente o moto"
        status={status}
        statusOptions={ORDER_STATUS_OPTIONS}
      />
      <OrderTable orders={orders.items} filtered={Boolean(search || status || mine)} />
      <Pagination
        page={orders.page}
        totalPages={orders.totalPages}
        hrefFor={(page) => pageHref('/taller', page, filters)}
      />
    </>
  );
}
