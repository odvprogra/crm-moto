import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { formatMoney } from '@/lib/format';
import type { Seller } from '../types';

function conversion(seller: Seller): string {
  const closed = seller.wonThisMonth + seller.lostThisMonth;
  return closed === 0 ? '—' : `${Math.round((seller.wonThisMonth / closed) * 100)} %`;
}

export function SellerTable({ sellers }: { sellers: Seller[] }) {
  if (sellers.length === 0) {
    return (
      <EmptyState
        title="Todavía no hay vendedores"
        description="Aparecen aquí los usuarios con el rol de asesor comercial."
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">Resultados del mes por vendedor</caption>
        <thead className="border-b border-line text-caption text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              Vendedor
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Oportunidades abiertas
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Ganadas
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Perdidas
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Conversión
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Ventas
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Ingresos
            </th>
          </tr>
        </thead>
        <tbody>
          {sellers.map((seller) => (
            <tr key={seller.id} className="border-b border-line tabular-nums hover:bg-surface">
              <th scope="row" className="px-3 py-2 text-left font-medium">
                <Link
                  href={`/ventas/oportunidades?vendedor=${seller.id}`}
                  className="text-accent hover:underline"
                >
                  {seller.fullName}
                </Link>
              </th>
              <td className="px-3 py-2 text-right">{seller.openOpportunities}</td>
              <td className="px-3 py-2 text-right">{seller.wonThisMonth}</td>
              <td className="px-3 py-2 text-right">{seller.lostThisMonth}</td>
              <td className="px-3 py-2 text-right">{conversion(seller)}</td>
              <td className="px-3 py-2 text-right">{seller.salesThisMonth}</td>
              <td className="px-3 py-2 text-right">{formatMoney(seller.revenueThisMonth)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
