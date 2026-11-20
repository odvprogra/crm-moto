import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createCustomerAction } from '@/features/customers/actions';
import { CustomerForm } from '@/features/customers/components/customer-form';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nuevo cliente' };

export default async function NewCustomerPage() {
  const session = await requireSession(PERMISSIONS.customers);

  return (
    <>
      <PageHeader
        title="Nuevo cliente"
        description="Un prospecto solo necesita contacto; para vender hace falta su CI o NIT."
      />
      <CustomerForm
        action={createCustomerAction}
        allowProspects={hasAnyRole(session.roles, PERMISSIONS.prospects)}
      />
    </>
  );
}
