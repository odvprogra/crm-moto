import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { ListFilters, pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listSales } from '@/features/sales/api';
import { SaleTable, SalesNav } from '@/features/sales/components/sales-tables';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';
import { SALE_STATUS_OPTIONS } from '@/lib/labels';

export const metadata: Metadata = { title: 'Ventas' };

export default async function SalesPage({ searchParams }: PageProps<'/ventas'>) {
  await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const status = single(params.status) || undefined;
  const sales = await listSales({ page: pageNumber(params.page), status, search });

  return (
    <>
      <PageHeader
        title="Ventas"
        description="Cotiza, reserva, confirma la venta y entrega la moto."
        actions={<ButtonLink href="/ventas/cotizaciones/nueva">Nueva cotización</ButtonLink>}
      />
      <SalesNav />
      <ListFilters
        action="/ventas"
        label="Filtrar ventas"
        search={search}
        searchPlaceholder="Buscar por número, cliente o moto"
        status={status}
        statusOptions={SALE_STATUS_OPTIONS}
      />
      <SaleTable sales={sales.items} filtered={Boolean(search || status)} />
      <Pagination
        page={sales.page}
        totalPages={sales.totalPages}
        hrefFor={(page) => pageHref('/ventas', page, { search, status })}
      />
    </>
  );
}
