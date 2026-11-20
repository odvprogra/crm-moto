import type { Metadata } from 'next';
import { ListFilters, pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listReservations } from '@/features/sales/api';
import { ReservationTable, SalesNav } from '@/features/sales/components/sales-tables';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';
import { RESERVATION_STATUS_OPTIONS } from '@/lib/labels';

export const metadata: Metadata = { title: 'Reservas' };

export default async function ReservationsPage({ searchParams }: PageProps<'/ventas/reservas'>) {
  await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const status = single(params.status) || undefined;
  const reservations = await listReservations({ page: pageNumber(params.page), status });

  return (
    <>
      <PageHeader
        title="Ventas"
        description="Una reserva activa bloquea la unidad durante 48 horas."
      />
      <SalesNav />
      <ListFilters
        action="/ventas/reservas"
        label="Filtrar reservas"
        status={status}
        statusOptions={RESERVATION_STATUS_OPTIONS}
      />
      <ReservationTable reservations={reservations.items} />
      <Pagination
        page={reservations.page}
        totalPages={reservations.totalPages}
        hrefFor={(page) => pageHref('/ventas/reservas', page, { status })}
      />
    </>
  );
}
