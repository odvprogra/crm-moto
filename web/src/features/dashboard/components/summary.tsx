import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { Section } from '@/components/ui/section';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMoney, formatNumber } from '@/lib/format';
import { orderStatus } from '@/lib/labels';
import type { RecentOrder, SalesSummary, WorkshopSummary } from '../types';

type SummaryCardsProps = {
  sales: SalesSummary | null;
  workshop: WorkshopSummary | null;
};

export function SummaryCards({ sales, workshop }: SummaryCardsProps) {
  if (!sales && !workshop) {
    return null;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {sales && (
        <KpiCard
          label="Ventas del mes"
          value={formatNumber(sales.salesThisMonth)}
          hint={formatMoney(sales.revenueThisMonth)}
        />
      )}
      {workshop && <KpiCard label="Órdenes activas" value={formatNumber(workshop.activeOrders)} />}
      {sales && (
        <KpiCard
          label="Motos entregadas"
          value={formatNumber(sales.deliveredThisMonth)}
          hint="En el mes"
        />
      )}
      {sales && (
        <KpiCard
          label="Reservas activas"
          value={formatNumber(sales.activeReservations)}
          hint={`${sales.openQuotations} cotizaciones y ${sales.openOpportunities} oportunidades abiertas`}
        />
      )}
    </div>
  );
}

export function RecentOrders({ orders }: { orders: RecentOrder[] }) {
  return (
    <Section title="Órdenes de servicio recientes">
      {orders.length === 0 ? (
        <EmptyState
          title="Todavía no hay órdenes"
          description="Cuando recepción registre una orden de servicio aparecerá aquí."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-line text-caption text-muted">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  Cliente
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Motocicleta
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Servicio
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line hover:bg-surface">
                  <td className="px-3 py-2">
                    <Link
                      href={`/taller/${order.id}`}
                      className="font-medium text-accent hover:underline"
                    >
                      {order.ownerName}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{order.motorcycleDescription}</td>
                  <td className="px-3 py-2">{order.reason}</td>
                  <td className="px-3 py-2">
                    <StatusBadge {...orderStatus(order.status)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
