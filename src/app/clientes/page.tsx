import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { listCustomers } from '@/features/customers/api';
import { CustomerSearch } from '@/features/customers/components/customer-search';
import { CustomerTable } from '@/features/customers/components/customer-table';

export const metadata: Metadata = { title: 'Clientes' };

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CustomersPage({ searchParams }: PageProps<'/clientes'>) {
  const params = await searchParams;
  const search = single(params.search)?.trim() || undefined;
  const page = Math.max(0, Number(single(params.page)) || 0);

  const customers = await listCustomers({ page, search });

  const hrefFor = (target: number) => {
    const query = new URLSearchParams({ page: String(target) });
    if (search) {
      query.set('search', search);
    }
    return `/clientes?${query}`;
  };

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`${customers.totalItems} clientes registrados`}
        actions={<ButtonLink href="/clientes/nuevo">Nuevo cliente</ButtonLink>}
      />
      <CustomerSearch search={search} />
      <CustomerTable customers={customers.items} search={search} />
      <Pagination page={customers.page} totalPages={customers.totalPages} hrefFor={hrefFor} />
    </>
  );
}
