import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { registerExternalMotorcycleAction } from '@/features/service-orders/actions';
import { listCustomerOptions } from '@/features/service-orders/api';
import { ExternalMotorcycleForm } from '@/features/service-orders/components/workshop-forms';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Registrar moto externa' };

export default async function ExternalMotorcyclePage() {
  await requireSession(PERMISSIONS.externalMotorcycles);
  const customers = await listCustomerOptions();

  return (
    <>
      <PageHeader
        title="Registrar moto externa"
        description="Una moto que no vendió la concesionaria, para atenderla en el taller y llevar su historial."
      />
      <ExternalMotorcycleForm action={registerExternalMotorcycleAction} customers={customers} />
    </>
  );
}
