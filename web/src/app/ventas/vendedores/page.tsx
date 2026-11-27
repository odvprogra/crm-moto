import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/page-header';
import { listSellers } from '@/features/sales/api';
import { SalesNav } from '@/features/sales/components/sales-tables';
import { SellerTable } from '@/features/sales/components/seller-table';
import { PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Vendedores' };

export default async function SellersPage() {
  await requireSession(PERMISSIONS.sales);
  const sellers = await listSellers();

  return (
    <>
      <PageHeader
        title="Vendedores"
        description="Resultados del mes por asesor comercial: oportunidades, conversión y ventas."
      />
      <SalesNav />
      <SellerTable sellers={sellers} />
    </>
  );
}
