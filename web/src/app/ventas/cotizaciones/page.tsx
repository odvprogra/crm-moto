import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { ListFilters, pageHref } from '@/components/ui/list-filters';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listQuotations } from '@/features/sales/api';
import { QuotationTable, SalesNav } from '@/features/sales/components/sales-tables';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';
import { QUOTATION_STATUS_OPTIONS } from '@/lib/labels';

export const metadata: Metadata = { title: 'Cotizaciones' };

export default async function QuotationsPage({ searchParams }: PageProps<'/ventas/cotizaciones'>) {
  await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const status = single(params.status) || undefined;
  const quotations = await listQuotations({ page: pageNumber(params.page), status, search });

  return (
    <>
      <PageHeader
        title="Ventas"
        description="Las cotizaciones vencen a los 7 días si no se aceptan."
        actions={<ButtonLink href="/ventas/cotizaciones/nueva">Nueva cotización</ButtonLink>}
      />
      <SalesNav />
      <ListFilters
        action="/ventas/cotizaciones"
        label="Filtrar cotizaciones"
        search={search}
        searchPlaceholder="Buscar por número, cliente o moto"
        status={status}
        statusOptions={QUOTATION_STATUS_OPTIONS}
      />
      <QuotationTable quotations={quotations.items} filtered={Boolean(search || status)} />
      <Pagination
        page={quotations.page}
        totalPages={quotations.totalPages}
        hrefFor={(page) => pageHref('/ventas/cotizaciones', page, { search, status })}
      />
    </>
  );
}
