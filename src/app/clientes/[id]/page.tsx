import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getCustomer } from '@/features/customers/api';
import { CustomerDetails } from '@/features/customers/components/customer-details';

export default async function CustomerPage({ params }: PageProps<'/clientes/[id]'>) {
  const { id } = await params;
  const customer = await getCustomer(id);

  if (!customer) {
    notFound();
  }

  return (
    <>
      <title>{`${customer.fullName} · MotoCRM`}</title>
      <PageHeader
        title={customer.fullName}
        description="Datos del cliente"
        actions={
          <ButtonLink href="/clientes" variant="secondary">
            Volver
          </ButtonLink>
        }
      />
      <CustomerDetails customer={customer} />
    </>
  );
}
