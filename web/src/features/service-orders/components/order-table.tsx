import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDate } from '@/lib/format';
import { orderStatus } from '@/lib/labels';
import type { ServiceOrderSummary } from '../types';

type OrderTableProps = {
  orders: ServiceOrderSummary[];
  filtered?: boolean;
};

export function OrderTable({ orders, filtered }: OrderTableProps) {
  if (orders.length === 0) {
    return (
      <EmptyState
        title={filtered ? 'Sin órdenes con ese filtro' : 'Todavía no hay órdenes de servicio'}
        description={
          filtered
            ? 'Prueba con otro estado o quita el filtro.'
            : 'Recepción crea una orden cuando el cliente trae su moto al taller.'
        }
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b border-line text-caption text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Orden
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Cliente
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Motocicleta
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Técnico
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Ingreso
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
                  {order.number}
                </Link>
                <span className="block text-caption text-muted">{order.reason}</span>
              </td>
              <td className="px-3 py-2">{order.ownerName}</td>
              <td className="px-3 py-2">
                {order.motorcycleDescription}
                <span className="block font-mono text-label text-muted">
                  {order.motorcycleIdentifier}
                </span>
              </td>
              <td className="px-3 py-2">{order.technicianName ?? 'Sin asignar'}</td>
              <td className="px-3 py-2">{formatDate(order.createdAt)}</td>
              <td className="px-3 py-2">
                <StatusBadge {...orderStatus(order.status)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
