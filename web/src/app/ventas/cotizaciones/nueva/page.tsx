import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createQuotationAction } from '@/features/sales/actions';
import {
  getOpportunity,
  listAvailableUnits,
  listCustomerOptions,
  listSellers,
} from '@/features/sales/api';
import { QuotationForm } from '@/features/sales/components/quotation-form';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Nueva cotización' };

export default async function NewQuotationPage({
  searchParams,
}: PageProps<'/ventas/cotizaciones/nueva'>) {
  const session = await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const opportunityId = single(params.oportunidad);
  const isAdmin = hasAnyRole(session.roles, PERMISSIONS.salesAdmin);
  const [customers, units, opportunity, sellers] = await Promise.all([
    listCustomerOptions(),
    listAvailableUnits(),
    opportunityId ? getOpportunity(opportunityId) : Promise.resolve(null),
    isAdmin ? listSellers() : Promise.resolve(undefined),
  ]);
  const openOpportunity =
    opportunity && opportunity.stage !== 'won' && opportunity.stage !== 'lost'
      ? {
          id: opportunity.id,
          number: opportunity.number,
          customerId: opportunity.customerId,
          sellerName: opportunity.seller.name,
        }
      : undefined;

  return (
    <>
      <PageHeader
        title="Nueva cotización"
        description="Una cotización incluye una sola unidad y puede sumar accesorios."
      />
      <QuotationForm
        action={createQuotationAction}
        customers={customers}
        units={units}
        defaultCustomerId={single(params.cliente)}
        opportunity={openOpportunity}
        sellers={sellers}
      />
    </>
  );
}
