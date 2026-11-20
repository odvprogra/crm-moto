import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/ui/page-header';
import { updateCustomerAction } from '@/features/customers/actions';
import { getCustomer } from '@/features/customers/api';
import { CustomerForm } from '@/features/customers/components/customer-form';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Editar cliente' };

export default async function EditCustomerPage({ params }: PageProps<'/clientes/[id]/editar'>) {
  await requireSession(PERMISSIONS.customers);
  const { id } = await params;
  const customer = await getCustomer(id);

  if (!customer) {
    notFound();
  }

  return (
    <>
      <PageHeader title="Editar contacto" description={customer.fullName} />
      <CustomerForm
        action={updateCustomerAction.bind(null, customer.id)}
        mode="edit"
        cancelHref={`/clientes/${customer.id}`}
        initialValues={{
          fullName: customer.fullName,
          phone: customer.phone,
          email: customer.email,
          interest: customer.interest,
        }}
      />
    </>
  );
}
