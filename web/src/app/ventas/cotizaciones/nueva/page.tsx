import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { createQuotationAction } from '@/features/sales/actions';
import { listAvailableUnits, listCustomerOptions } from '@/features/sales/api';
import { QuotationForm } from '@/features/sales/components/quotation-form';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Nueva cotización' };

export default async function NewQuotationPage({
  searchParams,
}: PageProps<'/ventas/cotizaciones/nueva'>) {
  await requireSession(PERMISSIONS.sales);
  const params = await searchParams;
  const [customers, units] = await Promise.all([listCustomerOptions(), listAvailableUnits()]);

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
      />
    </>
  );
}
