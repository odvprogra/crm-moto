import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { openOpportunityAction } from '@/features/sales/actions';
import { listCustomerOptions, listSellers } from '@/features/sales/api';
import { OpportunityForm } from '@/features/sales/components/opportunity-form';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Nueva oportunidad' };

export default async function NewOpportunityPage({
  searchParams,
}: PageProps<'/ventas/oportunidades/nueva'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.salesAdmin);
  const [customers, sellers] = await Promise.all([
    listCustomerOptions(),
    isAdmin ? listSellers() : Promise.resolve(undefined),
  ]);

  return (
    <>
      <PageHeader
        title="Nueva oportunidad"
        description="Registra el interés del cliente. Quien la abre queda como vendedor responsable."
      />
      <OpportunityForm
        action={openOpportunityAction}
        customers={customers}
        sellers={sellers}
        defaultCustomerId={single(params.cliente)}
      />
    </>
  );
}
