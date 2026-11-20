import type { Metadata } from 'next';
import { Notice } from '@/components/ui/alert';
import { PageHeader } from '@/components/ui/page-header';
import { getSalesSummary, getWorkshopSummary } from '@/features/dashboard/api';
import { RecentOrders, SummaryCards } from '@/features/dashboard/components/summary';
import { hasAnyRole, PERMISSIONS } from '@/lib/auth/roles';
import { requireSession } from '@/lib/auth/session';
import { single } from '@/lib/format';

export const metadata: Metadata = { title: 'Resumen' };

export default async function DashboardPage({ searchParams }: PageProps<'/'>) {
  const params = await searchParams;
  const session = await requireSession();
  const canSeeSales = hasAnyRole(session.roles, PERMISSIONS.sales);
  const canSeeWorkshop = hasAnyRole(session.roles, PERMISSIONS.workshop);

  const [sales, workshop] = await Promise.all([
    canSeeSales ? getSalesSummary() : null,
    canSeeWorkshop ? getWorkshopSummary() : null,
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Resumen de operación"
        description={`Hola, ${session.name}. Ventas, taller y repuestos en una sola plataforma.`}
      />
      {single(params.acceso) === 'denegado' && (
        <Notice>Tu rol no tiene acceso a ese módulo.</Notice>
      )}
      <SummaryCards sales={sales} workshop={workshop} />
      {workshop && <RecentOrders orders={workshop.recentOrders} />}
    </div>
  );
}
