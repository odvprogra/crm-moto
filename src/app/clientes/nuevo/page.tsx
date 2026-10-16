import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createCustomerAction } from '@/features/customers/actions';
import { CustomerForm } from '@/features/customers/components/customer-form';

export const metadata: Metadata = { title: 'Nuevo cliente' };

export default function NewCustomerPage() {
  return (
    <>
      <PageHeader title="Nuevo cliente" description="Los campos marcados son obligatorios." />
      <CustomerForm action={createCustomerAction} />
    </>
  );
}
