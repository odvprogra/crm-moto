import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listCustomers } from '@/features/customers/api';
import { CustomerSearch } from '@/features/customers/components/customer-search';
import { CustomerTable } from '@/features/customers/components/customer-table';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { pageNumber, single } from '@/lib/format';

export const metadata: Metadata = { title: 'Clientes' };

export default async function CustomersPage({ searchParams }: PageProps<'/clientes'>) {
  await requireSession(PERMISSIONS.customers);
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const type = single(params.type) || undefined;
  const page = pageNumber(params.page);

  const customers = await listCustomers({ page, search, type });

  const hrefFor = (target: number) => {
    const query = new URLSearchParams({ page: String(target) });
    if (search) {
      query.set('search', search);
    }
    if (type) {
      query.set('type', type);
    }
    return `/clientes?${query}`;
  };

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`${customers.totalItems} clientes y prospectos registrados`}
        actions={<ButtonLink href="/clientes/nuevo">Nuevo cliente</ButtonLink>}
      />
      <CustomerSearch search={search} type={type} />
      <CustomerTable customers={customers.items} search={search} />
      <Pagination page={customers.page} totalPages={customers.totalPages} hrefFor={hrefFor} />
    </>
  );
}
