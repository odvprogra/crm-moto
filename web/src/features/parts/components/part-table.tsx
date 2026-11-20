import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMoney } from '@/lib/format';
import type { Part } from '../types';

export function PartTable({ parts, filtered }: { parts: Part[]; filtered?: boolean }) {
  if (parts.length === 0) {
    return (
      <EmptyState
        title={filtered ? 'Sin resultados' : 'No hay repuestos registrados'}
        description={
          filtered
            ? 'Ningún repuesto coincide con el filtro.'
            : 'El administrador registra los repuestos y su stock inicial.'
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
              Repuesto
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Código
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Stock
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Reservado
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Disponible
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Precio
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Alerta
            </th>
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => (
            <tr key={part.id} className="border-b border-line hover:bg-surface">
              <td className="px-3 py-2">
                <Link
                  href={`/repuestos/${part.id}`}
                  className="font-medium text-accent hover:underline"
                >
                  {part.name}
                </Link>
              </td>
              <td className="px-3 py-2 font-mono text-label">{part.code}</td>
              <td className="px-3 py-2 text-right">{part.stock}</td>
              <td className="px-3 py-2 text-right">{part.reserved}</td>
              <td className="px-3 py-2 text-right font-semibold">{part.available}</td>
              <td className="px-3 py-2 text-right">{formatMoney(part.unitPrice)}</td>
              <td className="px-3 py-2">
                {part.isLowStock ? (
                  <StatusBadge label={`Bajo mínimo (${part.minimumStock})`} tone="attention" />
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
